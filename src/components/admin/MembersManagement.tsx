'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Download, ExternalLink, Loader2, Plus, Search, Trash2, Undo2, UserMinus } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAdminAction, useOverview } from '@/components/admin/PeriodManagement';
import { callRpc, parseMembers, RAPOR_SCALE, raporCsv, SOURCE_LABELS, type AdminMember } from '@/lib/standings';
import { cn } from '@/lib/utils';

const points = (member: AdminMember) => member.entries.reduce((sum, entry) => sum + entry.points, 0);

function origin(member: AdminMember) {
  if (member.in_rapor) return 'Rapor';
  return member.is_added ? 'Ditambahkan admin' : 'Akun Leaderboard';
}

function saveFile(name: string, text: string) {
  // The mark at the start makes Excel read the names as UTF-8.
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function MembersManagement() {
  const overview = useOverview();
  const period = overview.data?.periods.find((x) => x.is_active)?.code;
  const members = useQuery({
    queryKey: ['admin', 'members', period],
    queryFn: () => callRpc<AdminMember[]>('leaderboard_admin_members', { p_period: period }),
    enabled: Boolean(period),
  });
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<'all' | 'achieved' | 'hidden'>('all');

  const filtered = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return (members.data ?? []).filter((x) => {
      if (show === 'hidden' ? !x.is_hidden : x.is_hidden) return false;
      if (show === 'achieved' && x.entries.length === 0) return false;
      const text = `${x.full_name} ${x.unit} ${x.position}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [members.data, search, show]);

  if (overview.isSuccess && !period) {
    return <p className="text-sm text-muted-foreground">Mulai periode baru dulu di menu Periode.</p>;
  }
  const error = overview.error ?? members.error;
  if (error) return <p role="alert" className="text-sm text-destructive">{error.message}</p>;
  if (!members.data || !period) return <Skeleton className="h-64 w-full" />;

  const own = members.data.filter((x) => !x.is_hidden).flatMap((x) => x.entries).filter((x) => x.source !== 'rapor').length;
  const hidden = members.data.filter((x) => x.is_hidden).length;

  return (
    <div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="search" className="h-11 pl-9" placeholder="Cari nama, unit, atau jabatan" aria-label="Cari anggota" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <Select value={show} onValueChange={(value) => setShow(value as typeof show)}>
            <SelectTrigger className="h-11 sm:w-52" aria-label="Tampilkan"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua anggota</SelectItem>
              <SelectItem value="achieved">Yang punya prestasi</SelectItem>
              <SelectItem value="hidden">Yang dikeluarkan ({hidden})</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="h-11"
            disabled={own === 0}
            title={own === 0 ? 'Belum ada prestasi yang dicatat di Leaderboard' : undefined}
            onClick={() => saveFile(`prestasi-leaderboard-${period}.csv`, raporCsv(members.data))}
          >
            <Download /> Unduh untuk Rapor
          </Button>
          <AddMembers period={period} />
        </div>
      </div>

      <p className="mt-4 text-sm tabular-nums text-muted-foreground" aria-live="polite">{filtered.length} anggota</p>
      {filtered.length === 0 ? (
        <p className="mt-2 border-y py-10 text-center text-sm text-muted-foreground">Tidak ada anggota yang cocok.</p>
      ) : (
        <ul className="mt-2 divide-y border-y">
          {filtered.map((member) => <MemberRow key={member.full_name} member={member} period={period} />)}
        </ul>
      )}
    </div>
  );
}

function MemberRow({ member, period }: { member: AdminMember; period: string }) {
  const action = useAdminAction();
  const setHidden = (hidden: boolean) =>
    action.mutate({
      name: 'leaderboard_set_member_hidden',
      args: { p_period: period, p_name: member.full_name, p_hidden: hidden },
      done: hidden ? `${member.full_name} dikeluarkan dari periode ini.` : `${member.full_name} dikembalikan.`,
    });
  // Someone typed in here without any achievement leaves nothing behind.
  const isDeleted = !member.in_rapor && member.entries.length === 0;

  return (
    <li>
      <details className="group">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-1 py-2.5 hover:bg-accent/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className={cn('block font-semibold leading-snug', member.is_hidden && 'text-muted-foreground line-through')}>{member.full_name}</span>
            <span className="block text-xs text-muted-foreground">{[member.unit, member.position, origin(member)].filter(Boolean).join(' · ')}</span>
          </span>
          <span className="shrink-0 text-right text-sm tabular-nums">
            {member.entries.length ? <><strong>{points(member)}</strong> poin</> : <span className="text-muted-foreground">Belum ada</span>}
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="space-y-4 px-1 pb-5 pt-1 sm:px-3">
          {member.entries.length > 0 && (
            <ul className="divide-y border-t text-sm">
              {member.entries.map((entry, index) => (
                <li key={entry.id ?? index} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block font-medium">{entry.achievement}, {entry.competition}</span>
                    <span className="block text-xs text-muted-foreground">{SOURCE_LABELS[entry.source]}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1 tabular-nums">
                    {entry.points}
                    {entry.evidence_url && (
                      <Button asChild size="icon" variant="ghost">
                        <a href={entry.evidence_url} target="_blank" rel="noreferrer" aria-label={`Buka bukti ${entry.competition}`}><ExternalLink /></a>
                      </Button>
                    )}
                    {entry.source === 'admin' && (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Hapus ${entry.achievement} ${entry.competition}`}
                        disabled={action.isPending}
                        onClick={() => action.mutate({ name: 'leaderboard_delete_award', args: { p_award_id: entry.id }, done: 'Prestasi dihapus.' })}
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            {member.is_hidden ? (
              <Button variant="outline" disabled={action.isPending} onClick={() => setHidden(false)}><Undo2 /> Kembalikan</Button>
            ) : (
              <>
                <AddAward member={member} period={period} />
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" className="text-destructive hover:text-destructive"><UserMinus /> Keluarkan</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Keluarkan {member.full_name}?</AlertDialogTitle>
                      <AlertDialogDescription>
                        {isDeleted
                          ? 'Nama ini dihapus dari daftar periode. Kalau keliru, tambahkan lagi.'
                          : 'Nama dan prestasinya tidak tampil lagi di peringkat periode ini. Datanya tetap tersimpan dan bisa dikembalikan.'}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Batal</AlertDialogCancel>
                      <AlertDialogAction onClick={() => setHidden(true)}>Keluarkan</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}
          </div>
        </div>
      </details>
    </li>
  );
}

function AddMembers({ period }: { period: string }) {
  const action = useAdminAction();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const rows = parseMembers(text);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button className="h-11"><Plus /> Tambah anggota</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Tambah anggota</DialogTitle>
          <DialogDescription>
            Salin kolom nama, unit, dan jabatan dari Excel, lalu tempel di sini. Satu orang per baris. Nama yang sudah ada diperbarui.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="member-rows">Daftar anggota</Label>
          <Textarea id="member-rows" rows={8} value={text} onChange={(event) => setText(event.target.value)} placeholder={'Nama lengkap, Unit, Jabatan'} />
        </div>
        {rows.length > 0 && (
          <div className="max-h-48 overflow-y-auto rounded-lg border">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted text-xs"><tr><th className="px-3 py-2">Nama</th><th className="px-3 py-2">Unit</th><th className="px-3 py-2">Jabatan</th></tr></thead>
              <tbody className="divide-y">
                {rows.slice(0, 100).map((row, index) => (
                  <tr key={index}><td className="px-3 py-2">{row.name}</td><td className="px-3 py-2">{row.unit || '-'}</td><td className="px-3 py-2">{row.position || '-'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button
            disabled={rows.length === 0 || action.isPending}
            onClick={() => action.mutate(
              { name: 'leaderboard_add_members', args: { p_period: period, p_rows: rows }, done: `${rows.length} anggota disimpan.` },
              { onSuccess: () => { setOpen(false); setText(''); } },
            )}
          >
            {action.isPending && <Loader2 className="animate-spin" />} Simpan {rows.length || ''} anggota
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddAward({ member, period }: { member: AdminMember; period: string }) {
  const action = useAdminAction();
  const [open, setOpen] = useState(false);
  const [competition, setCompetition] = useState('');
  const [achievement, setAchievement] = useState('');
  const [date, setDate] = useState('');
  const [evidence, setEvidence] = useState('');
  const rule = RAPOR_SCALE.find((x) => x.label === achievement);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline"><Plus /> Catat prestasi</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!rule) return;
            action.mutate(
              {
                name: 'leaderboard_add_award',
                args: {
                  p_period: period, p_name: member.full_name, p_competition: competition, p_achievement: rule.label,
                  p_points: rule.points, p_awarded_on: date || null, p_evidence_url: evidence || null,
                },
                done: 'Prestasi dicatat.',
              },
              { onSuccess: () => { setOpen(false); setCompetition(''); setAchievement(''); setDate(''); setEvidence(''); } },
            );
          }}
        >
          <DialogHeader>
            <DialogTitle>Catat prestasi {member.full_name}</DialogTitle>
            <DialogDescription>Untuk anggota yang tidak mengajukan sendiri. Prestasi langsung tampil di peringkat.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="award-competition">Nama kompetisi</Label>
            <Input id="award-competition" className="h-11" required minLength={2} maxLength={200} value={competition} onChange={(event) => setCompetition(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="award-achievement">Capaian</Label>
            <Select value={achievement} onValueChange={setAchievement}>
              <SelectTrigger id="award-achievement" className="h-11"><SelectValue placeholder="Pilih capaian" /></SelectTrigger>
              <SelectContent>
                {RAPOR_SCALE.map((x) => <SelectItem key={x.label} value={x.label}>{x.label} ({x.points} poin)</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="award-date">Tanggal (boleh kosong)</Label>
              <Input id="award-date" type="date" className="h-11" value={date} onChange={(event) => setDate(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="award-evidence">Link bukti (boleh kosong)</Label>
              <Input id="award-evidence" type="url" pattern="https://.*" title="Link harus diawali https://" className="h-11" value={evidence} onChange={(event) => setEvidence(event.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button type="submit" disabled={!rule || action.isPending}>{action.isPending && <Loader2 className="animate-spin" />} Simpan</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
