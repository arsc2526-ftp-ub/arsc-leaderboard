'use client';

import Link from 'next/link';
import { m } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { Standings } from '@/components/leaderboard/Standings';
import { ParticipationModal } from '@/components/modals/ParticipationModal';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { accountUsesRapor } from '@/lib/sharedProfile';

const STEPS = [
  { title: 'Hubungkan Rapor', text: 'Masuk dengan akun ARSC, lalu isi kode akses Rapor. Cukup sekali.' },
  { title: 'Ajukan prestasi', text: 'Pilih kompetisinya dan lampirkan link bukti. Kompetisi yang belum ada bisa diusulkan.' },
  { title: 'Tunggu keputusan admin', text: 'Setelah disetujui, poinnya langsung masuk ke peringkat.' },
];

const reveal = (delay: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] as const },
});

export default function HomePage() {
  const { user, isLoading, linkStatus, accountRole, refreshIdentityStatus } = useAuth();
  const isLinked = linkStatus === 'linked_exact' || linkStatus === 'manually_linked';
  const usesRapor = accountUsesRapor(accountRole);

  return (
    <>
      <Header />
      <main>
        <section className="bg-atelier-grid border-b">
          <div className="container py-16 md:py-24 lg:py-28">
            <m.h1 {...reveal(0)} className="max-w-4xl text-5xl font-extrabold leading-[1.02] tracking-[-0.035em] md:text-7xl">
              Prestasi anggota ARSC
            </m.h1>
            <m.p {...reveal(0.07)} className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
              Peringkat kompetisi anggota Agritech Research and Study Club, tersambung langsung dengan Rapor.
            </m.p>
            <m.div {...reveal(0.14)} className="mt-9 flex flex-wrap items-center gap-3">
              {user && !isLoading && usesRapor ? (
                <ParticipationModal user={user} linkStatus={linkStatus} onIdentityLinked={refreshIdentityStatus} />
              ) : !user ? (
                <Button asChild size="lg"><Link href="/auth">Masuk untuk mengajukan prestasi</Link></Button>
              ) : null}
              <Button asChild size="lg" variant="outline"><Link href="/leaderboard">Lihat peringkat</Link></Button>
            </m.div>
            {user && !isLoading && (
              <m.p {...reveal(0.2)} className="mt-6 text-sm text-muted-foreground">
                {!usesRapor
                  ? 'Akun Anda dari Halo PSDM, jadi tidak perlu kode Rapor.'
                  : isLinked
                    ? 'Akun Anda sudah terhubung dengan Rapor.'
                    : 'Siapkan kode akses Rapor. Kode diminta sekali, saat pengajuan pertama.'}
              </m.p>
            )}
          </div>
        </section>

        <section className="container py-14 md:py-20" aria-labelledby="top-title">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 id="top-title" className="text-3xl font-extrabold tracking-[-0.025em] text-primary md:text-5xl">Peringkat teratas</h2>
            <Link href="/leaderboard" className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline">
              Peringkat lengkap <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <Standings limit={8} />
        </section>

        <section className="bg-ocean-950 text-white" aria-labelledby="how-title">
          <div className="container grid gap-10 py-14 md:py-20 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
            <h2 id="how-title" className="text-3xl font-extrabold tracking-[-0.025em] md:text-5xl">Cara mengajukan prestasi</h2>
            <ol className="divide-y divide-white/15 border-y border-white/15">
              {STEPS.map((step, index) => (
                <li key={step.title} className="grid grid-cols-[2.5rem_1fr] gap-4 py-6">
                  <span className="font-display text-2xl font-bold text-ocean-200" aria-hidden>{index + 1}</span>
                  <div>
                    <h3 className="text-lg font-bold">{step.title}</h3>
                    <p className="mt-1.5 leading-relaxed text-white/75">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>
    </>
  );
}
