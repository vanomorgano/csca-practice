'use strict';

const { test, expect } = require('@playwright/test');

test('переключает тему, восстанавливает её после перезагрузки и работает офлайн', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./');
  const root = page.locator('html');
  const toggle = page.getByRole('button', { name: 'Тёмная тема' });

  await expect(root).toHaveAttribute('data-theme', 'light');
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(root).toHaveCSS('background-color', 'rgb(8, 9, 9)');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#080909');
  await expect(page.locator('#homeProgressBtn')).toHaveCSS('background-color', 'rgb(17, 20, 18)');
  await toggle.blur();
  await page.screenshot({ path: testInfo.outputPath('dark-home.png'), animations: 'disabled' });

  await page.locator('#randomBtn').click();
  await expect(page.locator('#prompt')).not.toBeEmpty();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page.screenshot({ path: testInfo.outputPath('dark-training.png') });
  await page.locator('#backBtn').click();

  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await page.context().setOffline(true);
  try {
    await page.goto('./index.html?offline-theme-check=1');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(root).toHaveCSS('background-color', 'rgb(8, 9, 9)');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await page.context().setOffline(false);
  }

  await toggle.click();
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveCSS('background-color', 'rgb(244, 243, 236)');
  await page.setViewportSize({ width: 320, height: 640 });
  const shellFits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  expect(shellFits).toBe(true);
  await expect(toggle).toBeInViewport();
  expect(errors).toEqual([]);
});
