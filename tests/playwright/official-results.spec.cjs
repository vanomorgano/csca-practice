'use strict';

const { test, expect } = require('@playwright/test');

test('сохраняет и редактирует результат реального CSCA отдельно от пробников', async ({ page }) => {
  await page.goto('./');
  await page.locator('[data-tab="profile"]').click();
  await page.getByRole('button', { name: 'Добавить результат', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Месяц').selectOption('12');
  await dialog.getByLabel('Год').fill('2026');
  await dialog.getByLabel('Балл').fill('101');
  await dialog.getByRole('button', { name: 'Сохранить результат' }).click();
  await expect(dialog.getByRole('status')).toContainText('от 0 до 100');
  await dialog.getByLabel('Балл').fill('87,5');
  await dialog.getByRole('button', { name: 'Сохранить результат' }).click();
  const list = page.locator('#officialResultsList');
  await expect(list).toContainText('87,5 из 100');
  await expect(list).toContainText('Декабрь 2026');
  await expect(page.locator('#historyCount')).toHaveText('0');

  await page.reload();
  await page.locator('[data-tab="profile"]').click();
  await list.getByRole('button', { name: /Изменить результат/ }).click();
  await expect(dialog.getByLabel('Балл')).toHaveValue('87,5');
  await dialog.getByLabel('Заметка').fill('Проверено по сертификату');
  await dialog.getByRole('button', { name: 'Сохранить результат' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list).toContainText('Проверено по сертификату');

  await page.getByRole('button', { name: 'Добавить результат', exact: true }).click();
  await dialog.getByLabel('Месяц').selectOption('12');
  await dialog.getByLabel('Год').fill('2026');
  await dialog.getByLabel('Балл').fill('90');
  await dialog.getByRole('button', { name: 'Сохранить результат' }).click();
  await expect(dialog.getByRole('status')).toContainText('Уже есть результат');
});
