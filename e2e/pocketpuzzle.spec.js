import {test, expect} from '@playwright/test';

test('PocketPuzzle pages explain the game, fit mobile and keep admin reports private', async ({page}, info) => {
  await page.goto('/games/pocketpuzzle/');
  await expect(page.getByRole('heading', {name: /A little puzzle/})).toBeVisible();
  await expect(page.getByRole('link', {name: 'Download signed APK'})).toHaveAttribute('href', '/downloads/pocketpuzzle/PocketPuzzle-1.0.0.apk');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.screenshot({path: info.outputPath('pocketpuzzle.png'), fullPage: true});
  await page.getByRole('link', {name: 'Help & About'}).click();
  await expect(page.getByRole('heading', {name: 'Parcel Sort'})).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Block Exit'})).toBeVisible();
  await expect(page.locator('svg')).toHaveCount(2);
  await page.getByRole('link', {name: 'Privacy', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'PocketPuzzle Privacy Policy'})).toBeVisible();
  await expect(page.locator('body')).toContainText('win.boombatsa.pocketpuzzle');
  expect(await page.locator('a[href*="private-admin"], a[href*="playtest-review"]').count()).toBe(0);
});
