import type { Metadata } from 'next';
import { Header } from '@/components/layout/Header';
import { Standings } from '@/components/leaderboard/Standings';

export const metadata: Metadata = { title: 'Peringkat Anggota | ARSC Leaderboard' };

export default function LeaderboardPage() {
  return (
    <>
      <Header />
      <main>
        <header className="bg-atelier-grid border-b">
          <div className="container py-12 md:py-16">
            <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] md:text-6xl">Peringkat anggota</h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
              Diurutkan dari total poin prestasi kompetisi. Buka satu nama untuk melihat rincian prestasinya.
            </p>
          </div>
        </header>
        <div className="container py-10 md:py-14">
          <Standings />
        </div>
      </main>
    </>
  );
}
