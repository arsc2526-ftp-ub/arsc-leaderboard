import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { ADMIN, MEMBER } from './accounts.mjs';

// Runs last (file name) and in order: every step changes the shared simulation.
test.describe.configure({ mode: 'serial' });

async function signIn(page: Page, account: { email: string; password: string }) {
  await page.goto('/auth');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Kata sandi').fill(account.password);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page).toHaveURL(/\/$/);
}

async function openTab(page: Page, name: string) {
  await page.goto('/admin');
  await page.getByRole('tab', { name }).click();
}

const members = (page: Page) => page.getByRole('main').getByRole('group');

test('a member cannot open the admin panel', async ({ page }) => {
  await signIn(page, MEMBER);
  await expect(page.getByRole('button', { name: 'Ajukan prestasi' })).toBeVisible();
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Panel admin' })).toHaveCount(0);
});

test.describe('admin', () => {
  test.beforeEach(({ page }) => signIn(page, ADMIN));

  test('every tab opens, also on a phone', async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/admin');
    for (const name of ['Pengajuan', 'Usulan', 'Anggota', 'Kompetisi', 'Periode', 'Akses']) {
      await page.getByRole('tab', { name }).click();
      await expect(page.getByRole('tabpanel')).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), name).toBeLessThanOrEqual(1);
    }
    expect(problems).toEqual([]);
  });

  test('switching to a newer Rapor release changes the standings', async ({ page }) => {
    await page.goto('/leaderboard');
    await expect(page.getByText(/dari 14 anggota/)).toBeVisible();
    await openTab(page, 'Periode');
    await expect(page.getByText(/Ada rilis Rapor yang lebih baru/)).toBeVisible();
    await page.getByRole('button', { name: 'Pilih rilis ini' }).click();
    await page.getByRole('button', { name: 'Simpan' }).click();
    await expect(page.getByText('Periode disimpan.')).toBeVisible();
    await page.goto('/leaderboard');
    await expect(page.getByText(/dari 24 anggota/)).toBeVisible();
  });

  test('members are pasted from Excel, get an achievement, and are taken out', async ({ page }) => {
    await openTab(page, 'Anggota');
    await page.getByRole('button', { name: 'Tambah anggota' }).click();
    await page.getByLabel('Daftar anggota').fill('Nama\tUnit\tJabatan\nZahra Contoh\tPSDM\tStaf Ahli\nYoga Contoh\tRISTEK');
    await page.getByRole('button', { name: 'Simpan 2 anggota' }).click();
    await expect(page.getByText('2 anggota disimpan.')).toBeVisible();

    await page.getByRole('searchbox', { name: 'Cari anggota' }).fill('zahra');
    await members(page).first().locator('summary').click();
    await page.getByRole('button', { name: 'Catat prestasi' }).click();
    await page.getByLabel('Nama kompetisi').fill('Lomba Esai Sintetis');
    await page.getByRole('combobox', { name: 'Capaian' }).click();
    await page.getByRole('option', { name: 'Juara 1' }).click();
    await page.getByRole('button', { name: 'Simpan', exact: true }).click();
    await expect(page.getByText('Prestasi dicatat.')).toBeVisible();
    await expect(members(page).first()).toContainText('110 poin');

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Unduh untuk Rapor' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('prestasi-leaderboard-2025-2026.csv');
    expect(readFileSync(await file.path(), 'utf8')).toBe('\uFEFFnama,unit,kompetisi,capaian,tanggal,bukti\r\nZahra Contoh,PSDM,Lomba Esai Sintetis,Juara 1,,');

    await page.getByRole('searchbox', { name: 'Cari anggota' }).fill('yoga');
    await members(page).first().locator('summary').click();
    await page.getByRole('button', { name: 'Keluarkan' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Keluarkan' }).click();
    await expect(page.getByText('Tidak ada anggota yang cocok.')).toBeVisible();
  });

  test('admin access is given to an existing account and taken back', async ({ page }) => {
    await openTab(page, 'Akses');
    const row = page.getByRole('listitem').filter({ hasText: MEMBER.email });
    await row.getByRole('button', { name: 'Jadikan admin' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Jadikan admin' }).click();
    await row.getByRole('button', { name: 'Cabut akses admin' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cabut akses' }).click();
    await expect(row.getByRole('button', { name: 'Jadikan admin' })).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: ADMIN.email }).getByRole('button')).toHaveCount(0);
  });

  test('a period is archived, a new one starts, and the archive stays readable', async ({ page }) => {
    await openTab(page, 'Periode');
    await page.getByRole('button', { name: 'Arsipkan periode' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Arsipkan' }).click();
    await expect(page.getByRole('heading', { name: 'Mulai periode baru' })).toBeVisible();

    await page.goto('/leaderboard');
    await expect(page.getByText('Peringkat periode ini sudah final dan tidak berubah lagi.')).toBeVisible();
    await expect(page.getByText(/dari 25 anggota/)).toBeVisible();

    await openTab(page, 'Periode');
    await expect(page.getByLabel('Tahun periode')).toHaveValue('2026-2027');
    await page.getByLabel('Nama kabinet').fill('Kabinet Contoh');
    await page.getByRole('button', { name: 'Mulai periode' }).click();
    await expect(page.getByRole('heading', { name: 'Periode 2026/2027' })).toBeVisible();

    await page.goto('/leaderboard');
    await expect(page.getByText('Kabinet Contoh 2026/2027')).toBeVisible();
    await expect(page.getByText('Belum ada prestasi yang tercatat.')).toBeVisible();
    await page.getByRole('combobox', { name: 'Periode' }).click();
    await page.getByRole('option', { name: '2025/2026' }).click();
    await expect(page.getByText(/dari 25 anggota/)).toBeVisible();
  });
});
