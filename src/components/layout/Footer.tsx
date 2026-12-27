'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { withBase } from '@/lib/base-path';

const heading = 'mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-primary';
const link = 'inline-flex min-h-11 items-center text-foreground/85 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function Footer() {
  if (usePathname() === '/auth') return null;

  return (
    <footer className="border-t bg-card text-sm">
      <div className="container grid gap-10 py-14 md:grid-cols-[1.45fr_1fr_1fr] md:py-16">
        <div>
          <Image src={withBase('/arsc-logo.png')} alt="" width={185} height={105} className="h-14 w-auto object-contain" />
          <p className="mt-5 max-w-sm leading-relaxed text-muted-foreground">
            Peringkat prestasi anggota Agritech Research and Study Club, Fakultas Teknologi Agroindustri dan Biosistem, Universitas Brawijaya.
          </p>
        </div>
        <div>
          <h2 className={heading}>Leaderboard</h2>
          <Link href="/leaderboard" className={link}>Lihat peringkat</Link>
        </div>
        <div>
          <h2 className={heading}>ARSC</h2>
          <a href="https://arsc-home.vercel.app" className={link}>Situs ARSC</a>
        </div>
      </div>
      <div className="border-t">
        <p className="container py-5 text-xs text-muted-foreground">© {new Date().getFullYear()} ARSC Leaderboard</p>
      </div>
    </footer>
  );
}
