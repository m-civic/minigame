import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, basename } from 'node:path';
import { isAgentConfiguration } from './prepare-analysis.mjs';

const mode = process.argv[2];
if (!['config', 'skills'].includes(mode)) throw new Error('Choose config or skills scan.');

// Explicit repository paths only; never discover the runner's personal configs.
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' })
  .split('\0').filter(file => file && existsSync(file) && isAgentConfiguration(file));
mkdirSync('agent-scan-results', { recursive: true });

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error) throw new Error(`Could not start ${command}.`);
  return result.status ?? 1;
}

if (mode === 'config' && files.length > 0) {
  process.exitCode = run('semgrep', [
    'scan', '--strict', '--error', '--metrics=off',
    '--config', '.semgrep/agent-config.yml', '--config', 'p/javascript',
    '--config', 'p/typescript', '--config', 'p/nodejs',
    '--json', '--output', 'agent-scan-results/config.json', '--', ...files
  ]);
} else if (mode === 'skills') {
  const directories = [...new Set(files.filter(file => basename(file) === 'SKILL.md').map(dirname))];
  let failed = false;
  for (const [index, directory] of directories.entries()) {
    const status = run('skill-scanner', [
      'scan', `./${directory}`, '--fail-on-severity', 'medium', '--format', 'json',
      '--output', `agent-scan-results/skills-${index}.json`
    ]);
    if (status !== 0) failed = true;
  }
  process.exitCode = failed ? 1 : 0;
}
