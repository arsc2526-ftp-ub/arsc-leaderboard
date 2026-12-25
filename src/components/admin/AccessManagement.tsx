'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdminAction } from '@/components/admin/PeriodManagement';
import { callRpc, type AdminAccount } from '@/lib/standings';

export function AccessManagement() {
  const { data, error } = useQuery({
    queryKey: ['admin', 'accounts'],
    queryFn: () => callRpc<AdminAccount[]>('leaderboard_admin_accounts'),
  });
  const action = useAdminAction();
  const [search, setSearch] = useState('');
  if (error) return <p role="alert" className="text-sm text-destructive">{error.message}</p>;
  if (!data) return <Skeleton className="h-64 w-full" />;

  const text = search.trim().toLowerCase();
  const accounts = data.filter((x) => `${x.name} ${x.email}`.toLowerCase().includes(text));

  return (
    <div>
      <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
        Admin baru harus sudah punya akun ARSC. Akses di sini hanya untuk panel admin Leaderboard, tidak termasuk Halo PSDM dan Printing.
      </p>
      <div className="relative mt-5 sm:w-80">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" className="h-11 pl-9" placeholder="Cari nama atau email" aria-label="Cari akun" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      <ul className="mt-5 divide-y border-y">
        {accounts.length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">Tidak ada akun yang cocok.</li>}
        {accounts.map((account) => (
          <li key={account.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-semibold">{account.name}{account.is_me && <span className="font-normal text-muted-foreground"> (Anda)</span>}</p>
              <p className="break-all text-sm text-muted-foreground">
                {account.email} · {account.is_admin ? 'Admin' : account.is_linked ? 'Anggota' : 'Belum terhubung dengan Rapor'}
              </p>
            </div>
            {!account.is_me && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline">{account.is_admin ? 'Cabut akses admin' : 'Jadikan admin'}</Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{account.is_admin ? `Cabut akses admin ${account.name}?` : `Jadikan ${account.name} admin?`}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {account.is_admin
                        ? 'Akunnya tetap ada, tetapi tidak bisa membuka panel admin lagi.'
                        : `${account.email} bisa mengubah periode, anggota, kompetisi, dan memutuskan pengajuan.`}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Batal</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => action.mutate({
                        name: 'leaderboard_set_admin',
                        args: { p_user_id: account.user_id, p_is_admin: !account.is_admin },
                        done: account.is_admin ? `Akses admin ${account.name} dicabut.` : `${account.name} sekarang admin.`,
                      })}
                    >
                      {account.is_admin ? 'Cabut akses' : 'Jadikan admin'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
