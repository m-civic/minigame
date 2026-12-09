import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { SafeError } from './api-client.js';
import type { GameService } from './game-service.js';

export const HEALTH_URI = 'minigame://health';

type Log = (message: string) => void;

async function runTool(name: string, log: Log, action: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    const result = await action();
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  } catch (err) {
    const message = err instanceof SafeError ? err.message : 'Nepričakovana napaka v MCP strežniku.';
    log(`${name}: ${err instanceof SafeError ? err.constructor.name : 'neznana napaka'}`);
    return { isError: true, content: [{ type: 'text', text: message }] };
  }
}

export function createServer(game: GameService, log: Log): McpServer {
  const server = new McpServer({ name: 'minigame', version: '1.0.0' });

  server.registerTool('get_player_stats', {
    title: 'Statistika igralca',
    description: 'Vrne statistiko in odklenjene dosežke prijavljenega igralca (PLAYER) iz lokalnega minigame API-ja.',
    inputSchema: z.strictObject({}),
    annotations: { readOnlyHint: true, openWorldHint: false }
  }, () => runTool('get_player_stats', log, () => game.getPlayerStats()));

  server.registerTool('open_daily_game', {
    title: 'Odpri dnevno uganko',
    description: 'Odpre (ali nadaljuje) današnjo uganko za prijavljenega igralca. Vrne maskiran naslov, izsek članka in sessionId za submit_guess.',
    inputSchema: z.strictObject({}),
    annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false }
  }, () => runTool('open_daily_game', log, () => game.openDailyGame()));

  server.registerTool('submit_guess', {
    title: 'Oddaj ugibanje',
    description: 'Odda eno angleško besedo (samo črke a–z) v sejo, ki jo je odprl open_daily_game. Ponovljena beseda ne poveča števca.',
    inputSchema: z.strictObject({
      sessionId: z.uuid().describe('sessionId, ki ga je vrnil open_daily_game'),
      word: z.string().trim().regex(/^[A-Za-z]{1,40}$/, 'Beseda sme vsebovati samo 1–40 črk a–z.')
        .describe('Ena beseda, npr. "river"')
    }),
    annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false }
  }, ({ sessionId, word }) => runTool('submit_guess', log, () => game.submitGuess(sessionId, word)));

  server.registerResource('health', HEALTH_URI, {
    title: 'Stanje minigame API-ja',
    description: 'Dejansko stanje lokalnega API-ja (/api/health) s kratko razlago pomena polj.',
    mimeType: 'application/json'
  }, async uri => ({
    contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(await game.health(), null, 2) }]
  }));

  return server;
}
