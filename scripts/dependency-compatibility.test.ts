import { mkdtemp, writeFile, rm, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfigFromFile } from '@prisma/config';
import { afterEach, expect, test } from 'vitest';

const directories: string[] = [];
afterEach(async () => {
  for (const directory of directories.splice(0)) await rm(directory, { recursive: true, force: true });
});

async function configFixture(source: string) {
  const directory = await mkdtemp(join(tmpdir(), 'minigame-prisma-config-'));
  directories.push(directory);
  await writeFile(join(directory, 'prisma.config.ts'), source);
  return realpath(directory);
}

test('Prisma 6 loads nested config through the patched deepmerge and Effect dependencies', async () => {
  const directory = await configFixture(`export default {
    schema: 'prisma/schema.prisma',
    migrations: { path: 'prisma/migrations', seed: 'node seed.js' }
  };`);
  const result = await loadConfigFromFile({ configRoot: directory });
  expect(result.error).toBeUndefined();
  expect(result.config).toMatchObject({
    schema: join(directory, 'prisma/schema.prisma'),
    migrations: { path: join(directory, 'prisma/migrations'), seed: 'node seed.js' }
  });
});

test('Prisma config validation still rejects an invalid schema path type', async () => {
  const directory = await configFixture('export default { schema: 42 };');
  const result = await loadConfigFromFile({ configRoot: directory });
  expect(result.error).toBeDefined();
  expect(result.config).toBeUndefined();
});
