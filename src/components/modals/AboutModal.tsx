'use client';

import Image from 'next/image';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { withBase } from '@/lib/base-path';

export function AboutModal({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <Image src={withBase('/arsc-logo.png')} alt="Logo ARSC" width={56} height={56} className="mb-2 size-14 object-contain" />
          <DialogTitle>ARSC Leaderboard</DialogTitle>
          <DialogDescription>Agritech Research and Study Club</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm leading-6">
          <p>Leaderboard menampilkan prestasi kompetisi anggota ARSC, diurutkan dari total poinnya.</p>
          <p>Nama, unit, dan sebagian prestasi berasal dari Rapor ARSC. Prestasi lain diajukan anggota dan diperiksa admin.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
