import type { MoodId, RoutineTask, UserPreferences, WeekDataset } from '../types/daybb';

export function formatMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export const PRIORITY_OPTIONS = [
  { id: 'screen-time', emoji: '📵', label: 'Reduzir distrações e telas' },
  { id: 'focus', emoji: '🎯', label: 'Ter mais foco e produtividade' },
  { id: 'sleep', emoji: '🌙', label: 'Dormir melhor e mais cedo' },
  { id: 'mental-health', emoji: '💛', label: 'Cuidar da saúde mental e hábitos' },
  { id: 'nutrition', emoji: '🥗', label: 'Se alimentar bem' },
  { id: 'present', emoji: '🌿', label: 'Organizar melhor o meu dia' },
];

export const PHONE_TIME_OPTIONS = [
  { id: '1-2', label: '1 a 2 horas por dia', months: 1, fraction: '1/16', days: 23 },
  { id: '3-4', label: '3 a 4 horas por dia', months: 2, fraction: '1/7', days: 53 },
  { id: '5-6', label: '5 a 6 horas por dia', months: 3, fraction: '1/4', days: 84 },
  { id: '7+', label: '7 horas ou mais por dia', months: 4, fraction: '1/3', days: 122 },
];

export const MOOD_RESPONSES: Record<
  MoodId,
  {
    label: string;
    emoji: string;
    image: string;
    message: string;
    tip: string;
  }
> = {
  bem: {
    label: 'Bem',
    emoji: '😊',
    image: '/assets/ivi/ivi_hearts_happy.png',
    message: 'Que alegria sentir essa leveza com você hoje! Vamos aproveitar esse ritmo gentil na sua rotina.',
    tip: 'Toque na Ivi para receber outro incentivo carinhoso.',
  },
  focada: {
    label: 'Focada',
    emoji: '🎯',
    image: '/assets/ivi/ivi_peace_stand.png',
    message: 'Adoro te ver tão determinada! Um bloquinho curto de foco já faz uma diferença enorme.',
    tip: 'Que tal iniciar uma sessão de foco vinculada à sua próxima tarefa?',
  },
  cansada: {
    label: 'Cansada',
    emoji: '😴',
    image: '/assets/ivi/ivi_pillow_relax.png',
    message: 'Tudo bem desacelerar. Hoje escolha apenas o essencial e cuide do seu descanso.',
    tip: 'Tome um copo d’água e descanse os olhos por alguns minutinhos.',
  },
  ansiosa: {
    label: 'Ansiosa',
    emoji: '💭',
    image: '/assets/ivi/ivi_cloud_think.png',
    message: 'Respira comigo bem devagar. Você não precisa dar conta de tudo de uma vez.',
    tip: 'Experimente o ciclo calmo de respiração 4-4-4 logo abaixo.',
  },
};

export const ACHIEVEMENTS = [
  {
    id: 'ach-streak-3',
    emoji: '🔥',
    title: '3 dias seguidos',
    desc: 'Manteve consistência na rotina',
    unlocked: false,
    weekFeatured: true,
  },
  {
    id: 'ach-night-calm',
    emoji: '🌙',
    title: 'Noite mais leve',
    desc: 'Registrou noites de descanso',
    unlocked: false,
    weekFeatured: true,
  },
  {
    id: 'ach-first-focus',
    emoji: '🎯',
    title: 'Primeiro foco',
    desc: 'Concluiu uma sessão com a Ivi',
    unlocked: false,
    weekFeatured: false,
  },
  {
    id: 'ach-morning-pause',
    emoji: '☀️',
    title: '120 min em foco',
    desc: 'Acumulou 2 horas concentrada',
    unlocked: false,
    weekFeatured: false,
  },
];

// Kept empty-safe for backwards compatibility with any legacy imports
export const HOME_WEEKS: WeekDataset[] = [];
export const HISTORY_WEEKS: WeekDataset[] = [];
export const MONTH_OPTIONS: string[] = [];
export const MONTH_OVERVIEW_BARS: { label: string; minutes: number }[] = [];

export const DEFAULT_ROUTINE_TASKS: RoutineTask[] = [
  {
    id: 'rt-1',
    phase: 1,
    title: 'Acordar sem celular',
    description: 'Espere 20 minutinhos antes de abrir as redes sociais e comece o dia no seu ritmo.',
    emoji: '☀️',
    durationLabel: '20 min',
    stars: 15,
    completed: false,
    reminderTime: '07:30',
    reminderEnabled: true,
  },
  {
    id: 'rt-2',
    phase: 1,
    title: 'Beber um copo d’água',
    description: 'Comece a manhã cuidando do seu corpo com leveza.',
    emoji: '💧',
    durationLabel: '2 min',
    stars: 10,
    completed: false,
    reminderTime: '08:00',
    reminderEnabled: true,
  },
  {
    id: 'rt-3',
    phase: 1,
    title: 'Sessão de foco gentil',
    description: 'Um bloco curto longe de notificações para avançar no que importa hoje.',
    emoji: '🎯',
    durationLabel: '25 min',
    stars: 20,
    completed: false,
    reminderTime: '10:00',
    reminderEnabled: true,
    isFocusTask: true,
  },
  {
    id: 'rt-4',
    phase: 1,
    title: 'Pausa para respirar',
    description: 'Três ciclos lentos longe da tela para clarear a mente.',
    emoji: '🧘',
    durationLabel: '5 min',
    stars: 10,
    completed: false,
    reminderTime: '15:00',
    reminderEnabled: true,
  },
  {
    id: 'rt-food',
    phase: 1,
    title: 'Se alimentar bem',
    description: 'Faça uma refeição equilibrada e com calma, sem distrações.',
    emoji: '🥗',
    durationLabel: '30 min',
    stars: 15,
    completed: false,
    reminderTime: '12:30',
    reminderEnabled: true,
  },
  {
    id: 'rt-5',
    phase: 2,
    title: 'Leitura ou estudo leve',
    description: 'Reserve alguns minutos para aprender algo ou ler em papel.',
    emoji: '📖',
    durationLabel: '15 min',
    stars: 15,
    completed: false,
    reminderTime: '20:30',
    reminderEnabled: true,
  },
  {
    id: 'rt-6',
    phase: 2,
    title: 'Preparar noite tranquila',
    description: 'Deixe o celular carregando longe e organize o ambiente para dormir bem.',
    emoji: '🌙',
    durationLabel: '5 min',
    stars: 20,
    completed: false,
    reminderTime: '22:00',
    reminderEnabled: true,
  },
];

export const DEFAULT_PREFERENCES: UserPreferences = {
  onboardingComplete: false,
  priorities: ['focus', 'sleep', 'present'],
  dailyPhoneEstimate: '3-4',
  notificationsEnabled: false,
  notificationSoundEnabled: true,
  dailyGoalMinutes: 120,
  sleepModeEnabled: false,
  bedtime: '22h30',
  wakeupTime: '07h00',
  mood: 'bem',
  windDown: [
    {
      id: 'wd-1',
      title: 'Diminuir o brilho das telas',
      subtitle: 'Ative o modo noturno para relaxar os olhos',
      completed: false,
    },
    {
      id: 'wd-2',
      title: 'Preparar um chá ou água morna',
      subtitle: 'Um ritual calmo avisa o corpo que é hora de descansar',
      completed: false,
    },
    {
      id: 'wd-3',
      title: 'Silenciar notificações até amanhã',
      subtitle: 'Permita que a mente desacelere sem interrupções',
      completed: false,
    },
  ],
  focusSessions: [],
  extraMinutesToday: 0,
  userName: 'Você',
  gratitudeNotes: [],
  routineTasks: DEFAULT_ROUTINE_TASKS,
  routineStars: 0,
  tasks: [],
  habits: [],
  dailyGoals: {
    tasksPerDay: 3,
    habitsPerDay: 3,
    focusMinutesPerDay: 25,
  },
  sleepLog: {},
  tomorrowPrep: [
    { id: 'tp-1', text: 'Escolher a principal prioridade de amanhã', completed: false },
    { id: 'tp-2', text: 'Deixar água ou roupas separadas', completed: false },
  ],
  moodHistory: [],
  routineHistory: {},
};
