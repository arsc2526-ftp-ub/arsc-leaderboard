# ARSC Leaderboard

Peringkat prestasi kompetisi anggota Agritech Research and Study Club, terhubung langsung dengan Rapor ARSC.

**Pengurus:** baca [MULAI_DI_SINI/BACA_DULU.md](MULAI_DI_SINI/BACA_DULU.md). Bagian di bawah ini untuk pengembang.

## Isi
- **Peringkat publik** per periode, dengan rincian prestasi, pencarian, dan arsip periode lama.
- **Pengajuan prestasi** oleh anggota yang akunnya sudah dihubungkan dengan Rapor.
- **Panel admin** untuk pengajuan, usulan kompetisi, anggota, poin, periode, dan akses.
- **Sinkronisasi dua arah:** rilis Rapor dibaca langsung dari database, dan prestasi di Leaderboard diunduh sebagai CSV untuk Rapor.

## Teknologi
Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 3, Radix UI, TanStack Query, dan Supabase. Desainnya mengikuti arsc-home.

## Menjalankan
Butuh Node.js 24.

```powershell
npm ci
npm run dev
```

Isi `.env.local` dengan `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, dan untuk server `SUPABASE_SECRET_KEY` serta `RAPOR_ACCESS_CODE_PEPPER`. Jangan pernah meng-commit file ini.

Untuk mencoba tanpa Supabase, jalankan `node tests/e2e/supabase-sim.mjs`, lalu arahkan `NEXT_PUBLIC_SUPABASE_URL` ke `http://127.0.0.1:54331`. Akun contohnya ada di `tests/e2e/accounts.mjs`.

## Memeriksa
| Perintah | Isinya |
| --- | --- |
| `npm run lint` | Pemeriksaan kode |
| `npm run test:ci` | Tes unit, sinkronisasi, dan kontrak dengan Rapor |
| `npm run test:db` | Semua SQL dan aturan aksesnya, di database sementara. Tidak butuh Docker |
| `npm run test:e2e` | Halaman publik dan panel admin di peramban, dengan data sintetis |
| `npm run build` | Build produksi |

## Susunan
```
MULAI_DI_SINI/        panduan pengurus
app/                  halaman
src/components/       tampilan (leaderboard, admin, modals, layout, ui)
src/lib/standings.ts  sambungan ke fungsi database peringkat dan periode
src/lib/actions/      aksi server untuk penghubungan Rapor
contracts/            kesepakatan data dengan Rapor
deployment/remote/    SQL per tahap: preflight, isi, verifikasi, rollback
tests/                unit, database, dan peramban
```

## Aturan database
Database-nya dipakai bersama aplikasi ARSC lain. Jangan menjalankan `supabase db push`. Setiap perubahan memakai SQL per tahap di `deployment/remote`, dicoba di `arsc-test` dulu, lalu dijalankan di produksi setelah disetujui pemilik. Lihat [docs/MAINTAINER_GUIDE.md](docs/MAINTAINER_GUIDE.md).

Tidak ada file `LICENSE`. Tanyakan pemilik sebelum menyebarkan kodenya di luar ARSC.
