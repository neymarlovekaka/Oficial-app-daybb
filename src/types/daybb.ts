export type AppTab = 'inicio' | 'historico' | 'ivi' | 'descanso' | 'progresso';

export type HistoryPeriod = 'dia' | 'semana' | 'mes';

export type MoodId = 'bem' | 'focada' | 'cansada' | 'ansiosa';

export type TaskPriority = 'alta' | 'media' | 'baixa';

export type HabitFrequency = 'diario' | 'dias-uteis' | 'fds';

export type ReminderSourceType = 'routine' | 'task' | 'habit' | 'bedtime';

export interface NotificationCategories {
  routine: boolean;
  task: boolean;
  habit: boolean;
  bedtime: boolean;
}

export interface PlannerTask {
  id: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  priority: TaskPriority;
  completed: boolean;
  completedAt?: string; // ISO string
  createdAt: string; // ISO string
  reminderEnabled?: boolean; // defaults to true when time is set
}

export interface HabitItem {
  id: string;
  title: string;
  emoji: string;
  frequency: HabitFrequency;
  scheduledTime?: string; // HH:MM
  completedDates: string[]; // YYYY-MM-DD[]
  createdAt: string; // ISO string
  reminderEnabled?: boolean; // defaults to true when scheduledTime is set
}

export interface DailyGoals {
  tasksPerDay: number;
  habitsPerDay: number;
  focusMinutesPerDay: number;
}

export interface SleepLogEntry {
  bedtime: string;
  wakeupTime: string;
  windDownDone: number;
  windDownTotal: number;
  loggedAt: string; // ISO string
}

export interface TomorrowPrepItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface MoodHistoryEntry {
  date: string; // YYYY-MM-DD
  mood: MoodId;
  updatedAt: string; // ISO string
}

export interface DailyRoutineSnapshot {
  routineCompleted: number;
  routineTotal: number;
}

export interface DayUsage {
  shortDay: string;   // Dom, Seg, Ter...
  fullDay: string;    // Domingo, Segunda-feira...
  dateNum: number;    // 21..27
  minutes: number;    // Screen time in minutes
  openings: number;   // Phone unlocks / openings
  hourly?: number[];  // Minutes per 4-hour block for "Dia" view
}

export interface WeekDataset {
  id: string;
  label: string;        // "Esta Semana" / "Semana Passada"
  rangeLabel: string;   // "27 Dez – 2 Jan"
  monthLabel: string;   // "Dezembro 2026"
  streakDays: number;
  deltaMinutes: number; // Negative means improvement vs previous week
  days: DayUsage[];
  peakDayName: string;
  todayOpenings: number;
  topApps: {
    id: string;
    name: string;
    minutes: number;
    category: 'social' | 'video' | 'messages';
  }[];
  dailyGoalPercent: number;
}

export interface FocusSession {
  id: string;
  durationMinutes: number;
  label: string;
  completedAt: string;
  date?: string; // YYYY-MM-DD
  taskId?: string;
}

export interface WindDownItem {
  id: string;
  title: string;
  subtitle: string;
  completed: boolean;
}

export interface RoutineTask {
  id: string;
  phase: 1 | 2;
  title: string;
  description: string;
  emoji: string;
  durationLabel: string;
  stars: number;
  completed: boolean;
  reminderTime?: string; // "HH:MM"
  reminderEnabled?: boolean; // false = paused/canceled on server
  isFocusTask?: boolean;
  isCustom?: boolean;
}

export interface UserPreferences {
  onboardingComplete: boolean;
  priorities: string[];
  dailyPhoneEstimate: string;
  notificationsEnabled: boolean;
  notificationSoundEnabled?: boolean;
  notificationCategories?: NotificationCategories;
  dailyGoalMinutes: number;
  sleepModeEnabled: boolean;
  bedtime: string;
  wakeupTime: string;
  mood: MoodId;
  windDown: WindDownItem[];
  focusSessions: FocusSession[];
  extraMinutesToday: number;
  userName: string;
  gratitudeNotes?: { id: string; text: string; createdAt: string }[];
  routineTasks?: RoutineTask[];
  routineStars?: number;
  // Backwards-compatible routine organizer fields persisted in existing per-user storage
  tasks?: PlannerTask[];
  habits?: HabitItem[];
  dailyGoals?: DailyGoals;
  sleepLog?: Record<string, SleepLogEntry>;
  tomorrowPrep?: TomorrowPrepItem[];
  moodHistory?: MoodHistoryEntry[];
  routineHistory?: Record<string, DailyRoutineSnapshot>;
  // Daily rollover marker (YYYY-MM-DD) so daily checklists reset each day while history persists
  lastActiveDate?: string;
  // Editable user profile fields
  username?: string;
  bio?: string;
  avatarUrl?: string;
}
