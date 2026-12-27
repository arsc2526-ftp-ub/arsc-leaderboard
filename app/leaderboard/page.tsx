import type { Metadata } from 'next';
import { Header } from '@/components/layout/Header';
import { PageHeader } from '@/components/layout/PageHeader';
import { Standings } from '@/components/leaderboard/Standings';

export const metadata: Metadata = { title: 'Peringkat Anggota | ARSC Leaderboard' };

export default function LeaderboardPage() {
  return (
    <>
      <Header />
      <main>
        <PageHeader title="Peringkat anggota" lead="Diurutkan dari total poin prestasi kompetisi. Buka satu nama untuk melihat rincian prestasinya." />
        <div className="container py-10 md:py-14">
          <Standings />
        </div>
      </main>
    </>
  );
}
