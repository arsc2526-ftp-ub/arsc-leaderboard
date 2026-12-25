'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { AccessManagement } from '@/components/admin/AccessManagement';
import { CompetitionProposalsManagement } from '@/components/admin/CompetitionProposalsManagement';
import { CompetitionsManagement } from '@/components/admin/CompetitionsManagement';
import { MembersManagement } from '@/components/admin/MembersManagement';
import { ParticipationManagement } from '@/components/admin/ParticipationManagement';
import { PeriodManagement, useOverview } from '@/components/admin/PeriodManagement';
import { Header } from '@/components/layout/Header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';

const TABS = [
  { value: 'submissions', label: 'Pengajuan', hint: 'Periksa bukti dari anggota, lalu setujui atau tolak.', Content: ParticipationManagement },
  { value: 'proposals', label: 'Usulan', hint: 'Kompetisi yang diusulkan anggota karena belum ada di daftar.', Content: CompetitionProposalsManagement },
  { value: 'members', label: 'Anggota', hint: 'Tambah atau keluarkan anggota, catat prestasi, dan unduh data untuk Rapor.', Content: MembersManagement },
  { value: 'competitions', label: 'Kompetisi', hint: 'Daftar kompetisi yang bisa dipilih anggota beserta poinnya.', Content: CompetitionsManagement },
  { value: 'period', label: 'Periode', hint: 'Pilih sumber data Rapor, arsipkan periode, dan mulai periode baru.', Content: PeriodManagement },
  { value: 'access', label: 'Akses', hint: 'Siapa saja yang bisa membuka panel admin ini.', Content: AccessManagement },
];

export default function AdminPage() {
  const { user, isAdmin, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && (!user || !isAdmin)) router.replace('/auth');
  }, [user, isAdmin, isLoading, router]);

  if (isLoading || !user || !isAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-muted-foreground" role="status">
        <Loader2 className="size-5 animate-spin" aria-hidden /> Memeriksa akses admin
      </div>
    );
  }
  return <AdminPanel />;
}

function AdminPanel() {
  const { data } = useOverview();
  const waiting: Record<string, number | undefined> = { submissions: data?.pending_logs, proposals: data?.pending_proposals };

  return (
    <>
      <Header />
      <main className="container py-8 md:py-10">
        <h1 className="text-3xl font-extrabold tracking-[-0.025em] md:text-4xl">Panel admin</h1>
        <Tabs defaultValue="submissions" className="mt-6">
          <div className="-mx-4 overflow-x-auto border-b px-4">
            <TabsList className="h-auto w-max gap-1 rounded-none bg-transparent p-0">
              {TABS.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="min-h-11 rounded-none border-b-2 border-transparent px-3 font-semibold data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none"
                >
                  {tab.label}
                  {Boolean(waiting[tab.value]) && (
                    <span className="ml-1.5 rounded-full bg-primary px-1.5 py-0.5 text-[0.7rem] leading-none tabular-nums text-primary-foreground">
                      {waiting[tab.value]}<span className="sr-only"> menunggu</span>
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {TABS.map(({ value, label, hint, Content }) => (
            <TabsContent key={value} value={value} className="mt-0 pt-6">
              <h2 className="sr-only">{label}</h2>
              <p className="mb-6 text-sm text-muted-foreground">{hint}</p>
              <Content />
            </TabsContent>
          ))}
        </Tabs>
      </main>
    </>
  );
}
