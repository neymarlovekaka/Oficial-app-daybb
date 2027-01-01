import type { User } from '@supabase/supabase-js';
import type { UserPreferences } from '../types/daybb';
import {
  normalizeUsername,
  sanitizeAvatarUrl,
  sanitizeBio,
} from '../utils/profileUtils';
import {
  RANKING_TARGET_POINTS,
  getUserScoreBreakdown,
  type ScoreBreakdown,
} from '../utils/routineStore';
import { supabase } from './supabase';

export interface RankingEntry {
  userId: string;
  displayName: string;
  username?: string;
  bio?: string;
  avatarUrl?: string;
  points: number;
  streak: number;
  tasksCompleted: number;
  habitsCompleted: number;
  focusMinutes: number;
  sleepNights: number;
  reached100kAt: string | null;
  updatedAt: string;
  rank: number;
  isCurrentUser: boolean;
}

export interface RankingProfileMeta {
  displayName: string;
  username?: string;
  bio?: string;
  avatarUrl?: string;
}

export interface RankingFetchResult {
  entries: RankingEntry[];
  source: 'supabase' | 'local';
  needsTableSetup: boolean;
  errorMessage?: string;
}

const LOCAL_PREFS_PREFIX = 'daybb_preferences_v2_';
const LOCAL_REACHED_100K_KEY = 'daybb_ranking_reached_100k_v1';
const PAGE_SIZE = 1000;

export const RANKING_SQL_SCRIPT = `create table if not exists public.daybb_rankings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Participante',
  username text null,
  bio text null,
  avatar_url text null,
  points integer not null default 0 check (points >= 0),
  streak integer not null default 0 check (streak >= 0),
  tasks_completed integer not null default 0 check (tasks_completed >= 0),
  habits_completed integer not null default 0 check (habits_completed >= 0),
  focus_minutes integer not null default 0 check (focus_minutes >= 0),
  sleep_nights integer not null default 0 check (sleep_nights >= 0),
  reached_100k_at timestamptz null,
  updated_at timestamptz not null default now()
);

alter table public.daybb_rankings add column if not exists username text null;
alter table public.daybb_rankings add column if not exists bio text null;
alter table public.daybb_rankings add column if not exists avatar_url text null;
alter table public.daybb_rankings add column if not exists created_at timestamptz not null default now();

create index if not exists daybb_rankings_order_idx
  on public.daybb_rankings (reached_100k_at asc nulls last, points desc, updated_at asc);

create or replace function public.daybb_rankings_stamp()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  auth_created_at timestamptz;
  account_days integer;
  max_points integer;
begin
  new.display_name := left(coalesce(nullif(trim(new.display_name), ''), 'Participante'), 48);
  new.username := nullif(left(lower(regexp_replace(coalesce(new.username, ''), '[^a-zA-Z0-9._]', '', 'g')), 24), '');
  new.bio := nullif(left(trim(coalesce(new.bio, '')), 140), '');
  if new.avatar_url is not null and length(new.avatar_url) > 95000 then
    new.avatar_url := null;
  end if;
  select u.created_at into auth_created_at from auth.users u where u.id = new.user_id;
  if tg_op = 'INSERT' then
    new.created_at := coalesce(auth_created_at, now());
  else
    new.created_at := coalesce(auth_created_at, old.created_at, now());
  end if;
  account_days := greatest(1, ((now() at time zone 'utc')::date - (new.created_at at time zone 'utc')::date) + 1);
  new.tasks_completed := least(greatest(coalesce(new.tasks_completed, 0), 0), account_days * 5);
  new.habits_completed := least(greatest(coalesce(new.habits_completed, 0), 0), account_days * 5);
  new.focus_minutes := least(greatest(coalesce(new.focus_minutes, 0), 0), account_days * 90);
  new.sleep_nights := least(greatest(coalesce(new.sleep_nights, 0), 0), account_days);
  new.streak := least(greatest(coalesce(new.streak, 0), 0), account_days);
  max_points := least(
    account_days * 555,
    new.tasks_completed * 25 + new.habits_completed * 20 + account_days * 60 + new.focus_minutes * 2 + new.sleep_nights * 50 + new.streak * 40
  );
  new.points := least(greatest(coalesce(new.points, 0), 0), max_points);
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.reached_100k_at := case when new.points >= 100000 and account_days >= 181 then now() else null end;
  elsif old.reached_100k_at is not null and account_days >= 181 then
    new.reached_100k_at := old.reached_100k_at;
  elsif new.points >= 100000 and account_days >= 181 then
    new.reached_100k_at := now();
  else
    new.reached_100k_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_daybb_rankings_stamp on public.daybb_rankings;
create trigger trg_daybb_rankings_stamp
  before insert or update on public.daybb_rankings
  for each row execute function public.daybb_rankings_stamp();

create or replace function public.daybb_rankings_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare safe_name text;
begin
  safe_name := left(
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Participante'
    ),
    48
  );
  insert into public.daybb_rankings (user_id, display_name, username, bio, points)
  values (
    new.id,
    safe_name,
    nullif(trim(coalesce(new.raw_user_meta_data->>'username', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data->>'bio', '')), ''),
    0
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_daybb_rankings_new_user on auth.users;
create trigger trg_daybb_rankings_new_user
  after insert on auth.users
  for each row execute function public.daybb_rankings_handle_new_user();

insert into public.daybb_rankings (user_id, display_name, username, bio, points)
select
  u.id,
  left(
    coalesce(
      nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(u.raw_user_meta_data->>'name'), ''),
      nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
      'Participante'
    ),
    48
  ),
  nullif(trim(coalesce(u.raw_user_meta_data->>'username', '')), ''),
  nullif(trim(coalesce(u.raw_user_meta_data->>'bio', '')), ''),
  0
from auth.users u
on conflict (user_id) do nothing;

update public.daybb_rankings set points = points;

grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.daybb_rankings to authenticated;

alter table public.daybb_rankings enable row level security;

drop policy if exists "daybb_rankings_select_all" on public.daybb_rankings;
create policy "daybb_rankings_select_all" on public.daybb_rankings
  for select to authenticated using (true);

drop policy if exists "daybb_rankings_insert_own" on public.daybb_rankings;
create policy "daybb_rankings_insert_own" on public.daybb_rankings
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "daybb_rankings_update_own" on public.daybb_rankings;
create policy "daybb_rankings_update_own" on public.daybb_rankings
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

do $$ begin
  alter publication supabase_realtime add table public.daybb_rankings;
exception when duplicate_object then null; end $$;`;

function readReached100kMap(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(LOCAL_REACHED_100K_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function recordLocalReached100k(userId: string, points: number): string | null {
  const map = readReached100kMap();
  if (map[userId]) return map[userId];
  if (points >= RANKING_TARGET_POINTS) {
    const iso = new Date().toISOString();
    map[userId] = iso;
    try {
      window.localStorage.setItem(LOCAL_REACHED_100K_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors
    }
    return iso;
  }
  return null;
}

function sortAndRankEntries(
  raw: Omit<RankingEntry, 'rank' | 'isCurrentUser'>[],
  currentUserId?: string | null
): RankingEntry[] {
  const sorted = [...raw].sort((a, b) => {
    if (a.reached100kAt && b.reached100kAt) {
      return a.reached100kAt.localeCompare(b.reached100kAt);
    }
    if (a.reached100kAt) return -1;
    if (b.reached100kAt) return 1;
    if (b.points !== a.points) return b.points - a.points;
    if (b.streak !== a.streak) return b.streak - a.streak;
    return a.updatedAt.localeCompare(b.updatedAt);
  });

  return sorted.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
    isCurrentUser: Boolean(currentUserId && entry.userId === currentUserId),
  }));
}

function sanitizeDisplayName(name?: string | null): string {
  const cleaned = (name ?? '').trim();
  if (!cleaned || cleaned.includes('@')) {
    return cleaned.split('@')[0]?.slice(0, 40) || 'Participante';
  }
  return cleaned.slice(0, 48);
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

function isPermissionDeniedError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  return code === '42501' || msg.includes('permission denied');
}

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  return code === '42703' || code === 'PGRST204' || msg.includes('column') && msg.includes('does not exist');
}

export function loadLocalDeviceRankings(
  currentUserId?: string | null,
  currentUserEntry?: RankingProfileMeta & { breakdown: ScoreBreakdown }
): RankingEntry[] {
  const byId = new Map<string, Omit<RankingEntry, 'rank' | 'isCurrentUser'>>();

  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(LOCAL_PREFS_PREFIX)) continue;
      const userId = key.slice(LOCAL_PREFS_PREFIX.length);
      if (!userId) continue;

      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const prefs = JSON.parse(raw) as UserPreferences;
      const breakdown = getUserScoreBreakdown(prefs);
      const reached100kAt = recordLocalReached100k(userId, breakdown.totalPoints);

      byId.set(userId, {
        userId,
        displayName: sanitizeDisplayName(prefs.userName),
        username: prefs.username ? normalizeUsername(prefs.username) || undefined : undefined,
        bio: prefs.bio ? sanitizeBio(prefs.bio) || undefined : undefined,
        avatarUrl: sanitizeAvatarUrl(prefs.avatarUrl),
        points: breakdown.totalPoints,
        streak: breakdown.bestStreak,
        tasksCompleted: breakdown.tasksCompleted,
        habitsCompleted: breakdown.habitsCompleted,
        focusMinutes: breakdown.focusMinutes,
        sleepNights: breakdown.sleepNights,
        reached100kAt,
        updatedAt: new Date().toISOString(),
      });
    }
  } catch {
    // Ignore storage parse issues
  }

  if (currentUserId && currentUserEntry) {
    const reached100kAt = recordLocalReached100k(
      currentUserId,
      currentUserEntry.breakdown.totalPoints
    );
    byId.set(currentUserId, {
      userId: currentUserId,
      displayName: sanitizeDisplayName(currentUserEntry.displayName),
      username: currentUserEntry.username
        ? normalizeUsername(currentUserEntry.username) || undefined
        : undefined,
      bio: currentUserEntry.bio ? sanitizeBio(currentUserEntry.bio) || undefined : undefined,
      avatarUrl: sanitizeAvatarUrl(currentUserEntry.avatarUrl),
      points: currentUserEntry.breakdown.totalPoints,
      streak: currentUserEntry.breakdown.bestStreak,
      tasksCompleted: currentUserEntry.breakdown.tasksCompleted,
      habitsCompleted: currentUserEntry.breakdown.habitsCompleted,
      focusMinutes: currentUserEntry.breakdown.focusMinutes,
      sleepNights: currentUserEntry.breakdown.sleepNights,
      reached100kAt,
      updatedAt: new Date().toISOString(),
    });
  }

  return sortAndRankEntries(Array.from(byId.values()), currentUserId);
}

/**
 * Upserts the signed-in user's score + editable profile (username, bio, avatar) to Supabase.
 * Automatically falls back to the base columns if the user hasn't run the updated SQL yet.
 */
const LAST_SYNCED_LOCAL_PTS_PREFIX = 'daybb_last_synced_local_pts_v1_';

function readLastSyncedLocalPoints(userId: string): number {
  try {
    const raw = window.localStorage.getItem(`${LAST_SYNCED_LOCAL_PTS_PREFIX}${userId}`);
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
  } catch {
    return 0;
  }
}

function writeLastSyncedLocalPoints(userId: string, points: number): void {
  try {
    window.localStorage.setItem(
      `${LAST_SYNCED_LOCAL_PTS_PREFIX}${userId}`,
      String(Math.max(0, Math.round(points)))
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Fetches the signed-in user's own cumulative ranking points from Supabase (read-only).
 */
export async function fetchUserRankingPoints(userId: string | null | undefined): Promise<number | null> {
  if (!supabase || !userId) return null;
  try {
    const { data, error } = await supabase
      .from('daybb_rankings')
      .select('points')
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !data) return null;
    const pts = Number((data as { points?: number }).points);
    return Number.isFinite(pts) && pts >= 0 ? Math.round(pts) : 0;
  } catch {
    return null;
  }
}

/**
 * Upserts the signed-in user's score + editable profile (username, bio, avatar) to Supabase.
 * Protects the user's cumulative lifetime journey score so switching devices, clearing cache,
 * or rolling over to a new day NEVER wipes out or resets earned points in the ranking.
 */
export async function syncUserRankingScore(
  user: User | null,
  profile: string | RankingProfileMeta,
  breakdown: ScoreBreakdown,
  options?: { explicitProfile?: boolean; allowDecrease?: boolean }
): Promise<{
  ok: boolean;
  needsTableSetup?: boolean;
  preservedRemoteScore?: boolean;
  effectivePoints?: number;
  error?: string;
}> {
  if (!supabase || !user) {
    return { ok: false };
  }

  const meta: RankingProfileMeta =
    typeof profile === 'string' ? { displayName: profile } : profile;

  const localPoints = Math.max(0, Math.round(breakdown.totalPoints));
  const localStats = {
    streak: Math.max(0, Math.round(breakdown.bestStreak)),
    tasks_completed: Math.max(0, Math.round(breakdown.countedTasks)),
    habits_completed: Math.max(0, Math.round(breakdown.countedHabits)),
    focus_minutes: Math.max(0, Math.round(breakdown.countedFocusMinutes)),
    sleep_nights: Math.max(0, Math.round(breakdown.sleepNights)),
  };

  let targetPoints = localPoints;
  let targetStats = { ...localStats };
  let skipScoreOverwrite = false;

  // Check remote cumulative journey row before writing so we never lose prior days' progress
  if (!options?.allowDecrease) {
    try {
      const { data: existingRow } = await supabase
        .from('daybb_rankings')
        .select('points, streak, tasks_completed, habits_completed, focus_minutes, sleep_nights')
        .eq('user_id', user.id)
        .maybeSingle();

      if (existingRow) {
        const remote = existingRow as Record<string, unknown>;
        const remotePoints = Math.max(0, Number(remote.points) || 0);
        const remoteStreak = Math.max(0, Number(remote.streak) || 0);
        const remoteTasks = Math.max(0, Number(remote.tasks_completed) || 0);
        const remoteHabits = Math.max(0, Number(remote.habits_completed) || 0);
        const remoteFocus = Math.max(0, Number(remote.focus_minutes) || 0);
        const remoteSleep = Math.max(0, Number(remote.sleep_nights) || 0);

        if (remotePoints > localPoints) {
          const prevLocalSynced = readLastSyncedLocalPoints(user.id);
          const newlyEarnedDelta = Math.max(0, localPoints - prevLocalSynced);

          if (newlyEarnedDelta > 0) {
            // Preserve prior journey points AND add any newly earned points from this session
            targetPoints = remotePoints + newlyEarnedDelta;
            targetStats = {
              streak: Math.max(remoteStreak, localStats.streak),
              tasks_completed: Math.max(remoteTasks, localStats.tasks_completed),
              habits_completed: Math.max(remoteHabits, localStats.habits_completed),
              focus_minutes: Math.max(remoteFocus, localStats.focus_minutes),
              sleep_nights: Math.max(remoteSleep, localStats.sleep_nights),
            };
          } else {
            // Nothing new earned locally on this device — keep Supabase score completely untouched
            skipScoreOverwrite = true;
            targetPoints = remotePoints;
          }
        }
      }
    } catch {
      // If lookup fails, continue safely without wiping remote points when local is 0
      if (localPoints === 0) {
        skipScoreOverwrite = true;
      }
    }
  }

  if (skipScoreOverwrite && !options?.explicitProfile) {
    writeLastSyncedLocalPoints(user.id, localPoints);
    return { ok: true, preservedRemoteScore: true, effectivePoints: targetPoints };
  }

  const basePayload: Record<string, unknown> = {
    user_id: user.id,
    display_name: sanitizeDisplayName(meta.displayName),
  };

  if (!skipScoreOverwrite) {
    basePayload.points = targetPoints;
    basePayload.streak = targetStats.streak;
    basePayload.tasks_completed = targetStats.tasks_completed;
    basePayload.habits_completed = targetStats.habits_completed;
    basePayload.focus_minutes = targetStats.focus_minutes;
    basePayload.sleep_nights = targetStats.sleep_nights;
  }

  const extendedPayload: Record<string, unknown> = { ...basePayload };
  if (options?.explicitProfile || meta.username !== undefined) {
    extendedPayload.username = meta.username ? normalizeUsername(meta.username) || null : null;
  }
  if (options?.explicitProfile || meta.bio !== undefined) {
    extendedPayload.bio = meta.bio ? sanitizeBio(meta.bio) || null : null;
  }
  if (options?.explicitProfile || meta.avatarUrl !== undefined) {
    extendedPayload.avatar_url = sanitizeAvatarUrl(meta.avatarUrl) ?? null;
  }

  if (!skipScoreOverwrite) {
    recordLocalReached100k(user.id, targetPoints);
  }

  let { error } = await supabase
    .from('daybb_rankings')
    .upsert(extendedPayload, { onConflict: 'user_id' });

  if (error && isMissingColumnError(error)) {
    const retry = await supabase
      .from('daybb_rankings')
      .upsert(basePayload, { onConflict: 'user_id' });
    error = retry.error;
  }

  if (error) {
    if (isMissingTableError(error)) {
      return { ok: false, needsTableSetup: true };
    }
    return { ok: false, error: error.message };
  }

  writeLastSyncedLocalPoints(user.id, localPoints);
  return { ok: true, preservedRemoteScore: skipScoreOverwrite, effectivePoints: targetPoints };
}

/**
 * Fetches ALL ranked accounts from 1st to last place (including profile metadata if available).
 */
export async function fetchAllRankings(
  currentUserId?: string | null,
  currentUserEntry?: RankingProfileMeta & { breakdown: ScoreBreakdown }
): Promise<RankingFetchResult> {
  if (!supabase) {
    return {
      entries: loadLocalDeviceRankings(currentUserId, currentUserEntry),
      source: 'local',
      needsTableSetup: true,
    };
  }

  try {
    let includeProfileCols = true;
    const collected: Omit<RankingEntry, 'rank' | 'isCurrentUser'>[] = [];
    let from = 0;

    while (true) {
      const to = from + PAGE_SIZE - 1;
      const selectCols = includeProfileCols
        ? 'user_id, display_name, username, bio, avatar_url, points, streak, tasks_completed, habits_completed, focus_minutes, sleep_nights, reached_100k_at, updated_at'
        : 'user_id, display_name, points, streak, tasks_completed, habits_completed, focus_minutes, sleep_nights, reached_100k_at, updated_at';

      const { data, error } = await supabase
        .from('daybb_rankings')
        .select(selectCols)
        .order('reached_100k_at', { ascending: true, nullsFirst: false })
        .order('points', { ascending: false })
        .order('updated_at', { ascending: true })
        .range(from, to);

      if (error && includeProfileCols && isMissingColumnError(error)) {
        includeProfileCols = false;
        continue;
      }

      if (error) {
        const missing = isMissingTableError(error);
        const denied = isPermissionDeniedError(error);
        return {
          entries: loadLocalDeviceRankings(currentUserId, currentUserEntry),
          source: 'local',
          needsTableSetup: missing || denied,
          errorMessage: missing
            ? undefined
            : denied
            ? 'Permissão pendente no Supabase. Execute o comando GRANT abaixo no SQL Editor.'
            : error.message,
        };
      }

      if (!data || data.length === 0) break;

      for (const rawRow of data) {
        const row = rawRow as unknown as Record<string, unknown>;
        collected.push({
          userId: String(row.user_id),
          displayName: sanitizeDisplayName(row.display_name as string | null),
          username: row.username ? normalizeUsername(String(row.username)) || undefined : undefined,
          bio: row.bio ? sanitizeBio(String(row.bio)) || undefined : undefined,
          avatarUrl: sanitizeAvatarUrl(row.avatar_url as string | null),
          points: Number(row.points) || 0,
          streak: Number(row.streak) || 0,
          tasksCompleted: Number(row.tasks_completed) || 0,
          habitsCompleted: Number(row.habits_completed) || 0,
          focusMinutes: Number(row.focus_minutes) || 0,
          sleepNights: Number(row.sleep_nights) || 0,
          reached100kAt: row.reached_100k_at ? String(row.reached_100k_at) : null,
          updatedAt: row.updated_at ? String(row.updated_at) : new Date().toISOString(),
        });
      }

      if (data.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }

    // Ensure current user always shows their latest local avatar/name/bio immediately
    if (currentUserId && currentUserEntry) {
      const idx = collected.findIndex((e) => e.userId === currentUserId);
      const localProfile = {
        displayName: sanitizeDisplayName(currentUserEntry.displayName),
        username: currentUserEntry.username
          ? normalizeUsername(currentUserEntry.username) || undefined
          : undefined,
        bio: currentUserEntry.bio ? sanitizeBio(currentUserEntry.bio) || undefined : undefined,
        avatarUrl: sanitizeAvatarUrl(currentUserEntry.avatarUrl),
      };
      if (idx >= 0) {
        collected[idx] = {
          ...collected[idx],
          displayName: localProfile.displayName || collected[idx].displayName,
          username: localProfile.username ?? collected[idx].username,
          bio: localProfile.bio ?? collected[idx].bio,
          avatarUrl: localProfile.avatarUrl ?? collected[idx].avatarUrl,
        };
      } else {
        collected.push({
          userId: currentUserId,
          ...localProfile,
          points: currentUserEntry.breakdown.totalPoints,
          streak: currentUserEntry.breakdown.bestStreak,
          tasksCompleted: currentUserEntry.breakdown.tasksCompleted,
          habitsCompleted: currentUserEntry.breakdown.habitsCompleted,
          focusMinutes: currentUserEntry.breakdown.focusMinutes,
          sleepNights: currentUserEntry.breakdown.sleepNights,
          reached100kAt: recordLocalReached100k(
            currentUserId,
            currentUserEntry.breakdown.totalPoints
          ),
          updatedAt: new Date().toISOString(),
        });
      }
    }

    return {
      entries: sortAndRankEntries(collected, currentUserId),
      source: 'supabase',
      needsTableSetup: false,
    };
  } catch (err) {
    return {
      entries: loadLocalDeviceRankings(currentUserId, currentUserEntry),
      source: 'local',
      needsTableSetup: false,
      errorMessage: err instanceof Error ? err.message : 'Erro ao carregar ranking.',
    };
  }
}

export function subscribeToRankingUpdates(onChange: () => void): () => void {
  if (!supabase) return () => {};
  const channel = supabase
    .channel('daybb-rankings-live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'daybb_rankings' },
      () => onChange()
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}
