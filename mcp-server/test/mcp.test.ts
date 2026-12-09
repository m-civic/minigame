import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { FakeApi, PLAYER } from './fake-api.ts';

const ENTRY = fileURLToPath(new URL('../dist/index.js', import.meta.url));

interface Connection {
  client: Client;
  stderr: () => string;
  close: () => Promise<void>;
}

async function connect(env: Record<string, string>): Promise<Connection> {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [ENTRY],
    env: { PATH: process.env.PATH ?? '', ...env },
    stderr: 'pipe'
  });
  let stderr = '';
  transport.stderr?.on('data', chunk => { stderr += String(chunk); });
  const client = new Client({ name: 'minigame-mcp-test', version: '1.0.0' });
  await client.connect(transport);
  return { client, stderr: () => stderr, close: () => client.close() };
}

function text(result: unknown): string {
  const content = (result as { content: { type: string; text: string }[] }).content;
  return content.map(c => c.text).join('\n');
}

async function callJson(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  assert.notEqual(result.isError, true, text(result));
  return JSON.parse(text(result));
}

async function callError(client: Client, name: string, args: Record<string, unknown> = {}): Promise<string> {
  try {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, true, `pričakovana napaka, prejeto: ${text(result)}`);
    return text(result);
  } catch (err) {
    // SDK lahko neveljavne argumente zavrne tudi kot protokolarno napako.
    return (err as Error).message;
  }
}

describe('minigame MCP strežnik prek uradnega SDK klienta (stdio)', () => {
  const api = new FakeApi();
  let apiUrl = '';
  let env: Record<string, string> = {};

  before(async () => {
    apiUrl = await api.start();
    env = { MINIGAME_API_URL: apiUrl, MINIGAME_EMAIL: PLAYER.email, MINIGAME_PASSWORD: PLAYER.password };
  });
  after(() => api.stop());
  beforeEach(() => api.reset());

  test('objavi tri orodja in resource minigame://health', async () => {
    const { client, close } = await connect(env);
    try {
      const tools = (await client.listTools()).tools.map(t => t.name).sort();
      assert.deepEqual(tools, ['get_player_stats', 'open_daily_game', 'submit_guess']);
      const resources = (await client.listResources()).resources.map(r => r.uri);
      assert.deepEqual(resources, ['minigame://health']);
    } finally {
      await close();
    }
  });

  test('resource vrne dejansko stanje API-ja in kontekst brez prijave', async () => {
    const { client, close } = await connect(env);
    try {
      const result = await client.readResource({ uri: 'minigame://health' });
      const health = JSON.parse((result.contents[0] as { text: string }).text);
      assert.equal(health.reachable, true);
      assert.equal(health.api.databaseMode, 'safe-local-hybrid');
      assert.match(health.context.databaseMode, /ponovnem zagonu/);
      assert.match(health.context.antiCheatMasking, /maskira/);
      assert.ok(api.requests.every(r => !r.authorized && r.path === '/api/health'));
    } finally {
      await close();
    }
  });

  test('resource ob nedosegljivem API-ju vrne reachable=false', async () => {
    const { client, close } = await connect({ ...env, MINIGAME_API_URL: 'http://127.0.0.1:9' });
    try {
      const result = await client.readResource({ uri: 'minigame://health' });
      const health = JSON.parse((result.contents[0] as { text: string }).text);
      assert.equal(health.reachable, false);
      assert.match(health.error, /ni dosegljiv/);
    } finally {
      await close();
    }
  });

  test('celoten potek: odpri igro, ugibaj, ponovi besedo, zmagaj, statistika', async () => {
    const { client, stderr, close } = await connect(env);
    try {
      const opened = await callJson(client, 'open_daily_game');
      assert.equal(opened.session.sessionId, api.sessionId);
      assert.equal(opened.puzzle.title, '█████ █████');
      assert.doesNotMatch(JSON.stringify(opened), /river|delta|wikipedia/i);

      const hit = await callJson(client, 'submit_guess', { sessionId: api.sessionId, word: ' River ' });
      assert.equal(hit.hits, 2);
      assert.equal(hit.isTitleHit, true);
      assert.deepEqual(hit.newlyRevealedWords, ['river']);
      assert.equal(hit.isWon, false);
      assert.equal(hit.solution, undefined);

      const duplicate = await callJson(client, 'submit_guess', { sessionId: api.sessionId, word: 'river' });
      assert.equal(duplicate.alreadyGuessed, true);
      assert.equal(duplicate.session.guessesCount, 1);

      const win = await callJson(client, 'submit_guess', { sessionId: api.sessionId, word: 'delta' });
      assert.equal(win.isWon, true);
      assert.equal(win.solution.title, 'River delta');

      const stats = await callJson(client, 'get_player_stats');
      assert.equal(stats.player.role, 'PLAYER');
      assert.equal(stats.stats.gamesWon, 1);
      assert.deepEqual(stats.achievements.unlocked.map((a: { code: string }) => a.code), ['FIRST_WIN']);

      const gameCalls = api.requests.filter(r => r.path.startsWith('/api/game') || r.path.startsWith('/api/stats'));
      assert.ok(gameCalls.every(r => r.authorized), 'vsi igralni klici morajo biti avtenticirani');
      const meCalls = api.requests.filter(r => r.path === '/api/auth/me').length;
      assert.equal(meCalls, 5, 'identiteta se preveri pred vsako akcijo');
      assert.ok(!stderr().includes(PLAYER.password) && !stderr().includes(api.token));
    } finally {
      await close();
    }
  });

  test('neuspešna prijava zavrne operacijo brez gostujočih klicev in brez razkritja gesla', async () => {
    const { client, stderr, close } = await connect({ ...env, MINIGAME_PASSWORD: 'napacno-geslo-xyz' });
    try {
      const message = await callError(client, 'open_daily_game');
      assert.match(message, /Prijava ni uspela/);
      assert.ok(!message.includes('napacno-geslo-xyz') && !stderr().includes('napacno-geslo-xyz'));
      assert.equal(api.requests.filter(r => r.path.startsWith('/api/game')).length, 0);
    } finally {
      await close();
    }
  });

  test('neveljaven žeton na /api/auth/me ne preklopi v gostujoči način', async () => {
    api.behavior.meStatus = 401;
    const { client, close } = await connect(env);
    try {
      assert.match(await callError(client, 'open_daily_game'), /Avtentikacija ni veljavna/);
      assert.match(await callError(client, 'get_player_stats'), /Avtentikacija ni veljavna/);
      assert.equal(api.requests.filter(r => r.path.startsWith('/api/game') || r.path.startsWith('/api/stats')).length, 0);
    } finally {
      await close();
    }
  });

  test('zavrne račun brez vloge PLAYER in neujemajočo identiteto', async () => {
    api.behavior.role = 'EDITOR';
    let conn = await connect(env);
    try {
      assert.match(await callError(conn.client, 'get_player_stats'), /samo račun z vlogo PLAYER/);
    } finally {
      await conn.close();
    }
    api.reset();
    api.behavior.meEmail = 'drug@example.test';
    conn = await connect(env);
    try {
      assert.match(await callError(conn.client, 'open_daily_game'), /ne ujema z MINIGAME_EMAIL/);
      assert.equal(api.requests.filter(r => r.path.startsWith('/api/game')).length, 0);
    } finally {
      await conn.close();
    }
  });

  test('submit_guess zahteva sejo, ki jo je odprl ta igralec, in veljavne argumente', async () => {
    const { client, close } = await connect(env);
    try {
      assert.match(await callError(client, 'submit_guess', { sessionId: api.sessionId, word: 'river' }), /Najprej pokliči open_daily_game/);
      assert.equal(api.requests.filter(r => r.path === '/api/game/guess').length, 0);

      await callJson(client, 'open_daily_game');
      assert.match(await callError(client, 'submit_guess', { sessionId: api.sessionId, word: 'two words' }), /a–z|invalid/i);
      assert.match(await callError(client, 'submit_guess', { sessionId: 'ni-uuid', word: 'river' }), /uuid|invalid/i);
      assert.match(await callError(client, 'submit_guess', { sessionId: api.sessionId, word: 'river', extra: 1 }), /unrecognized|invalid/i);
      assert.match(await callError(client, 'open_daily_game', { sessionId: api.sessionId }), /unrecognized|invalid/i);
      assert.equal(api.requests.filter(r => r.path === '/api/game/guess').length, 0);
    } finally {
      await close();
    }
  });

  test('zavrne odgovor, ki ugibanje zapiše v drugo sejo', async () => {
    const { client, close } = await connect(env);
    try {
      await callJson(client, 'open_daily_game');
      api.behavior.foreignSessionOnGuess = true;
      assert.match(await callError(client, 'submit_guess', { sessionId: api.sessionId, word: 'flows' }), /drugo sejo/);
    } finally {
      await close();
    }
  });

  test('ohrani maskiranje: zavrne nemaskirane besede ali razkrit naslov pred zmago', async () => {
    const { client, close } = await connect(env);
    try {
      api.behavior.unmaskedToken = true;
      const unmasked = await callError(client, 'open_daily_game');
      assert.match(unmasked, /brez maskiranja/);
      assert.doesNotMatch(unmasked, /river/i);

      api.behavior.unmaskedToken = false;
      api.behavior.leakTitle = true;
      const leaked = await callError(client, 'open_daily_game');
      assert.match(leaked, /maskiranja/);
      assert.doesNotMatch(leaked, /River delta/);
    } finally {
      await close();
    }
  });

  test('neveljavno okolje ustavi zagon in ne izpiše vrednosti', () => {
    const run = (extra: Record<string, string>) => spawnSync(process.execPath, [ENTRY], {
      env: { PATH: process.env.PATH ?? '', ...extra }, encoding: 'utf8', input: '', timeout: 10000
    });
    const remote = run({ ...env, MINIGAME_API_URL: 'https://api.example.com' });
    assert.equal(remote.status, 1);
    assert.match(remote.stderr, /MINIGAME_API_URL mora kazati na lokalni API/);
    assert.equal(remote.stdout, '');

    const missing = run({ MINIGAME_EMAIL: 'ni-email', MINIGAME_PASSWORD: 'tajno' });
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /MINIGAME_EMAIL/);
    assert.match(missing.stderr, /MINIGAME_PASSWORD/);
    assert.ok(!missing.stderr.includes('tajno') && !missing.stderr.includes('ni-email'));
  });
});
