'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Footer() {
  if (usePathname() === '/auth') return null;

  return (
    <footer className="border-t bg-card">
      <div className="container flex flex-col gap-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-semibold text-foreground">ARSC Leaderboard</span>
          <br />© {new Date().getFullYear()} Agritech Research and Study Club
        </p>
        <Link href="/leaderboard" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline">Lihat peringkat</Link>
      </div>
    </footer>
  );
}
