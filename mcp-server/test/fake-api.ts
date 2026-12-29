import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';

/**
 * Sintetičen lokalni API z obliko odgovorov obstoječega backenda. Ne uporablja
 * pravih računov; testi spreminjajo `behavior`, da simulirajo napake.
 */
export const PLAYER = { email: 'mcp-test@example.test', password: 'synthetic-pass-123' };

export interface Behavior {
  role: 'PLAYER' | 'EDITOR' | 'ADMIN';
  meStatus: number;
  meEmail?: string;
  leakTitle: boolean;
  unmaskedToken: boolean;
  foreignSessionOnGuess: boolean;
}

interface RequestLog {
  method: string;
  path: string;
  authorized: boolean;
}

interface FakeToken {
  id: number;
  type: 'word' | 'space';
  text: string;
  canonical?: string;
  stem?: string;
  length?: number;
  isStopWord?: boolean;
  isTitle?: boolean;
  isRevealed: boolean;
}

const word = (id: number, text: string, isTitle = false): FakeToken => ({
  id, type: 'word', text, canonical: text, stem: text, length: text.length, isStopWord: false, isTitle, isRevealed: true
});
const space = (id: number): FakeToken => ({ id, type: 'space', text: ' ', isRevealed: true });
const TITLE = [word(1, 'river', true), space(2), word(3, 'delta', true)];
const BODY = [word(10, 'the', false), space(11), word(12, 'river'), space(13), word(14, 'flows'), space(15), word(16, 'into'), space(17), word(18, 'delta')];
BODY[0] = { ...BODY[0], isStopWord: true };

export class FakeApi {
  readonly requests: RequestLog[] = [];
  behavior: Behavior = { role: 'PLAYER', meStatus: 200, leakTitle: false, unmaskedToken: false, foreignSessionOnGuess: false };
  readonly token = `tok-${randomUUID()}`;
  readonly userId = randomUUID();
  readonly puzzleId = randomUUID();
  readonly sessionId = randomUUID();
  revealed = new Set<number>();
  guesses: { word: string; hits: number; isTitleHit: boolean }[] = [];
  #server: Server = createServer((req, res) => void this.#handle(req, res));

  async start(): Promise<string> {
    await new Promise<void>(resolve => this.#server.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}`;
  }

  async stop(): Promise<void> {
    this.#server.closeAllConnections();
    await new Promise<void>(resolve => this.#server.close(() => resolve()));
  }

  reset(): void {
    this.behavior = { role: 'PLAYER', meStatus: 200, leakTitle: false, unmaskedToken: false, foreignSessionOnGuess: false };
    this.requests.length = 0;
    this.revealed.clear();
    this.guesses = [];
  }

  get isWon(): boolean {
    return [1, 3].every(id => this.revealed.has(id));
  }

  #mask(token: FakeToken, force = false): FakeToken {
    if (token.type !== 'word' || token.isStopWord || this.isWon || this.revealed.has(token.id)) return token;
    if (force) return { ...token, isRevealed: false };
    const length = token.length ?? token.text.length;
    return { id: token.id, type: 'word', text: '█'.repeat(length), length, isStopWord: false, isTitle: token.isTitle, isRevealed: false };
  }

  #puzzle(full = false) {
    const won = this.isWon || full;
    return {
      id: this.puzzleId, puzzleNumber: 7, releaseDateUtc: '2026-12-09', difficulty: 'EASY', status: 'PUBLISHED',
      wikipediaTitle: won || this.behavior.leakTitle ? 'River delta' : '[CLASSIFIED]',
      wikipediaUrl: won ? 'https://en.wikipedia.org/wiki/River_delta' : '',
      totalTitleWords: 2,
      stats: { totalWords: 5, hiddenWords: 4, stopWordsCount: 1, paragraphCount: 1 },
      titleTokens: TITLE.map((t, i) => this.#mask(t, this.behavior.unmaskedToken && i === 0)),
      titleTargetWords: won ? ['river', 'delta'] : [],
      sections: [{ heading: null, paragraphs: [{ tokens: BODY.map(t => this.#mask(t)) }] }]
    };
  }

  #session(id = this.sessionId) {
    return {
      id, puzzleId: this.puzzleId, status: this.isWon ? 'WON' : 'IN_PROGRESS', isWon: this.isWon,
      guessesCount: this.guesses.length, hitsCount: this.guesses.filter(g => g.hits > 0).length,
      hintsUsed: 0, basicHintsUsed: 0, titleHintUsed: false, durationSeconds: 0,
      revealedTokenIds: [...this.revealed],
      guesses: [...this.guesses].reverse().map((g, i) => ({ id: String(i), stem: g.word, timestamp: 0, ...g }))
    };
  }

  #guess(body: Record<string, unknown>) {
    const guess = String(body.word).toLowerCase();
    const matches = [...TITLE, ...BODY].filter(t => t.type === 'word' && !t.isStopWord && t.text === guess);
    const duplicate = this.guesses.some(g => g.word === guess);
    const fresh = duplicate ? [] : matches.filter(t => !this.revealed.has(t.id));
    if (!duplicate) {
      fresh.forEach(t => this.revealed.add(t.id));
      this.guesses.push({ word: guess, hits: matches.length, isTitleHit: matches.some(t => t.isTitle) });
    }
    return {
      alreadyGuessed: duplicate,
      message: duplicate ? `Beseda »${guess.toUpperCase()}« je bila že uganjena!` : undefined,
      cleanedWord: guess, stem: guess, hits: matches.length, isTitleHit: matches.some(t => t.isTitle),
      allMatchingIds: matches.map(t => t.id), newlyRevealedTokens: fresh, isWon: this.isWon,
      unlockedAchievements: this.isWon && !duplicate ? [{ code: 'FIRST_WIN', title: 'Prva zmaga' }] : [],
      session: this.#session(this.behavior.foreignSessionOnGuess ? randomUUID() : this.sessionId),
      fullPuzzle: this.isWon ? this.#puzzle(true) : undefined
    };
  }

  async #handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const authorized = req.headers.authorization === `Bearer ${this.token}`;
    this.requests.push({ method: req.method ?? '', path: url.pathname, authorized });
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) as Record<string, unknown> : {};
    const send = (status: number, payload: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    };
    const user = { id: this.userId, email: PLAYER.email, username: 'mcp_tester', role: this.behavior.role };

    switch (`${req.method} ${url.pathname}`) {
      case 'GET /api/health':
        return send(200, { status: 'ok', service: 'redacted-backend-api', antiCheatMasking: true, databaseMode: 'safe-local-hybrid' });
      case 'POST /api/auth/login':
        if (body.email !== PLAYER.email || body.password !== PLAYER.password) {
          return send(401, { error: 'Napačen elektronski naslov ali geslo.' });
        }
        return send(200, { token: this.token, user });
      case 'GET /api/auth/me':
        if (!authorized || this.behavior.meStatus === 401) return send(401, { error: 'Za dostop do te funkcionalnosti se morate prijaviti.' });
        return send(200, { user: { ...user, email: this.behavior.meEmail ?? user.email } });
      case 'GET /api/stats/me':
        if (!authorized) return send(401, { error: 'Za dostop do te funkcionalnosti se morate prijaviti.' });
        return send(200, {
          stats: {
            gamesPlayed: 1, gamesWon: this.isWon ? 1 : 0, currentStreak: this.isWon ? 1 : 0, maxStreak: 1,
            totalGuesses: this.guesses.length, hitGuesses: this.guesses.filter(g => g.hits > 0).length,
            accuracyPercentage: 50, lastPlayedDateUtc: '2026-12-09',
            guessDistribution: { '1-25': this.isWon ? 1 : 0, '26-50': 0, '51-100': 0, '101+': 0 }
          },
          achievements: [
            { id: 'a1', code: 'FIRST_WIN', title: 'Prva zmaga', description: 'Reši prvo uganko.', badgeIcon: 'x', requiredThreshold: 1, unlocked: this.isWon, unlockedAt: this.isWon ? '2026-12-09T10:00:00.000Z' : null },
            { id: 'a2', code: 'STREAK_7', title: 'Teden', description: '7 dni zapored.', badgeIcon: 'y', requiredThreshold: 7, unlocked: false, unlockedAt: null }
          ]
        });
      case 'GET /api/game/today':
        return send(200, { puzzle: this.#puzzle(), session: this.#session() });
      case 'POST /api/game/guess': {
        if (body.sessionId !== this.sessionId || !authorized) return send(403, { error: 'Nimate dostopa do te igralne seje.' });
        return send(200, this.#guess(body));
      }
      default:
        return send(404, { error: 'Ni najdeno.' });
    }
  }
}
