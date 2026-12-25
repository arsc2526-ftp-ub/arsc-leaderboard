import { expect, test, type Page } from '@playwright/test';

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

test.describe('visitor', () => {
  for (const width of [375, 768, 1280]) {
    test(`home shows the top members and how to submit at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1, name: 'Prestasi anggota ARSC' })).toBeVisible();
      await expect(page.getByRole('list', { name: 'Tiga teratas' }).getByRole('listitem').first()).toContainText('poin');
      await expect(page.getByRole('heading', { name: 'Cara mengajukan prestasi' })).toBeVisible();
      await noOverflow(page);
    });
  }

  test('standings can be searched, filtered, and opened', async ({ page }) => {
    await page.goto('/leaderboard');
    await expect(page.getByText('Cakra Prakasa 2025/2026')).toBeVisible();
    await page.getByRole('searchbox', { name: 'Cari nama anggota' }).fill('pratama citra');
    const rows = page.getByRole('list', { name: 'Peringkat', exact: true }).getByRole('group');
    await expect(rows).toHaveCount(1);
    await rows.first().locator('summary').click();
    await expect(rows.first()).toContainText('Lomba Karya Tulis Sintetis 1');
    await page.getByRole('searchbox').fill('tidak ada orang ini');
    await expect(page.getByText('Tidak ada anggota yang cocok.')).toBeVisible();
    await page.getByRole('button', { name: 'Tampilkan semua' }).click();
    await page.getByRole('combobox', { name: 'Biro atau bidang' }).click();
    await page.getByRole('option', { name: 'RISTEK' }).click();
    await expect(rows.first()).toContainText('RISTEK');
    await expect(page.getByRole('main')).not.toContainText('PSDM');
  });

  test('a failed request offers another try', async ({ page }) => {
    await page.route('**/rpc/get_leaderboard_standings', (route) => route.abort());
    await page.goto('/leaderboard');
    await expect(page.getByText('Peringkat belum bisa dimuat.')).toBeVisible({ timeout: 20_000 });
    await page.unroute('**/rpc/get_leaderboard_standings');
    await page.getByRole('button', { name: 'Coba lagi' }).click();
    await expect(page.getByRole('list', { name: 'Tiga teratas' })).toBeVisible();
  });

  test('the mobile menu leads to the standings', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Buka menu' }).click();
    await page.getByRole('link', { name: 'Peringkat anggota' }).click();
    await expect(page).toHaveURL(/\/leaderboard$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Peringkat anggota' })).toBeVisible();
    await noOverflow(page);
  });

  test('sign-in stays short on a phone and account creation asks for no identity', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/auth');
    await page.waitForLoadState('networkidle');
    const box = await page.getByRole('button', { name: 'Masuk' }).boundingBox();
    expect((box?.y ?? 1000) + (box?.height ?? 0)).toBeLessThanOrEqual(844);
    await page.getByRole('tab', { name: 'Buat akun' }).click();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel(/nama lengkap/i)).toHaveCount(0);
  });

  test('request history and the admin panel need an account', async ({ page }) => {
    await page.goto('/requests');
    await expect(page.getByRole('main').getByRole('link', { name: 'Masuk' })).toBeVisible();
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/auth$/);
  });
});
