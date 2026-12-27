import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';

export function isAgentConfiguration(file) {
  return /(^|\/)(AGENTS\.md|CLAUDE\.md|SKILL\.md|\.mcp\.json)$/.test(file)
    || /^(\.claude\/|\.agents\/|\.github\/(mcp\.json|copilot-instructions\.md|agents\/|skills\/|instructions\/))/.test(file)
    || /^mcp-server\/(src\/|package(?:-lock)?\.json|tsconfig.*\.json)/.test(file)
    || ['.semgrep/agent-config.yml', 'scripts/scan-agent.mjs', 'scripts/prepare-analysis.mjs'].includes(file);
}

export function prepareAnalysis(base, head) {
  if (!/^[a-f0-9]{40}$/.test(base) || !/^[a-f0-9]{40}$/.test(head)) {
    throw new Error('Analysis requires full base and head commit SHAs.');
  }
  const changed = execFileSync('git', ['diff', '--name-only', '-z', base, head], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const config = JSON.parse(readFileSync('.jscpd.json', 'utf8'));
  // Escape literal filenames before passing them to JSCPD's glob matcher.
  const literalGlob = file => file.replace(/([*?{}[\]()!+@])/g, '[$1]');
  config.ignore.push(...tracked.filter(file => !changed.includes(file)).map(literalGlob));
  writeFileSync('.jscpd.changed.json', `${JSON.stringify(config, null, 2)}\n`);
  const codeFiles = changed.filter(file => /\.(?:[cm]?js|tsx?)$/.test(file));
  const includes = (codeFiles.length ? codeFiles : ['__no_changed_code__']).map(file => `        - ${JSON.stringify(file)}`).join('\n');
  const rules = readFileSync('.semgrep/ai-shortcuts.yml', 'utf8')
    .replaceAll('    languages:', `    paths:\n      include:\n${includes}\n    languages:`);
  writeFileSync('.semgrep/ai-shortcuts.changed.yml', rules);
  return { agents: changed.some(isAgentConfiguration), changed };
}

if (process.argv[1]?.endsWith('/prepare-analysis.mjs')) {
  const result = prepareAnalysis(process.env.PR_BASE_SHA, process.env.PR_HEAD_SHA);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `agents=${result.agents}\n`);
  console.log(`Changed files: ${result.changed.length}; agent configuration changed: ${result.agents}`);
}
