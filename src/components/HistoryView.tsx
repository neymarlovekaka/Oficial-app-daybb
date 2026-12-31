import { useMemo, useState } from 'react';
import { Calendar, Check, ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from 'lucide-react';
import { MOOD_RESPONSES, formatMinutes } from '../data/daybbData';
import type { HistoryPeriod, UserPreferences } from '../types/daybb';
import {
  DEFAULT_DAILY_GOALS,
  formatFullDatePt,
  formatMonthYearPt,
  formatRangePt,
  getComputedAchievements,
  getDayNum,
  getDaySnapshot,
  getMonthCalendarCells,
  getTodayKey,
  getWeekKeysFromStart,
  getWeekStartMonday,
  getWeekStats,
  getWeekdayShort,
  parseDateKey,
  shiftDateKey,
} from '../utils/routineStore';
import { DaybbIcon } from './DaybbIcon';
import { getUserAvatarSrc } from '../utils/profileUtils';

interface HistoryViewProps {
  preferences: UserPreferences;
  onOpenProfile: () => void;
}

const WEEKDAY_HEADERS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export function HistoryView({ preferences, onOpenProfile }: HistoryViewProps) {
  const todayKey = getTodayKey();
  const todayDate = parseDateKey(todayKey);

  const [period, setPeriod] = useState<HistoryPeriod>('semana');
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [monthCursor, setMonthCursor] = useState({
    year: todayDate.getFullYear(),
    month: todayDate.getMonth(),
  });

  const currentMonday = useMemo(
    () => shiftDateKey(getWeekStartMonday(todayKey), weekOffset * 7),
    [todayKey, weekOffset]
  );
  const weekKeys = useMemo(() => getWeekKeysFromStart(currentMonday), [currentMonday]);
  const prevWeekKeys = useMemo(
    () => getWeekKeysFromStart(shiftDateKey(currentMonday, -7)),
    [currentMonday]
  );

  const weekStats = useMemo(() => getWeekStats(preferences, weekKeys), [preferences, weekKeys]);
  const prevWeekStats = useMemo(
    () => getWeekStats(preferences, prevWeekKeys),
    [preferences, prevWeekKeys]
  );

  const activeDay = useMemo(
    () => getDaySnapshot(preferences, selectedDateKey),
    [preferences, selectedDateKey]
  );

  const monthCells = useMemo(
    () => getMonthCalendarCells(monthCursor.year, monthCursor.month),
    [monthCursor]
  );
  const monthKeys = useMemo(
    () => monthCells.filter((k): k is string => k !== null),
    [monthCells]
  );
  const monthStats = useMemo(() => getWeekStats(preferences, monthKeys), [preferences, monthKeys]);
  const monthLabel = formatMonthYearPt(monthCursor.year, monthCursor.month);

  const goals = preferences.dailyGoals ?? DEFAULT_DAILY_GOALS;
  const targetActionsPerDay = Math.max(1, goals.tasksPerDay + goals.habitsPerDay);

  const maxWeekActions = Math.max(
    targetActionsPerDay,
    4,
    ...weekStats.snapshots.map((s) => s.totalActionsCompleted)
  );
  const goalLinePercent = Math.min(86, Math.max(18, (targetActionsPerDay / maxWeekActions) * 100));

  const weekDelta = weekStats.totalActions - prevWeekStats.totalActions;
  const achievements = useMemo(() => getComputedAchievements(preferences), [preferences]);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const handleShiftPeriod = (dir: -1 | 1) => {
    if (period === 'dia') {
      const nextKey = shiftDateKey(selectedDateKey, dir);
      if (nextKey > todayKey) return;
      setSelectedDateKey(nextKey);
      const nextWeekMon = getWeekStartMonday(nextKey);
      const thisMon = getWeekStartMonday(todayKey);
      const diffDays = Math.round(
        (parseDateKey(nextWeekMon).getTime() - parseDateKey(thisMon).getTime()) / 86400000
      );
      setWeekOffset(Math.round(diffDays / 7));
    } else if (period === 'semana') {
      const next = weekOffset + dir;
      if (next > 0) return;
      setWeekOffset(next);
      const nextMon = shiftDateKey(getWeekStartMonday(todayKey), next * 7);
      setSelectedDateKey(next === 0 ? todayKey : nextMon);
    } else {
      setMonthCursor((prev) => {
        const d = new Date(prev.year, prev.month + dir, 1);
        const now = new Date();
        if (
          d.getFullYear() > now.getFullYear() ||
          (d.getFullYear() === now.getFullYear() && d.getMonth() > now.getMonth())
        ) {
          return prev;
        }
        return { year: d.getFullYear(), month: d.getMonth() };
      });
    }
  };

  const isAtLatest =
    period === 'dia'
      ? selectedDateKey >= todayKey
      : period === 'semana'
      ? weekOffset >= 0
      : monthCursor.year === todayDate.getFullYear() && monthCursor.month === todayDate.getMonth();

  const mainCount =
    period === 'dia'
      ? activeDay.totalActionsCompleted
      : period === 'mes'
      ? monthStats.totalActions
      : weekStats.totalActions;

  const tasksDisplay =
    period === 'dia'
      ? `${activeDay.tasksCompleted}/${activeDay.tasksTotal}`
      : period === 'mes'
      ? `${monthStats.tasksCompleted}`
      : `${weekStats.tasksCompleted}`;

  const habitsDisplay =
    period === 'dia'
      ? `${activeDay.habitsCompleted}/${activeDay.habitsTotal}`
      : period === 'mes'
      ? `${monthStats.habitsCompleted}`
      : `${weekStats.habitsCompleted}`;

  const focusDisplay = formatMinutes(
    period === 'dia'
      ? activeDay.focusMinutes
      : period === 'mes'
      ? monthStats.focusMinutes
      : weekStats.focusMinutes
  );

  return (
    <div className="daybb-stagger flex flex-col gap-3.5 px-4 pb-[calc(126px+env(safe-area-inset-bottom))] pt-5">
      {/* Compact Header + Period Controls */}
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Abrir perfil e preferências"
          className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-[2px] shadow-[0_3px_10px_rgba(190,95,138,0.16)] transition-transform active:scale-95"
        >
          <img
            src={getUserAvatarSrc(preferences.avatarUrl)}
            alt={preferences.userName || 'Perfil'}
            className="h-full w-full rounded-full object-cover"
          />
        </button>

        <h1 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#241724]">
          Evolução
        </h1>

        <div className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3 shadow-[0_3px_12px_rgba(190,95,138,0.1)]">
          <Calendar size={14} strokeWidth={2.2} className="text-[#D05C89]" />
          <span className="whitespace-nowrap text-[12px] font-semibold text-[#241724]">
            {monthLabel}
          </span>
        </div>
      </header>

      <div className="grid grid-cols-3 rounded-full bg-[#EEEAEF] p-1">
        {(
          [
            { id: 'dia', label: 'Dia' },
            { id: 'semana', label: 'Semana' },
            { id: 'mes', label: 'Mês' },
          ] as const
        ).map((item) => {
          const active = period === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`h-[34px] rounded-full text-[13.5px] font-bold transition-all ${
                active
                  ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.3)]'
                  : 'text-[#4D3F4D] hover:text-[#241724]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between px-2">
        <button
          type="button"
          onClick={() => handleShiftPeriod(-1)}
          aria-label="Período anterior"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#7A6B7A] hover:bg-white/70"
        >
          <ChevronLeft size={20} strokeWidth={2.2} />
        </button>

        <span className="text-[14.5px] font-bold text-[#241724] tabular-nums">
          {period === 'dia'
            ? formatFullDatePt(selectedDateKey)
            : period === 'mes'
            ? monthLabel
            : formatRangePt(weekKeys)}
        </span>

        <button
          type="button"
          disabled={isAtLatest}
          onClick={() => handleShiftPeriod(1)}
          aria-label="Próximo período"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#7A6B7A] hover:bg-white/70 disabled:text-[#D5C9D0]"
        >
          <ChevronRight size={20} strokeWidth={2.2} />
        </button>
      </div>

      {period !== 'mes' && (
        <div className="grid grid-cols-7 gap-1.5">
          {weekStats.snapshots.map((snap) => {
            const active = snap.dateKey === selectedDateKey;
            const pct = Math.min(100, snap.progressPct);
            const r = 13.5;
            const c = 2 * Math.PI * r;
            const offset = c * (1 - pct / 100);
            const isFuture = snap.dateKey > todayKey;

            return (
              <button
                key={snap.dateKey}
                type="button"
                disabled={isFuture}
                onClick={() => setSelectedDateKey(snap.dateKey)}
                className={`flex flex-col items-center gap-1 rounded-[14px] py-1.5 transition-all active:scale-95 ${
                  active
                    ? 'border-[1.5px] border-[#DF89AC] bg-[#FFF0F6] shadow-[0_4px_12px_rgba(208,92,137,0.12)]'
                    : isFuture
                    ? 'bg-white/45 opacity-55'
                    : 'bg-white/90 shadow-[0_2px_8px_rgba(190,95,138,0.05)] hover:bg-white'
                }`}
              >
                <span
                  className={`text-[10.5px] font-semibold ${
                    active ? 'text-[#C85382]' : 'text-[#5C4E5C]'
                  }`}
                >
                  {getWeekdayShort(snap.dateKey)}
                </span>
                <div className="relative flex h-[32px] w-[32px] items-center justify-center">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 34 34">
                    <circle
                      cx="17"
                      cy="17"
                      r={r}
                      fill="none"
                      stroke={active ? '#F6D1E0' : '#EFE9EE'}
                      strokeWidth="3.2"
                    />
                    <circle
                      cx="17"
                      cy="17"
                      r={r}
                      fill="none"
                      stroke={active ? '#DE709D' : '#CC6490'}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeDasharray={c}
                      strokeDashoffset={offset}
                    />
                  </svg>
                  <span className="absolute text-[11px] font-bold text-[#241724] tabular-nums">
                    {getDayNum(snap.dateKey)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Card 1: Unified Summary + Chart / Details / Calendar */}
      <section className="daybb-card rounded-[24px] p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-[36px] font-extrabold leading-none tracking-[-0.03em] text-[#C85482] tabular-nums">
                {mainCount}
              </span>
              <span className="text-[13px] font-medium text-[#7C6F7C]">
                {mainCount === 1 ? 'ação concluída' : 'ações concluídas'}
              </span>
            </div>

            {period === 'semana' && (
              <div className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold">
                {weekDelta >= 0 ? (
                  <TrendingUp size={14} strokeWidth={2.4} className="shrink-0 text-[#2E9D66]" />
                ) : (
                  <TrendingDown size={14} strokeWidth={2.4} className="shrink-0 text-[#C85382]" />
                )}
                <span className="text-[#5C515C]">
                  {prevWeekStats.totalActions === 0 && weekStats.totalActions === 0
                    ? 'Comece hoje para acompanhar sua semana.'
                    : `${weekDelta >= 0 ? '+' : ''}${weekDelta} vs. semana anterior`}
                </span>
              </div>
            )}

            {period === 'dia' && (
              <p className="mt-1.5 text-[12px] font-semibold text-[#5C515C]">
                {activeDay.isProductive
                  ? 'Dia produtivo!'
                  : activeDay.totalActionsCompleted > 0 || activeDay.focusMinutes > 0
                  ? 'Bom ritmo neste dia.'
                  : 'Sem registros ainda neste dia.'}
              </p>
            )}
          </div>

          <span className="shrink-0 rounded-full bg-[#FFF4F8] px-2.5 py-1 text-[11px] font-bold text-[#C85382] tabular-nums">
            {period === 'dia'
              ? `${activeDay.progressPct}%`
              : period === 'mes'
              ? `${monthStats.productiveDays} dias`
              : `${weekStats.consistencyPct}%`}
          </span>
        </div>

        {/* Compact 3-chip stats row */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { label: 'Tarefas', value: tasksDisplay },
            { label: 'Hábitos', value: habitsDisplay },
            { label: 'Foco', value: focusDisplay },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-[14px] bg-[#FFF8FB] px-2.5 py-2 text-center"
            >
              <p className="text-[15px] font-extrabold leading-tight text-[#241724] tabular-nums">
                {item.value}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-[#7C6F7C]">{item.label}</p>
            </div>
          ))}
        </div>

        {/* Dynamic view body inside the same card */}
        <div className="mt-5 border-t border-[#F0E9EE] pt-4">
          {period === 'semana' && (
            <div key={`semana-${weekOffset}`} className="daybb-soft-switch">
              <div className="mb-3 flex items-center justify-between text-[12px]">
                <span className="font-bold text-[#241724]">Consistência semanal</span>
                <span className="font-medium text-[#7C6F7C] tabular-nums">
                  Meta: {targetActionsPerDay}/dia
                </span>
              </div>

              <div className="relative flex gap-2">
                <div className="flex h-[120px] flex-col justify-between text-right text-[10.5px] font-medium leading-none text-[#8A7D8A] tabular-nums">
                  <span>{maxWeekActions}</span>
                  <span>{Math.round(maxWeekActions / 2)}</span>
                  <span>0</span>
                </div>

                <div className="relative flex flex-1 flex-col">
                  <div className="relative h-[120px]">
                    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                      <div className="border-t border-[#F0E9EE]" />
                      <div className="border-t border-[#F0E9EE]" />
                      <div className="border-t border-[#EAE2E8]" />
                    </div>

                    <div
                      className="pointer-events-none absolute inset-x-0 z-20 border-t-[1.5px] border-dashed border-[#D87EA3]"
                      style={{ bottom: `${goalLinePercent}%` }}
                    />

                    <div className="relative z-10 grid h-full grid-cols-7 items-end gap-2 px-1">
                      {weekStats.snapshots.map((snap, idx) => {
                        const active = snap.dateKey === selectedDateKey;
                        const count = snap.totalActionsCompleted;
                        const pct =
                          count > 0 ? Math.max(10, Math.min(100, (count / maxWeekActions) * 100)) : 0;
                        return (
                          <button
                            key={snap.dateKey}
                            type="button"
                            onClick={() => setSelectedDateKey(snap.dateKey)}
                            className="flex h-full flex-col items-center justify-end"
                            aria-label={`${formatFullDatePt(snap.dateKey)}: ${count} ações`}
                          >
                            {count > 0 && (
                              <span
                                className="daybb-bar-grow w-full max-w-[28px] rounded-t-[7px] transition-all duration-300"
                                style={{
                                  height: `${pct}%`,
                                  animationDelay: `${idx * 35}ms`,
                                  background: active
                                    ? 'linear-gradient(180deg, #E27AA5 0%, #F4B3CD 100%)'
                                    : 'linear-gradient(180deg, #F4B7CF 0%, #FCE1EC 100%)',
                                }}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-7 text-center">
                    {weekStats.snapshots.map((snap) => (
                      <span
                        key={snap.dateKey}
                        className={`text-[11px] ${
                          snap.dateKey === selectedDateKey
                            ? 'font-bold text-[#241724]'
                            : 'font-medium text-[#6A5C6A]'
                        }`}
                      >
                        {getWeekdayShort(snap.dateKey)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {period === 'dia' && (
            <div key={`dia-${selectedDateKey}`} className="daybb-soft-switch flex flex-col gap-2.5">
              {[
                {
                  label: 'Tarefas',
                  value: `${activeDay.tasksCompleted}/${activeDay.tasksTotal}`,
                  pct:
                    activeDay.tasksTotal > 0
                      ? (activeDay.tasksCompleted / activeDay.tasksTotal) * 100
                      : 0,
                  bar: 'bg-[#D05C89]',
                },
                {
                  label: 'Hábitos',
                  value: `${activeDay.habitsCompleted}/${activeDay.habitsTotal}`,
                  pct:
                    activeDay.habitsTotal > 0
                      ? (activeDay.habitsCompleted / activeDay.habitsTotal) * 100
                      : 0,
                  bar: 'bg-[#2EAE6D]',
                },
                {
                  label: 'Trilha',
                  value: `${activeDay.routineCompleted}/${activeDay.routineTotal}`,
                  pct:
                    activeDay.routineTotal > 0
                      ? (activeDay.routineCompleted / activeDay.routineTotal) * 100
                      : 0,
                  bar: 'bg-[#E69324]',
                },
                {
                  label: 'Foco',
                  value: `${activeDay.focusCount} (${formatMinutes(activeDay.focusMinutes)})`,
                  pct: Math.min(
                    100,
                    (activeDay.focusMinutes / Math.max(1, goals.focusMinutesPerDay)) * 100
                  ),
                  bar: 'bg-[#8E68D4]',
                },
              ].map((row) => (
                <div key={row.label} className="rounded-[13px] bg-[#FFF8FB] px-3 py-2">
                  <div className="flex items-baseline justify-between text-[12.5px]">
                    <span className="font-bold text-[#241724]">{row.label}</span>
                    <span className="font-bold text-[#6E5F6E] tabular-nums">{row.value}</span>
                  </div>
                  <div className="mt-1.5 h-[6px] w-full overflow-hidden rounded-full bg-[#F1E6EC]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${row.bar}`}
                      style={{ width: `${Math.round(row.pct)}%` }}
                    />
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap gap-2 pt-0.5 text-[12px]">
                <span className="rounded-[12px] bg-[#F5F1F4] px-3 py-1.5 font-semibold text-[#5C4E5C]">
                  Sono:{' '}
                  <strong className="text-[#241724]">
                    {activeDay.sleepLogged ? `${activeDay.sleepWindDownPct}%` : '—'}
                  </strong>
                </span>
                {activeDay.mood && (
                  <span className="flex items-center gap-1 rounded-[12px] bg-[#F5F1F4] px-3 py-1.5 font-semibold text-[#241724]">
                    <DaybbIcon emoji={MOOD_RESPONSES[activeDay.mood].emoji} size={14} />
                    {MOOD_RESPONSES[activeDay.mood].label}
                  </span>
                )}
              </div>
            </div>
          )}

          {period === 'mes' && (
            <div key={`mes-${monthLabel}`} className="daybb-soft-switch">
              <div className="grid grid-cols-7 gap-1 text-center">
                {WEEKDAY_HEADERS.map((wd) => (
                  <span key={wd} className="pb-1 text-[10.5px] font-bold text-[#8A7583]">
                    {wd}
                  </span>
                ))}
                {monthCells.map((key, idx) => {
                  if (!key) return <span key={`blank-${idx}`} className="h-9" />;
                  const snap = getDaySnapshot(preferences, key);
                  const isToday = key === todayKey;
                  const isSelected = key === selectedDateKey;
                  const count = snap.totalActionsCompleted + (snap.focusMinutes > 0 ? 1 : 0);
                  const tone =
                    count >= 4
                      ? 'bg-[#D05C89] text-white'
                      : count >= 2
                      ? 'bg-[#F4B6D0] text-[#5C243D]'
                      : count >= 1 || snap.sleepLogged
                      ? 'bg-[#FEE3EE] text-[#9E3F66]'
                      : 'bg-[#F5F1F4] text-[#6E5F6E]';

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSelectedDateKey(key);
                        setPeriod('dia');
                      }}
                      className={`flex h-9 items-center justify-center rounded-[10px] text-[12px] font-bold tabular-nums transition-transform active:scale-95 ${tone} ${
                        isSelected ? 'ring-2 ring-[#241724]' : isToday ? 'ring-2 ring-[#D05C89]' : ''
                      }`}
                    >
                      {getDayNum(key)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-3.5 flex items-center gap-2 text-[12.5px] font-medium text-[#524552]">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2FB36D] text-white">
              <Check size={12} strokeWidth={3} />
            </span>
            <span className="tabular-nums">
              {period === 'mes'
                ? `${monthStats.productiveDays} dias produtivos em ${monthLabel}`
                : `${weekStats.productiveDays} de 7 dias produtivos na semana`}
            </span>
          </div>
        </div>
      </section>

      {/* Card 2: Compact Weekly Goals + Achievements */}
      <section className="daybb-card rounded-[24px] p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16.5px] font-extrabold text-[#241724]">Metas da semana</h2>
          <div className="flex items-center gap-2 rounded-full bg-[#FFF4F8] px-2.5 py-1">
            <img
              src="/assets/ivi/ivi_achieve_wave.png"
              alt="Ivi"
              className="h-5 w-5 rounded-full object-contain"
            />
            <span className="text-[11.5px] font-bold text-[#C85382] tabular-nums">
              {unlockedCount}/{achievements.length} conquistas
            </span>
          </div>
        </div>

        <div className="mt-3.5 flex flex-col gap-2.5">
          {[
            {
              label: 'Tarefas',
              current: weekStats.tasksCompleted,
              target: goals.tasksPerDay * 7,
              unit: '',
              bar: 'bg-[#D05C89]',
            },
            {
              label: 'Hábitos',
              current: weekStats.habitsCompleted,
              target: goals.habitsPerDay * 7,
              unit: '',
              bar: 'bg-[#2EAE6D]',
            },
            {
              label: 'Foco',
              current: weekStats.focusMinutes,
              target: goals.focusMinutesPerDay * 7,
              unit: ' min',
              bar: 'bg-[#8E68D4]',
            },
          ].map((g) => {
            const pct = Math.min(100, Math.round((g.current / Math.max(1, g.target)) * 100));
            return (
              <div key={g.label}>
                <div className="flex items-baseline justify-between text-[12.5px]">
                  <span className="font-bold text-[#241724]">{g.label}</span>
                  <span className="font-semibold text-[#7C6F7C] tabular-nums">
                    {g.current}/{g.target}
                    {g.unit} · {pct}%
                  </span>
                </div>
                <div className="mt-1 h-[7px] w-full overflow-hidden rounded-full bg-[#F3EDF1]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${g.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
