'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Loader2, Play, RotateCcw } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/sonner';
import { callRpc, type AdminOverview } from '@/lib/standings';

export const useOverview = () =>
  useQuery({ queryKey: ['admin', 'overview'], queryFn: () => callRpc<AdminOverview>('leaderboard_admin_overview') });

/** Runs an admin function, reports the result, and refreshes everything that may have changed. */
export function useAdminAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ name, args }: { name: string; args: Record<string, unknown>; done: string }) => callRpc(name, args),
    onSuccess: async (_, { done }) => {
      toast.success(done);
      await Promise.all([client.invalidateQueries({ queryKey: ['admin'] }), client.invalidateQueries({ queryKey: ['standings'] })]);
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

const NONE = 'none';
const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

function nextPeriod(codes: string[]) {
  const last = codes.map((code) => Number(code.slice(5))).sort((a, b) => b - a)[0] ?? new Date().getFullYear();
  return `${last}-${last + 1}`;
}

export function PeriodManagement() {
  const { data, error, isPending } = useOverview();
  if (isPending) return <Skeleton className="h-64 w-full" />;
  if (error) return <p role="alert" className="text-sm text-destructive">{error.message}</p>;

  const active = data.periods.find((period) => period.is_active);
  return (
    <div className="space-y-10">
      {active ? <ActivePeriod key={`${active.code}-${active.name}-${active.rapor_release_code}`} overview={data} period={active} /> : <StartPeriod overview={data} />}
      <ArchiveList overview={data} canReopen={!active} />
    </div>
  );
}

function ActivePeriod({ overview, period }: { overview: AdminOverview; period: AdminOverview['periods'][number] }) {
  const action = useAdminAction();
  const [name, setName] = useState(period.name);
  const [release, setRelease] = useState(period.rapor_release_code ?? NONE);
  const newest = overview.releases[0];
  const waiting = overview.pending_logs + overview.pending_proposals;
  const changed = name.trim() !== period.name || release !== (period.rapor_release_code ?? NONE);

  return (
    <section aria-labelledby="active-period">
      <h2 id="active-period" className="text-xl font-bold">Periode {period.code.replace('-', '/')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">Sedang berjalan, {period.members} anggota.</p>

      <form
        className="mt-5 grid max-w-3xl gap-5 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          action.mutate({
            name: 'leaderboard_save_period',
            args: { p_code: period.code, p_name: name, p_rapor_release_code: release === NONE ? null : release },
            done: 'Periode disimpan.',
          });
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="period-name">Nama kabinet</Label>
          <Input id="period-name" className="h-11" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="period-release">Sumber data Rapor</Label>
          <Select value={release} onValueChange={setRelease}>
            <SelectTrigger id="period-release" className="h-11"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Tidak memakai Rapor</SelectItem>
              {overview.releases.map((x) => <SelectItem key={x.code} value={x.code}>{x.title} ({x.members} anggota)</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <p className="text-sm leading-6 text-muted-foreground sm:col-span-2">
          Anggota dan prestasi dari rilis Rapor yang dipilih langsung tampil di peringkat, dan ikut berubah setiap kali Rapor diperbarui.
        </p>
        {newest && newest.code !== release && release !== NONE && (
          <p className="rounded-lg bg-secondary px-4 py-3 text-sm text-secondary-foreground sm:col-span-2">
            Ada rilis Rapor yang lebih baru: <strong>{newest.title}</strong>.{' '}
            <button type="button" className="font-semibold underline underline-offset-4" onClick={() => setRelease(newest.code)}>Pilih rilis ini</button>
          </p>
        )}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" size="lg" disabled={!changed || action.isPending}>
            {action.isPending && <Loader2 className="animate-spin" />} Simpan
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" size="lg" variant="outline"><Archive /> Arsipkan periode</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Arsipkan periode {period.code.replace('-', '/')}?</AlertDialogTitle>
                <AlertDialogDescription>
                  {waiting > 0
                    ? `Masih ada ${waiting} pengajuan yang belum diputuskan. Setujui atau tolak dulu, lalu kembali ke sini.`
                    : 'Peringkat sekarang disimpan apa adanya dan tidak berubah lagi. Anggota belum bisa mengajukan prestasi sampai periode baru dimulai.'}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Batal</AlertDialogCancel>
                {waiting === 0 && (
                  <AlertDialogAction onClick={() => action.mutate({ name: 'leaderboard_archive_period', args: { p_code: period.code }, done: `Periode ${period.code} diarsipkan.` })}>
                    Arsipkan
                  </AlertDialogAction>
                )}
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </form>
    </section>
  );
}

function StartPeriod({ overview }: { overview: AdminOverview }) {
  const action = useAdminAction();
  const [code, setCode] = useState(() => nextPeriod(overview.periods.map((period) => period.code)));
  const [name, setName] = useState('');
  const [closeCompetitions, setCloseCompetitions] = useState(true);

  return (
    <section aria-labelledby="start-period">
      <h2 id="start-period" className="text-xl font-bold">Mulai periode baru</h2>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
        Belum ada periode yang berjalan. Pengunjung melihat arsip terakhir, dan pengajuan prestasi ditutup sampai periode baru dimulai.
      </p>
      <form
        className="mt-5 grid max-w-3xl gap-5 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          action.mutate({
            name: 'leaderboard_start_period',
            args: { p_code: code.trim(), p_name: name, p_close_competitions: closeCompetitions },
            done: `Periode ${code} dimulai.`,
          });
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="new-code">Tahun periode</Label>
          <Input id="new-code" className="h-11" value={code} required pattern="\d{4}-\d{4}" title="Contoh: 2026-2027" onChange={(event) => setCode(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-name">Nama kabinet</Label>
          <Input id="new-name" className="h-11" value={name} maxLength={80} placeholder="Boleh diisi nanti" onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="flex items-start gap-3 sm:col-span-2">
          <Switch id="close-competitions" checked={closeCompetitions} onCheckedChange={setCloseCompetitions} />
          <Label htmlFor="close-competitions" className="font-normal leading-6">
            Tutup semua kompetisi periode lama, supaya tidak dipilih lagi saat mengajukan prestasi
          </Label>
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" size="lg" disabled={action.isPending}>
            {action.isPending ? <Loader2 className="animate-spin" /> : <Play />} Mulai periode
          </Button>
        </div>
      </form>
    </section>
  );
}

function ArchiveList({ overview, canReopen }: { overview: AdminOverview; canReopen: boolean }) {
  const action = useAdminAction();
  const archived = overview.periods.filter((period) => !period.is_active);
  return (
    <section aria-labelledby="archive">
      <h2 id="archive" className="text-xl font-bold">Arsip</h2>
      {archived.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Belum ada periode yang diarsipkan.</p>
      ) : (
        <ul className="mt-3 divide-y border-y">
          {archived.map((period) => (
            <li key={period.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-semibold">{period.name || 'Tanpa nama'} {period.code.replace('-', '/')}</p>
                <p className="text-sm text-muted-foreground">
                  {period.members} anggota{period.archived_at && `, diarsipkan ${dateFormat.format(new Date(period.archived_at))}`}
                </p>
              </div>
              {canReopen && (
                <Button variant="outline" disabled={action.isPending} onClick={() => action.mutate({ name: 'leaderboard_reopen_period', args: { p_code: period.code }, done: `Periode ${period.code} dibuka lagi.` })}>
                  <RotateCcw /> Buka lagi
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!canReopen && archived.length > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">Arsip bisa dibuka lagi hanya saat tidak ada periode yang berjalan.</p>
      )}
    </section>
  );
}
