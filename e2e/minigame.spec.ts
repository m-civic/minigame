import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';

async function guess(page: Page, word: string) {
  const input = page.locator('footer input');
  await input.fill(word);
  const response = page.waitForResponse(r => r.url().endsWith('/api/game/guess') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'UGIBAJ', exact: true }).click();
  expect((await response).ok()).toBe(true);
}

test.beforeEach(async ({ page, request }) => {
  const health = await request.get('http://127.0.0.1:3001/api/health');
  expect(await health.json()).toMatchObject({ databaseMode: 'safe-local-hybrid', antiCheatMasking: true });
  // An API outage must fail E2E, rather than silently exercise the static fallback.
  await page.route('**/puzzles/*.json', route => route.abort());
  const loaded = page.waitForResponse(r => r.url().includes('/api/game/today'));
  await page.goto('/');
  const response = await loaded;
  expect(response.ok()).toBe(true);
  expect((await response.json()).puzzle.puzzleNumber).toBe(2);
  await expect(page.locator('footer input')).toBeEnabled();
});

test('gost ugiba, prepozna dvojnik in po osvežitvi nadaljuje isto sejo (US-01, US-02, US-07)', async ({ page }) => {
  await expect(page.locator('.token-redacted').first()).toBeVisible();
  await guess(page, 'force');
  await expect(page.locator('.stats-chips')).toContainText('POSKUSI: 1');
  await expect(page.locator('.token-revealed').filter({ hasText: /^force$/i }).first()).toBeVisible();
  await expect(page.locator('.hit-cycle-badge')).toContainText('Zadetek 1 od');
  await page.getByRole('button', { name: 'Naslednji zadetek', exact: true }).click();
  await expect(page.locator('.hit-cycle-badge')).toContainText('Zadetek 2 od');
  await page.getByRole('button', { name: 'Prejšnji zadetek', exact: true }).click();
  await expect(page.locator('.hit-cycle-badge')).toContainText('Zadetek 1 od');
  await guess(page, 'force');
  await expect(page.getByRole('status')).toContainText('že');
  await expect(page.locator('.stats-chips')).toContainText('POSKUSI: 1');
  await page.reload();
  await expect(page.locator('.guess-row')).toHaveCount(1);
  await expect(page.locator('.guess-row')).toContainText('FORCE');
  await expect(page.locator('.stats-chips')).toContainText('POSKUSI: 1');
  await expect(page.locator('.token-redacted').first()).toBeVisible();
});

test('zgodovina združuje filter zgrešenih besed, iskanje in razvrščanje (US-17)', async ({ page }) => {
  await guess(page, 'force');
  await guess(page, 'zzzzzz');
  await guess(page, 'qqqqqq');
  await expect(page.getByRole('button', { name: 'VSI 3', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ZADETKI 1', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'BREZ ZADETKOV 2', exact: true }).click();
  await page.getByLabel('Razvrsti poskuse').selectOption('alpha');
  await expect(page.locator('.guess-row .guess-word')).toHaveText(['3QQQQQQ', '2ZZZZZZ']);
  await page.getByPlaceholder('Išči med poskusi...').fill('  ZZZZZZ  ');
  await expect(page.locator('.guess-row')).toHaveCount(1);
  await expect(page.locator('.guess-row')).toContainText('2ZZZZZZ');
  await expect(page.getByRole('button', { name: 'BREZ ZADETKOV 2', exact: true })).toBeVisible();
  await page.getByPlaceholder('Išči med poskusi...').clear();
  await page.getByRole('button', { name: 'VSI 3', exact: true }).click();
  await expect(page.locator('.guess-row')).toHaveCount(3);
});

test('igralec porabi tri osnovne namige in omejitev ostane po osvežitvi (US-03)', async ({ page }) => {
  const hiddenBefore = await page.locator('.token-redacted').count();
  for (const remaining of [3, 2, 1]) {
    await page.getByRole('button', { name: 'NAMIG', exact: true }).last().click();
    const response = page.waitForResponse(r => r.url().endsWith('/api/game/hint'));
    await page.getByRole('button', { name: `UPORABI OSNOVNI NAMIG (${remaining} PREOSTALO)` }).click();
    expect((await response).ok()).toBe(true);
  }
  await expect(page.locator('.token-redacted')).not.toHaveCount(hiddenBefore);
  await page.getByRole('button', { name: 'NAMIG', exact: true }).last().click();
  await expect(page.getByRole('dialog')).toContainText('Porabili ste vse 3 osnovne namige');
  await expect(page.getByRole('button', { name: /UPORABI OSNOVNI NAMIG/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.reload();
  await expect(page.locator('footer input')).toBeEnabled();
  await page.getByRole('button', { name: 'NAMIG', exact: true }).last().click();
  await expect(page.getByRole('button', { name: /UPORABI OSNOVNI NAMIG/ })).toHaveCount(0);
  await expect(page.getByRole('dialog')).toContainText('Porabili ste vse 3 osnovne namige');
});

test('rešitev odpre povzetek, ustavi čas in deli rezultat brez naslova (US-05, US-16)', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const timer = page.locator('.stats-chips > span').filter({ hasText: 'ČAS:' }).locator('strong');
  await expect(timer).not.toHaveText('00:00');
  await guess(page, 'gravity');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('ČESTITKE');
  await expect(dialog).toContainText('Gravity');
  await expect(page.locator('footer input')).toBeDisabled();
  const stopped = await timer.innerText();
  await expect(dialog.locator('.wf-box').filter({ hasText: /ČAS/ })).toContainText(stopped);
  await page.getByRole('button', { name: 'DELI REZULTAT', exact: true }).click();
  await expect(page.getByRole('button', { name: 'REZULTAT SKOPIRAN!' })).toBeVisible();
  const shared = await page.evaluate(() => navigator.clipboard.readText());
  expect(shared).toContain('__RIRS8_VIDEO_FAILURE_DEMO__');
  expect(shared).toContain(`Čas: ${stopped}`);
  expect(shared.toLowerCase()).not.toContain('gravity');
  // Wait across two real clock ticks to verify the timer stays stopped.
  await page.waitForTimeout(2100);
  await expect(timer).toHaveText(stopped);
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await expect(page.locator('.token-redacted')).toHaveCount(0);
});

test('nov igralec se registrira, znova prijavi in odpre arhivsko uganko (US-06, US-08)', async ({ page }) => {
  await page.getByRole('button', { name: 'ARHIV', exact: true }).click();
  await page.getByRole('button', { name: /PRIJAVA 🔒/ }).first().click();
  await page.getByRole('button', { name: 'Registracija', exact: true }).click();
  const username = `e2e_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const email = `${username}@example.test`;
  const password = randomUUID();
  await page.getByPlaceholder('npr. agent_novak').fill(username);
  await page.getByPlaceholder('igralec@redacted.si').fill(email);
  await page.getByPlaceholder('••••••').fill(password);
  await page.getByRole('button', { name: 'USTVARI PROFIL IGRALCA' }).click();
  await expect(page.getByTitle(`Prijavljen kot ${username} (PLAYER)`)).toBeVisible();
  await page.getByRole('button', { name: 'Odjava', exact: true }).click();
  await page.getByRole('button', { name: 'PROFIL', exact: true }).click();
  await page.getByRole('button', { name: 'Prijava', exact: true }).click();
  await page.getByPlaceholder('igralec@redacted.si').fill(email);
  await page.getByPlaceholder('••••••').fill(password);
  await page.getByRole('button', { name: 'PRIJAVI SE V SISTEM' }).click();
  await expect(page.getByTitle(`Prijavljen kot ${username} (PLAYER)`)).toBeVisible();
  await expect(page.locator('footer input')).toBeEnabled();
  await page.getByRole('button', { name: 'ARHIV', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'DALJE', exact: true }).click();
  const archiveRow = page.getByRole('dialog').locator('.wf-box').filter({ hasText: /IZZIV 1\b/ });
  await archiveRow.getByRole('button', { name: /REŠUJ/ }).click();
  await expect(page.locator('header')).toContainText('DAN 1');
  await guess(page, 'force');
  await expect(page.locator('.stats-chips')).toContainText('POSKUSI: 1');
  await page.reload();
  await expect(page.getByTitle(`Prijavljen kot ${username} (PLAYER)`)).toBeVisible();
});
