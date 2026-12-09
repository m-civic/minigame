import { z } from 'zod';

const roleSchema = z.enum(['PLAYER', 'EDITOR', 'ADMIN']);

export const userSchema = z.object({
  id: z.string().min(1),
  email: z.string(),
  username: z.string(),
  role: roleSchema
});

export const loginResponseSchema = z.object({
  token: z.string().min(10),
  user: userSchema
});

export const meResponseSchema = z.object({ user: userSchema });

export const healthResponseSchema = z.object({
  status: z.string(),
  service: z.string(),
  antiCheatMasking: z.boolean(),
  databaseMode: z.enum(['postgresql-prisma', 'safe-local-hybrid'])
});

export const statsResponseSchema = z.object({
  stats: z.object({
    gamesPlayed: z.number().int().nonnegative(),
    gamesWon: z.number().int().nonnegative(),
    currentStreak: z.number().int().nonnegative(),
    maxStreak: z.number().int().nonnegative(),
    totalGuesses: z.number().int().nonnegative(),
    hitGuesses: z.number().int().nonnegative(),
    accuracyPercentage: z.number().min(0).max(100),
    lastPlayedDateUtc: z.string().nullable(),
    guessDistribution: z.record(z.string(), z.number().int().nonnegative())
  }),
  achievements: z.array(z.object({
    code: z.string(),
    title: z.string(),
    description: z.string(),
    unlocked: z.boolean(),
    unlockedAt: z.string().nullable()
  }))
});

export const tokenSchema = z.object({
  id: z.number().int(),
  type: z.enum(['word', 'punct', 'space']),
  text: z.string(),
  canonical: z.string().optional(),
  stem: z.string().optional(),
  length: z.number().int().optional(),
  isStopWord: z.boolean().optional(),
  isTitle: z.boolean().optional(),
  isRevealed: z.boolean()
});

export const puzzleSchema = z.object({
  id: z.string().min(1),
  puzzleNumber: z.number().int(),
  releaseDateUtc: z.string(),
  difficulty: z.string(),
  status: z.string(),
  wikipediaTitle: z.string(),
  wikipediaUrl: z.string(),
  totalTitleWords: z.number().int().nonnegative(),
  stats: z.object({
    totalWords: z.number().int().nonnegative(),
    hiddenWords: z.number().int().nonnegative()
  }),
  titleTokens: z.array(tokenSchema),
  titleTargetWords: z.array(z.string()),
  sections: z.array(z.object({
    heading: z.object({ text: z.string(), tokens: z.array(tokenSchema) }).nullable(),
    paragraphs: z.array(z.object({ tokens: z.array(tokenSchema) }))
  }))
});

export const sessionSchema = z.object({
  id: z.string().min(1),
  puzzleId: z.string().min(1),
  status: z.string(),
  isWon: z.boolean(),
  guessesCount: z.number().int().nonnegative(),
  hitsCount: z.number().int().nonnegative(),
  hintsUsed: z.number().int().nonnegative(),
  durationSeconds: z.number().nonnegative(),
  revealedTokenIds: z.array(z.number().int()),
  guesses: z.array(z.object({
    word: z.string(),
    hits: z.number().int().nonnegative(),
    isTitleHit: z.boolean()
  }))
});

export const todayResponseSchema = z.object({
  puzzle: puzzleSchema,
  session: sessionSchema
});

export const guessResponseSchema = z.object({
  alreadyGuessed: z.boolean(),
  message: z.string().optional(),
  cleanedWord: z.string(),
  hits: z.number().int().nonnegative(),
  isTitleHit: z.boolean(),
  newlyRevealedTokens: z.array(tokenSchema),
  isWon: z.boolean(),
  unlockedAchievements: z.array(z.object({ code: z.string(), title: z.string() })),
  session: sessionSchema,
  fullPuzzle: puzzleSchema.optional()
});

export type ApiUser = z.infer<typeof userSchema>;
export type Puzzle = z.infer<typeof puzzleSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type Token = z.infer<typeof tokenSchema>;
