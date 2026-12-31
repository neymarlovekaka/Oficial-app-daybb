import { useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Minus, Plus } from 'lucide-react';
import { DEFAULT_PREFERENCES, formatMinutes } from '../data/daybbData';
import type { DailyGoals, RoutineTask, UserPreferences } from '../types/daybb';
import {
  DEFAULT_DAILY_GOALS,
  getBestStreak,
  getComputedAchievements,
  getGlobalStreak,
  getTodayKey,
  getWeekKeysFromStart,
  getWeekStartMonday,
  getWeekStats,
  getWeekdayShort,
} from '../utils/routineStore';
import { RoutinePath } from './RoutinePath';
import { RankingView } from './RankingView';
import { DaybbIcon } from './DaybbIcon';
import { getUserAvatarSrc } from '../utils/profileUtils';

export type ProgressSubTab = 'trilha' | 'metas' | 'ranking';

interface ProgressViewProps {
  preferences: UserPreferences;
  authUser: User | null;
  initialSubTab?: ProgressSubTab;
  onSubTabChange?: (tab: ProgressSubTab) => void;
  onUpdateDailyGoals: (goals: DailyGoals) => void;
  onToggleRoutineTask: (id: string) => void;
  onUpdateTaskReminder: (id: string, time: string | undefined) => void;
  onToggleTaskReminderEnabled?: (id: string) => void;
  onAddRoutineTask: (task: Omit<RoutineTask, 'id' | 'completed'>) => void;
  onRemoveRoutineTask: (id: string) => void;
  onResetRoutineDay: () => void;
  onStartFocus: () => void;
  onTestTaskNotification: (task: RoutineTask) => void;
  onOpenProfile: () => void;
}

export function ProgressView({
  preferences,
  authUser,
  initialSubTab = 'trilha',
  onSubTabChange,
  onUpdateDailyGoals,
  onToggleRoutineTask,
  onUpdateTaskReminder,
  onToggleTaskReminderEnabled,
  onAddRoutineTask,
  onRemoveRoutineTask,
  onResetRoutineDay,
  onStartFocus,
  onTestTaskNotification,
  onOpenProfile,
}: ProgressViewProps) {
  const [subTab, setSubTab] = useState<ProgressSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const handleSelectSubTab = (tab: ProgressSubTab) => {
    setSubTab(tab);
    onSubTabChange?.(tab);
  };

  const todayKey = getTodayKey();
  const routineTasks = preferences.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
  const routineStars = preferences.routineStars ?? 0;
  const goals = preferences.dailyGoals ?? DEFAULT_DAILY_GOALS;

  const streak = useMemo(() => getGlobalStreak(preferences, todayKey), [preferences, todayKey]);
  const bestStreak = useMemo(() => getBestStreak(preferences), [preferences]);
  const weekKeys = useMemo(() => getWeekKeysFromStart(getWeekStartMonday(todayKey)), [todayKey]);
  const weekStats = useMemo(() => getWeekStats(preferences, weekKeys), [preferences, weekKeys]);
  const achievements = useMemo(() => getComputedAchievements(preferences), [preferences]);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const weeklyFocusGoal = goals.focusMinutesPerDay * 7;
  const focusPct = Math.min(
    100,
    Math.round((weekStats.focusMinutes / Math.max(1, weeklyFocusGoal)) * 100)
  );
  const r = 32;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - focusPct / 100);

  return (
    <div className="daybb-stagger flex flex-col gap-3.5 px-4 pb-[calc(126px+env(safe-area-inset-bottom))] pt-5">
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Abrir perfil"
          className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-white p-[2px] shadow-[0_3px_10px_rgba(190,95,138,0.16)] transition-transform active:scale-95"
        >
          <img
            src={getUserAvatarSrc(preferences.avatarUrl)}
            alt={preferences.userName || 'Perfil'}
            className="h-full w-full rounded-full object-cover"
          />
        </button>

        <h1 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#241724]">
          {subTab === 'trilha'
            ? 'Trilha do Dia'
            : subTab === 'ranking'
            ? 'Ranking'
            : 'Metas & Conquistas'}
        </h1>

        <div className="w-11" aria-hidden="true" />
      </header>

      <div className="grid grid-cols-3 rounded-full bg-[#EEEAEF] p-1">
        {(
          [
            { id: 'trilha', label: 'Trilha' },
            { id: 'metas', label: 'Metas' },
            { id: 'ranking', label: 'Ranking' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelectSubTab(item.id)}
            className={`h-[34px] rounded-full text-[13px] font-bold transition-all duration-200 ${
              subTab === item.id
                ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.3)]'
                : 'text-[#4D3F4D] hover:text-[#241724]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {subTab === 'trilha' ? (
        <div key="trilha-panel" className="daybb-soft-switch">
          <RoutinePath
            tasks={routineTasks}
            stars={routineStars}
            onToggleTask={onToggleRoutineTask}
            onUpdateReminder={onUpdateTaskReminder}
            onToggleReminderEnabled={onToggleTaskReminderEnabled}
            onAddTask={onAddRoutineTask}
            onRemoveTask={onRemoveRoutineTask}
            onResetDay={onResetRoutineDay}
            onStartFocus={onStartFocus}
            onTestTaskNotification={onTestTaskNotification}
          />
        </div>
      ) : subTab === 'ranking' ? (
        <div key="ranking-panel" className="daybb-soft-switch">
          <RankingView preferences={preferences} authUser={authUser} />
        </div>
      ) : (
        <div key="metas-panel" className="daybb-soft-switch flex flex-col gap-3.5">
          {/* Card 1: Streak + Weekly Focus Ring + 7-day strip */}
          <section className="daybb-card rounded-[24px] p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-1 flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <DaybbIcon name="flame" size={24} />
                  <span className="text-[24px] font-extrabold tracking-[-0.02em] text-[#241724] tabular-nums">
                    {streak} {streak === 1 ? 'dia' : 'dias'}
                  </span>
                </div>
                <p className="text-[12.5px] font-semibold text-[#C85382]">
                  {bestStreak > 0
                    ? `Recorde: ${bestStreak} ${bestStreak === 1 ? 'dia' : 'dias'}`
                    : 'Comece sua sequência hoje'}
                </p>
                <p className="mt-0.5 text-[12px] text-[#7C6F7C]">
                  Foco semanal:{' '}
                  <strong className="text-[#241724] tabular-nums">
                    {formatMinutes(weekStats.focusMinutes)}
                  </strong>
                </p>
              </div>

              <div className="relative flex h-[78px] w-[78px] shrink-0 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 80 80">
                  <circle cx="40" cy="40" r={r} fill="none" stroke="#F4E6EC" strokeWidth="7.5" />
                  <circle
                    cx="40"
                    cy="40"
                    r={r}
                    fill="none"
                    stroke="#D05C89"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                    strokeDasharray={c}
                    strokeDashoffset={offset}
                    className="transition-all duration-500"
                  />
                </svg>
                <span className="absolute text-[15px] font-extrabold text-[#241724] tabular-nums">
                  {focusPct}%
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1.5 border-t border-[#F0E9EE] pt-3.5 text-center">
              {weekStats.snapshots.map((s) => (
                <div key={s.dateKey} className="flex flex-col items-center gap-1">
                  <span className="text-[10px] font-semibold text-[#7C6F7C]">
                    {getWeekdayShort(s.dateKey)}
                  </span>
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-[10px] text-[11px] font-extrabold tabular-nums ${
                      s.isProductive
                        ? 'bg-[#D05C89] text-white'
                        : s.totalActionsCompleted > 0 || s.focusMinutes > 0
                        ? 'bg-[#FEDFE7] text-[#B84572]'
                        : 'bg-[#F5F1F4] text-[#B0A1AB]'
                    }`}
                  >
                    {s.totalActionsCompleted > 0 ? s.totalActionsCompleted : '—'}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Card 2: Compact Daily Goal Steppers */}
          <section className="daybb-card rounded-[24px] p-5">
            <h2 className="text-[16.5px] font-extrabold text-[#241724]">Metas diárias</h2>

            <div className="mt-3 flex flex-col gap-2.5">
              {[
                {
                  label: 'Tarefas',
                  display: `${goals.tasksPerDay}/dia`,
                  onDec: () =>
                    onUpdateDailyGoals({
                      ...goals,
                      tasksPerDay: Math.max(1, goals.tasksPerDay - 1),
                    }),
                  onInc: () =>
                    onUpdateDailyGoals({
                      ...goals,
                      tasksPerDay: Math.min(15, goals.tasksPerDay + 1),
                    }),
                },
                {
                  label: 'Hábitos',
                  display: `${goals.habitsPerDay}/dia`,
                  onDec: () =>
                    onUpdateDailyGoals({
                      ...goals,
                      habitsPerDay: Math.max(1, goals.habitsPerDay - 1),
                    }),
                  onInc: () =>
                    onUpdateDailyGoals({
                      ...goals,
                      habitsPerDay: Math.min(12, goals.habitsPerDay + 1),
                    }),
                },
                {
                  label: 'Foco',
                  display: `${goals.focusMinutesPerDay} min`,
                  onDec: () =>
                    onUpdateDailyGoals({
                      ...goals,
                      focusMinutesPerDay: Math.max(10, goals.focusMinutesPerDay - 5),
                    }),
                  onInc: () =>
                    onUpdateDailyGoals({
                      ...goals,
                      focusMinutesPerDay: Math.min(240, goals.focusMinutesPerDay + 5),
                    }),
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-[15px] bg-[#FFF4F8] px-3.5 py-2"
                >
                  <span className="text-[13.5px] font-bold text-[#241724]">{row.label}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={row.onDec}
                      aria-label={`Diminuir ${row.label}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#C85382] shadow-sm active:scale-95"
                    >
                      <Minus size={14} strokeWidth={2.5} />
                    </button>
                    <span className="min-w-[56px] text-center text-[13.5px] font-extrabold text-[#C85382] tabular-nums">
                      {row.display}
                    </span>
                    <button
                      type="button"
                      onClick={row.onInc}
                      aria-label={`Aumentar ${row.label}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#C85382] shadow-sm active:scale-95"
                    >
                      <Plus size={14} strokeWidth={2.5} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Card 3: Achievements Grid */}
          <section className="daybb-card rounded-[24px] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[16.5px] font-extrabold text-[#241724]">Conquistas</h2>
              <span className="text-[12px] font-bold text-[#C85382] tabular-nums">
                {unlockedCount}/{achievements.length}
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              {achievements.map((ach) => {
                const pct = Math.min(
                  100,
                  Math.round((ach.progress / Math.max(1, ach.target)) * 100)
                );
                return (
                  <div
                    key={ach.id}
                    className={`flex flex-col gap-1 rounded-[16px] p-3 ${
                      ach.unlocked
                        ? 'bg-[#FFF4F8] shadow-[0_2px_10px_rgba(208,92,137,0.08)]'
                        : 'bg-[#F5F1F4]'
                    }`}
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-white shadow-[0_2px_8px_rgba(190,95,138,0.08)]">
                      <DaybbIcon
                        emoji={ach.unlocked ? ach.emoji : undefined}
                        name={ach.unlocked ? undefined : 'lock'}
                        size={19}
                      />
                    </span>
                    <p
                      className={`mt-0.5 text-[13px] font-extrabold leading-tight ${
                        ach.unlocked ? 'text-[#241724]' : 'text-[#6E5F6E]'
                      }`}
                    >
                      {ach.title}
                    </p>
                    {ach.unlocked ? (
                      <p className="text-[11px] leading-[1.3] text-[#7C6F7C]">{ach.desc}</p>
                    ) : (
                      <div className="mt-1">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6DCE2]">
                          <div
                            className="h-full rounded-full bg-[#D981A6] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[10px] font-bold text-[#8A7583] tabular-nums">
                          {ach.progress}/{ach.target}
                          {ach.unit ? ` ${ach.unit}` : ''}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
