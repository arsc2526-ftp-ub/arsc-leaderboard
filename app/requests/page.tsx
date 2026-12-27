'use client';

import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { PageHeader } from '@/components/layout/PageHeader';
import { RequestsHistory } from '@/components/requests/RequestsHistory';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';

export default function RequestsPage() {
  const { user, isLoading } = useAuth();

  return (
    <div className="min-h-screen">
      <Header />
      <main>
        <PageHeader title="Pengajuan saya" lead="Keputusan dan balasan admin untuk setiap pengajuan Anda." />
        <div className="container py-10 md:py-14">
        <div className="max-w-4xl">
        {isLoading ? (
          <div className="flex min-h-64 items-center justify-center"><Loader2 className="size-5 animate-spin" /></div>
        ) : user ? (
          <RequestsHistory user={user} />
        ) : (
          <div className="rounded-lg border bg-card p-8 text-center">
            <p className="font-medium">Masuk untuk melihat pengajuan Anda.</p>
            <Button asChild className="mt-4"><Link href="/auth">Masuk</Link></Button>
          </div>
        )}
        </div>
        </div>
      </main>
    </div>
  );
}
