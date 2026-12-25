'use client';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const STEPS = [
  ['Hubungkan Rapor', 'Buka Profil anggota dan masukkan kode akses Rapor. Nama dan unit Anda diambil dari sana.'],
  ['Ajukan prestasi', 'Pilih kompetisinya, lalu lampirkan link bukti seperti sertifikat atau pengumuman. Kalau kompetisinya belum ada, buka tab Usulkan baru.'],
  ['Pantau pengajuan', 'Menu Pengajuan saya menampilkan keputusan dan catatan admin. Anda bisa membalas di sana.'],
  ['Masuk ke peringkat', 'Poin dihitung setelah pengajuan disetujui. Prestasi yang sudah tercatat di Rapor tidak perlu diajukan lagi.'],
];

export function HelpModal({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cara memakai Leaderboard</DialogTitle>
          <DialogDescription>Empat langkah, dari menghubungkan Rapor sampai masuk peringkat.</DialogDescription>
        </DialogHeader>
        <ol className="divide-y border-y">
          {STEPS.map(([title, text], index) => (
            <li key={title} className="grid grid-cols-[2rem_1fr] gap-3 py-4">
              <span className="font-display text-xl font-bold text-primary" aria-hidden>{index + 1}</span>
              <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}
