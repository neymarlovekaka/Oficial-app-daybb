import type {
  HabitFrequency,
  HabitItem,
  MoodId,
  PlannerTask,
  RoutineTask,
  TaskPriority,
  UserPreferences,
} from '../types/daybb';

export const DEFAULT_DAILY_GOALS = {
  tasksPerDay: 3,
  habitsPerDay: 3,
  focusMinutesPerDay: 25,
};

const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEKDAYS_FULL = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];
const MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MONTHS_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return formatDateKey(new Date());
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map((n) => parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function shiftDateKey(key: string, deltaDays: number): string {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + deltaDays);
  return formatDateKey(date);
}

export function getWeekStartMonday(key: string): string {
  const date = parseDateKey(key);
  const day = date.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return formatDateKey(date);
}

export function getWeekKeysFromStart(mondayKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => shiftDateKey(mondayKey, i));
}

export function getMonthCalendarCells(year: number, monthIndex: number): (string | null)[] {
  const firstDay = new Date(year, monthIndex, 1, 12, 0, 0);
  const daysInMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0).getDate();
  // Monday-first grid (0=Seg..6=Dom)
  const leadingBlanks = (firstDay.getDay() + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: leadingBlanks }, () => null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(formatDateKey(new Date(year, monthIndex, d, 12, 0, 0)));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function formatShortDatePt(key: string): string {
  const d = parseDateKey(key);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function formatFullDatePt(key: string): string {
  const d = parseDateKey(key);
  return `${WEEKDAYS_FULL[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function formatHeaderDatePt(key: string): string {
  const d = parseDateKey(key);
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${d.getDate()} de ${MONTHS_FULL[d.getMonth()].toLowerCase()}`;
}

export function formatMonthYearPt(year: number, monthIndex: number): string {
  return `${MONTHS_FULL[monthIndex]} ${year}`;
}

export function formatRangePt(weekKeys: string[]): string {
  if (weekKeys.length === 0) return '';
  return `${formatShortDatePt(weekKeys[0])} – ${formatShortDatePt(weekKeys[weekKeys.length - 1])}`;
}

export function getWeekdayShort(key: string): string {
  return WEEKDAYS_SHORT[parseDateKey(key).getDay()];
}

export function getDayNum(key: string): number {
  return parseDateKey(key).getDate();
}

export function getTimeGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function getFirstName(userName?: string | null): string {
  const trimmed = (userName ?? '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'você') return '';
  return trimmed.split(/\s+/)[0];
}

export function getNowTimeString(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function isHabitScheduledOn(habit: HabitItem, dateKey: string): boolean {
  const day = parseDateKey(dateKey).getDay(); // 0=Sun, 6=Sat
  const isWeekend = day === 0 || day === 6;
  if (habit.frequency === 'dias-uteis') return !isWeekend;
  if (habit.frequency === 'fds') return isWeekend;
  return true;
}

export function formatFrequencyLabel(freq: HabitFrequency): string {
  switch (freq) {
    case 'dias-uteis':
      return 'Dias úteis';
    case 'fds':
      return 'Fim de semana';
    default:
      return 'Diário';
  }
}

export function getPriorityMeta(priority: TaskPriority): {
  label: string;
  bg: string;
  text: string;
  dot: string;
  weight: number;
} {
  switch (priority) {
    case 'alta':
      return {
        label: 'Alta',
        bg: 'bg-[#FEE4EC]',
        text: 'text-[#B93864]',
        dot: 'bg-[#D94877]',
        weight: 0,
      };
    case 'media':
      return {
        label: 'Média',
        bg: 'bg-[#FFF3DC]',
        text: 'text-[#B56D0B]',
        dot: 'bg-[#F59E0B]',
        weight: 1,
      };
    default:
      return {
        label: 'Baixa',
        bg: 'bg-[#E9F6EE]',
        text: 'text-[#2C7F54]',
        dot: 'bg-[#34B370]',
        weight: 2,
      };
  }
}

export function inferSessionDateKey(session: { date?: string; completedAt: string }): string | null {
  if (session.date && /^\d{4}-\d{2}-\d{2}$/.test(session.date)) return session.date;
  const lower = session.completedAt.toLowerCase();
  const today = getTodayKey();
  if (lower.startsWith('hoje')) return today;
  if (lower.startsWith('ontem')) return shiftDateKey(today, -1);
  return null;
}

export function getHabitStreak(habit: HabitItem, todayKey = getTodayKey()): number {
  const completedSet = new Set(habit.completedDates);
  let streak = 0;
  let cursor = todayKey;

  // If today is scheduled and not done yet, start checking from yesterday so streak isn't prematurely zero
  if (isHabitScheduledOn(habit, cursor) && !completedSet.has(cursor)) {
    cursor = shiftDateKey(cursor, -1);
  }

  for (let i = 0; i < 365; i++) {
    if (!isHabitScheduledOn(habit, cursor)) {
      cursor = shiftDateKey(cursor, -1);
      continue;
    }
    if (completedSet.has(cursor)) {
      streak += 1;
      cursor = shiftDateKey(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export interface DaySnapshot {
  dateKey: string;
  tasksCompleted: number;
  tasksTotal: number;
  habitsCompleted: number;
  habitsTotal: number;
  routineCompleted: number;
  routineTotal: number;
  focusMinutes: number;
  focusCount: number;
  sleepLogged: boolean;
  sleepWindDownPct: number;
  mood?: MoodId;
  totalActionsCompleted: number;
  progressPct: number;
  isProductive: boolean;
}

export function getDaySnapshot(prefs: UserPreferences, dateKey: string): DaySnapshot {
  const todayKey = getTodayKey();
  const tasks = (prefs.tasks ?? []).filter((t) => t.date === dateKey);
  const tasksCompleted = tasks.filter((t) => t.completed).length;
  const tasksTotal = tasks.length;

  const habitsScheduled = (prefs.habits ?? []).filter((h) => isHabitScheduledOn(h, dateKey));
  const habitsCompleted = habitsScheduled.filter((h) => h.completedDates.includes(dateKey)).length;
  const habitsTotal = habitsScheduled.length;

  let routineCompleted = 0;
  let routineTotal = 0;
  if (dateKey === todayKey) {
    const rTasks = prefs.routineTasks ?? [];
    routineCompleted = rTasks.filter((t) => t.completed).length;
    routineTotal = rTasks.length;
  } else {
    const hist = prefs.routineHistory?.[dateKey];
    if (hist) {
      routineCompleted = hist.routineCompleted;
      routineTotal = hist.routineTotal;
    }
  }

  const daySessions = (prefs.focusSessions ?? []).filter(
    (s) => inferSessionDateKey(s) === dateKey
  );
  const focusMinutes = daySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const focusCount = daySessions.length;

  const sleepEntry = prefs.sleepLog?.[dateKey];
  const sleepLogged = Boolean(sleepEntry);
  const sleepWindDownPct =
    sleepEntry && sleepEntry.windDownTotal > 0
      ? Math.round((sleepEntry.windDownDone / sleepEntry.windDownTotal) * 100)
      : 0;

  const moodEntry = (prefs.moodHistory ?? []).find((m) => m.date === dateKey);
  const mood = moodEntry?.mood ?? (dateKey === todayKey ? prefs.mood : undefined);

  const totalActionsCompleted = tasksCompleted + habitsCompleted + routineCompleted;

  // Weighted daily progress across planned items (or fallback to goals when nothing planned yet)
  const dailyGoals = prefs.dailyGoals ?? DEFAULT_DAILY_GOALS;
  const parts: number[] = [];

  if (tasksTotal > 0) {
    parts.push(tasksCompleted / tasksTotal);
  }
  if (habitsTotal > 0) {
    parts.push(habitsCompleted / habitsTotal);
  }
  if (routineTotal > 0) {
    parts.push(routineCompleted / routineTotal);
  }
  if (focusMinutes > 0 || parts.length === 0) {
    parts.push(Math.min(1, focusMinutes / Math.max(1, dailyGoals.focusMinutesPerDay)));
  }

  const progressPct =
    parts.length > 0 ? Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100) : 0;

  const isProductive =
    totalActionsCompleted >= Math.max(1, Math.min(2, dailyGoals.tasksPerDay)) ||
    focusMinutes >= dailyGoals.focusMinutesPerDay ||
    (tasksTotal > 0 && tasksCompleted >= tasksTotal) ||
    (routineTotal > 0 && routineCompleted >= Math.ceil(routineTotal / 2));

  return {
    dateKey,
    tasksCompleted,
    tasksTotal,
    habitsCompleted,
    habitsTotal,
    routineCompleted,
    routineTotal,
    focusMinutes,
    focusCount,
    sleepLogged,
    sleepWindDownPct,
    mood,
    totalActionsCompleted,
    progressPct,
    isProductive,
  };
}

export function getGlobalStreak(prefs: UserPreferences, todayKey = getTodayKey()): number {
  let streak = 0;
  let cursor = todayKey;

  const todaySnap = getDaySnapshot(prefs, cursor);
  const todayHasActivity =
    todaySnap.totalActionsCompleted > 0 || todaySnap.focusMinutes > 0 || todaySnap.sleepLogged;

  if (!todayHasActivity) {
    cursor = shiftDateKey(cursor, -1);
  }

  for (let i = 0; i < 365; i++) {
    const snap = getDaySnapshot(prefs, cursor);
    if (snap.totalActionsCompleted > 0 || snap.focusMinutes > 0 || snap.sleepLogged) {
      streak += 1;
      cursor = shiftDateKey(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function getBestStreak(prefs: UserPreferences): number {
  const keys = new Set<string>();
  const today = getTodayKey();
  const addValidPastOrToday = (k?: string | null) => {
    if (k && /^\d{4}-\d{2}-\d{2}$/.test(k) && k <= today) {
      keys.add(k);
    }
  };
  keys.add(today);
  (prefs.tasks ?? []).forEach((t) => t.completed && addValidPastOrToday(t.date));
  (prefs.habits ?? []).forEach((h) => h.completedDates.forEach((d) => addValidPastOrToday(d)));
  (prefs.focusSessions ?? []).forEach((s) => addValidPastOrToday(inferSessionDateKey(s)));
  Object.keys(prefs.sleepLog ?? {}).forEach((k) => addValidPastOrToday(k));
  Object.keys(prefs.routineHistory ?? {}).forEach((k) => addValidPastOrToday(k));

  const sorted = Array.from(keys).sort();
  let best = 0;
  let current = 0;
  let prev: string | null = null;

  for (const key of sorted) {
    const snap = getDaySnapshot(prefs, key);
    const active = snap.totalActionsCompleted > 0 || snap.focusMinutes > 0 || snap.sleepLogged;
    if (!active) {
      current = 0;
      prev = key;
      continue;
    }
    if (prev && shiftDateKey(prev, 1) === key) {
      current += 1;
    } else {
      current = 1;
    }
    if (current > best) best = current;
    prev = key;
  }

  return best;
}

export interface WeekStats {
  weekKeys: string[];
  snapshots: DaySnapshot[];
  tasksCompleted: number;
  habitsCompleted: number;
  routineCompleted: number;
  totalActions: number;
  focusMinutes: number;
  productiveDays: number;
  sleepLoggedDays: number;
  consistencyPct: number;
  activeDays: number;
}

export function getWeekStats(prefs: UserPreferences, weekKeys: string[]): WeekStats {
  const snapshots = weekKeys.map((k) => getDaySnapshot(prefs, k));
  const tasksCompleted = snapshots.reduce((a, s) => a + s.tasksCompleted, 0);
  const habitsCompleted = snapshots.reduce((a, s) => a + s.habitsCompleted, 0);
  const routineCompleted = snapshots.reduce((a, s) => a + s.routineCompleted, 0);
  const totalActions = tasksCompleted + habitsCompleted + routineCompleted;
  const focusMinutes = snapshots.reduce((a, s) => a + s.focusMinutes, 0);
  const productiveDays = snapshots.filter((s) => s.isProductive).length;
  const sleepLoggedDays = snapshots.filter((s) => s.sleepLogged).length;
  const activeDays = snapshots.filter(
    (s) => s.totalActionsCompleted > 0 || s.focusMinutes > 0 || s.sleepLogged
  ).length;
  const consistencyPct = Math.round((activeDays / Math.max(1, weekKeys.length)) * 100);

  return {
    weekKeys,
    snapshots,
    tasksCompleted,
    habitsCompleted,
    routineCompleted,
    totalActions,
    focusMinutes,
    productiveDays,
    sleepLoggedDays,
    consistencyPct,
    activeDays,
  };
}

export interface NextActivity {
  kind: 'task' | 'habit' | 'routine';
  id: string;
  title: string;
  subtitle: string;
  time?: string;
  priority?: TaskPriority;
  emoji?: string;
  isFocusTask?: boolean;
}

export function getNextActivity(prefs: UserPreferences, todayKey = getTodayKey()): NextActivity | null {
  const nowTime = getNowTimeString();
  const candidates: (NextActivity & { sortScore: number; timeKey: string })[] = [];

  for (const t of prefs.tasks ?? []) {
    if (t.date !== todayKey || t.completed) continue;
    const pMeta = getPriorityMeta(t.priority);
    const hasUpcomingTime = t.time ? t.time >= nowTime : false;
    candidates.push({
      kind: 'task',
      id: t.id,
      title: t.title,
      subtitle: t.description || `Tarefa · Prioridade ${pMeta.label.toLowerCase()}`,
      time: t.time,
      priority: t.priority,
      sortScore: (hasUpcomingTime ? 0 : t.time ? 1 : 2) * 10 + pMeta.weight,
      timeKey: t.time ?? '99:99',
    });
  }

  for (const h of prefs.habits ?? []) {
    if (!isHabitScheduledOn(h, todayKey) || h.completedDates.includes(todayKey)) continue;
    const hasUpcomingTime = h.scheduledTime ? h.scheduledTime >= nowTime : false;
    candidates.push({
      kind: 'habit',
      id: h.id,
      title: h.title,
      subtitle: `Hábito · ${formatFrequencyLabel(h.frequency)}`,
      time: h.scheduledTime,
      emoji: h.emoji,
      sortScore: (hasUpcomingTime ? 0 : h.scheduledTime ? 1 : 3) * 10 + 3,
      timeKey: h.scheduledTime ?? '99:99',
    });
  }

  for (const r of prefs.routineTasks ?? []) {
    if (r.completed) continue;
    const hasUpcomingTime = r.reminderTime ? r.reminderTime >= nowTime : false;
    candidates.push({
      kind: 'routine',
      id: r.id,
      title: r.title,
      subtitle: `Trilha · ${r.durationLabel}`,
      time: r.reminderTime,
      emoji: r.emoji,
      isFocusTask: r.isFocusTask,
      sortScore: (hasUpcomingTime ? 0 : r.reminderTime ? 1 : 3) * 10 + 4,
      timeKey: r.reminderTime ?? '99:99',
    });
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    if (a.timeKey !== b.timeKey) {
      // Upcoming timed items first
      const aUp = a.time ? a.time >= nowTime : false;
      const bUp = b.time ? b.time >= nowTime : false;
      if (aUp !== bUp) return aUp ? -1 : 1;
      return a.timeKey.localeCompare(b.timeKey);
    }
    return a.sortScore - b.sortScore;
  });

  const best = candidates[0];
  return {
    kind: best.kind,
    id: best.id,
    title: best.title,
    subtitle: best.subtitle,
    time: best.time,
    priority: best.priority,
    emoji: best.emoji,
    isFocusTask: best.isFocusTask,
  };
}

export interface TimelineEntry {
  key: string;
  kind: 'task' | 'habit' | 'routine';
  id: string;
  time: string;
  title: string;
  subtitle: string;
  completed: boolean;
  priority?: TaskPriority;
  emoji?: string;
}

export function getTodayTimeline(prefs: UserPreferences, todayKey = getTodayKey()): TimelineEntry[] {
  const entries: TimelineEntry[] = [];

  for (const t of prefs.tasks ?? []) {
    if (t.date !== todayKey) continue;
    entries.push({
      key: `task-${t.id}`,
      kind: 'task',
      id: t.id,
      time: t.time ?? 'Sem horário',
      title: t.title,
      subtitle: 'Tarefa',
      completed: t.completed,
      priority: t.priority,
    });
  }

  for (const h of prefs.habits ?? []) {
    if (!isHabitScheduledOn(h, todayKey)) continue;
    entries.push({
      key: `habit-${h.id}`,
      kind: 'habit',
      id: h.id,
      time: h.scheduledTime ?? 'Sem horário',
      title: h.title,
      subtitle: 'Hábito',
      completed: h.completedDates.includes(todayKey),
      emoji: h.emoji,
    });
  }

  for (const r of prefs.routineTasks ?? []) {
    entries.push({
      key: `routine-${r.id}`,
      kind: 'routine',
      id: r.id,
      time: r.reminderTime ?? 'Sem horário',
      title: r.title,
      subtitle: `Trilha · ${r.durationLabel}`,
      completed: r.completed,
      emoji: r.emoji,
    });
  }

  return entries.sort((a, b) => {
    const aHas = /^\d{2}:\d{2}$/.test(a.time);
    const bHas = /^\d{2}:\d{2}$/.test(b.time);
    if (aHas && bHas) return a.time.localeCompare(b.time);
    if (aHas) return -1;
    if (bHas) return 1;
    return Number(a.completed) - Number(b.completed);
  });
}

export interface ComputedAchievement {
  id: string;
  emoji: string;
  title: string;
  desc: string;
  unlocked: boolean;
  progress: number;
  target: number;
  unit?: string;
}

export function getComputedAchievements(prefs: UserPreferences): ComputedAchievement[] {
  const today = getTodayKey();
  const streak = getGlobalStreak(prefs, today);
  const completedTasks = (prefs.tasks ?? []).filter((t) => t.completed).length;
  const totalHabitCheckins = (prefs.habits ?? []).reduce((a, h) => a + h.completedDates.length, 0);
  const totalFocusMinutes = (prefs.focusSessions ?? []).reduce((a, s) => a + s.durationMinutes, 0);
  const totalFocusSessions = (prefs.focusSessions ?? []).length;
  const sleepDays = Object.keys(prefs.sleepLog ?? {}).length;
  const routineCompletedToday = (prefs.routineTasks ?? []).filter((t) => t.completed).length;
  const routineTotal = (prefs.routineTasks ?? []).length;
  const fullTrailDone =
    (routineTotal > 0 && routineCompletedToday === routineTotal) ||
    Object.values(prefs.routineHistory ?? {}).some(
      (r) => r.routineTotal > 0 && r.routineCompleted >= r.routineTotal
    );

  return [
    {
      id: 'ach-first-task',
      emoji: '✨',
      title: 'Primeiro passo',
      desc: 'Concluiu 1 tarefa ou hábito',
      unlocked: completedTasks + totalHabitCheckins + routineCompletedToday >= 1,
      progress: Math.min(1, completedTasks + totalHabitCheckins + routineCompletedToday),
      target: 1,
    },
    {
      id: 'ach-first-focus',
      emoji: '🎯',
      title: 'Primeiro foco',
      desc: 'Concluiu 1 sessão de foco',
      unlocked: totalFocusSessions >= 1,
      progress: Math.min(1, totalFocusSessions),
      target: 1,
    },
    {
      id: 'ach-streak-3',
      emoji: '🔥',
      title: '3 dias seguidos',
      desc: 'Manteve consistência na rotina',
      unlocked: streak >= 3 || getBestStreak(prefs) >= 3,
      progress: Math.min(3, Math.max(streak, getBestStreak(prefs))),
      target: 3,
      unit: 'dias',
    },
    {
      id: 'ach-habits-5',
      emoji: '🌿',
      title: 'Construindo hábitos',
      desc: '5 check-ins de hábitos',
      unlocked: totalHabitCheckins >= 5,
      progress: Math.min(5, totalHabitCheckins),
      target: 5,
    },
    {
      id: 'ach-night-calm',
      emoji: '🌙',
      title: 'Noite mais leve',
      desc: 'Registrou 3 noites de descanso',
      unlocked: sleepDays >= 3,
      progress: Math.min(3, sleepDays),
      target: 3,
      unit: 'noites',
    },
    {
      id: 'ach-focus-120',
      emoji: '☀️',
      title: '120 min em foco',
      desc: 'Acumulou 2 horas de concentração',
      unlocked: totalFocusMinutes >= 120,
      progress: Math.min(120, totalFocusMinutes),
      target: 120,
      unit: 'min',
    },
    {
      id: 'ach-full-trail',
      emoji: '🌸',
      title: 'Trilha completa',
      desc: 'Concluiu todos os passos de um dia',
      unlocked: fullTrailDone,
      progress: routineCompletedToday,
      target: Math.max(1, routineTotal),
    },
    {
      id: 'ach-tasks-10',
      emoji: '📖',
      title: 'Organização em dia',
      desc: 'Concluiu 10 tarefas planejadas',
      unlocked: completedTasks >= 10,
      progress: Math.min(10, completedTasks),
      target: 10,
    },
  ];
}

export function getIviContextualMessage(prefs: UserPreferences): {
  headline: string;
  subline: string;
  tone: 'celebrate' | 'focus' | 'restart' | 'calm';
} {
  const today = getTodayKey();
  const snap = getDaySnapshot(prefs, today);
  const yesterdaySnap = getDaySnapshot(prefs, shiftDateKey(today, -1));
  const pendingHigh = (prefs.tasks ?? []).filter(
    (t) => t.date === today && !t.completed && t.priority === 'alta'
  );
  const firstName = getFirstName(prefs.userName);
  const namePart = firstName ? `, ${firstName}` : '';

  if (snap.tasksTotal > 0 && snap.tasksCompleted === snap.tasksTotal && snap.habitsCompleted === snap.habitsTotal) {
    return {
      headline: `Você brilhou hoje${namePart}!`,
      subline: 'Tudo o que você planejou foi concluído. Agora aproveite seu descanso sem culpa.',
      tone: 'celebrate',
    };
  }

  if (prefs.mood === 'cansada') {
    return {
      headline: `Tudo bem ir devagar hoje${namePart}.`,
      subline:
        pendingHigh.length > 0
          ? `Escolha só "${pendingHigh[0].title}" e deixe o resto mais leve.`
          : 'Priorize descansar bem e fazer uma pausa gentil sem telas.',
      tone: 'calm',
    };
  }

  if (prefs.mood === 'ansiosa') {
    return {
      headline: `Respira comigo${namePart} — um passo de cada vez.`,
      subline: 'Você não precisa resolver tudo agora. Uma respiração 4-4-4 já ajuda a organizar a mente.',
      tone: 'calm',
    };
  }

  if (snap.totalActionsCompleted === 0 && yesterdaySnap.totalActionsCompleted === 0) {
    return {
      headline: `Que tal recomeçar leve hoje${namePart}?`,
      subline: 'Escolha apenas uma atividade curtinha para ganhar ritmo com a Ivi.',
      tone: 'restart',
    };
  }

  if (pendingHigh.length > 0) {
    return {
      headline: `Sua prioridade agora${namePart}: ${pendingHigh[0].title}`,
      subline: 'Quer fazer um bloquinho de foco para tirar isso da frente?',
      tone: 'focus',
    };
  }

  if (snap.totalActionsCompleted > 0) {
    return {
      headline: `Ótimo ritmo hoje${namePart}! Já foram ${snap.totalActionsCompleted} ações.`,
      subline: 'Cada pequeno passo fortalece sua disciplina e tranquilidade.',
      tone: 'celebrate',
    };
  }

  return {
    headline: `${getTimeGreeting()}${namePart}! Vamos organizar seu dia?`,
    subline: 'Adicione suas tarefas e hábitos de hoje para acompanhar seu progresso de verdade.',
    tone: 'focus',
  };
}

export function getSuggestedRoutineTasksForPriority(priorities: string[]): {
  title: string;
  description: string;
  priority: TaskPriority;
  time: string;
}[] {
  const list: { title: string; description: string; priority: TaskPriority; time: string }[] = [];
  if (priorities.includes('focus')) {
    list.push({
      title: 'Definir 3 prioridades do dia',
      description: 'Escolha o que realmente faz diferença hoje.',
      priority: 'alta',
      time: '09:00',
    });
  }
  if (priorities.includes('nutrition')) {
    list.push({
      title: 'Se alimentar bem',
      description: 'Faça uma refeição equilibrada e com calma.',
      priority: 'media',
      time: '12:30',
    });
  }
  if (priorities.includes('sleep')) {
    list.push({
      title: 'Preparar ambiente para dormir',
      description: 'Luz mais baixa e notificações em silêncio.',
      priority: 'media',
      time: '21:30',
    });
  }
  list.push(
    {
      title: 'Organizar mesa ou espaço',
      description: '5 minutos para deixar o ambiente leve.',
      priority: 'baixa',
      time: '14:00',
    },
    {
      title: 'Revisar compromissos de amanhã',
      description: 'Comece o próximo dia com clareza.',
      priority: 'media',
      time: '19:30',
    }
  );
  return list.slice(0, 3);
}

export function getHabitSuggestions(): {
  title: string;
  emoji: string;
  frequency: HabitFrequency;
  scheduledTime: string;
}[] {
  return [
    { title: 'Beber 2L de água', emoji: '💧', frequency: 'diario', scheduledTime: '09:00' },
    { title: 'Se alimentar bem', emoji: '🥗', frequency: 'diario', scheduledTime: '12:30' },
    { title: 'Ler 15 minutos', emoji: '📖', frequency: 'diario', scheduledTime: '20:30' },
    { title: 'Caminhada ou alongamento', emoji: '🌿', frequency: 'dias-uteis', scheduledTime: '18:00' },
    { title: 'Respirar sem telas', emoji: '🧘', frequency: 'diario', scheduledTime: '15:00' },
  ];
}

export function syncRoutineHistoryEntry(
  prev: UserPreferences,
  updatedRoutineTasks: RoutineTask[]
): Record<string, { routineCompleted: number; routineTotal: number }> {
  const today = getTodayKey();
  return {
    ...(prev.routineHistory ?? {}),
    [today]: {
      routineCompleted: updatedRoutineTasks.filter((t) => t.completed).length,
      routineTotal: updatedRoutineTasks.length,
    },
  };
}

export function updateMoodHistory(
  prev: UserPreferences,
  mood: MoodId
): { date: string; mood: MoodId; updatedAt: string }[] {
  const today = getTodayKey();
  const existing = (prev.moodHistory ?? []).filter((m) => m.date !== today);
  return [{ date: today, mood, updatedAt: new Date().toISOString() }, ...existing].slice(0, 60);
}

export function getFocusMinutesBetween(prefs: UserPreferences, dateKeys: string[]): number {
  const keySet = new Set(dateKeys);
  return (prefs.focusSessions ?? []).reduce((acc, s) => {
    const k = inferSessionDateKey(s);
    return k && keySet.has(k) ? acc + s.durationMinutes : acc;
  }, 0);
}

export const RANKING_TARGET_POINTS = 100_000;
export const RANKING_PRIZE_BRL = 'R$ 10.000';

// Economia equilibrada + anti-trapaça:
// Teto máximo diário = 125 + 100 + 60 + 180 + 50 + 40 = 555 pts/dia
// => Mínimo matemático de 181 dias (~6 meses) de uso consistente para bater 100.000 pts.
export const SCORE_RULES = {
  taskPoints: 25,
  maxTasksPerDay: 5,
  habitPoints: 20,
  maxHabitsPerDay: 5,
  starPoints: 3,
  maxStarsPerDay: 20,
  focusPointsPerMinute: 2,
  minFocusSessionMinutes: 5,
  maxFocusMinutesPerDay: 90,
  sleepPoints: 50,
  streakDayPoints: 40,
  dailyMaxPoints: 555,
  minDaysFor100k: 181,
} as const;

export interface ScoreBreakdown {
  totalPoints: number;
  todayPoints: number;
  dailyMaxPoints: number;
  tasksCompleted: number;
  countedTasks: number;
  tasksPoints: number;
  habitsCompleted: number;
  countedHabits: number;
  habitsPoints: number;
  routineStars: number;
  countedStars: number;
  trailPoints: number;
  focusMinutes: number;
  countedFocusMinutes: number;
  focusPoints: number;
  sleepNights: number;
  sleepPoints: number;
  bestStreak: number;
  streakPoints: number;
  currentStreak: number;
  progressTo100kPct: number;
}

function isValidPastOrTodayKey(key: string | null | undefined, todayKey: string): key is string {
  return Boolean(key && /^\d{4}-\d{2}-\d{2}$/.test(key) && key <= todayKey);
}

export function getUserScoreBreakdown(prefs: UserPreferences): ScoreBreakdown {
  const todayKey = getTodayKey();

  // 1) Tarefas concluídas (ignora datas futuras, teto de 5/dia)
  const tasksByDate = new Map<string, number>();
  let tasksCompleted = 0;
  for (const t of prefs.tasks ?? []) {
    if (!t.completed) continue;
    tasksCompleted += 1;
    if (!isValidPastOrTodayKey(t.date, todayKey)) continue;
    tasksByDate.set(t.date, (tasksByDate.get(t.date) ?? 0) + 1);
  }
  let countedTasks = 0;
  tasksByDate.forEach((count) => {
    countedTasks += Math.min(SCORE_RULES.maxTasksPerDay, count);
  });
  const todayTasksCounted = Math.min(SCORE_RULES.maxTasksPerDay, tasksByDate.get(todayKey) ?? 0);

  // 2) Hábitos concluídos (ignora duplicados por hábito/dia e datas futuras, teto de 5/dia)
  const habitsByDate = new Map<string, Set<string>>();
  let habitsCompleted = 0;
  for (const h of prefs.habits ?? []) {
    for (const d of h.completedDates ?? []) {
      habitsCompleted += 1;
      if (!isValidPastOrTodayKey(d, todayKey)) continue;
      let set = habitsByDate.get(d);
      if (!set) {
        set = new Set<string>();
        habitsByDate.set(d, set);
      }
      set.add(h.id);
    }
  }
  let countedHabits = 0;
  habitsByDate.forEach((set) => {
    countedHabits += Math.min(SCORE_RULES.maxHabitsPerDay, set.size);
  });
  const todayHabitsCounted = Math.min(
    SCORE_RULES.maxHabitsPerDay,
    habitsByDate.get(todayKey)?.size ?? 0
  );

  // 3) Trilha (estrelas travadas ao teto diário de 20 estrelas por dia com trilha concluída)
  const routineStars = Math.max(0, Math.floor(prefs.routineStars ?? 0));
  const routineActiveDates = new Set<string>();
  Object.entries(prefs.routineHistory ?? {}).forEach(([dateKey, hist]) => {
    if (isValidPastOrTodayKey(dateKey, todayKey) && hist && hist.routineCompleted > 0) {
      routineActiveDates.add(dateKey);
    }
  });
  const todayRoutineCompletedStars = (prefs.routineTasks ?? [])
    .filter((t) => t.completed)
    .reduce((acc, t) => acc + Math.max(0, t.stars ?? 0), 0);
  if (todayRoutineCompletedStars > 0) {
    routineActiveDates.add(todayKey);
  }
  const maxStarsByDays = routineActiveDates.size * SCORE_RULES.maxStarsPerDay;
  const countedStars = Math.min(routineStars, maxStarsByDays);
  const todayStarsCounted = Math.min(SCORE_RULES.maxStarsPerDay, todayRoutineCompletedStars);

  // 4) Foco (sessões com pelo menos 5 min reais, teto de 90 min/dia, ignora datas futuras)
  const focusByDate = new Map<string, number>();
  let focusMinutes = 0;
  for (const s of prefs.focusSessions ?? []) {
    const mins = Math.max(0, Math.floor(s.durationMinutes || 0));
    focusMinutes += mins;
    if (mins < SCORE_RULES.minFocusSessionMinutes) continue;
    const dateKey = inferSessionDateKey(s);
    if (!isValidPastOrTodayKey(dateKey, todayKey)) continue;
    const clampedSession = Math.min(SCORE_RULES.maxFocusMinutesPerDay, mins);
    focusByDate.set(dateKey, (focusByDate.get(dateKey) ?? 0) + clampedSession);
  }
  let countedFocusMinutes = 0;
  focusByDate.forEach((mins) => {
    countedFocusMinutes += Math.min(SCORE_RULES.maxFocusMinutesPerDay, mins);
  });
  const todayFocusCounted = Math.min(
    SCORE_RULES.maxFocusMinutesPerDay,
    focusByDate.get(todayKey) ?? 0
  );

  // 5) Noites de sono (1 por data válida <= hoje)
  const validSleepDates = Object.keys(prefs.sleepLog ?? {}).filter((k) =>
    isValidPastOrTodayKey(k, todayKey)
  );
  const sleepNights = validSleepDates.length;
  const todaySleepCounted = validSleepDates.includes(todayKey) ? 1 : 0;

  // 6) Sequência (dias consecutivos reais <= hoje)
  const bestStreak = getBestStreak(prefs);
  const currentStreak = getGlobalStreak(prefs, todayKey);
  const todayHasStreak =
    todayTasksCounted > 0 ||
    todayHabitsCounted > 0 ||
    todayStarsCounted > 0 ||
    todayFocusCounted > 0 ||
    todaySleepCounted > 0;

  const tasksPoints = countedTasks * SCORE_RULES.taskPoints;
  const habitsPoints = countedHabits * SCORE_RULES.habitPoints;
  const trailPoints = countedStars * SCORE_RULES.starPoints;
  const focusPoints = countedFocusMinutes * SCORE_RULES.focusPointsPerMinute;
  const sleepPoints = sleepNights * SCORE_RULES.sleepPoints;
  const streakPoints = bestStreak * SCORE_RULES.streakDayPoints;

  const totalPoints =
    tasksPoints + habitsPoints + trailPoints + focusPoints + sleepPoints + streakPoints;

  const todayPoints = Math.min(
    SCORE_RULES.dailyMaxPoints,
    todayTasksCounted * SCORE_RULES.taskPoints +
      todayHabitsCounted * SCORE_RULES.habitPoints +
      todayStarsCounted * SCORE_RULES.starPoints +
      todayFocusCounted * SCORE_RULES.focusPointsPerMinute +
      todaySleepCounted * SCORE_RULES.sleepPoints +
      (todayHasStreak ? SCORE_RULES.streakDayPoints : 0)
  );

  const progressTo100kPct = Math.min(
    100,
    Math.round((totalPoints / RANKING_TARGET_POINTS) * 10000) / 100
  );

  return {
    totalPoints,
    todayPoints,
    dailyMaxPoints: SCORE_RULES.dailyMaxPoints,
    tasksCompleted,
    countedTasks,
    tasksPoints,
    habitsCompleted,
    countedHabits,
    habitsPoints,
    routineStars,
    countedStars,
    trailPoints,
    focusMinutes,
    countedFocusMinutes,
    focusPoints,
    sleepNights,
    sleepPoints,
    bestStreak,
    streakPoints,
    currentStreak,
    progressTo100kPct,
  };
}

export function formatPointsPt(points: number): string {
  return Math.max(0, Math.round(points)).toLocaleString('pt-BR');
}

export interface DayRolloverResult {
  prefs: UserPreferences;
  rolledOver: boolean;
  previousDate?: string;
}

/**
 * Transitions the user's daily checklists (Trilha, Ritual noturno, Preparação para amanhã)
 * to a brand new calendar day while keeping 100% of past history and lifetime points intact.
 */
export function rolloverNewDay(
  prefs: UserPreferences,
  todayKey = getTodayKey()
): DayRolloverResult {
  const prevMarker = prefs.lastActiveDate;

  // Already rolled over for today
  if (prevMarker === todayKey) {
    return { prefs, rolledOver: false };
  }

  const routineTasks = prefs.routineTasks ?? [];
  const hasCompletedRoutine = routineTasks.some((t) => t.completed);
  const hasCompletedWindDown = (prefs.windDown ?? []).some((w) => w.completed);
  const hasCompletedTomorrowPrep = (prefs.tomorrowPrep ?? []).some((p) => p.completed);

  // Infer previous date for legacy accounts saved before lastActiveDate existed
  let inferredPrevDate: string | undefined = prevMarker && prevMarker < todayKey ? prevMarker : undefined;
  if (!inferredPrevDate && !prevMarker) {
    const historyDates = Object.keys(prefs.routineHistory ?? {})
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && k < todayKey)
      .sort();
    const hasTodayHistory = Boolean(prefs.routineHistory?.[todayKey]?.routineCompleted);
    if (historyDates.length > 0 && !hasTodayHistory) {
      inferredPrevDate = historyDates[historyDates.length - 1];
    } else if (hasCompletedRoutine && !hasTodayHistory) {
      // Check if any task/habit/sleep/focus proves activity happened before today
      const priorDates = new Set<string>();
      (prefs.tasks ?? []).forEach((t) => t.date < todayKey && priorDates.add(t.date));
      (prefs.habits ?? []).forEach((h) =>
        h.completedDates.forEach((d) => d < todayKey && priorDates.add(d))
      );
      Object.keys(prefs.sleepLog ?? {}).forEach((d) => d < todayKey && priorDates.add(d));
      (prefs.focusSessions ?? []).forEach((s) => {
        if (s.date && s.date < todayKey) priorDates.add(s.date);
      });
      if (priorDates.size > 0) {
        inferredPrevDate = Array.from(priorDates).sort().pop();
      }
    }
  }

  // First time seeing this account on today's date with no prior-day evidence: just stamp marker
  if (!inferredPrevDate) {
    return {
      prefs: { ...prefs, lastActiveDate: todayKey },
      rolledOver: false,
    };
  }

  // Archive previous day's routine completion BEFORE resetting checkmarks for the new day
  const updatedHistory = { ...(prefs.routineHistory ?? {}) };
  if (routineTasks.length > 0 && hasCompletedRoutine) {
    const prevDone = routineTasks.filter((t) => t.completed).length;
    const existing = updatedHistory[inferredPrevDate];
    updatedHistory[inferredPrevDate] = {
      routineCompleted: Math.max(existing?.routineCompleted ?? 0, prevDone),
      routineTotal: Math.max(existing?.routineTotal ?? 0, routineTasks.length),
    };
  }

  const nextPrefs: UserPreferences = {
    ...prefs,
    lastActiveDate: todayKey,
    routineHistory: updatedHistory,
    routineTasks: routineTasks.map((t) => ({ ...t, completed: false })),
    windDown: (prefs.windDown ?? []).map((w) => ({ ...w, completed: false })),
    tomorrowPrep: (prefs.tomorrowPrep ?? []).map((p) => ({ ...p, completed: false })),
  };

  const didResetSomething = hasCompletedRoutine || hasCompletedWindDown || hasCompletedTomorrowPrep;
  return {
    prefs: nextPrefs,
    rolledOver: didResetSomething,
    previousDate: inferredPrevDate,
  };
}


