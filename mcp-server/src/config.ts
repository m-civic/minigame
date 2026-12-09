import { z } from 'zod';

export const DEFAULT_API_URL = 'http://127.0.0.1:3001';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export interface Config {
  apiBaseUrl: URL;
  email: string;
  password: string;
  timeoutMs: number;
}

export class ConfigError extends Error {}

const apiUrlSchema = z.string().trim().transform((value, ctx) => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    ctx.addIssue({ code: 'custom', message: 'mora biti veljaven URL' });
    return z.NEVER;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    ctx.addIssue({ code: 'custom', message: 'mora uporabljati http ali https' });
  }
  if (!LOCAL_HOSTS.has(url.hostname)) {
    ctx.addIssue({ code: 'custom', message: 'mora kazati na lokalni API (localhost, 127.0.0.1 ali [::1])' });
  }
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    ctx.addIssue({ code: 'custom', message: 'ne sme vsebovati poverilnic, poti, poizvedbe ali fragmenta' });
  }
  return url;
});

const envSchema = z.object({
  MINIGAME_API_URL: apiUrlSchema.prefault(DEFAULT_API_URL),
  MINIGAME_EMAIL: z.string().trim().toLowerCase().pipe(z.email({ message: 'mora biti veljaven e-poštni naslov' })),
  MINIGAME_PASSWORD: z.string({ message: 'je obvezna' }).min(6, 'mora imeti najmanj 6 znakov').max(256, 'je predolga'),
  MINIGAME_HTTP_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(5000)
});

/**
 * Prebere in preveri okolje. Napaka navede samo imena spremenljivk, nikoli njihovih vrednosti.
 */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const input = Object.fromEntries(
    Object.keys(envSchema.shape)
      .map(key => [key, env[key] === '' ? undefined : env[key]])
      .filter(([, value]) => value !== undefined)
  );
  const parsed = envSchema.safeParse(input);
  if (!parsed.success) {
    const problems = parsed.error.issues.map(issue => {
      const key = String(issue.path[0] ?? 'okolje');
      const message = issue.code === 'invalid_type' ? 'je obvezna' : issue.message;
      return `${key} ${message}`;
    });
    throw new ConfigError(`Neveljavna konfiguracija: ${[...new Set(problems)].join('; ')}.`);
  }
  return {
    apiBaseUrl: parsed.data.MINIGAME_API_URL,
    email: parsed.data.MINIGAME_EMAIL,
    password: parsed.data.MINIGAME_PASSWORD,
    timeoutMs: parsed.data.MINIGAME_HTTP_TIMEOUT_MS
  };
}
