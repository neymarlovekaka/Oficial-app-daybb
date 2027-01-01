import { useMemo, useState } from 'react';
import { Check, Clock, Pencil, Plus, Timer, Trash2, Trophy } from 'lucide-react';
import { formatMinutes } from '../data/daybbData';
import type {
  HabitFrequency,
  HabitItem,
  PlannerTask,
  TaskPriority,
  UserPreferences,
} from '../types/daybb';
import {
  formatHeaderDatePt,
  formatPointsPt,
  getDaySnapshot,
  getGlobalStreak,
  getHabitStreak,
  getHabitSuggestions,
  getIviContextualMessage,
  getPriorityMeta,
  getSuggestedRoutineTasksForPriority,
  getTodayKey,
  getTodayTimeline,
  getUserScoreBreakdown,
  isHabitScheduledOn,
} from '../utils/routineStore';
import { DaybbIcon } from './DaybbIcon';
import { PWAInstallCard } from './PWAInstallCard';
import { getUserAvatarSrc } from '../utils/profileUtils';

interface HomeViewProps {
  preferences: UserPreferences;
  todayKey?: string;
  remotePoints?: number | null;
  onStartFocus: (initialLabel?: string, initialTaskId?: string) => void;
  onOpenProfile: () => void;
  onToggleSleepMode: () => void;
  onOpenRest: () => void;
  onOpenProgress: () => void;
  onOpenRanking?: () => void;
  onOpenNewTask: () => void;
  onEditTask: (task: PlannerTask) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onQuickAddTask: (data: {
    title: string;
    description: string;
    date: string;
    time?: string;
    priority: TaskPriority;
  }) => void;
  onOpenNewHabit: () => void;
  onEditHabit: (habit: HabitItem) => void;
  onToggleHabitToday: (id: string) => void;
  onQuickAddHabit: (data: {
    title: string;
    emoji: string;
    frequency: HabitFrequency;
    scheduledTime?: string;
  }) => void;
  onToggleRoutineTask: (id: string) => void;
}

type TodayTab = 'tarefas' | 'habitos' | 'agenda';

export function HomeView({
  preferences,
  todayKey: todayKeyProp,
  remotePoints,
  onStartFocus,
  onOpenProfile,
  onToggleSleepMode,
  onOpenRest,
  onOpenProgress,
  onOpenRanking,
  onOpenNewTask,
  onEditTask,
  onToggleTask,
  onDeleteTask,
  onQuickAddTask,
  onOpenNewHabit,
  onEditHabit,
  onToggleHabitToday,
  onQuickAddHabit,
  onToggleRoutineTask,
}: HomeViewProps) {
  const [todayTab, setTodayTab] = useState<TodayTab>('tarefas');
  const [quickTaskTitle, setQuickTaskTitle] = useState('');

  const todayKey = todayKeyProp ?? getTodayKey();
  const snap = useMemo(() => getDaySnapshot(preferences, todayKey), [preferences, todayKey]);
  const streak = useMemo(() => getGlobalStreak(preferences, todayKey), [preferences, todayKey]);
  const score = useMemo(() => getUserScoreBreakdown(preferences), [preferences]);
  const displayPoints = Math.max(score.totalPoints, remotePoints ?? 0);
  const iviMsg = useMemo(() => getIviContextualMessage(preferences), [preferences]);
  const timeline = useMemo(() => getTodayTimeline(preferences, todayKey), [preferences, todayKey]);

  const todayTasks = useMemo(() => {
    return (preferences.tasks ?? [])
      .filter((t) => t.date === todayKey)
      .sort((a, b) => {
        if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
        if (a.time && b.time && a.time !== b.time) return a.time.localeCompare(b.time);
        if (a.time && !b.time) return -1;
        if (!a.time && b.time) return 1;
        return getPriorityMeta(a.priority).weight - getPriorityMeta(b.priority).weight;
      });
  }, [preferences.tasks, todayKey]);

  const todayHabits = useMemo(
    () => (preferences.habits ?? []).filter((h) => isHabitScheduledOn(h, todayKey)),
    [preferences.habits, todayKey]
  );

  const pendingTasksCount = todayTasks.filter((t) => !t.completed).length;
  const pendingHabitsCount = todayHabits.filter((h) => !h.completedDates.includes(todayKey)).length;

  const taskSuggestions = useMemo(
    () => getSuggestedRoutineTasksForPriority(preferences.priorities).slice(0, 2),
    [preferences.priorities]
  );
  const habitSuggestions = useMemo(() => getHabitSuggestions().slice(0, 5), []);

  const ringRadius = 25;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - snap.progressPct / 100);

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTaskTitle.trim();
    if (!title) return;
    onQuickAddTask({
      title,
      description: '',
      date: todayKey,
      priority: 'media',
    });
    setQuickTaskTitle('');
  };

  return (
    <div className="daybb-stagger flex flex-col gap-3.5 px-4 pb-[calc(126px+env(safe-area-inset-bottom))] pt-5">
      {/* Compact Header */}
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Abrir perfil e preferências"
          className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-[2px] shadow-[0_3px_10px_rgba(190,95,138,0.16)] transition-transform active:scale-95"
        >
          <img
            src={getUserAvatarSrc(preferences.avatarUrl)}
            alt={preferences.userName || 'Perfil'}
            className="h-full w-full rounded-full object-cover"
          />
        </button>

        <div className="flex flex-col items-center">
          <h1 className="text-[19px] font-extrabold leading-tight tracking-[-0.02em] text-[#241724]">
            Meu Dia
          </h1>
          <span className="text-[12px] font-medium capitalize text-[#7B6D7B]">
            {formatHeaderDatePt(todayKey)}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenRanking ?? onOpenProgress}
          aria-label={`Ver ranking (${formatPointsPt(displayPoints)} pontos)`}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-2.5 shadow-[0_3px_12px_rgba(190,95,138,0.1)] transition-transform active:scale-95"
        >
          <Trophy size={14} strokeWidth={2.3} className="text-[#D49100]" />
          <span className="text-[12px] font-extrabold text-[#241724] tabular-nums">
            {displayPoints >= 1000
              ? `${(displayPoints / 1000).toFixed(1).replace('.0', '')}k`
              : displayPoints}
          </span>
          {streak > 0 && (
            <span className="inline-flex items-center gap-0.5 border-l border-[#EFE8ED] pl-1.5 text-[11.5px] font-bold text-[#D56E25] tabular-nums">
              <DaybbIcon name="flame" size={12} />
              {streak}
            </span>
          )}
        </button>
      </header>

      <PWAInstallCard variant="banner" />

      {/* Hero: Ivi + Progress Ring + 2 Primary Actions (replaces 3 separate top cards) */}
      <section className="daybb-card rounded-[24px] p-4">
        <div className="flex items-center gap-3">
          <div className="-my-1 h-[78px] w-[76px] shrink-0 overflow-hidden">
            <img
              src="/assets/ivi/ivi_hero_wave.png"
              alt="Ivi acenando"
              className="h-full w-full object-contain object-bottom"
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[14.5px] font-extrabold leading-[1.3] text-[#241724]">
              {iviMsg.headline}
            </p>
            <p className="mt-1 text-[12px] font-medium text-[#7C6F7C] tabular-nums">
              {snap.tasksCompleted}/{snap.tasksTotal} tarefas · {snap.habitsCompleted}/{snap.habitsTotal} hábitos · {formatMinutes(snap.focusMinutes)}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenProgress}
            aria-label="Ver metas e progresso"
            className="relative flex h-[60px] w-[60px] shrink-0 items-center justify-center active:scale-95"
          >
            <svg className="h-full w-full -rotate-90" viewBox="0 0 60 60">
              <circle cx="30" cy="30" r={ringRadius} fill="none" stroke="#F3E6EC" strokeWidth="6" />
              <circle
                cx="30"
                cy="30"
                r={ringRadius}
                fill="none"
                stroke="#D05C89"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute text-[13px] font-extrabold text-[#241724] tabular-nums">
              {snap.progressPct}%
            </span>
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenNewTask}
            className="daybb-cta flex h-[40px] items-center justify-center gap-1.5 rounded-[13px] text-[13.5px] font-bold text-white"
          >
            <Plus size={16} strokeWidth={2.7} />
            <span>Nova tarefa</span>
          </button>
          <button
            type="button"
            onClick={() => onStartFocus(todayTasks.find((t) => !t.completed)?.title, todayTasks.find((t) => !t.completed)?.id)}
            className="flex h-[40px] items-center justify-center gap-1.5 rounded-[13px] border-[1.5px] border-[#F0C2D5] bg-[#FFF4F8] text-[13.5px] font-bold text-[#C95282] transition-all active:scale-[0.98]"
          >
            <Timer size={16} strokeWidth={2.3} />
            <span>Iniciar foco</span>
          </button>
        </div>
      </section>

      {/* Single Dynamic Workspace Card: Tarefas | Hábitos | Agenda */}
      <section className="daybb-card rounded-[24px] p-4">
        <div className="grid grid-cols-3 rounded-full bg-[#F3EDF1] p-1">
          {(
            [
              { id: 'tarefas', label: 'Tarefas', count: pendingTasksCount },
              { id: 'habitos', label: 'Hábitos', count: pendingHabitsCount },
              { id: 'agenda', label: 'Agenda', count: timeline.filter((e) => !e.completed).length },
            ] as const
          ).map((item) => {
            const active = todayTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTodayTab(item.id)}
                className={`flex h-[34px] items-center justify-center gap-1.5 rounded-full text-[13px] font-bold transition-all ${
                  active
                    ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.28)]'
                    : 'text-[#5C4E5C] hover:text-[#241724]'
                }`}
              >
                <span>{item.label}</span>
                {item.count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-[1px] text-[10px] font-extrabold tabular-nums ${
                      active ? 'bg-white/25 text-white' : 'bg-white text-[#C85382]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Tarefas */}
        {todayTab === 'tarefas' && (
          <div key="tab-tarefas" className="daybb-soft-switch mt-3.5 flex flex-col gap-2.5">
            <form onSubmit={handleQuickAddSubmit} className="flex gap-2">
              <input
                type="text"
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
                placeholder="Adicionar tarefa rápida..."
                maxLength={80}
                className="h-[42px] flex-1 rounded-[14px] border border-[#F0DCE6] bg-[#FFFBFD] px-3.5 text-[13.5px] font-medium text-[#241724] outline-none focus:border-[#D05C89]"
              />
              <button
                type="submit"
                aria-label="Adicionar tarefa"
                className="daybb-cta flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[14px] text-white"
              >
                <Plus size={18} strokeWidth={2.6} />
              </button>
            </form>

            {todayTasks.length > 0 ? (
              <div className="flex flex-col gap-2">
                {todayTasks.map((task) => {
                  const pMeta = getPriorityMeta(task.priority);
                  return (
                    <div
                      key={task.id}
                      className={`flex items-center gap-2.5 rounded-[15px] px-3 py-2.5 transition-all ${
                        task.completed ? 'bg-[#F8F3F6] opacity-75' : 'bg-[#FFF8FB]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        aria-label={task.completed ? `Desmarcar ${task.title}` : `Concluir ${task.title}`}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                          task.completed
                            ? 'daybb-pop-check bg-[#D05C89] text-white'
                            : 'border-2 border-[#D7C6CF] bg-white'
                        }`}
                      >
                        {task.completed && <Check size={13} strokeWidth={3} />}
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p
                          className={`truncate text-[14px] font-bold ${
                            task.completed ? 'text-[#8C7080] line-through' : 'text-[#241724]'
                          }`}
                        >
                          {task.title}
                        </p>
                        {(task.time || task.priority === 'alta') && (
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] font-semibold text-[#8A7583]">
                            <span className={`h-1.5 w-1.5 rounded-full ${pMeta.dot}`} />
                            {task.time && <span className="tabular-nums">{task.time}</span>}
                            {task.priority === 'alta' && !task.time && <span>Alta prioridade</span>}
                          </div>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        aria-label={`Editar ${task.title}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#9B8A98] hover:bg-white hover:text-[#C85382]"
                      >
                        <Pencil size={13.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        aria-label={`Excluir ${task.title}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#B8A6B0] hover:bg-white hover:text-[#D05C89]"
                      >
                        <Trash2 size={13.5} />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col gap-2 pt-1">
                <p className="text-center text-[12.5px] font-medium text-[#7C6F7C]">
                  Nenhuma tarefa ainda. Experimente começar com:
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {taskSuggestions.map((s) => (
                    <button
                      key={s.title}
                      type="button"
                      onClick={() =>
                        onQuickAddTask({
                          title: s.title,
                          description: s.description,
                          date: todayKey,
                          time: s.time,
                          priority: s.priority,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-[#FFF0F6] px-3 py-1.5 text-[12px] font-bold text-[#C85382] active:scale-95"
                    >
                      <Plus size={12} strokeWidth={2.8} />
                      <span>{s.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Hábitos */}
        {todayTab === 'habitos' && (
          <div key="tab-habitos" className="daybb-soft-switch mt-3.5 flex flex-col gap-2.5">
            {todayHabits.length > 0 ? (
              <>
                {todayHabits.map((habit) => {
                  const done = habit.completedDates.includes(todayKey);
                  const hStreak = getHabitStreak(habit, todayKey);
                  return (
                    <div
                      key={habit.id}
                      className={`flex items-center gap-2.5 rounded-[15px] px-3 py-2.5 transition-all ${
                        done ? 'bg-[#FFF3F8]' : 'bg-[#F9F6F8]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleHabitToday(habit.id)}
                        aria-label={done ? `Desmarcar ${habit.title}` : `Concluir ${habit.title}`}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] transition-colors ${
                            done ? 'daybb-pop-check bg-[#D05C89] text-white' : 'bg-white shadow-sm'
                          }`}
                        >
                          {done ? <Check size={16} strokeWidth={3} /> : <DaybbIcon emoji={habit.emoji} size={20} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`truncate text-[14px] font-bold ${
                              done ? 'text-[#8C5B71] line-through' : 'text-[#241724]'
                            }`}
                          >
                            {habit.title}
                          </p>
                          {habit.scheduledTime && (
                            <p className="text-[11px] font-medium text-[#7C6F7C] tabular-nums">
                              {habit.scheduledTime}
                            </p>
                          )}
                        </div>
                      </button>

                      {hStreak > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#FFF2E2] px-2 py-0.5 text-[11px] font-extrabold text-[#C96B16] tabular-nums">
                          <DaybbIcon name="flame" size={11} />
                          {hStreak}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => onEditHabit(habit)}
                        aria-label={`Editar hábito ${habit.title}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#9B8A98] hover:bg-white hover:text-[#C85382]"
                      >
                        <Pencil size={13.5} />
                      </button>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={onOpenNewHabit}
                  className="mt-1 flex h-[40px] w-full items-center justify-center gap-1.5 rounded-[13px] bg-[#FFF0F6] text-[13px] font-bold text-[#C85382] active:scale-[0.98]"
                >
                  <Plus size={15} strokeWidth={2.6} />
                  <span>Novo hábito</span>
                </button>
              </>
            ) : (
              <div className="flex flex-col gap-2.5 pt-1">
                <p className="text-center text-[12.5px] font-medium text-[#7C6F7C]">
                  Toque em um hábito para adicionar em 1 segundo:
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {habitSuggestions.map((h) => (
                    <button
                      key={h.title}
                      type="button"
                      onClick={() => onQuickAddHabit(h)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F6] px-3 py-1.5 text-[12px] font-bold text-[#C85382] active:scale-95"
                    >
                      <DaybbIcon emoji={h.emoji} size={15} />
                      <span>{h.title}</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onOpenNewHabit}
                  className="mt-1 flex h-[40px] w-full items-center justify-center gap-1.5 rounded-[13px] border-[1.5px] border-dashed border-[#E6BBD0] text-[13px] font-bold text-[#C85382]"
                >
                  <Plus size={15} />
                  <span>Criar hábito personalizado</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Agenda por horário */}
        {todayTab === 'agenda' && (
          <div key="tab-agenda" className="daybb-soft-switch mt-3.5">
            {timeline.length > 0 ? (
              <div className="flex flex-col">
                {timeline.map((entry, idx) => (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => {
                      if (entry.kind === 'task') onToggleTask(entry.id);
                      else if (entry.kind === 'habit') onToggleHabitToday(entry.id);
                      else onToggleRoutineTask(entry.id);
                    }}
                    className="flex items-stretch gap-2.5 text-left"
                  >
                    <span className="w-11 shrink-0 pt-2.5 text-right text-[11px] font-bold text-[#8A7583] tabular-nums">
                      {entry.time === 'Sem horário' ? 'Livre' : entry.time}
                    </span>

                    <div className="relative flex flex-col items-center">
                      <span
                        className={`mt-3 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-white ${
                          entry.completed ? 'bg-[#2EAE6D]' : 'bg-[#D05C89]'
                        }`}
                      />
                      {idx < timeline.length - 1 && (
                        <span className="my-0.5 w-[2px] flex-1 bg-[#F0DCE6]" />
                      )}
                    </div>

                    <div className="mb-2 flex min-w-0 flex-1 items-center justify-between gap-2 rounded-[13px] bg-[#FFF8FB] px-3 py-2">
                      <div className="min-w-0">
                        <p
                          className={`truncate text-[13.5px] font-bold ${
                            entry.completed ? 'text-[#8C7080] line-through' : 'text-[#241724]'
                          }`}
                        >
                          {entry.title}
                        </p>
                        <p className="text-[11px] text-[#7C6F7C]">{entry.subtitle}</p>
                      </div>
                      {entry.completed && (
                        <Check size={15} strokeWidth={3} className="shrink-0 text-[#2EAE6D]" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5 py-6 text-center text-[#7C6F7C]">
                <Clock size={24} className="opacity-60" />
                <p className="text-[13px] font-medium">
                  Sua agenda aparece aqui conforme você cria tarefas e hábitos.
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Slim Modo Sono / Dark Mode Banner */}
      <section className="flex items-center justify-between gap-3 rounded-[22px] bg-[#FEDFE7] px-4 py-3 shadow-[0_6px_20px_rgba(208,92,137,0.12)]">
        <button
          type="button"
          onClick={onOpenRest}
          className="flex flex-1 items-center gap-3 text-left"
        >
          <img
            src="/assets/ivi/ivi_sleep.png"
            alt="Ivi dormindo"
            className="h-[50px] w-[62px] shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="text-[15.5px] font-extrabold leading-tight text-[#241724]">
              Modo Sono
            </p>
            <p className="mt-0.5 truncate text-[12px] font-medium text-[#6B5461]">
              {preferences.sleepModeEnabled
                ? `Tema escuro ativo · dormir às ${preferences.bedtime}`
                : 'Ativar tema escuro para descansar'}
            </p>
          </div>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={preferences.sleepModeEnabled}
          aria-label="Ativar ou desativar modo sono"
          onClick={onToggleSleepMode}
          className={`relative flex h-[30px] w-[52px] shrink-0 items-center rounded-full p-1 transition-colors duration-200 ${
            preferences.sleepModeEnabled ? 'bg-[#D34F80]' : 'bg-[#D9C7D0]'
          }`}
        >
          <span
            className={`h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
              preferences.sleepModeEnabled ? 'translate-x-[22px]' : 'translate-x-0'
            }`}
          />
        </button>
      </section>
    </div>
  );
}
