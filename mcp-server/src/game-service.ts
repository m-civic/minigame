import { ApiClient, ApiError, SafeError } from './api-client.js';
import type { Config } from './config.js';
import {
  guessResponseSchema,
  healthResponseSchema,
  loginResponseSchema,
  meResponseSchema,
  statsResponseSchema,
  todayResponseSchema,
  type ApiUser,
  type Puzzle,
  type Session,
  type Token
} from './schemas.js';

const MASK_PATTERN = /^█+$/;
const CLASSIFIED = '[CLASSIFIED]';
const EXCERPT_LIMIT = 1200;
const RECENT_GUESSES = 10;

export class AuthError extends SafeError {}

interface OwnedSession {
  userId: string;
  puzzleId: string;
}

/**
 * Igralna orodja prek obstoječega API-ja. Pred vsako akcijo preveri identiteto
 * (`/api/auth/me`), igra samo seje, ki jih je odprl preverjeni igralec, in
 * zavrne odgovore, ki bi razkrili skrite besede pred zmago.
 */
export class GameService {
  readonly #api: ApiClient;
  readonly #config: Config;
  #token: string | null = null;
  #userId: string | null = null;
  readonly #ownedSessions = new Map<string, OwnedSession>();

  constructor(config: Config, api = new ApiClient(config)) {
    this.#config = config;
    this.#api = api;
  }

  async #login(): Promise<void> {
    let result;
    try {
      result = await this.#api.request('/api/auth/login', {
        method: 'POST',
        body: { email: this.#config.email, password: this.#config.password },
        schema: loginResponseSchema
      });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 400)) {
        throw new AuthError('Prijava ni uspela: preveri MINIGAME_EMAIL in MINIGAME_PASSWORD ter ali račun obstaja na tem backendu.');
      }
      throw err;
    }
    this.#assertExpectedPlayer(result.user);
    this.#token = result.token;
    this.#userId = result.user.id;
  }

  #assertExpectedPlayer(user: ApiUser): void {
    if (user.email.trim().toLowerCase() !== this.#config.email) {
      throw new AuthError('Prijavljena identiteta se ne ujema z MINIGAME_EMAIL; operacija je zavrnjena.');
    }
    if (user.role !== 'PLAYER') {
      throw new AuthError(`MCP strežnik dovoli samo račun z vlogo PLAYER (prejeto: ${user.role}).`);
    }
    if (this.#userId !== null && user.id !== this.#userId) {
      throw new AuthError('Identiteta uporabnika se je med sejo spremenila; operacija je zavrnjena.');
    }
  }

  #resetAuth(): void {
    this.#token = null;
    this.#userId = null;
    this.#ownedSessions.clear();
  }

  /**
   * Prijavi igralca (ob prvem klicu) in nato prek `/api/auth/me` preveri,
   * da žeton še pripada pričakovanemu igralcu. Ob kakršni koli napaki zavrne
   * operacijo; nikoli ne nadaljuje brez žetona kot gost.
   */
  async #requirePlayer(): Promise<{ token: string; user: ApiUser }> {
    try {
      if (!this.#token) await this.#login();
      const token = this.#token!;
      const { user } = await this.#api.request('/api/auth/me', { token, schema: meResponseSchema });
      this.#assertExpectedPlayer(user);
      return { token, user };
    } catch (err) {
      this.#resetAuth();
      if (err instanceof ApiError && err.status === 401) {
        throw new AuthError('Avtentikacija ni veljavna (npr. backend je bil ponovno zagnan). Operacija je zavrnjena; naslednji klic se ponovno prijavi.');
      }
      throw err;
    }
  }

  async health() {
    const checkedAt = new Date().toISOString();
    try {
      const api = await this.#api.request('/api/health', { schema: healthResponseSchema });
      return { reachable: true, apiBaseUrl: this.#api.baseUrl, checkedAt, api, context: describeHealth(api) };
    } catch (err) {
      return {
        reachable: false,
        apiBaseUrl: this.#api.baseUrl,
        checkedAt,
        error: err instanceof SafeError ? err.message : 'Neznana napaka pri preverjanju API-ja.',
        context: 'Igralna orodja ne bodo delovala, dokler lokalni backend ni dosegljiv.'
      };
    }
  }

  async getPlayerStats() {
    const { token, user } = await this.#requirePlayer();
    const { stats, achievements } = await this.#api.request('/api/stats/me', { token, schema: statsResponseSchema });
    return {
      player: { username: user.username, role: user.role },
      stats,
      achievements: {
        unlocked: achievements.filter(a => a.unlocked).map(a => ({ code: a.code, title: a.title, unlockedAt: a.unlockedAt })),
        total: achievements.length
      }
    };
  }

  async openDailyGame() {
    const { token, user } = await this.#requirePlayer();
    const { puzzle, session } = await this.#api.request('/api/game/today', { token, schema: todayResponseSchema });
    if (session.puzzleId !== puzzle.id) {
      throw new SafeError('API je vrnil sejo, ki ne pripada odprti uganki; operacija je zavrnjena.');
    }
    assertMasked(puzzle, session.isWon);
    this.#ownedSessions.set(session.id, { userId: user.id, puzzleId: puzzle.id });
    return {
      player: user.username,
      puzzle: describePuzzle(puzzle, session.isWon),
      session: describeSession(session),
      next: session.isWon
        ? 'Uganka je že rešena.'
        : `Ugibaj z orodjem submit_guess in sessionId "${session.id}".`
    };
  }

  async submitGuess(sessionId: string, word: string) {
    const { token, user } = await this.#requirePlayer();
    const owned = this.#ownedSessions.get(sessionId);
    if (!owned || owned.userId !== user.id) {
      throw new SafeError('Seja ni bila odprta za tega igralca v tem MCP strežniku. Najprej pokliči open_daily_game.');
    }
    const result = await this.#api.request('/api/game/guess', {
      method: 'POST',
      token,
      body: { word, puzzleId: owned.puzzleId, sessionId },
      schema: guessResponseSchema
    });
    if (result.session.id !== sessionId || result.session.puzzleId !== owned.puzzleId) {
      throw new SafeError('API je ugibanje zapisal v drugo sejo; rezultat je zavrnjen.');
    }
    if (!result.isWon && result.fullPuzzle) {
      throw new SafeError('API je pred zmago vrnil celotno uganko; odgovor je zavrnjen zaradi maskiranja.');
    }
    if (result.fullPuzzle) assertMasked(result.fullPuzzle, true);
    result.newlyRevealedTokens.forEach(assertTokenShape);

    return {
      word: result.cleanedWord,
      alreadyGuessed: result.alreadyGuessed,
      message: result.message,
      hits: result.hits,
      isTitleHit: result.isTitleHit,
      newlyRevealedWords: [...new Set(result.newlyRevealedTokens.map(t => t.text))],
      isWon: result.isWon,
      solution: result.fullPuzzle
        ? { title: result.fullPuzzle.wikipediaTitle, url: result.fullPuzzle.wikipediaUrl }
        : undefined,
      unlockedAchievements: result.unlockedAchievements.map(a => a.title),
      session: describeSession(result.session)
    };
  }
}

function assertTokenShape(token: Token): void {
  if (token.isRevealed) return;
  if (!MASK_PATTERN.test(token.text) || token.canonical !== undefined || token.stem !== undefined) {
    throw new SafeError('API je vrnil neodkrito besedo brez maskiranja; odgovor je zavrnjen.');
  }
}

/** Preveri, da odgovor pred zmago ne razkriva rešitve (ADR 0003). */
export function assertMasked(puzzle: Puzzle, isWon: boolean): void {
  const tokens = [
    ...puzzle.titleTokens,
    ...puzzle.sections.flatMap(s => [...(s.heading?.tokens ?? []), ...s.paragraphs.flatMap(p => p.tokens)])
  ];
  tokens.forEach(assertTokenShape);
  if (isWon) return;
  const leaks = puzzle.wikipediaTitle !== CLASSIFIED
    || puzzle.wikipediaUrl !== ''
    || puzzle.titleTargetWords.length > 0
    || puzzle.sections.some(s => s.heading !== null && s.heading.text !== CLASSIFIED);
  if (leaks) {
    throw new SafeError('API je pred zmago vrnil podatke o rešitvi; odgovor je zavrnjen zaradi maskiranja.');
  }
}

function renderTokens(tokens: Token[]): string {
  return tokens.map(t => t.text).join('');
}

function describePuzzle(puzzle: Puzzle, isWon: boolean) {
  const article = puzzle.sections
    .map(s => [s.heading ? `## ${renderTokens(s.heading.tokens)}` : '', ...s.paragraphs.map(p => renderTokens(p.tokens))]
      .filter(Boolean).join('\n'))
    .join('\n\n');
  return {
    id: puzzle.id,
    number: puzzle.puzzleNumber,
    releaseDateUtc: puzzle.releaseDateUtc,
    difficulty: puzzle.difficulty,
    title: isWon ? puzzle.wikipediaTitle : renderTokens(puzzle.titleTokens),
    totalTitleWords: puzzle.totalTitleWords,
    totalWords: puzzle.stats.totalWords,
    hiddenWords: puzzle.stats.hiddenWords,
    articleExcerpt: article.length > EXCERPT_LIMIT ? `${article.slice(0, EXCERPT_LIMIT)}…` : article,
    maskLegend: '█ označuje še neodkrito besedo (maskira backend; število znakov = dolžina besede).'
  };
}

function describeSession(session: Session) {
  return {
    sessionId: session.id,
    status: session.status,
    isWon: session.isWon,
    guessesCount: session.guessesCount,
    hitsCount: session.hitsCount,
    hintsUsed: session.hintsUsed,
    revealedTokens: session.revealedTokenIds.length,
    durationSeconds: session.durationSeconds,
    recentGuesses: session.guesses.slice(0, RECENT_GUESSES)
      .map(g => ({ word: g.word, hits: g.hits, isTitleHit: g.isTitleHit }))
  };
}

function describeHealth(api: { status: string; antiCheatMasking: boolean; databaseMode: string }) {
  return {
    status: api.status === 'ok'
      ? 'Backend odgovarja; igralna orodja lahko kličejo API.'
      : 'Backend ne poroča stanja "ok"; igralna orodja morda ne bodo delovala.',
    antiCheatMasking: api.antiCheatMasking
      ? 'Backend maskira neodkrite besede (ADR 0003); MCP dodatno zavrne nemaskirane odgovore.'
      : 'Backend NE poroča maskiranja; MCP bo zavrnil odgovore z nemaskiranimi besedami.',
    databaseMode: api.databaseMode === 'safe-local-hybrid'
      ? 'Lokalni pomnilniški način brez zunanje baze: računi in seje izginejo ob ponovnem zagonu backenda.'
      : 'Backend je povezan s PostgreSQL bazo. Za lokalno demonstracijo uporabi način brez baze.',
    identity: 'Resource ne uporablja prijave; igralna orodja pred vsako akcijo preverijo /api/auth/me in vlogo PLAYER.'
  };
}
