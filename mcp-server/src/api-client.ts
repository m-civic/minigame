import type { z } from 'zod';
import type { Config } from './config.js';

/** Napaka s sporočilom, ki je varno za vrnitev MCP klientu (brez žetonov in gesel). */
export class SafeError extends Error {}

export class ApiError extends SafeError {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface RequestOptions<T> {
  method?: 'GET' | 'POST';
  token?: string;
  body?: unknown;
  schema: z.ZodType<T>;
}

/**
 * Tanek HTTP klient za obstoječi lokalni backend. Preusmeritve so zavrnjene,
 * da se žeton ne more prenesti na drug izvor; vsak odgovor preveri shema.
 */
export class ApiClient {
  readonly #config: Config;

  constructor(config: Config) {
    this.#config = config;
  }

  get baseUrl(): string {
    return this.#config.apiBaseUrl.origin;
  }

  async request<T>(path: string, options: RequestOptions<T>): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';

    let response: Response;
    try {
      response = await fetch(new URL(path, this.#config.apiBaseUrl), {
        method: options.method ?? 'GET',
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        redirect: 'error',
        signal: AbortSignal.timeout(this.#config.timeoutMs)
      });
    } catch (err) {
      const timeout = err instanceof Error && err.name === 'TimeoutError';
      throw new ApiError(0, timeout
        ? `Lokalni API na ${this.baseUrl} se ni odzval pravočasno.`
        : `Lokalni API na ${this.baseUrl} ni dosegljiv. Preveri, ali backend teče.`);
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new ApiError(response.status, `API je vrnil odgovor, ki ni JSON (HTTP ${response.status}).`);
    }

    if (!response.ok) {
      throw new ApiError(response.status, describeHttpError(response.status, payload));
    }

    const parsed = options.schema.safeParse(payload);
    if (!parsed.success) {
      throw new ApiError(response.status, `Odgovor API-ja za ${path.split('?')[0]} ne ustreza pričakovani obliki.`);
    }
    return parsed.data;
  }
}

function describeHttpError(status: number, payload: unknown): string {
  const raw = typeof payload === 'object' && payload !== null && 'error' in payload
    ? (payload as { error: unknown }).error
    : undefined;
  // Sporočila backenda so namenjena uporabniku; omejimo dolžino in prelome vrstic.
  const detail = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').slice(0, 200) : '';
  return `API je zavrnil zahtevek (HTTP ${status})${detail ? `: ${detail}` : '.'}`;
}
