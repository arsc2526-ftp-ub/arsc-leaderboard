# Mulai di sini: ARSC Leaderboard

Semua pekerjaan pengurus dilakukan di situs, lewat **Panel admin**. Tidak ada program yang perlu dipasang.

Masuk dengan akun yang sudah diberi akses, lalu klik **Admin** di kanan atas.

| Tab | Gunanya |
| --- | --- |
| **Pengajuan** | Memeriksa bukti prestasi dari anggota, lalu menyetujui atau menolak |
| **Usulan** | Memeriksa kompetisi yang diusulkan anggota |
| **Anggota** | Menambah atau mengeluarkan anggota, mencatat prestasi, dan mengunduh data untuk Rapor |
| **Kompetisi** | Mengatur daftar kompetisi dan poinnya |
| **Periode** | Memilih sumber data Rapor, mengarsipkan periode, dan memulai periode baru |
| **Akses** | Memberi atau mencabut akses admin |

## Hubungan dengan Rapor
**Dari Rapor ke Leaderboard: otomatis.** Anggota dan prestasi diambil langsung dari rilis Rapor yang dipilih di tab Periode. Setiap Rapor diperbarui, peringkat ikut berubah.

**Dari Leaderboard ke Rapor: lewat satu file.**
1. Buka tab Anggota, lalu klik **Unduh untuk Rapor**.
2. Simpan file CSV itu di repo Rapor, folder `MULAI_DI_SINI/data_leaderboard`.
3. Jalankan **2 - Gabungkan nilai dan prestasi** di repo Rapor.

Prestasi yang sama tidak dihitung dua kali. Kalau capaiannya berbeda, yang dipakai adalah poin tertinggi.

## Menambah anggota
Klik **Tambah anggota**, lalu tempel dari Excel dengan urutan kolom nama, unit, jabatan. Satu baris untuk satu orang.

Mengeluarkan anggota hanya menyembunyikannya dari peringkat. Datanya tetap ada dan bisa dikembalikan dari pilihan **Dikeluarkan**.

## Ganti periode
1. Selesaikan dulu semua pengajuan yang menunggu.
2. Buka tab Periode, lalu klik **Arsipkan periode**. Peringkatnya disimpan dan tidak berubah lagi, tetapi tetap bisa dilihat semua orang.
3. Isi tahun dan nama kabinet baru, lalu klik **Mulai periode**.
4. Kalau Rapor periode baru belum ada, kosongkan sumbernya dan tambahkan anggota di tab Anggota.

Kalau salah mengarsipkan, buka lagi dari daftar Arsip di tab yang sama.

## Kalau ada masalah
- **Peringkat tidak bisa dimuat:** klik Coba lagi. Kalau semua halaman ARSC juga bermasalah, cek apakah proyek Supabase sedang berhenti.
- **Anggota tidak bisa mengajukan prestasi:** akunnya belum dihubungkan dengan Rapor. Minta dia klik Hubungkan Rapor dan mengisi kode aksesnya.
- **Nama anggota tidak ada di peringkat:** hanya anggota yang punya prestasi yang tampil. Cek namanya di tab Anggota.
