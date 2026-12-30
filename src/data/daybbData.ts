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
  { id: 'screen-time', emoji: '📵', label: 'Diminuir tempo de tela' },
  { id: 'focus', emoji: '🎯', label: 'Ter mais foco nos estudos e trabalho' },
  { id: 'sleep', emoji: '🌙', label: 'Dormir melhor e mais cedo' },
  { id: 'mental-health', emoji: '💛', label: 'Cuidar da minha saúde mental' },
  { id: 'present', emoji: '🌿', label: 'Estar mais presente no dia a dia' },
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
    message: 'Que alegria sentir essa leveza com você hoje! Vamos aproveitar esse ritmo gentil.',
    tip: 'Toque na Ivi para receber outro incentivo carinhoso.',
  },
  focada: {
    label: 'Focada',
    emoji: '🎯',
    image: '/assets/ivi/ivi_peace_stand.png',
    message: 'Adoro te ver tão presente! Um bloquinho curto de foco já faz uma diferença enorme.',
    tip: 'Que tal começar uma sessão de foco de 25 minutos?',
  },
  cansada: {
    label: 'Cansada',
    emoji: '😴',
    image: '/assets/ivi/ivi_pillow_relax.png',
    message: 'Tudo bem desacelerar. Seu corpo e sua mente merecem uma pausa sem telas agora.',
    tip: 'Tome um copo d’água e descanse os olhos por alguns minutinhos.',
  },
  ansiosa: {
    label: 'Ansiosa',
    emoji: '💭',
    image: '/assets/ivi/ivi_cloud_think.png',
    message: 'Respira comigo bem devagar. Você não precisa resolver tudo de uma vez.',
    tip: 'Experimente o ciclo calmo de respiração 4-4-4 logo abaixo.',
  },
};

export const ACHIEVEMENTS = [
  {
    id: 'ach-streak-3',
    emoji: '🔥',
    title: '3 dias seguidos',
    desc: 'Dentro da meta de bem-estar',
    unlocked: true,
    weekFeatured: true,
  },
  {
    id: 'ach-night-calm',
    emoji: '🌙',
    title: 'Noite mais leve',
    desc: 'Sem telas antes de dormir',
    unlocked: true,
    weekFeatured: true,
  },
  {
    id: 'ach-first-focus',
    emoji: '🎯',
    title: 'Primeiro foco',
    desc: 'Concluiu uma sessão com a Ivi',
    unlocked: true,
    weekFeatured: false,
  },
  {
    id: 'ach-morning-pause',
    emoji: '☀️',
    title: 'Manhã consciente',
    desc: '30 min acordada sem celular',
    unlocked: true,
    weekFeatured: false,
  },
  {
    id: 'ach-week-zen',
    emoji: '🌸',
    title: 'Semana gentil',
    desc: '5 dias abaixo de 2h de tela',
    unlocked: false,
    weekFeatured: false,
  },
  {
    id: 'ach-focus-master',
    emoji: '✨',
    title: '120 min em foco',
    desc: 'Meta semanal de foco atingida',
    unlocked: false,
    weekFeatured: false,
  },
];

export const HOME_WEEKS: WeekDataset[] = [
  {
    id: '2026-w52',
    label: 'Semana Passada',
    rangeLabel: '20 Dez – 26 Dez',
    monthLabel: 'Dezembro 2026',
    streakDays: 2,
    deltaMinutes: -45,
    peakDayName: 'Sábado',
    todayOpenings: 31,
    dailyGoalPercent: 78,
    days: [
      { shortDay: 'Dom', fullDay: 'Domingo', dateNum: 20, minutes: 145, openings: 34 },
      { shortDay: 'Seg', fullDay: 'Segunda-feira', dateNum: 21, minutes: 118, openings: 29 },
      { shortDay: 'Ter', fullDay: 'Terça-feira', dateNum: 22, minutes: 108, openings: 26 },
      { shortDay: 'Qua', fullDay: 'Quarta-feira', dateNum: 23, minutes: 126, openings: 30 },
      { shortDay: 'Qui', fullDay: 'Quinta-feira', dateNum: 24, minutes: 112, openings: 28 },
      { shortDay: 'Sex', fullDay: 'Sexta-feira', dateNum: 25, minutes: 138, openings: 33 },
      { shortDay: 'Sáb', fullDay: 'Sábado', dateNum: 26, minutes: 156, openings: 38 },
    ],
    topApps: [
      { id: 'instagram', name: 'Instagram', minutes: 48, category: 'social' },
      { id: 'youtube', name: 'YouTube', minutes: 38, category: 'video' },
      { id: 'whatsapp', name: 'WhatsApp', minutes: 24, category: 'messages' },
    ],
  },
  {
    id: '2026-w53',
    label: 'Esta Semana',
    rangeLabel: '27 Dez – 2 Jan',
    monthLabel: 'Dezembro 2026',
    streakDays: 3,
    deltaMinutes: -68,
    peakDayName: 'Quinta',
    todayOpenings: 24,
    dailyGoalPercent: 85,
    days: [
      { shortDay: 'Dom', fullDay: 'Domingo', dateNum: 27, minutes: 74, openings: 18 },
      { shortDay: 'Seg', fullDay: 'Segunda-feira', dateNum: 28, minutes: 92, openings: 25 },
      { shortDay: 'Ter', fullDay: 'Terça-feira', dateNum: 29, minutes: 88, openings: 27 },
      { shortDay: 'Qua', fullDay: 'Quarta-feira', dateNum: 30, minutes: 64, openings: 19 },
      { shortDay: 'Qui', fullDay: 'Quinta-feira', dateNum: 31, minutes: 118, openings: 32 },
      { shortDay: 'Sex', fullDay: 'Sexta-feira', dateNum: 1, minutes: 76, openings: 21 },
      { shortDay: 'Sáb', fullDay: 'Sábado', dateNum: 2, minutes: 102, openings: 24 },
    ],
    topApps: [
      { id: 'instagram', name: 'Instagram', minutes: 42, category: 'social' },
      { id: 'youtube', name: 'YouTube', minutes: 35, category: 'video' },
      { id: 'whatsapp', name: 'WhatsApp', minutes: 25, category: 'messages' },
    ],
  },
];

export const HISTORY_WEEKS: WeekDataset[] = [
  {
    id: 'hist-w50',
    label: 'Semana Anterior',
    rangeLabel: '14 Dez – 20 Dez',
    monthLabel: 'Dezembro 2026',
    streakDays: 2,
    deltaMinutes: -90,
    peakDayName: 'Sábado',
    todayOpenings: 148,
    dailyGoalPercent: 72,
    days: [
      { shortDay: 'Seg', fullDay: 'Segunda-feira', dateNum: 14, minutes: 132, openings: 23, hourly: [6, 18, 28, 32, 26, 22] },
      { shortDay: 'Ter', fullDay: 'Terça-feira', dateNum: 15, minutes: 116, openings: 20, hourly: [4, 15, 26, 28, 24, 19] },
      { shortDay: 'Qua', fullDay: 'Quarta-feira', dateNum: 16, minutes: 124, openings: 21, hourly: [5, 16, 27, 30, 26, 20] },
      { shortDay: 'Qui', fullDay: 'Quinta-feira', dateNum: 17, minutes: 110, openings: 19, hourly: [4, 14, 24, 26, 24, 18] },
      { shortDay: 'Sex', fullDay: 'Sexta-feira', dateNum: 18, minutes: 138, openings: 24, hourly: [6, 18, 30, 32, 28, 24] },
      { shortDay: 'Sáb', fullDay: 'Sábado', dateNum: 19, minutes: 152, openings: 26, hourly: [8, 20, 32, 34, 30, 28] },
      { shortDay: 'Dom', fullDay: 'Domingo', dateNum: 20, minutes: 113, openings: 15, hourly: [5, 14, 25, 27, 24, 18] },
    ],
    topApps: [
      { id: 'instagram', name: 'Instagram', minutes: 52, category: 'social' },
      { id: 'youtube', name: 'YouTube', minutes: 41, category: 'video' },
      { id: 'whatsapp', name: 'WhatsApp', minutes: 27, category: 'messages' },
    ],
  },
  {
    id: 'hist-w51',
    label: 'Semana Selecionada',
    rangeLabel: '21 Dez – 27 Dez',
    monthLabel: 'Dezembro 2026',
    streakDays: 3,
    deltaMinutes: -150,
    peakDayName: 'Sábado',
    todayOpenings: 112,
    dailyGoalPercent: 84,
    days: [
      { shortDay: 'Seg', fullDay: 'Segunda-feira', dateNum: 21, minutes: 96, openings: 15, hourly: [4, 12, 22, 22, 20, 16] },
      { shortDay: 'Ter', fullDay: 'Terça-feira', dateNum: 22, minutes: 108, openings: 17, hourly: [8, 16, 28, 22, 21, 13] },
      { shortDay: 'Qua', fullDay: 'Quarta-feira', dateNum: 23, minutes: 88, openings: 14, hourly: [4, 10, 20, 20, 18, 16] },
      { shortDay: 'Qui', fullDay: 'Quinta-feira', dateNum: 24, minutes: 128, openings: 19, hourly: [6, 18, 28, 30, 26, 20] },
      { shortDay: 'Sex', fullDay: 'Sexta-feira', dateNum: 25, minutes: 98, openings: 15, hourly: [4, 12, 24, 22, 20, 16] },
      { shortDay: 'Sáb', fullDay: 'Sábado', dateNum: 26, minutes: 132, openings: 19, hourly: [8, 18, 30, 28, 26, 22] },
      { shortDay: 'Dom', fullDay: 'Domingo', dateNum: 27, minutes: 85, openings: 13, hourly: [4, 10, 20, 18, 19, 14] },
    ],
    topApps: [
      { id: 'instagram', name: 'Instagram', minutes: 44, category: 'social' },
      { id: 'youtube', name: 'YouTube', minutes: 34, category: 'video' },
      { id: 'whatsapp', name: 'WhatsApp', minutes: 22, category: 'messages' },
    ],
  },
];

export const MONTH_OPTIONS = ['Dezembro 2026', 'Novembro 2026', 'Outubro 2026'];

export const MONTH_OVERVIEW_BARS = [
  { label: 'Sem 1', minutes: 890 },
  { label: 'Sem 2', minutes: 810 },
  { label: 'Sem 3', minutes: 735 },
  { label: 'Sem 4', minutes: 590 },
];

const DEFAULT_ROUTINE_TASKS: RoutineTask[] = [
  {
    id: 'rt-1',
    phase: 1,
    title: 'Acordar sem celular',
    description: 'Espere 20 minutinhos antes de abrir as redes sociais.',
    emoji: '☀️',
    durationLabel: '20 min',
    stars: 15,
    completed: true,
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
    completed: true,
    reminderTime: '08:00',
    reminderEnabled: true,
  },
  {
    id: 'rt-3',
    phase: 1,
    title: 'Sessão de foco gentil',
    description: 'Um bloco curto longe de notificações para avançar no que importa.',
    emoji: '🎯',
    durationLabel: '25 min',
    stars: 20,
    completed: true,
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
    id: 'rt-5',
    phase: 2,
    title: 'Leitura fora da tela',
    description: 'Leia algumas páginas de um livro ou revista em papel.',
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
    title: 'Deixar o celular carregando longe',
    description: 'Prepare o quarto para uma noite tranquila e sem distrações.',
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
  priorities: ['screen-time', 'focus', 'sleep'],
  dailyPhoneEstimate: '5-6',
  notificationsEnabled: false,
  notificationSoundEnabled: true,
  dailyGoalMinutes: 120,
  sleepModeEnabled: true,
  bedtime: '22h30',
  wakeupTime: '07h00',
  mood: 'bem',
  windDown: [
    {
      id: 'wd-1',
      title: 'Diminuir o brilho das telas',
      subtitle: 'Ative o modo noturno para relaxar os olhos',
      completed: true,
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
  focusSessions: [
    {
      id: 'fs-1',
      durationMinutes: 25,
      label: 'Bloco de foco da manhã',
      completedAt: 'Hoje, 09:45',
    },
    {
      id: 'fs-2',
      durationMinutes: 15,
      label: 'Leitura sem distrações',
      completedAt: 'Ontem, 20:15',
    },
  ],
  extraMinutesToday: 0,
  userName: 'Você',
  gratitudeNotes: [
    {
      id: 'note-1',
      text: 'Tomei café com calma olhando pela janela antes de pegar o celular.',
      createdAt: 'Hoje, 08:20',
    },
  ],
  routineTasks: DEFAULT_ROUTINE_TASKS,
  routineStars: 45,
};
