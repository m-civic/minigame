import { readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = realpathSync(fileURLToPath(new URL('../../', import.meta.url)));

function feedback(message) {
  console.log(JSON.stringify({ decision: 'block', reason: message }));
}

try {
  const event = JSON.parse(readFileSync(0, 'utf8'));
  if (event.hook_event_name !== 'PostToolUse' || !['Edit', 'Write', 'MultiEdit'].includes(event.tool_name)) {
    throw new Error('Neveljaven dogodek za lint.');
  }
  const inputPath = event.tool_input?.file_path;
  if (typeof inputPath !== 'string') throw new Error('Manjka file_path.');
  const file = realpathSync(resolve(event.cwd, inputPath));
  const local = relative(root, file);
  if (isAbsolute(local) || local === '..' || local.startsWith(`..${sep}`)) process.exit(0);
  const normalized = local.split(sep).join('/');
  const source = /^(src|backend\/src|scripts|prisma|\.claude\/hooks|mcp-server\/(?:src|test))\/.+\.(?:[cm]?[jt]s|[jt]sx)$/.test(normalized);
  if (!source && !['vite.config.ts', 'vitest.config.ts'].includes(normalized)) process.exit(0);

  const result = spawnSync(resolve(root, 'node_modules/.bin/oxlint'), [
    '--config', resolve(root, '.oxlintrc.json'), '--deny-warnings', '--', file
  ], { cwd: root, encoding: 'utf8', timeout: 20000, maxBuffer: 1024 * 1024 });
  const output = `${result.stdout || ''}${result.stderr || ''}`.trim();
  if (result.error || result.status !== 0) {
    feedback(`Oxlint ni uspel za ${normalized}:\n${output || result.error?.message || 'Prekinjen proces.'}`);
  } else {
    console.log(JSON.stringify({ hookSpecificOutput: {
      hookEventName: 'PostToolUse', additionalContext: `Oxlint uspešen: ${normalized}`
    } }));
  }
} catch {
  feedback('Hook ni mogel preveriti datoteke. Preveri vhod in izvedi npm run lint.');
}
