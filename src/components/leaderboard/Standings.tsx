'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { m } from 'framer-motion';
import { ChevronDown, RefreshCw, Search } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchStandings, type Achievement, type StandingMember } from '@/lib/standings';
import { cn } from '@/lib/utils';

const ALL = 'all';
const PAGE = 20;
const number = new Intl.NumberFormat('id-ID');
const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

const periodLabel = (period: { code: string; name: string }) => [period.name, period.code.replace('-', '/')].filter(Boolean).join(' ');

export function Standings({ limit }: { limit?: number }) {
  const [period, setPeriod] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [unit, setUnit] = useState(ALL);
  const [shown, setShown] = useState(PAGE);

  // Read again when the page is opened, focused, and every minute, so new achievements show up on their own.
  const { data, error, isPending, isFetching, refetch } = useQuery({
    queryKey: ['standings', period],
    queryFn: () => fetchStandings(period),
    refetchInterval: 60_000,
    placeholderData: (previous) => previous,
  });

  const units = useMemo(() => [...new Set(data?.members.map((x) => x.unit).filter(Boolean))].sort(), [data]);
  const activeUnit = units.includes(unit) ? unit : ALL;
  const isFiltered = Boolean(search.trim()) || activeUnit !== ALL;
  const matches = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return (data?.members ?? []).filter(
      (x) => (activeUnit === ALL || x.unit === activeUnit) && words.every((word) => x.name.toLowerCase().includes(word)),
    );
  }, [data, search, activeUnit]);

  if (isPending) return <StandingsSkeleton />;

  if (error && !data) {
    return (
      <div className="border-y py-14 text-center" role="alert">
        <p className="font-medium">Peringkat belum bisa dimuat.</p>
        <p className="mt-1 text-sm text-muted-foreground">Periksa koneksi internet Anda, lalu coba lagi.</p>
        <Button variant="outline" className="mt-5" onClick={() => void refetch()} disabled={isFetching}>
          <RefreshCw className={cn(isFetching && 'animate-spin')} /> Coba lagi
        </Button>
      </div>
    );
  }

  if (!data) {
    return <p className="border-y py-14 text-center text-muted-foreground">Belum ada periode yang dibuka.</p>;
  }

  const achievements = data.members.reduce((sum, x) => sum + x.achievements.length, 0);
  const showPodium = !isFiltered && matches.length >= 3;
  const podium = showPodium ? matches.slice(0, 3) : [];
  const rest = matches.slice(podium.length);
  const rows = rest.slice(0, limit ? limit - podium.length : shown);
  const top = data.members[0]?.points || 1;

  return (
    <div>
      <div className="flex flex-col gap-4 border-b pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="font-display text-lg font-bold">
            {periodLabel(data.period)}
            {!data.period.is_active && <span className="ml-2 align-middle text-xs font-semibold text-muted-foreground">Arsip</span>}
          </p>
          <p className="mt-1 text-sm tabular-nums text-muted-foreground">
            {number.format(achievements)} prestasi dari {number.format(data.members.length)} anggota
          </p>
        </div>
        {!limit && (
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <div className="relative col-span-2 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                value={search}
                onChange={(event) => { setSearch(event.target.value); setShown(PAGE); }}
                placeholder="Cari nama"
                aria-label="Cari nama anggota"
                className="h-11 pl-9"
              />
            </div>
            <Select value={activeUnit} onValueChange={(value) => { setUnit(value); setShown(PAGE); }}>
              <SelectTrigger className="h-11 sm:w-44" aria-label="Biro atau bidang"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua unit</SelectItem>
                {units.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={data.period.code} onValueChange={setPeriod}>
              <SelectTrigger className="h-11 sm:w-44" aria-label="Periode"><SelectValue /></SelectTrigger>
              <SelectContent>
                {data.periods.map((x) => <SelectItem key={x.code} value={x.code}>{x.code.replace('-', '/')}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {!data.period.is_active && !limit && (
        <p className="border-b bg-secondary/60 px-3 py-3 text-sm text-secondary-foreground">
          Peringkat periode ini sudah final dan tidak berubah lagi.
        </p>
      )}

      {matches.length === 0 ? (
        <div className="border-b py-14 text-center">
          <p className="font-medium">{isFiltered ? 'Tidak ada anggota yang cocok.' : 'Belum ada prestasi yang tercatat.'}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {isFiltered ? 'Nama yang tampil hanya anggota yang sudah punya prestasi.' : 'Prestasi pertama akan tampil di sini setelah disetujui.'}
          </p>
          {isFiltered && (
            <Button variant="outline" className="mt-5" onClick={() => { setSearch(''); setUnit(ALL); }}>Tampilkan semua</Button>
          )}
        </div>
      ) : (
        <>
          {showPodium && (
            <ol className="grid border-b md:grid-cols-[1.25fr_1fr_1fr] md:divide-x" aria-label="Tiga teratas">
              {podium.map((x, index) => <PodiumPlace key={x.name} member={x} index={index} />)}
            </ol>
          )}
          <ol aria-label="Peringkat">
            {rows.map((x) => <StandingRow key={x.name} member={x} top={top} />)}
          </ol>
          {!limit && rest.length > rows.length && (
            <div className="pt-6 text-center">
              <Button variant="outline" size="lg" onClick={() => setShown(shown + PAGE)}>
                Tampilkan {Math.min(PAGE, rest.length - rows.length)} lagi
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function PodiumPlace({ member, index }: { member: StandingMember; index: number }) {
  return (
    <m.li
      className={cn('flex flex-col gap-5 border-b py-7 last:border-b-0 md:border-b-0 md:px-6 md:py-9 md:first:pl-0 md:last:pr-0')}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="flex items-start justify-between gap-4">
        <p className={cn('font-display font-extrabold leading-none tracking-[-0.05em] text-primary', index === 0 ? 'text-7xl md:text-8xl' : 'text-5xl md:text-6xl')}>
          <span className="sr-only">Peringkat </span>{member.rank}
        </p>
        <MemberAvatar member={member} className={index === 0 ? 'size-16' : 'size-12'} />
      </div>
      <div>
        <h3 className={cn('font-bold leading-snug tracking-[-0.02em]', index === 0 ? 'text-2xl' : 'text-lg')}>{member.name}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{[member.unit, member.position].filter(Boolean).join(', ')}</p>
      </div>
      <p className="text-sm">
        <span className="font-display text-2xl font-bold tabular-nums">{number.format(member.points)}</span> poin
      </p>
      <details className="group mt-auto">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-md text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          {member.achievements.length} prestasi
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <AchievementList items={member.achievements} />
      </details>
    </m.li>
  );
}

function StandingRow({ member, top }: { member: StandingMember; top: number }) {
  return (
    <li className="border-b">
      <details className="group">
        <summary className="grid min-h-16 cursor-pointer list-none grid-cols-[2.25rem_minmax(0,1fr)_auto_1rem] items-center gap-3 px-1 py-3 transition-colors hover:bg-accent/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:grid-cols-[3rem_minmax(0,1fr)_10rem_5.5rem_1rem] sm:gap-4 sm:px-3 [&::-webkit-details-marker]:hidden">
          <span className="font-display text-lg font-bold tabular-nums text-primary"><span className="sr-only">Peringkat </span>{member.rank}</span>
          <span className="flex min-w-0 items-center gap-3">
            <MemberAvatar member={member} className="hidden size-9 sm:flex" />
            <span className="min-w-0">
              <span className="block font-semibold leading-snug">{member.name}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {[member.unit, `${member.achievements.length} prestasi`].filter(Boolean).join(' · ')}
              </span>
            </span>
          </span>
          <span className="hidden h-1.5 overflow-hidden rounded-full bg-muted sm:block" aria-hidden>
            <span className="block h-full rounded-full bg-ring" style={{ width: `${Math.max(2, (member.points / top) * 100)}%` }} />
          </span>
          <span className="text-right text-sm tabular-nums"><strong className="text-base">{number.format(member.points)}</strong> poin</span>
          <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="pb-5 pl-[3.25rem] pr-3 sm:pl-[4.75rem]">
          <AchievementList items={member.achievements} />
        </div>
      </details>
    </li>
  );
}

function AchievementList({ items }: { items: Achievement[] }) {
  return (
    <ul className="divide-y border-t text-sm">
      {items.map((item, index) => (
        <li key={`${item.competition}-${item.achievement}-${index}`} className="flex items-baseline justify-between gap-4 py-2.5">
          <span className="min-w-0">
            <span className="block font-medium">{item.achievement}</span>
            <span className="block text-muted-foreground">
              {[item.competition, item.track, item.date && dateFormat.format(new Date(`${item.date}T00:00:00`))].filter(Boolean).join(' · ')}
            </span>
          </span>
          <span className="shrink-0 tabular-nums">{number.format(item.points)}</span>
        </li>
      ))}
    </ul>
  );
}

function MemberAvatar({ member, className }: { member: StandingMember; className?: string }) {
  const initials = member.name.split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase()).join('');
  return (
    <Avatar className={cn('border', className)} aria-hidden>
      {member.avatar_url && <AvatarImage src={member.avatar_url} alt="" className="object-cover" referrerPolicy="no-referrer" />}
      <AvatarFallback className="bg-secondary text-sm font-semibold text-secondary-foreground">{initials}</AvatarFallback>
    </Avatar>
  );
}

function StandingsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat peringkat">
      <div className="border-b pb-5"><Skeleton className="h-6 w-52" /><Skeleton className="mt-2 h-4 w-40" /></div>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 border-b py-4">
          <Skeleton className="size-9" /><Skeleton className="h-5 flex-1" /><Skeleton className="h-5 w-16" />
        </div>
      ))}
    </div>
  );
}
