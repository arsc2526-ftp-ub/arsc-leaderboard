import { supabase } from '@/lib/supabase/client';
import { withTimeout } from '@/lib/async';

/** One achievement. `id`, `source`, and `evidence_url` only reach admins. */
export interface Achievement {
  competition: string;
  track: string | null;
  category: string | null;
  achievement: string;
  points: number;
  date: string | null;
}

export interface AdminAchievement extends Achievement {
  id: string | null;
  source: 'leaderboard' | 'admin' | 'rapor';
  evidence_url: string | null;
}

export interface StandingMember {
  rank: number;
  name: string;
  unit: string;
  position: string;
  avatar_url: string | null;
  points: number;
  achievements: Achievement[];
}

export interface PeriodSummary {
  code: string;
  name: string;
  is_active: boolean;
}

export interface Standings {
  period: PeriodSummary & { archived_at: string | null };
  periods: PeriodSummary[];
  total_members: number;
  members: StandingMember[];
}

export interface AdminMember {
  full_name: string;
  unit: string;
  position: string;
  avatar_url: string | null;
  in_rapor: boolean;
  has_account: boolean;
  is_added: boolean;
  is_hidden: boolean;
  entries: AdminAchievement[];
}

export interface AdminOverview {
  periods: (PeriodSummary & { archived_at: string | null; rapor_release_code: string | null; members: number })[];
  releases: { code: string; title: string; created_at: string; members: number }[];
  pending_logs: number;
  pending_proposals: number;
}

export interface AdminAccount {
  user_id: string;
  name: string;
  email: string;
  is_linked: boolean;
  is_admin: boolean;
  is_me: boolean;
}

/** The same scale Rapor uses, so an achievement recorded here weighs the same there. */
export const RAPOR_SCALE = [
  { label: 'Juara 1', points: 110 },
  { label: 'Juara 2', points: 90 },
  { label: 'Juara 3', points: 80 },
  { label: 'Lolos Seleksi / Finalis', points: 50 },
  { label: 'Publikasi Ilmiah', points: 50 },
  { label: 'Daftar + Submit', points: 20 },
] as const;

export const SOURCE_LABELS: Record<AdminAchievement['source'], string> = {
  leaderboard: 'Pengajuan anggota',
  admin: 'Dicatat admin',
  rapor: 'Dari Rapor',
};

type Rpc = (name: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;

/** Calls a Stage 8 function. Access is decided in the database, from the signed-in account. */
export async function callRpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const rpc = supabase.rpc.bind(supabase) as unknown as Rpc;
  const { data, error } = await withTimeout(rpc(name, args), 15_000, 'Server belum merespons. Coba lagi sebentar.');
  if (error) throw new Error(error.message);
  return data as T;
}

export const fetchStandings = (period: string | null) =>
  callRpc<Standings | null>('get_leaderboard_standings', { p_period: period });

/** Rows pasted from Excel or typed by hand: name, unit, position, separated by a tab, a semicolon, or a comma. */
export function parseMembers(text: string): { name: string; unit: string; position: string }[] {
  return text
    .split(/\r?\n/)
    .map((line) => {
      const separator = ['\t', ';', ','].find((mark) => line.includes(mark));
      const [name = '', unit = '', position = ''] = (separator ? line.split(separator) : [line]).map((cell) => cell.trim());
      return { name, unit, position };
    })
    .filter((row) => row.name && !/^nama( lengkap| anggota)?$/i.test(row.name));
}

const csvCell = (value: string | null) => {
  // A leading =, +, -, or @ would run as a formula when the file is opened in Excel.
  const text = (value ?? '').replace(/^[=+\-@\t\r]/, "'$&");
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** File for Rapor (MULAI_DI_SINI/data_leaderboard). Achievements that came from Rapor are left out. */
export function raporCsv(members: AdminMember[]): string {
  const rows = members
    .filter((member) => !member.is_hidden)
    .flatMap((member) =>
      member.entries
        .filter((entry) => entry.source !== 'rapor')
        .map((entry) => [member.full_name, member.unit, entry.competition, entry.achievement, entry.date, entry.evidence_url]),
    );
  return [['nama', 'unit', 'kompetisi', 'capaian', 'tanggal', 'bukti'], ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}
