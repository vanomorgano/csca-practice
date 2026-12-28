const { test, expect } = require('@playwright/test');

test('reference formulas show stacked fractions', async ({ page }) => {
  await page.goto('./');
  await page.locator('[data-tab="reference"]').click();
  const vertex = page.locator('#referenceList article').filter({ hasText: 'Вершина параболы' });
  const fraction = vertex.locator('.reference-formula mfrac');
  await expect(fraction).toBeVisible();
  await expect(fraction.locator(':scope > :first-child')).toHaveText('−b');
  await expect(fraction.locator(':scope > :last-child')).toHaveText('2a');
  const unmatched = await page.locator('#referenceList .reference-formula').evaluateAll(nodes =>
    nodes.map(node => node.textContent).filter(text => text.includes('/')));
  expect(unmatched).toEqual([]);
});
