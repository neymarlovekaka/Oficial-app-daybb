export type AppTab = 'inicio' | 'historico' | 'ivi' | 'descanso' | 'progresso';

export type HistoryPeriod = 'dia' | 'semana' | 'mes';

export type MoodId = 'bem' | 'focada' | 'cansada' | 'ansiosa';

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
}
