import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, test, vi } from 'vitest';
import { isAgentConfiguration } from './prepare-analysis.mjs';

// Execute the actual inline workflow script against a synthetic GitHub API.
const workflow = readFileSync('.github/workflows/pr-results.yml', 'utf8');
const script = workflow.split('          script: |\n')[1].split('\n').map(line => line.slice(12)).join('\n');

function fixture({ fork = false, stale = false, failed = false } = {}) {
  const sha = 'a'.repeat(40);
  const pr = { number: 8, head: { sha: stale ? 'b'.repeat(40) : sha }, base: { ref: 'main', repo: { full_name: 'example/minigame' } } };
  const rest = {
    actions: { listJobsForWorkflowRun: vi.fn(), listWorkflowRunArtifacts: vi.fn() },
    pulls: { list: vi.fn(), get: vi.fn(async () => ({ data: pr })) },
    issues: { listComments: vi.fn(), updateComment: vi.fn(), createComment: vi.fn() }
  };
  const github = {
    rest,
    paginate: vi.fn(async (endpoint: unknown) => {
      if (endpoint === rest.actions.listJobsForWorkflowRun) return [
        { name: 'e2e', conclusion: failed ? 'failure' : 'success' },
        { name: 'agent-scan', conclusion: 'success' }
      ];
      if (endpoint === rest.actions.listWorkflowRunArtifacts) return [
        { id: 21, name: `e2e-results-${failed ? 4 : 5}-passed-${failed ? 1 : 0}-failed-0-skipped`, expired: false },
        ...(failed ? [{ id: 22, name: 'e2e-failure-videos', expired: false }] : [])
      ];
      if (endpoint === rest.pulls.list) return [pr];
      if (endpoint === rest.issues.listComments) return [];
      throw new Error('Unexpected API request');
    })
  };
  const context = {
    repo: { owner: 'example', repo: 'minigame' },
    payload: { workflow_run: {
      id: 12, repository: { full_name: 'example/minigame' }, head_sha: sha,
      html_url: 'https://github.com/example/minigame/actions/runs/12', pull_requests: fork ? [] : [pr]
    } }
  };
  return { github, context };
}

test.each([false, true])('PR report includes counts and failure video links (failed=%s)', async failed => {
  const { github, context } = fixture({ failed });
  await runInNewContext(`(async () => {\n${script}\n})()`, { github, context });
  const comment = github.rest.issues.createComment.mock.calls[0][0];
  expect(comment.issue_number).toBe(8);
  expect(comment.body).toContain(failed ? '4 uspešnih, 1 neuspešnih' : '5 uspešnih, 0 neuspešnih');
  expect(comment.body.includes('/artifacts/22')).toBe(failed);
  expect(comment.body).toContain(`| e2e | ${failed ? 'failure' : 'success'} |`);
});

test('PR report resolves fork PRs through the current open PR head', async () => {
  const { github, context } = fixture({ fork: true });
  await runInNewContext(`(async () => {\n${script}\n})()`, { github, context });
  expect(github.paginate).toHaveBeenCalledWith(github.rest.pulls.list, expect.objectContaining({ state: 'open', base: 'main' }));
  expect(github.rest.issues.createComment).toHaveBeenCalledOnce();
});

test('PR report does not publish an outdated run against a newer PR head', async () => {
  const { github, context } = fixture({ stale: true });
  await runInNewContext(`(async () => {\n${script}\n})()`, { github, context });
  expect(github.rest.issues.createComment).not.toHaveBeenCalled();
  expect(github.rest.issues.updateComment).not.toHaveBeenCalled();
});

test('application and documentation changes do not request an agent scan', () => {
  expect(['src/App.tsx', 'backend/src/routes/game.routes.ts', 'README.md', 'e2e/minigame.spec.ts'].some(isAgentConfiguration)).toBe(false);
});

test.each(['.mcp.json', '.claude/settings.json', '.claude/skills/example/SKILL.md', '.github/mcp.json', 'mcp-server/src/server.ts'])('agent scan recognizes %s', file => {
  expect(isAgentConfiguration(file)).toBe(true);
});
