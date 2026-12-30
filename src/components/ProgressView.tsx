import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { ACHIEVEMENTS, DEFAULT_PREFERENCES, PRIORITY_OPTIONS, formatMinutes } from '../data/daybbData';
import type { RoutineTask, UserPreferences } from '../types/daybb';
import { RoutinePath } from './RoutinePath';
import { DaybbIcon } from './DaybbIcon';

interface ProgressViewProps {
  preferences: UserPreferences;
  onUpdateGoal: (minutes: number) => void;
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
  onUpdateGoal,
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
  const [subTab, setSubTab] = useState<'trilha' | 'metas'>('trilha');

  const routineTasks = preferences.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
  const routineStars = preferences.routineStars ?? 45;

  const totalFocusMinutes = preferences.focusSessions.reduce((a, s) => a + s.durationMinutes, 0);
  const focusGoal = 120;
  const focusPct = Math.min(100, Math.round((totalFocusMinutes / focusGoal) * 100));
  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - focusPct / 100);

  return (
    <div className="daybb-stagger flex flex-col gap-4 px-4 pb-[110px] pt-5">
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Abrir perfil"
          className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-white p-[2px] shadow-[0_3px_10px_rgba(190,95,138,0.16)] transition-transform active:scale-95"
        >
          <img
            src="/assets/ivi/ivi_avatar_clean.png"
            alt="Ivi"
            className="h-full w-full rounded-full object-cover"
          />
        </button>

        <h1 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#241724]">
          {subTab === 'trilha' ? 'Trilha de Metas' : 'Progresso'}
        </h1>

        <div className="w-11" aria-hidden="true" />
      </header>

      {/* Clean segmented switcher matching HistoryView */}
      <div className="grid grid-cols-2 rounded-full bg-[#EEEAEF] p-1">
        <button
          type="button"
          onClick={() => setSubTab('trilha')}
          className={`h-[34px] rounded-full text-[13.5px] font-bold transition-all duration-200 ${
            subTab === 'trilha'
              ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.3)]'
              : 'text-[#4D3F4D] hover:text-[#241724]'
          }`}
        >
          Trilha
        </button>
        <button
          type="button"
          onClick={() => setSubTab('metas')}
          className={`h-[34px] rounded-full text-[13.5px] font-bold transition-all duration-200 ${
            subTab === 'metas'
              ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.3)]'
              : 'text-[#4D3F4D] hover:text-[#241724]'
          }`}
        >
          Metas &amp; Conquistas
        </button>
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
      ) : (
        <div key="metas-panel" className="daybb-soft-switch flex flex-col gap-4">
          {/* Streak & Focus Hero */}
          <section className="daybb-card flex items-center justify-between gap-3 rounded-[24px] p-5">
            <div className="flex flex-1 flex-col gap-1">
              <div className="flex items-center gap-2">
                <DaybbIcon name="flame" size={25} />
                <span className="text-[24px] font-extrabold tracking-[-0.02em] text-[#241724] tabular-nums">
                  3 dias
                </span>
              </div>
              <p className="text-[14px] font-semibold text-[#C85382]">Sequência ativa!</p>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-[#7C6F7C]">
                Você já acumulou <strong className="text-[#241724]">{totalFocusMinutes} min</strong> de
                foco registrado com a Ivi.
              </p>
            </div>

            <div className="relative flex h-[86px] w-[86px] shrink-0 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 86 86">
                <circle cx="43" cy="43" r={r} fill="none" stroke="#F4E6EC" strokeWidth="8" />
                <circle
                  cx="43"
                  cy="43"
                  r={r}
                  fill="none"
                  stroke="#D05C89"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={c}
                  strokeDashoffset={offset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute text-[16px] font-extrabold text-[#241724] tabular-nums">
                {focusPct}%
              </span>
            </div>
          </section>

          {/* Daily Goal Adjuster */}
          <section className="daybb-card rounded-[24px] p-5">
            <h2 className="text-[17px] font-extrabold text-[#241724]">Meta diária de tela</h2>
            <p className="mt-1 text-[13px] text-[#7C6F7C]">
              Ajuste quando quiser — essa meta atualiza os gráficos da semana e do histórico.
            </p>

            <div className="mt-4 flex items-center justify-between rounded-[18px] bg-[#FFF4F8] px-4 py-3">
              <button
                type="button"
                onClick={() => onUpdateGoal(Math.max(60, preferences.dailyGoalMinutes - 30))}
                aria-label="Diminuir meta em 30 minutos"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#C85382] shadow-sm active:scale-95"
              >
                <Minus size={18} strokeWidth={2.5} />
              </button>

              <div className="text-center">
                <p className="text-[26px] font-extrabold leading-none text-[#C85382] tabular-nums">
                  {formatMinutes(preferences.dailyGoalMinutes)}
                </p>
                <p className="mt-1 text-[11.5px] font-medium text-[#7C6F7C]">por dia</p>
              </div>

              <button
                type="button"
                onClick={() => onUpdateGoal(Math.min(360, preferences.dailyGoalMinutes + 30))}
                aria-label="Aumentar meta em 30 minutos"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#C85382] shadow-sm active:scale-95"
              >
                <Plus size={18} strokeWidth={2.5} />
              </button>
            </div>
          </section>

          {/* Priorities from onboarding */}
          <section className="daybb-card rounded-[24px] p-5">
            <h2 className="text-[17px] font-extrabold text-[#241724]">O que importa para você</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {PRIORITY_OPTIONS.filter((opt) => preferences.priorities.includes(opt.id)).map((opt) => (
                <div
                  key={opt.id}
                  className="flex items-center gap-1.5 rounded-[14px] bg-[#FFF1F6] px-3 py-2 text-[13px] font-semibold text-[#5A3044]"
                >
                  <DaybbIcon emoji={opt.emoji} size={16} />
                  <span>{opt.label}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Achievements Grid */}
          <section className="daybb-card rounded-[24px] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-extrabold text-[#241724]">Suas conquistas</h2>
              <span className="text-[12.5px] font-bold text-[#C85382] tabular-nums">
                {ACHIEVEMENTS.filter((a) => a.unlocked).length}/{ACHIEVEMENTS.length}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              {ACHIEVEMENTS.map((ach) => (
                <div
                  key={ach.id}
                  className={`flex flex-col gap-1.5 rounded-[18px] p-3.5 ${
                    ach.unlocked
                      ? 'bg-[#FFF6FA] shadow-[0_2px_10px_rgba(208,92,137,0.08)]'
                      : 'bg-[#F7F4F6] opacity-60'
                  }`}
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-white shadow-[0_2px_8px_rgba(190,95,138,0.08)]">
                    <DaybbIcon emoji={ach.unlocked ? ach.emoji : undefined} name={ach.unlocked ? undefined : 'lock'} size={22} />
                  </span>
                  <p className="mt-1 text-[13.5px] font-extrabold leading-tight text-[#241724]">
                    {ach.title}
                  </p>
                  <p className="text-[11.5px] leading-[1.35] text-[#7C6F7C]">{ach.desc}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
