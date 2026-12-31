import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Database,
  Medal,
  RefreshCw,
  Trophy,
  X,
} from 'lucide-react';
import {
  RANKING_SQL_SCRIPT,
  fetchAllRankings,
  subscribeToRankingUpdates,
  syncUserRankingScore,
  type RankingEntry,
} from '../lib/ranking';
import type { UserPreferences } from '../types/daybb';
import { sanitizeAvatarUrl } from '../utils/profileUtils';
import {
  RANKING_PRIZE_BRL,
  RANKING_TARGET_POINTS,
  SCORE_RULES,
  formatPointsPt,
  getUserScoreBreakdown,
} from '../utils/routineStore';
import { DaybbIcon } from './DaybbIcon';

interface RankingViewProps {
  preferences: UserPreferences;
  authUser: User | null;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatReachedDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function getMedalTheme(rank: number): {
  label: string;
  badgeBg: string;
  badgeText: string;
  ring: string;
  pedestal: string;
  rowBg: string;
  iconColor: string;
} {
  if (rank === 1) {
    return {
      label: 'Ouro',
      badgeBg: 'daybb-medal-gold',
      badgeText: 'text-[#6B4700]',
      ring: 'ring-[#E8B225]',
      pedestal: 'daybb-podium-gold',
      rowBg: 'daybb-rank-row-gold',
      iconColor: 'text-[#C98A00]',
    };
  }
  if (rank === 2) {
    return {
      label: 'Prata',
      badgeBg: 'daybb-medal-silver',
      badgeText: 'text-[#3D4552]',
      ring: 'ring-[#A8B2C1]',
      pedestal: 'daybb-podium-silver',
      rowBg: 'daybb-rank-row-silver',
      iconColor: 'text-[#6F7B8C]',
    };
  }
  return {
    label: 'Bronze',
    badgeBg: 'daybb-medal-bronze',
    badgeText: 'text-[#5C3116]',
    ring: 'ring-[#C9814C]',
    pedestal: 'daybb-podium-bronze',
    rowBg: 'daybb-rank-row-bronze',
    iconColor: 'text-[#A65E2B]',
  };
}

function EntryAvatar({
  entry,
  sizeClass,
  textClass = 'text-[12px]',
}: {
  entry: RankingEntry;
  sizeClass: string;
  textClass?: string;
}) {
  const safeAvatar = sanitizeAvatarUrl(entry.avatarUrl);
  if (safeAvatar) {
    return (
      <img
        src={safeAvatar}
        alt={entry.displayName}
        className={`${sizeClass} h-full w-full object-cover`}
      />
    );
  }
  return (
    <span className={`${textClass} font-extrabold text-[#C85382]`}>
      {getInitials(entry.displayName)}
    </span>
  );
}

export function RankingView({ preferences, authUser }: RankingViewProps) {
  const breakdown = useMemo(() => getUserScoreBreakdown(preferences), [preferences]);
  const [entries, setEntries] = useState<RankingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [needsTableSetup, setNeedsTableSetup] = useState(false);
  const [source, setSource] = useState<'supabase' | 'local'>('local');
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showSql, setShowSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<RankingEntry | null>(null);
  const myRowRef = useRef<HTMLButtonElement | null>(null);

  const fetchListOnly = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (opts?.silent) setRefreshing(true);
      else setLoading(true);

      const currentEntry = {
        displayName: preferences.userName || 'Você',
        username: preferences.username,
        bio: preferences.bio,
        avatarUrl: preferences.avatarUrl,
        breakdown,
      };

      const res = await fetchAllRankings(authUser?.id ?? null, currentEntry);
      setEntries(res.entries);
      setSource(res.source);
      setNeedsTableSetup(res.needsTableSetup);
      setFetchError(res.errorMessage ?? null);
      setLoading(false);
      setRefreshing(false);
    },
    [authUser?.id, preferences.userName, preferences.username, preferences.bio, preferences.avatarUrl, breakdown]
  );

  const loadLeaderboard = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (opts?.silent) setRefreshing(true);
      else setLoading(true);

      const currentEntry = {
        displayName: preferences.userName || 'Você',
        username: preferences.username,
        bio: preferences.bio,
        avatarUrl: preferences.avatarUrl,
        breakdown,
      };

      if (authUser) {
        await syncUserRankingScore(authUser, currentEntry, breakdown);
      }

      await fetchListOnly(opts);
    },
    [authUser, preferences.userName, preferences.username, preferences.bio, preferences.avatarUrl, breakdown, fetchListOnly]
  );

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  useEffect(() => {
    if (source !== 'supabase') return;
    return subscribeToRankingUpdates(() => {
      // Read-only refresh on Realtime events so we never trigger an upsert loop
      void fetchListOnly({ silent: true });
    });
  }, [source, fetchListOnly]);

  const myEntry = useMemo(() => entries.find((e) => e.isCurrentUser) ?? null, [entries]);
  const effectivePoints = Math.max(breakdown.totalPoints, myEntry?.points ?? 0);
  const effectiveProgressPct = Math.min(
    100,
    Math.round((effectivePoints / RANKING_TARGET_POINTS) * 10000) / 100
  );
  const winner100k = useMemo(
    () => entries.find((e) => e.points >= RANKING_TARGET_POINTS || Boolean(e.reached100kAt)) ?? null,
    [entries]
  );

  const top1 = entries[0] ?? null;
  const top2 = entries[1] ?? null;
  const top3 = entries[2] ?? null;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(RANKING_SQL_SCRIPT);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2400);
    } catch {
      setCopiedSql(false);
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* Card 1: Desafio 100k -> R$ 10.000 + Seu Progresso */}
      <section className="daybb-ranking-hero rounded-[24px] p-4 shadow-[0_8px_24px_rgba(208,92,137,0.16)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-2.5 py-1 text-[11px] font-extrabold text-[#B26E00]">
              <Trophy size={13} strokeWidth={2.5} />
              <span>Desafio {RANKING_PRIZE_BRL}</span>
            </div>
            <h2 className="mt-2 text-[17.5px] font-extrabold leading-[1.25] tracking-[-0.015em] text-[#241724]">
              Primeiro a bater 100.000 pts leva {RANKING_PRIZE_BRL}!
            </h2>
            <p className="mt-1 text-[12px] font-medium leading-[1.4] text-[#6B5461]">
              {winner100k
                ? `${winner100k.displayName} atingiu a meta${
                    winner100k.reached100kAt ? ` em ${formatReachedDate(winner100k.reached100kAt)}` : ''
                  }.`
                : 'Cumpra tarefas, hábitos, trilha, foco e sono para subir no ranking.'}
            </p>
          </div>

          <div className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-[18px] bg-white/80 shadow-[0_4px_14px_rgba(201,138,0,0.18)]">
            <Crown size={30} strokeWidth={2.1} className="text-[#D49100]" fill="#FDE08A" />
          </div>
        </div>

        <div className="mt-3.5 rounded-[16px] bg-white/70 p-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12.5px] font-bold text-[#241724]">
              Sua posição:{' '}
              <strong className="text-[#C85382] tabular-nums">
                {myEntry ? `${myEntry.rank}º lugar` : '—'}
              </strong>
            </span>
            <span className="text-[12.5px] font-extrabold text-[#C85382] tabular-nums">
              {formatPointsPt(effectivePoints)} / 100.000 pts
            </span>
          </div>

          <div className="mt-2 h-[8px] w-full overflow-hidden rounded-full bg-[#F3E2EC]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D05C89] via-[#EB8A52] to-[#F5B727] transition-all duration-500"
              style={{
                width: `${Math.max(effectivePoints > 0 ? 2 : 0, effectiveProgressPct)}%`,
              }}
            />
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-semibold text-[#7C6F7C]">
            <span className="tabular-nums">
              {effectiveProgressPct.toFixed(2)}% da meta · Hoje:{' '}
              <strong className="text-[#C85382]">
                {formatPointsPt(breakdown.todayPoints)}/{formatPointsPt(breakdown.dailyMaxPoints)}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#C85382]"
            >
              <span>Como pontuar</span>
              {showRules ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>

          {showRules && (
            <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-[#F0DCE6] pt-2.5 text-[11px]">
              {[
                {
                  label: 'Tarefa concluída',
                  limit: `máx. ${SCORE_RULES.maxTasksPerDay}/dia`,
                  pts: `+${SCORE_RULES.taskPoints} pts`,
                },
                {
                  label: 'Hábito feito',
                  limit: `máx. ${SCORE_RULES.maxHabitsPerDay}/dia`,
                  pts: `+${SCORE_RULES.habitPoints} pts`,
                },
                {
                  label: 'Trilha (por ⭐)',
                  limit: `máx. ${SCORE_RULES.maxStarsPerDay}⭐/dia`,
                  pts: `+${SCORE_RULES.starPoints} pts`,
                },
                {
                  label: 'Foco (por min)',
                  limit: `mín. ${SCORE_RULES.minFocusSessionMinutes}m · máx. ${SCORE_RULES.maxFocusMinutesPerDay}m`,
                  pts: `+${SCORE_RULES.focusPointsPerMinute} pts`,
                },
                {
                  label: 'Noite de sono',
                  limit: '1× por noite',
                  pts: `+${SCORE_RULES.sleepPoints} pts`,
                },
                {
                  label: 'Sequência (dia)',
                  limit: 'dias seguidos reais',
                  pts: `+${SCORE_RULES.streakDayPoints} pts`,
                },
              ].map((rule) => (
                <div
                  key={rule.label}
                  className="flex items-center justify-between gap-1.5 rounded-[10px] bg-white/85 px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold leading-tight text-[#4E404E]">
                      {rule.label}
                    </p>
                    <p className="truncate text-[9.5px] font-medium text-[#8B7A8B]">{rule.limit}</p>
                  </div>
                  <strong className="shrink-0 whitespace-nowrap font-extrabold text-[#C85382] tabular-nums">
                    {rule.pts}
                  </strong>
                </div>
              ))}
              <p className="col-span-2 mt-1 text-[10.5px] leading-[1.4] text-[#6E5F6E]">
                Limite diário de <strong>{formatPointsPt(SCORE_RULES.dailyMaxPoints)} pts/dia</strong>{' '}
                (mínimo de ~6 meses de uso real para atingir 100.000 pts). Datas futuras e sessões
                sem tempo real não contam. Prêmio válido para a primeira conta verificada.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Card 2: Pódio Ouro / Prata / Bronze */}
      <section className="daybb-card rounded-[24px] p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[16px] font-extrabold text-[#241724]">Pódio</h3>
          <button
            type="button"
            onClick={() => void loadLeaderboard({ silent: true })}
            disabled={refreshing}
            className="inline-flex items-center gap-1 rounded-full bg-[#FFF4F8] px-2.5 py-1 text-[11.5px] font-bold text-[#C85382] active:scale-95 disabled:opacity-60"
          >
            <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
            <span>Atualizar</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 items-end gap-2">
          <PodiumSlot rank={2} entry={top2} heightClass="h-[88px]" onSelect={setSelectedEntry} />
          <PodiumSlot rank={1} entry={top1} heightClass="h-[112px]" onSelect={setSelectedEntry} />
          <PodiumSlot rank={3} entry={top3} heightClass="h-[74px]" onSelect={setSelectedEntry} />
        </div>
      </section>

      {/* Card 3: Classificação completa (1º ao último colocado) */}
      <section className="daybb-card rounded-[24px] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-[16px] font-extrabold text-[#241724]">Ranking completo</h3>
            {source === 'supabase' && (
              <span className="h-2 w-2 rounded-full bg-[#2E9D66]" title="Conectado ao Supabase" />
            )}
          </div>
          <span className="rounded-full bg-[#FFF4F8] px-2.5 py-1 text-[11px] font-bold text-[#C85382] tabular-nums">
            {entries.length} {entries.length === 1 ? 'conta' : 'contas'}
          </span>
        </div>

        {/* Destaque exclusivo da própria conta logada */}
        {!loading && myEntry && (
          <div className="daybb-rank-row-me mt-3 flex items-center justify-between gap-2.5 rounded-[18px] px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E02875] text-[12px] font-extrabold text-white shadow-sm tabular-nums">
                {myEntry.rank}º
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-2 ring-[#E02875]">
                <EntryAvatar entry={myEntry} sizeClass="" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-extrabold text-[#241724]">
                  Sua posição · {myEntry.rank}º lugar
                </p>
                <p className="truncate text-[11px] font-bold text-[#C91F67] tabular-nums">
                  {formatPointsPt(myEntry.points)} pts
                  {myEntry.username ? ` · @${myEntry.username}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => myRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#C91F67] shadow-sm active:scale-95"
            >
              Ver linha
            </button>
          </div>
        )}

        {fetchError && (
          <p className="mt-2 rounded-[12px] bg-[#FFF1F3] px-3 py-2 text-[11.5px] font-semibold text-[#B3435E]">
            Não foi possível atualizar do Supabase agora: {fetchError}
          </p>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-8 text-[13px] font-semibold text-[#7C6F7C]">
            Carregando classificação...
          </div>
        ) : entries.length === 0 ? (
          <div className="py-6 text-center text-[13px] font-medium text-[#7C6F7C]">
            Nenhuma conta encontrada ainda.
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-2">
            {entries.map((entry) => {
              const isTop3 = entry.rank <= 3;
              const medal = isTop3 ? getMedalTheme(entry.rank) : null;
              const isMe = entry.isCurrentUser;
              return (
                <button
                  key={entry.userId}
                  ref={isMe ? myRowRef : undefined}
                  type="button"
                  onClick={() => setSelectedEntry(entry)}
                  className={`relative flex w-full items-center gap-2.5 overflow-hidden rounded-[16px] px-3 py-2.5 text-left transition-transform active:scale-[0.985] ${
                    isMe
                      ? 'daybb-rank-row-me'
                      : isTop3 && medal
                      ? medal.rowBg
                      : 'bg-[#F5F1F4]'
                  }`}
                >
                  {isMe && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-[4px] bg-[#E02875]"
                    />
                  )}

                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold tabular-nums ${
                      isTop3 && medal
                        ? `${medal.badgeBg} ${medal.badgeText} shadow-sm`
                        : isMe
                        ? 'bg-[#E02875] text-white shadow-sm'
                        : 'bg-white text-[#5C4E5C]'
                    }`}
                  >
                    {entry.rank === 1 ? (
                      <Crown size={15} strokeWidth={2.5} />
                    ) : isTop3 ? (
                      <Medal size={15} strokeWidth={2.3} />
                    ) : (
                      `${entry.rank}º`
                    )}
                  </div>

                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ${
                      isMe
                        ? 'ring-2 ring-[#E02875]'
                        : isTop3 && medal
                        ? `ring-2 ${medal.ring}`
                        : ''
                    }`}
                  >
                    <EntryAvatar entry={entry} sizeClass="" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-[13.5px] font-extrabold text-[#241724]">
                        {entry.displayName}
                      </p>
                      {isMe && (
                        <span className="shrink-0 rounded-full bg-[#E02875] px-1.5 py-[1px] text-[9.5px] font-extrabold uppercase tracking-wide text-white shadow-sm">
                          Você
                        </span>
                      )}
                      {entry.rank <= 3 && medal && (
                        <span
                          className={`shrink-0 text-[10px] font-extrabold uppercase tracking-wide ${medal.iconColor}`}
                        >
                          {medal.label}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] font-medium text-[#7C6F7C] tabular-nums">
                      <span className="truncate">
                        {entry.username ? `@${entry.username}` : `${entry.rank}º colocado`}
                      </span>
                      {entry.streak > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-0.5">
                          <DaybbIcon name="flame" size={11} />
                          {entry.streak}d
                        </span>
                      )}
                      {entry.points >= RANKING_TARGET_POINTS && (
                        <span className="shrink-0 font-bold text-[#2C7F54]">100k!</span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-[14.5px] font-extrabold leading-tight text-[#241724] tabular-nums">
                      {formatPointsPt(entry.points)}
                    </p>
                    <p className="text-[10px] font-semibold text-[#7C6F7C]">pts</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {needsTableSetup && (
          <div className="mt-3.5 rounded-[16px] border border-[#F0DCE6] bg-[#FFF8FB] p-3">
            <button
              type="button"
              onClick={() => setShowSql((v) => !v)}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="flex items-center gap-2 text-[12px] font-bold text-[#241724]">
                <Database size={14} className="shrink-0 text-[#C85382]" />
                <span>Ativar ranking global no Supabase</span>
              </span>
              {showSql ? (
                <ChevronUp size={15} className="shrink-0 text-[#7C6F7C]" />
              ) : (
                <ChevronDown size={15} className="shrink-0 text-[#7C6F7C]" />
              )}
            </button>

            {showSql && (
              <div className="mt-2.5 flex flex-col gap-2">
                <p className="text-[11.5px] leading-[1.4] text-[#6E5F6E]">
                  Para reunir <strong>todas as contas de todos os celulares</strong> com foto,
                  @username e bio (e liberar permissão de leitura/escrita), cole o SQL abaixo uma
                  vez no SQL Editor do Supabase.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopySql()}
                  className="daybb-cta flex h-[36px] items-center justify-center gap-1.5 rounded-[12px] text-[12.5px] font-bold text-white"
                >
                  {copiedSql ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedSql ? 'SQL copiado!' : 'Copiar SQL do ranking'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Mini Public Profile Card Modal */}
      {selectedEntry && (
        <div
          className="daybb-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#2B1726]/40 px-5 backdrop-blur-sm"
          onClick={() => setSelectedEntry(null)}
        >
          <div
            className="daybb-pop w-full max-w-[360px] rounded-[28px] bg-[#FFF8FC] p-5 shadow-[0_18px_48px_rgba(36,23,36,0.28)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                aria-label="Fechar perfil"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#5A4858] shadow-sm"
              >
                <X size={16} strokeWidth={2.3} />
              </button>
            </div>

            <div className="-mt-4 flex flex-col items-center text-center">
              <div
                className={`flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-white shadow-[0_8px_22px_rgba(208,92,137,0.2)] ${
                  selectedEntry.rank <= 3
                    ? `ring-[3px] ${getMedalTheme(selectedEntry.rank).ring}`
                    : 'ring-2 ring-[#F4C4D8]'
                }`}
              >
                <EntryAvatar entry={selectedEntry} sizeClass="" textClass="text-[22px]" />
              </div>

              <span className="mt-2.5 rounded-full bg-[#FFF0F6] px-2.5 py-0.5 text-[11px] font-extrabold text-[#C85382]">
                {selectedEntry.rank}º lugar
                {selectedEntry.rank <= 3 ? ` · ${getMedalTheme(selectedEntry.rank).label}` : ''}
              </span>

              <h4 className="mt-1.5 text-[18px] font-extrabold text-[#241724]">
                {selectedEntry.displayName}
              </h4>
              {selectedEntry.username && (
                <p className="text-[12.5px] font-bold text-[#C85382]">
                  @{selectedEntry.username}
                </p>
              )}

              {selectedEntry.bio && (
                <p className="mt-2 rounded-[14px] bg-white px-3.5 py-2 text-[12.5px] leading-[1.4] text-[#5C4E5C]">
                  {selectedEntry.bio}
                </p>
              )}

              <div className="mt-4 grid w-full grid-cols-2 gap-2">
                <div className="rounded-[14px] bg-[#FFF4F8] px-3 py-2">
                  <p className="text-[16px] font-extrabold text-[#C85382] tabular-nums">
                    {formatPointsPt(selectedEntry.points)}
                  </p>
                  <p className="text-[10.5px] font-semibold text-[#7C6F7C]">pontos</p>
                </div>
                <div className="rounded-[14px] bg-[#F5F1F4] px-3 py-2">
                  <p className="text-[16px] font-extrabold text-[#241724] tabular-nums">
                    {selectedEntry.streak}d
                  </p>
                  <p className="text-[10.5px] font-semibold text-[#7C6F7C]">melhor sequência</p>
                </div>
              </div>

              <div className="mt-2 grid w-full grid-cols-3 gap-1.5 text-center">
                {[
                  { label: 'Tarefas', value: selectedEntry.tasksCompleted },
                  { label: 'Hábitos', value: selectedEntry.habitsCompleted },
                  { label: 'Foco', value: `${selectedEntry.focusMinutes}m` },
                ].map((s) => (
                  <div key={s.label} className="rounded-[12px] bg-white py-2">
                    <p className="text-[13px] font-extrabold text-[#241724] tabular-nums">
                      {s.value}
                    </p>
                    <p className="text-[10px] font-medium text-[#7C6F7C]">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PodiumSlot({
  rank,
  entry,
  heightClass,
  onSelect,
}: {
  rank: 1 | 2 | 3;
  entry: RankingEntry | null;
  heightClass: string;
  onSelect: (entry: RankingEntry) => void;
}) {
  const theme = getMedalTheme(rank);

  return (
    <button
      type="button"
      disabled={!entry}
      onClick={() => entry && onSelect(entry)}
      className="flex flex-col items-center disabled:cursor-default active:scale-[0.98]"
    >
      <div className="relative mb-2 flex flex-col items-center">
        {rank === 1 && (
          <Crown
            size={20}
            strokeWidth={2.2}
            className="mb-0.5 text-[#D49100]"
            fill="#FDE08A"
          />
        )}
        <div
          className={`flex items-center justify-center overflow-hidden rounded-full ${
            rank === 1 ? 'h-14 w-14' : 'h-11 w-11'
          } ${
            entry
              ? `bg-white ring-[3px] ${theme.ring} shadow-[0_6px_16px_rgba(36,23,36,0.12)]`
              : 'border-2 border-dashed border-[#DFCBD5] bg-[#F8F3F6]'
          }`}
        >
          {entry ? (
            <EntryAvatar entry={entry} sizeClass="" textClass="text-[13px]" />
          ) : (
            <span className="text-[12px] font-bold text-[#B3A4AE]">—</span>
          )}
        </div>
      </div>

      <div
        className={`relative flex w-full flex-col items-center justify-center rounded-t-[18px] rounded-b-[12px] px-1.5 py-2 text-center ${heightClass} ${
          entry ? theme.pedestal : 'border border-dashed border-[#DFCBD5] bg-[#F8F3F6]'
        } ${entry?.isCurrentUser ? 'daybb-podium-me-ring' : ''}`}
      >
        {entry?.isCurrentUser && (
          <span className="absolute -top-2.5 rounded-full bg-[#E02875] px-2 py-[1px] text-[9px] font-extrabold uppercase tracking-wide text-white shadow-sm">
            Você
          </span>
        )}
        <span
          className={`inline-flex items-center gap-0.5 rounded-full px-2 py-[1px] text-[10px] font-extrabold ${
            entry ? `${theme.badgeBg} ${theme.badgeText}` : 'bg-[#EAE1E6] text-[#8A7583]'
          }`}
        >
          {rank}º {theme.label}
        </span>
        <p className="mt-1 w-full truncate text-[12px] font-extrabold text-[#241724]">
          {entry ? entry.displayName : 'Vaga aberta'}
        </p>
        <p className="mt-0.5 text-[11px] font-extrabold text-[#5C4E5C] tabular-nums">
          {entry ? `${formatPointsPt(entry.points)} pts` : '0 pts'}
        </p>
      </div>
    </button>
  );
}
