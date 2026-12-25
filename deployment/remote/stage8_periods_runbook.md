# Stage 8: periode, anggota, dan peringkat dari Rapor

Menambah tabel `leaderboard_periods`, `leaderboard_roster`, `leaderboard_awards`, dan fungsi peringkat. Tidak mengubah tabel Rapor, Halo PSDM, atau Printing. Frontend lama tetap berjalan setelah SQL ini dipasang.

## Urutan
Jalankan di `arsc-test` sampai selesai dulu, baru ulangi di `arsc`. Setiap langkah di `arsc` butuh persetujuan pemilik.

1. `preflight_stage8_periods.sql`: hanya membaca. Semua baris harus PASS.
2. `stage8_periods.sql`: satu transaksi. Kalau gagal, tidak ada yang berubah.
3. `verify_stage8_periods.sql`: hanya membaca. Semua baris harus PASS.
4. Rilis frontend, lalu coba halaman Peringkat dan panel admin.

Pembatalan: rilis dulu frontend lama, lalu `operational_rollback_stage8.sql`. Pencatatan prestasi, arsip, dan anggota tambahan akan hilang, jadi cadangkan database sebelum menjalankannya.

Semua file ini diuji otomatis di database sementara lewat `npm run test:db`.
