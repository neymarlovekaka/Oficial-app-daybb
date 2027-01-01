import type { User } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthView, type AuthMode } from './components/AuthView';
import { BottomNav } from './components/BottomNav';
import { FocusTimerModal } from './components/FocusTimerModal';
import { HabitSheetModal } from './components/HabitSheetModal';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { IviView } from './components/IviView';
import {
  NotificationBanner,
  type ActiveBannerNotification,
} from './components/NotificationBanner';
import { OnboardingFlow } from './components/OnboardingFlow';
import { ProfileModal, type ProfileUpdatePayload } from './components/ProfileModal';
import { ProgressView, type ProgressSubTab } from './components/ProgressView';
import { PWAInstallPromptModal } from './components/PWAInstallPromptModal';
import { RestView } from './components/RestView';
import { TaskSheetModal } from './components/TaskSheetModal';
import {
  CelebrationBurst,
  type CelebrationPayload,
} from './components/CelebrationBurst';
import { DEFAULT_PREFERENCES } from './data/daybbData';
import { fetchUserRankingPoints, syncUserRankingScore } from './lib/ranking';
import {
  getDisplayNameFromUser,
  shouldShowOnboardingForUser,
  supabase,
} from './lib/supabase';
import type {
  AppTab,
  DailyGoals,
  HabitFrequency,
  HabitItem,
  MoodId,
  NotificationCategories,
  PlannerTask,
  ReminderSourceType,
  RoutineTask,
  TaskPriority,
  UserPreferences,
} from './types/daybb';
import {
  SCORE_RULES,
  getTodayKey,
  getUserScoreBreakdown,
  rolloverNewDay,
  syncRoutineHistoryEntry,
  updateMoodHistory,
} from './utils/routineStore';
import {
  playGentleChime,
  requestBrowserNotificationPermission,
} from './utils/notifications';
import {
  playCheckSound,
  playMilestoneSound,
  playNewDaySound,
  playUncheckSound,
} from './utils/soundEffects';
import {
  DEFAULT_NOTIFICATION_CATEGORIES,
  buildUnifiedReminders,
  deleteServerReminder,
  drainPendingBackgroundActions,
  registerServiceWorker,
  sendServerTestPush,
  snoozeServerReminder,
  subscribeAndSyncDevice,
  syncScheduleWithServer,
  unsubscribePush,
  updateServerReminder,
  type PushSyncResult,
  type ServerReminder,
} from './utils/pushClient';

const LEGACY_STORAGE_PREFIX = 'daybb_preferences_v1';
const STORAGE_PREFIX = 'daybb_preferences_v2';
const HAS_ACCOUNT_KEY = 'daybb_has_account_v1';

function getStorageKey(userId?: string | null): string {
  return userId ? `${STORAGE_PREFIX}_${userId}` : STORAGE_PREFIX;
}

function getLegacyStorageKey(userId?: string | null): string {
  return userId ? `${LEGACY_STORAGE_PREFIX}_${userId}` : LEGACY_STORAGE_PREFIX;
}

function readJsonStorage(key: string): Partial<UserPreferences> | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<UserPreferences>;
  } catch {
    return null;
  }
}

function buildFreshZeroPreferences(user: User, keep?: Partial<UserPreferences> | null): UserPreferences {
  const showOnboarding = shouldShowOnboardingForUser(user, keep?.onboardingComplete);
  return {
    ...DEFAULT_PREFERENCES,
    onboardingComplete: !showOnboarding,
    userName: getDisplayNameFromUser(user),
    priorities: keep?.priorities ?? DEFAULT_PREFERENCES.priorities,
    dailyPhoneEstimate: keep?.dailyPhoneEstimate ?? DEFAULT_PREFERENCES.dailyPhoneEstimate,
    notificationsEnabled: keep?.notificationsEnabled ?? DEFAULT_PREFERENCES.notificationsEnabled,
    notificationSoundEnabled:
      keep?.notificationSoundEnabled ?? DEFAULT_PREFERENCES.notificationSoundEnabled,
    bedtime: keep?.bedtime ?? DEFAULT_PREFERENCES.bedtime,
    wakeupTime: keep?.wakeupTime ?? DEFAULT_PREFERENCES.wakeupTime,
    // Strictly zeroed metrics for every account on first load of v2
    sleepModeEnabled: false,
    routineTasks: (DEFAULT_PREFERENCES.routineTasks ?? []).map((t) => ({ ...t, completed: false })),
    routineStars: 0,
    windDown: DEFAULT_PREFERENCES.windDown.map((w) => ({ ...w, completed: false })),
    tomorrowPrep: (DEFAULT_PREFERENCES.tomorrowPrep ?? []).map((p) => ({ ...p, completed: false })),
    focusSessions: [],
    extraMinutesToday: 0,
    gratitudeNotes: [],
    tasks: [],
    habits: [],
    sleepLog: {},
    moodHistory: [],
    routineHistory: {},
    dailyGoals: { ...(DEFAULT_PREFERENCES.dailyGoals ?? { tasksPerDay: 3, habitsPerDay: 3, focusMinutesPerDay: 25 }) },
  };
}

function loadPreferencesForUser(user: User): { prefs: UserPreferences; rolledOver: boolean } {
  const v2Key = getStorageKey(user.id);
  const storedV2 = readJsonStorage(v2Key);

  if (storedV2) {
    const showOnboarding = shouldShowOnboardingForUser(user, storedV2.onboardingComplete);
    const metaUsername =
      typeof user.user_metadata?.username === 'string' ? user.user_metadata.username : undefined;
    const metaBio =
      typeof user.user_metadata?.bio === 'string' ? user.user_metadata.bio : undefined;
    const merged: UserPreferences = {
      ...DEFAULT_PREFERENCES,
      ...storedV2,
      onboardingComplete: !showOnboarding,
      userName: storedV2.userName?.trim() || getDisplayNameFromUser(user),
      username: storedV2.username ?? metaUsername,
      bio: storedV2.bio ?? metaBio,
    };
    const { prefs: rolled, rolledOver } = rolloverNewDay(merged, getTodayKey());
    return { prefs: rolled, rolledOver };
  }

  // One-time clean reset for accounts that had old v1 seeded metrics
  const legacyKey = getLegacyStorageKey(user.id);
  const storedLegacy = readJsonStorage(legacyKey);
  const fresh: UserPreferences = {
    ...buildFreshZeroPreferences(user, storedLegacy),
    lastActiveDate: getTodayKey(),
  };

  try {
    window.localStorage.setItem(v2Key, JSON.stringify(fresh));
    window.localStorage.removeItem(legacyKey);
    window.localStorage.removeItem(LEGACY_STORAGE_PREFIX);
  } catch {
    // Ignore storage quota errors
  }

  return { prefs: fresh, rolledOver: false };
}

function getInitialAuthMode(): AuthMode {
  try {
    return window.localStorage.getItem(HAS_ACCOUNT_KEY) === '1' ? 'login' : 'signup';
  } catch {
    return 'signup';
  }
}

const TAB_ORDER: AppTab[] = ['inicio', 'historico', 'ivi', 'descanso', 'progresso'];

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(() => !supabase);
  const [preferredAuthMode, setPreferredAuthMode] = useState<AuthMode>(getInitialAuthMode);

  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [activeTab, setActiveTab] = useState<AppTab>('inicio');
  const [progressSubTab, setProgressSubTab] = useState<ProgressSubTab>('trilha');
  const [tabDirection, setTabDirection] = useState<'next' | 'prev'>('next');
  const [focusOpen, setFocusOpen] = useState(false);
  const [focusContext, setFocusContext] = useState<{ label?: string; taskId?: string }>({});
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PlannerTask | null>(null);
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeNotification, setActiveNotification] =
    useState<ActiveBannerNotification | null>(null);
  const [pushSyncState, setPushSyncState] = useState<PushSyncResult['code'] | 'idle' | 'syncing'>('idle');
  const [pushFeedback, setPushFeedback] = useState<string | null>(null);
  const [serverReminders, setServerReminders] = useState<ServerReminder[]>([]);
  const [currentDayKey, setCurrentDayKey] = useState<string>(() => getTodayKey());
  const [remoteRankingPoints, setRemoteRankingPoints] = useState<number | null>(null);
  const [celebration, setCelebration] = useState<CelebrationPayload | null>(null);
  const celebrationSeqRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const lastAuthUserIdRef = useRef<string | null>(null);

  const soundEnabled = preferences.notificationSoundEnabled ?? true;

  const triggerCelebration = useCallback(
    (label: string, tone: CelebrationPayload['tone'] = 'check') => {
      celebrationSeqRef.current += 1;
      setCelebration({ id: celebrationSeqRef.current, label, tone });
      if (tone === 'milestone') playMilestoneSound(soundEnabled);
      else if (tone === 'newday') playNewDaySound(soundEnabled);
      else playCheckSound(soundEnabled);
    },
    [soundEnabled]
  );

  const scrollToTop = useCallback((behavior: ScrollBehavior = 'smooth') => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior });
  }, []);

  // Listen to Supabase Auth session & apply per-user onboarding state + daily rollover
  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;

    const applySessionUser = (user: User | null) => {
      if (!active) return;
      const nextId = user?.id ?? null;
      const prevId = lastAuthUserIdRef.current;
      lastAuthUserIdRef.current = nextId;
      setAuthUser(user);

      if (user) {
        try {
          window.localStorage.setItem(HAS_ACCOUNT_KEY, '1');
        } catch {
          // Ignore storage quota errors
        }
        // Only reload preferences & reset tab when switching accounts (never on TOKEN_REFRESHED)
        if (prevId !== nextId) {
          const { prefs: loaded, rolledOver } = loadPreferencesForUser(user);
          setPreferences(loaded);
          setCurrentDayKey(getTodayKey());
          setActiveTab('inicio');
          if (rolledOver) {
            window.setTimeout(() => {
              celebrationSeqRef.current += 1;
              setCelebration({
                id: celebrationSeqRef.current,
                label: 'Novo dia! Sua evolução de ontem está salva',
                tone: 'newday',
              });
            }, 600);
          }
          // Load lifetime ranking score from Supabase so header & ranking never flash 0
          void fetchUserRankingPoints(user.id).then((pts) => {
            if (active && pts !== null) {
              setRemoteRankingPoints(pts);
            }
          });
        }
      } else {
        setPreferences(DEFAULT_PREFERENCES);
        setRemoteRankingPoints(null);
        setProfileOpen(false);
        setFocusOpen(false);
      }
      setAuthReady(true);
    };

    void supabase.auth.getSession().then(({ data }) => {
      applySessionUser(data.session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      applySessionUser(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Automatically detect midnight / new calendar day even when PWA stays open overnight
  useEffect(() => {
    const checkDayRollover = () => {
      const realToday = getTodayKey();
      setCurrentDayKey((prevDay) => (prevDay === realToday ? prevDay : realToday));
      setPreferences((prev) => {
        if (!authUser) return prev;
        const { prefs: next, rolledOver } = rolloverNewDay(prev, realToday);
        if (rolledOver) {
          celebrationSeqRef.current += 1;
          setCelebration({
            id: celebrationSeqRef.current,
            label: 'Novo dia! Sua evolução de ontem está salva',
            tone: 'newday',
          });
          playNewDaySound(prev.notificationSoundEnabled ?? true);
        }
        return next === prev ? prev : next;
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkDayRollover();
      }
    };

    window.addEventListener('focus', checkDayRollover);
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(checkDayRollover, 30_000);

    return () => {
      window.removeEventListener('focus', checkDayRollover);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [authUser]);

  // Persist preferences strictly scoped to the authenticated user
  useEffect(() => {
    if (!authUser) return;
    try {
      window.localStorage.setItem(getStorageKey(authUser.id), JSON.stringify(preferences));
    } catch {
      // Ignore storage quota errors
    }
  }, [preferences, authUser]);

  // Keep global ranking score & profile synced in Supabase (debounced) whenever user activity/profile changes
  useEffect(() => {
    if (!authUser) return;
    const timer = window.setTimeout(() => {
      const breakdown = getUserScoreBreakdown(preferences);
      void syncUserRankingScore(
        authUser,
        {
          displayName: preferences.userName || 'Participante',
          username: preferences.username,
          bio: preferences.bio,
          avatarUrl: preferences.avatarUrl,
        },
        breakdown
      ).then((res) => {
        if (typeof res.effectivePoints === 'number') {
          setRemoteRankingPoints(res.effectivePoints);
        }
      });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [
    authUser,
    preferences.userName,
    preferences.username,
    preferences.bio,
    preferences.avatarUrl,
    preferences.tasks,
    preferences.habits,
    preferences.routineStars,
    preferences.focusSessions,
    preferences.sleepLog,
    preferences.routineHistory,
  ]);

  // Toggle dark mode automatically while Modo Sono is active (only inside main app)
  const isSleepDarkMode = Boolean(
    authUser && preferences.onboardingComplete && preferences.sleepModeEnabled
  );
  useEffect(() => {
    document.documentElement.classList.toggle('daybb-dark', isSleepDarkMode);
    return () => {
      document.documentElement.classList.remove('daybb-dark');
    };
  }, [isSleepDarkMode]);

  const showForegroundPushBanner = useCallback(
    (payload: ActiveBannerNotification) => {
      setActiveNotification(payload);
      if (preferences.notificationSoundEnabled ?? true) {
        playGentleChime();
      }
    },
    [preferences.notificationSoundEnabled]
  );

  const performServerSync = useCallback(
    async (opts?: { forceResubscribe?: boolean }) => {
      if (!authUser || !preferences.onboardingComplete || !preferences.notificationsEnabled) {
        setPushSyncState('idle');
        setPushFeedback(null);
        return;
      }

      setPushSyncState('syncing');
      const reminders = buildUnifiedReminders({
        routineTasks: preferences.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [],
        plannerTasks: preferences.tasks ?? [],
        habits: preferences.habits ?? [],
        todayKey: currentDayKey,
        bedtime: preferences.bedtime,
        categories: preferences.notificationCategories ?? DEFAULT_NOTIFICATION_CATEGORIES,
      });
      const result = opts?.forceResubscribe
        ? await subscribeAndSyncDevice({
            reminders,
            sleepModeEnabled: preferences.sleepModeEnabled,
            bedtime: preferences.bedtime,
            notificationsEnabled: true,
            forceResubscribe: true,
          })
        : await syncScheduleWithServer({
            reminders,
            sleepModeEnabled: preferences.sleepModeEnabled,
            bedtime: preferences.bedtime,
            notificationsEnabled: true,
          });

      setPushSyncState(result.code ?? (result.ok ? 'synced' : 'error'));
      setPushFeedback(result.ok ? null : result.message ?? null);
      if (result.reminders) {
        setServerReminders(result.reminders);
      }
    },
    [
      authUser,
      currentDayKey,
      preferences.onboardingComplete,
      preferences.notificationsEnabled,
      preferences.notificationCategories,
      preferences.routineTasks,
      preferences.tasks,
      preferences.habits,
      preferences.sleepModeEnabled,
      preferences.bedtime,
    ]
  );

  const completeTaskById = useCallback((taskId: string, sourceType?: ReminderSourceType) => {
    const todayKey = getTodayKey();
    setPreferences((prev) => {
      if (sourceType === 'task' || taskId.startsWith('task-')) {
        return {
          ...prev,
          tasks: (prev.tasks ?? []).map((t) =>
            t.id === taskId && !t.completed
              ? { ...t, completed: true, completedAt: new Date().toISOString() }
              : t
          ),
        };
      }
      if (sourceType === 'habit' || taskId.startsWith('habit-')) {
        return {
          ...prev,
          habits: (prev.habits ?? []).map((h) =>
            h.id === taskId && !h.completedDates.includes(todayKey)
              ? { ...h, completedDates: [...h.completedDates, todayKey] }
              : h
          ),
        };
      }
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      let delta = 0;
      const updated = list.map((t) => {
        if (t.id === taskId && !t.completed) {
          delta += t.stars;
          return { ...t, completed: true };
        }
        return t;
      });
      return {
        ...prev,
        routineTasks: updated,
        routineStars: (prev.routineStars ?? 0) + delta,
        routineHistory: syncRoutineHistoryEntry(prev, updated),
      };
    });
    void updateServerReminder(taskId, { completed: true, clearSnooze: true });
  }, []);

  const snoozeTaskOnServer = useCallback(async (taskId: string, minutes = 5) => {
    const res = await snoozeServerReminder(taskId, minutes);
    if (res.ok && res.snoozeUntilIso) {
      setServerReminders((prev) =>
        prev.map((r) => (r.id === taskId ? { ...r, snoozeUntilIso: res.snoozeUntilIso, enabled: true } : r))
      );
      setPushFeedback(`Lembrete adiado no servidor por ${minutes} min.`);
    } else if (res.error) {
      setPushFeedback(res.error);
    }
  }, []);

  // Register Service Worker, drain background actions, handle notification actions & REAL pushes
  useEffect(() => {
    void registerServiceWorker();

    const applyPendingActions = async () => {
      const actions = await drainPendingBackgroundActions();
      for (const act of actions) {
        if (act.type === 'complete' && act.taskId) {
          completeTaskById(act.taskId, act.sourceType);
        }
      }
    };
    void applyPendingActions();

    const params = new URLSearchParams(window.location.search);
    const completeId = params.get('completeTask');
    const snoozeId = params.get('snoozeTask');
    const urlSource = params.get('sourceType') as ReminderSourceType | null;

    if (completeId) {
      completeTaskById(completeId, urlSource ?? undefined);
      setActiveTab('progresso');
      params.delete('completeTask');
      params.delete('sourceType');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    } else if (snoozeId) {
      void snoozeTaskOnServer(snoozeId, 5);
      setActiveTab('progresso');
      params.delete('snoozeTask');
      params.delete('sourceType');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void applyPendingActions();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    if (!('serviceWorker' in navigator)) {
      return () => {
        document.removeEventListener('visibilitychange', handleVisibility);
      };
    }
    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as
        | {
            type?: string;
            taskId?: string | null;
            sourceType?: ReminderSourceType;
            payload?: {
              taskId?: string;
              sourceType?: ReminderSourceType;
              title?: string;
              body?: string;
              emoji?: string;
              timeLabel?: string;
            };
          }
        | undefined;
      if (!data) return;

      if (data.type === 'DAYBB_PUSH_RECEIVED' && data.payload) {
        showForegroundPushBanner({
          id: `push-${Date.now()}`,
          taskId: data.payload.taskId,
          emoji: data.payload.emoji ?? '🐰',
          title: data.payload.title ?? 'Lembrete da Ivi',
          body: data.payload.body ?? '',
          timeLabel: data.payload.timeLabel ?? 'Agora',
        });
      } else if (data.type === 'DAYBB_COMPLETE_TASK' && data.taskId) {
        completeTaskById(data.taskId, data.sourceType);
        setActiveTab('progresso');
      } else if (data.type === 'DAYBB_SNOOZE_TASK' && data.taskId) {
        void snoozeTaskOnServer(data.taskId, 5);
        setActiveTab('progresso');
      } else if (data.type === 'DAYBB_OPEN_APP') {
        setActiveTab('progresso');
      } else if (data.type === 'DAYBB_PUSH_SUBSCRIPTION_CHANGED') {
        void performServerSync({ forceResubscribe: true });
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [completeTaskById, snoozeTaskOnServer, showForegroundPushBanner, performServerSync]);

  // Automatically sync routine schedule, bedtime & notification preferences with persistent server
  useEffect(() => {
    void performServerSync();
  }, [performServerSync]);

  const handleCompleteOnboarding = (data: {
    priorities: string[];
    dailyPhoneEstimate: string;
    notificationsEnabled: boolean;
  }) => {
    setPreferences((prev) => ({
      ...prev,
      ...data,
      onboardingComplete: true,
    }));
    if (supabase && authUser) {
      void supabase.auth.updateUser({
        data: {
          onboarding_complete: true,
          priorities: data.priorities,
          daily_phone_estimate: data.dailyPhoneEstimate,
        },
      });
    }
    setTabDirection('next');
    setActiveTab('inicio');
    scrollToTop('auto');
  };

  const handleTabSelect = (tab: AppTab) => {
    if (tab === activeTab) return;
    const prevIdx = TAB_ORDER.indexOf(activeTab);
    const nextIdx = TAB_ORDER.indexOf(tab);
    setTabDirection(nextIdx >= prevIdx ? 'next' : 'prev');
    setActiveTab(tab);
    scrollToTop('smooth');
  };

  const handleOpenFocus = (initialLabel?: string, initialTaskId?: string) => {
    setFocusContext({ label: initialLabel, taskId: initialTaskId });
    setFocusOpen(true);
  };

  const handleCompleteFocusSession = (
    durationMinutes: number,
    label: string,
    linkedTaskId?: string
  ) => {
    const safeMinutes = Math.min(
      SCORE_RULES.maxFocusMinutesPerDay,
      Math.floor(durationMinutes || 0)
    );
    if (safeMinutes < SCORE_RULES.minFocusSessionMinutes) return;

    const now = new Date();
    const todayKey = getTodayKey();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const completedFocusIds: string[] = [];

    setPreferences((prev) => {
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      let starBonus = 0;
      const updatedTasks = list.map((t) => {
        if (t.isFocusTask && !t.completed) {
          starBonus += t.stars;
          completedFocusIds.push(t.id);
          return { ...t, completed: true };
        }
        return t;
      });
      const updatedPlannerTasks = linkedTaskId
        ? (prev.tasks ?? []).map((t) =>
            t.id === linkedTaskId && !t.completed
              ? { ...t, completed: true, completedAt: now.toISOString() }
              : t
          )
        : prev.tasks;

      return {
        ...prev,
        focusSessions: [
          {
            id: `${Date.now()}`,
            durationMinutes: safeMinutes,
            label,
            completedAt: `Hoje, ${hh}:${mm}`,
            date: todayKey,
            taskId: linkedTaskId,
          },
          ...prev.focusSessions,
        ],
        tasks: updatedPlannerTasks,
        routineTasks: updatedTasks,
        routineStars: (prev.routineStars ?? 0) + starBonus,
        routineHistory: syncRoutineHistoryEntry(prev, updatedTasks),
      };
    });

    completedFocusIds.forEach((id) => {
      void updateServerReminder(id, { completed: true, clearSnooze: true });
    });

    triggerCelebration(`Foco concluído! +${safeMinutes * SCORE_RULES.focusPointsPerMinute} pts`, 'milestone');
  };

  const handleSaveTask = (data: {
    id?: string;
    title: string;
    description: string;
    date: string;
    time?: string;
    priority: TaskPriority;
    reminderEnabled?: boolean;
  }) => {
    setPreferences((prev) => {
      const list = prev.tasks ?? [];
      if (data.id) {
        return {
          ...prev,
          tasks: list.map((t) =>
            t.id === data.id
              ? {
                  ...t,
                  title: data.title,
                  description: data.description,
                  date: data.date,
                  time: data.time,
                  priority: data.priority,
                  reminderEnabled: data.time ? (data.reminderEnabled ?? true) : false,
                }
              : t
          ),
        };
      }
      return {
        ...prev,
        tasks: [
          {
            id: `task-${Date.now()}`,
            title: data.title,
            description: data.description,
            date: data.date,
            time: data.time,
            priority: data.priority,
            reminderEnabled: data.time ? (data.reminderEnabled ?? true) : false,
            completed: false,
            createdAt: new Date().toISOString(),
          },
          ...list,
        ],
      };
    });
  };

  const handleToggleTask = (id: string) => {
    let becameCompleted = false;
    let allTodayDone = false;
    setPreferences((prev) => {
      const todayKey = getTodayKey();
      const updated = (prev.tasks ?? []).map((t) => {
        if (t.id !== id) return t;
        becameCompleted = !t.completed;
        return {
          ...t,
          completed: !t.completed,
          completedAt: !t.completed ? new Date().toISOString() : undefined,
        };
      });
      const todayTasks = updated.filter((t) => t.date === todayKey);
      allTodayDone = becameCompleted && todayTasks.length > 0 && todayTasks.every((t) => t.completed);
      return { ...prev, tasks: updated };
    });
    void updateServerReminder(id, {
      completed: becameCompleted,
      ...(becameCompleted ? { clearSnooze: true } : {}),
    });
    if (becameCompleted) {
      triggerCelebration(
        allTodayDone ? `Todas as tarefas de hoje! +${SCORE_RULES.taskPoints} pts` : `+${SCORE_RULES.taskPoints} pts`,
        allTodayDone ? 'milestone' : 'check'
      );
    } else {
      playUncheckSound(soundEnabled);
    }
  };

  const handleDeleteTask = (id: string) => {
    setPreferences((prev) => ({
      ...prev,
      tasks: (prev.tasks ?? []).filter((t) => t.id !== id),
    }));
    setServerReminders((prev) => prev.filter((r) => r.id !== id));
    void deleteServerReminder(id);
  };

  const handleSaveHabit = (data: {
    id?: string;
    title: string;
    emoji: string;
    frequency: HabitFrequency;
    scheduledTime?: string;
    reminderEnabled?: boolean;
  }) => {
    setPreferences((prev) => {
      const list = prev.habits ?? [];
      if (data.id) {
        return {
          ...prev,
          habits: list.map((h) =>
            h.id === data.id
              ? {
                  ...h,
                  title: data.title,
                  emoji: data.emoji,
                  frequency: data.frequency,
                  scheduledTime: data.scheduledTime,
                  reminderEnabled: data.scheduledTime ? (data.reminderEnabled ?? true) : false,
                }
              : h
          ),
        };
      }
      return {
        ...prev,
        habits: [
          ...list,
          {
            id: `habit-${Date.now()}`,
            title: data.title,
            emoji: data.emoji,
            frequency: data.frequency,
            scheduledTime: data.scheduledTime,
            reminderEnabled: data.scheduledTime ? (data.reminderEnabled ?? true) : false,
            completedDates: [],
            createdAt: new Date().toISOString(),
          },
        ],
      };
    });
  };

  const handleToggleHabitToday = (id: string) => {
    const todayKey = getTodayKey();
    let becameCompleted = false;
    setPreferences((prev) => ({
      ...prev,
      habits: (prev.habits ?? []).map((h) => {
        if (h.id !== id) return h;
        const done = h.completedDates.includes(todayKey);
        becameCompleted = !done;
        return {
          ...h,
          completedDates: done
            ? h.completedDates.filter((d) => d !== todayKey)
            : [...h.completedDates, todayKey],
        };
      }),
    }));
    void updateServerReminder(id, {
      completed: becameCompleted,
      ...(becameCompleted ? { clearSnooze: true } : {}),
    });
    if (becameCompleted) {
      triggerCelebration(`Hábito feito! +${SCORE_RULES.habitPoints} pts`, 'check');
    } else {
      playUncheckSound(soundEnabled);
    }
  };

  const handleDeleteHabit = (id: string) => {
    setPreferences((prev) => ({
      ...prev,
      habits: (prev.habits ?? []).filter((h) => h.id !== id),
    }));
    setServerReminders((prev) => prev.filter((r) => r.id !== id));
    void deleteServerReminder(id);
  };

  const handleSelectMood = (mood: MoodId) => {
    setPreferences((prev) => ({
      ...prev,
      mood,
      moodHistory: updateMoodHistory(prev, mood),
    }));
  };

  const handleToggleSleepMode = () => {
    setPreferences((prev) => ({ ...prev, sleepModeEnabled: !prev.sleepModeEnabled }));
  };

  const handleUpdateSchedule = (bedtime: string, wakeupTime: string) => {
    setPreferences((prev) => ({ ...prev, bedtime, wakeupTime }));
  };

  const handleToggleWindDown = (id: string) => {
    setPreferences((prev) => ({
      ...prev,
      windDown: prev.windDown.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      ),
    }));
  };

  const handleAddWindDown = (title: string) => {
    setPreferences((prev) => ({
      ...prev,
      windDown: [
        ...prev.windDown,
        {
          id: `wd-${Date.now()}`,
          title,
          subtitle: 'Passo personalizado do seu descanso',
          completed: false,
        },
      ],
    }));
  };

  const handleRemoveWindDown = (id: string) => {
    setPreferences((prev) => ({
      ...prev,
      windDown: prev.windDown.filter((item) => item.id !== id),
    }));
  };

  const handleToggleTomorrowPrep = (id: string) => {
    setPreferences((prev) => ({
      ...prev,
      tomorrowPrep: (prev.tomorrowPrep ?? []).map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      ),
    }));
  };

  const handleAddTomorrowPrep = (text: string) => {
    setPreferences((prev) => ({
      ...prev,
      tomorrowPrep: [
        ...(prev.tomorrowPrep ?? []),
        { id: `tp-${Date.now()}`, text, completed: false },
      ],
    }));
  };

  const handleRemoveTomorrowPrep = (id: string) => {
    setPreferences((prev) => ({
      ...prev,
      tomorrowPrep: (prev.tomorrowPrep ?? []).filter((item) => item.id !== id),
    }));
  };

  const handleLogSleepRoutineToday = () => {
    const todayKey = getTodayKey();
    setPreferences((prev) => ({
      ...prev,
      sleepLog: {
        ...(prev.sleepLog ?? {}),
        [todayKey]: {
          bedtime: prev.bedtime,
          wakeupTime: prev.wakeupTime,
          windDownDone: prev.windDown.filter((w) => w.completed).length,
          windDownTotal: prev.windDown.length,
          loggedAt: new Date().toISOString(),
        },
      },
    }));
    triggerCelebration(`Noite registrada! +${SCORE_RULES.sleepPoints} pts`, 'milestone');
  };

  const handleAddGratitudeNote = (text: string) => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setPreferences((prev) => ({
      ...prev,
      gratitudeNotes: [
        { id: `note-${Date.now()}`, text, createdAt: `Hoje, ${hh}:${mm}` },
        ...(prev.gratitudeNotes ?? []),
      ],
    }));
  };

  const handleUpdateDailyGoals = (dailyGoals: DailyGoals) => {
    setPreferences((prev) => ({ ...prev, dailyGoals }));
  };

  const handleToggleRoutineTask = (id: string) => {
    let nextCompletedState: boolean | null = null;
    let earnedStars = 0;
    let trailComplete = false;
    setPreferences((prev) => {
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      let starDelta = 0;
      const updated = list.map((t) => {
        if (t.id !== id) return t;
        const nextCompleted = !t.completed;
        nextCompletedState = nextCompleted;
        starDelta = nextCompleted ? t.stars : -t.stars;
        if (nextCompleted) earnedStars = t.stars;
        return { ...t, completed: nextCompleted };
      });
      trailComplete = nextCompletedState === true && updated.length > 0 && updated.every((t) => t.completed);
      return {
        ...prev,
        routineTasks: updated,
        routineStars: Math.max(0, (prev.routineStars ?? 0) + starDelta),
        routineHistory: syncRoutineHistoryEntry(prev, updated),
      };
    });
    if (nextCompletedState !== null) {
      if (nextCompletedState) {
        triggerCelebration(
          trailComplete ? 'Trilha do dia completa!' : `+${earnedStars} ⭐ na trilha`,
          trailComplete ? 'milestone' : 'check'
        );
      } else {
        playUncheckSound(soundEnabled);
      }
      void updateServerReminder(id, {
        completed: nextCompletedState,
        ...(nextCompletedState ? { clearSnooze: true } : {}),
      });
    }
  };

  const handleAddRoutineTask = (task: Omit<RoutineTask, 'id' | 'completed'>) => {
    setPreferences((prev) => {
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      const updated: RoutineTask[] = [
        ...list,
        {
          ...task,
          id: `rt-custom-${Date.now()}`,
          completed: false,
          reminderEnabled: Boolean(task.reminderTime),
        },
      ];
      return {
        ...prev,
        routineTasks: updated,
        routineHistory: syncRoutineHistoryEntry(prev, updated),
      };
    });
  };

  const handleRemoveRoutineTask = (id: string) => {
    setPreferences((prev) => {
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      const updated = list.filter((t) => t.id !== id);
      return {
        ...prev,
        routineTasks: updated,
        routineHistory: syncRoutineHistoryEntry(prev, updated),
      };
    });
    setServerReminders((prev) => prev.filter((r) => r.id !== id));
    void deleteServerReminder(id);
  };

  const handleResetRoutineDay = () => {
    setPreferences((prev) => {
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      const updated = list.map((t) => ({ ...t, completed: false }));
      return {
        ...prev,
        routineTasks: updated,
        routineHistory: syncRoutineHistoryEntry(prev, updated),
      };
    });
  };

  const handleUpdateTaskReminder = (id: string, reminderTime: string | undefined) => {
    setPreferences((prev) => {
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      return {
        ...prev,
        routineTasks: list.map((t) =>
          t.id === id
            ? {
                ...t,
                reminderTime,
                reminderEnabled: reminderTime ? true : false,
              }
            : t
        ),
      };
    });
    void updateServerReminder(id, {
      reminderTime: reminderTime ?? null,
      enabled: Boolean(reminderTime),
      clearSnooze: true,
    });
  };

  const handleToggleNotificationCategory = (category: keyof NotificationCategories) => {
    setPreferences((prev) => {
      const current = prev.notificationCategories ?? DEFAULT_NOTIFICATION_CATEGORIES;
      return {
        ...prev,
        notificationCategories: {
          ...current,
          [category]: !current[category],
        },
      };
    });
  };

  const handleToggleTaskReminderEnabled = (id: string) => {
    let nextEnabled: boolean | null = null;
    setPreferences((prev) => {
      if (id === 'daybb-bedtime') {
        const current = prev.notificationCategories ?? DEFAULT_NOTIFICATION_CATEGORIES;
        nextEnabled = !current.bedtime;
        return {
          ...prev,
          notificationCategories: {
            ...current,
            bedtime: nextEnabled,
          },
        };
      }
      if (id.startsWith('task-')) {
        return {
          ...prev,
          tasks: (prev.tasks ?? []).map((t) => {
            if (t.id !== id) return t;
            nextEnabled = !(t.reminderEnabled ?? true);
            return { ...t, reminderEnabled: nextEnabled };
          }),
        };
      }
      if (id.startsWith('habit-')) {
        return {
          ...prev,
          habits: (prev.habits ?? []).map((h) => {
            if (h.id !== id) return h;
            nextEnabled = !(h.reminderEnabled ?? true);
            return { ...h, reminderEnabled: nextEnabled };
          }),
        };
      }
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      return {
        ...prev,
        routineTasks: list.map((t) => {
          if (t.id !== id) return t;
          nextEnabled = !(t.reminderEnabled ?? true);
          return { ...t, reminderEnabled: nextEnabled };
        }),
      };
    });
    setServerReminders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
    if (nextEnabled !== null) {
      void updateServerReminder(id, {
        enabled: nextEnabled,
        ...(!nextEnabled ? { clearSnooze: true } : {}),
      });
    }
  };

  const handleDeleteReminderOnly = (id: string) => {
    setPreferences((prev) => {
      if (id === 'daybb-bedtime') {
        const current = prev.notificationCategories ?? DEFAULT_NOTIFICATION_CATEGORIES;
        return {
          ...prev,
          notificationCategories: {
            ...current,
            bedtime: false,
          },
        };
      }
      if (id.startsWith('task-')) {
        return {
          ...prev,
          tasks: (prev.tasks ?? []).map((t) =>
            t.id === id ? { ...t, reminderEnabled: false } : t
          ),
        };
      }
      if (id.startsWith('habit-')) {
        return {
          ...prev,
          habits: (prev.habits ?? []).map((h) =>
            h.id === id ? { ...h, reminderEnabled: false } : h
          ),
        };
      }
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      return {
        ...prev,
        routineTasks: list.map((t) =>
          t.id === id ? { ...t, reminderTime: undefined, reminderEnabled: false } : t
        ),
      };
    });
    setServerReminders((prev) => prev.filter((r) => r.id !== id));
    void deleteServerReminder(id);
  };

  const handleTestTaskNotification = async (task: RoutineTask) => {
    const title = `${task.emoji} Hora de: ${task.title}`;
    const result = await sendServerTestPush({
      title,
      body: task.description,
      taskId: task.completed ? undefined : task.id,
      sourceType: 'routine',
      emoji: task.emoji,
    });
    if (!result.ok) {
      setPushFeedback(result.error ?? 'Não foi possível enviar o Push real.');
      setProfileOpen(true);
    }
  };

  const handleSendTestNotification = async (): Promise<{ ok: boolean; error?: string }> => {
    const list = preferences.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
    const nextTask = list.find((t) => !t.completed) ?? list[0];
    return sendServerTestPush(
      nextTask
        ? {
            title: `${nextTask.emoji} Hora de: ${nextTask.title}`,
            body: nextTask.description,
            taskId: nextTask.completed ? undefined : nextTask.id,
            sourceType: 'routine',
            emoji: nextTask.emoji,
          }
        : undefined
    );
  };

  const handleSnoozeNotification = (notif: ActiveBannerNotification) => {
    setActiveNotification(null);
    if (notif.taskId) {
      void snoozeTaskOnServer(notif.taskId, 5);
    }
  };

  const handleToggleNotifications = async () => {
    const next = !preferences.notificationsEnabled;
    if (next) {
      const perm = await requestBrowserNotificationPermission();
      if (perm === 'granted') {
        setPreferences((prev) => ({ ...prev, notificationsEnabled: true }));
        const reminders = buildUnifiedReminders({
          routineTasks: preferences.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [],
          plannerTasks: preferences.tasks ?? [],
          habits: preferences.habits ?? [],
          todayKey: currentDayKey,
          bedtime: preferences.bedtime,
          categories: preferences.notificationCategories ?? DEFAULT_NOTIFICATION_CATEGORIES,
        });
        const res = await subscribeAndSyncDevice({
          reminders,
          sleepModeEnabled: preferences.sleepModeEnabled,
          bedtime: preferences.bedtime,
          notificationsEnabled: true,
        });
        setPushSyncState(res.code ?? (res.ok ? 'synced' : 'error'));
        setPushFeedback(res.ok ? null : res.message ?? null);
        if (res.reminders) setServerReminders(res.reminders);
      } else {
        setPreferences((prev) => ({ ...prev, notificationsEnabled: false }));
        setPushSyncState(perm === 'denied' ? 'denied' : 'unsupported');
      }
    } else {
      await unsubscribePush();
      setServerReminders([]);
      setPushSyncState('idle');
      setPushFeedback(null);
      setPreferences((prev) => ({ ...prev, notificationsEnabled: false }));
    }
  };

  const handleReplayOnboarding = () => {
    setPreferences((prev) => ({ ...prev, onboardingComplete: false }));
    scrollToTop('auto');
  };

  const handleResetAllData = () => {
    setPreferences({
      ...DEFAULT_PREFERENCES,
      onboardingComplete: true,
      userName: getDisplayNameFromUser(authUser),
    });
  };

  const handleSaveProfile = async (profile: ProfileUpdatePayload) => {
    setPreferences((prev) => ({
      ...prev,
      userName: profile.userName,
      username: profile.username,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl,
    }));

    if (supabase && authUser) {
      await supabase.auth.updateUser({
        data: {
          full_name: profile.userName,
          username: profile.username ?? null,
          bio: profile.bio ?? null,
        },
      });
      const breakdown = getUserScoreBreakdown(preferences);
      await syncUserRankingScore(
        authUser,
        {
          displayName: profile.userName,
          username: profile.username,
          bio: profile.bio,
          avatarUrl: profile.avatarUrl,
        },
        breakdown,
        { explicitProfile: true }
      );
    }
  };

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setAuthUser(null);
    setPreferredAuthMode('login');
    setPreferences(DEFAULT_PREFERENCES);
    setActiveNotification(null);
    scrollToTop('auto');
  };

  return (
    <div
      className={`fixed inset-0 flex w-full justify-center overflow-hidden transition-colors duration-300 ${
        isSleepDarkMode
          ? 'daybb-dark bg-[radial-gradient(circle_at_top,#271929_0%,#1B121D_55%,#120C14_100%)]'
          : 'bg-[radial-gradient(circle_at_top,#FAC5DF_0%,#F4B4D4_55%,#ED9EC6_100%)]'
      }`}
    >
      <main className="daybb-shell relative flex h-full w-full max-w-[430px] flex-col overflow-hidden shadow-[0_18px_60px_rgba(190,95,138,0.14)] transition-colors duration-300">
        {!authReady ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6">
            <img
              src="/assets/ivi/ivi_avatar_clean.png"
              alt="Ivi"
              className="daybb-float h-20 w-20 rounded-full bg-white p-1 shadow-[0_10px_28px_rgba(208,92,137,0.22)]"
            />
            <p className="text-[14px] font-semibold text-[#8C7080]">Preparando seu espaço...</p>
          </div>
        ) : !authUser ? (
          <div
            ref={scrollContainerRef}
            className="daybb-scroll daybb-no-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
          >
            <AuthView
              initialMode={preferredAuthMode}
              onSignupSuccessPendingEmail={() => {
                try {
                  window.localStorage.setItem(HAS_ACCOUNT_KEY, '1');
                } catch {
                  // Ignore
                }
                setPreferredAuthMode('login');
              }}
            />
          </div>
        ) : !preferences.onboardingComplete ? (
          <div
            ref={scrollContainerRef}
            className="daybb-scroll daybb-no-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
          >
            <div key="onboarding-root" className="daybb-enter">
              <OnboardingFlow
                initialPriorities={preferences.priorities}
                initialPhoneEstimate={preferences.dailyPhoneEstimate}
                onComplete={handleCompleteOnboarding}
              />
            </div>
          </div>
        ) : (
          <>
            <div
              ref={scrollContainerRef}
              className="daybb-scroll daybb-no-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
            >
              <div key="app-root" className="daybb-enter">
                <div
                  key={activeTab}
                  className={tabDirection === 'next' ? 'daybb-slide-next' : 'daybb-slide-prev'}
                >
                {activeTab === 'inicio' && (
                  <HomeView
                    preferences={preferences}
                    todayKey={currentDayKey}
                    remotePoints={remoteRankingPoints}
                    onStartFocus={handleOpenFocus}
                    onOpenProfile={() => setProfileOpen(true)}
                    onToggleSleepMode={handleToggleSleepMode}
                    onOpenRest={() => handleTabSelect('descanso')}
                    onOpenProgress={() => {
                      setProgressSubTab('trilha');
                      handleTabSelect('progresso');
                    }}
                    onOpenRanking={() => {
                      setProgressSubTab('ranking');
                      handleTabSelect('progresso');
                    }}
                    onOpenNewTask={() => {
                      setEditingTask(null);
                      setTaskModalOpen(true);
                    }}
                    onEditTask={(task) => {
                      setEditingTask(task);
                      setTaskModalOpen(true);
                    }}
                    onToggleTask={handleToggleTask}
                    onDeleteTask={handleDeleteTask}
                    onQuickAddTask={handleSaveTask}
                    onOpenNewHabit={() => {
                      setEditingHabit(null);
                      setHabitModalOpen(true);
                    }}
                    onEditHabit={(habit) => {
                      setEditingHabit(habit);
                      setHabitModalOpen(true);
                    }}
                    onToggleHabitToday={handleToggleHabitToday}
                    onQuickAddHabit={handleSaveHabit}
                    onToggleRoutineTask={handleToggleRoutineTask}
                  />
                )}

                {activeTab === 'historico' && (
                  <HistoryView
                    preferences={preferences}
                    onOpenProfile={() => setProfileOpen(true)}
                  />
                )}

                {activeTab === 'ivi' && (
                  <IviView
                    preferences={preferences}
                    onSelectMood={handleSelectMood}
                    onAddGratitudeNote={handleAddGratitudeNote}
                    onStartFocus={handleOpenFocus}
                    onToggleTask={handleToggleTask}
                    onOpenProfile={() => setProfileOpen(true)}
                    onReplayOnboarding={handleReplayOnboarding}
                  />
                )}

                {activeTab === 'descanso' && (
                  <RestView
                    preferences={preferences}
                    onToggleSleepMode={handleToggleSleepMode}
                    onUpdateSchedule={handleUpdateSchedule}
                    onToggleWindDown={handleToggleWindDown}
                    onAddWindDown={handleAddWindDown}
                    onRemoveWindDown={handleRemoveWindDown}
                    onToggleTomorrowPrep={handleToggleTomorrowPrep}
                    onAddTomorrowPrep={handleAddTomorrowPrep}
                    onRemoveTomorrowPrep={handleRemoveTomorrowPrep}
                    onLogSleepRoutineToday={handleLogSleepRoutineToday}
                    onOpenProfile={() => setProfileOpen(true)}
                  />
                )}

                {activeTab === 'progresso' && (
                  <ProgressView
                    preferences={preferences}
                    authUser={authUser}
                    initialSubTab={progressSubTab}
                    onSubTabChange={setProgressSubTab}
                    onUpdateDailyGoals={handleUpdateDailyGoals}
                    onToggleRoutineTask={handleToggleRoutineTask}
                    onUpdateTaskReminder={handleUpdateTaskReminder}
                    onToggleTaskReminderEnabled={handleToggleTaskReminderEnabled}
                    onAddRoutineTask={handleAddRoutineTask}
                    onRemoveRoutineTask={handleRemoveRoutineTask}
                    onResetRoutineDay={handleResetRoutineDay}
                    onStartFocus={() => handleOpenFocus()}
                    onTestTaskNotification={(task) => void handleTestTaskNotification(task)}
                    onOpenProfile={() => setProfileOpen(true)}
                  />
                )}
                </div>
              </div>
            </div>

            <CelebrationBurst event={celebration} onDone={() => setCelebration(null)} />

            <NotificationBanner
              notification={activeNotification}
              onComplete={handleToggleRoutineTask}
              onSnooze={handleSnoozeNotification}
              onDismiss={() => setActiveNotification(null)}
            />

            <BottomNav activeTab={activeTab} onSelect={handleTabSelect} />

            <FocusTimerModal
              open={focusOpen}
              onClose={() => setFocusOpen(false)}
              onCompleteSession={handleCompleteFocusSession}
              pendingTasks={(preferences.tasks ?? []).filter(
                (t) => t.date === getTodayKey() && !t.completed
              )}
              recentSessions={preferences.focusSessions}
              initialLabel={focusContext.label}
              initialTaskId={focusContext.taskId}
            />

            <TaskSheetModal
              open={taskModalOpen}
              editingTask={editingTask}
              onClose={() => {
                setTaskModalOpen(false);
                setEditingTask(null);
              }}
              onSave={handleSaveTask}
              onDelete={handleDeleteTask}
            />

            <HabitSheetModal
              open={habitModalOpen}
              editingHabit={editingHabit}
              onClose={() => {
                setHabitModalOpen(false);
                setEditingHabit(null);
              }}
              onSave={handleSaveHabit}
              onDelete={handleDeleteHabit}
            />

            <ProfileModal
              open={profileOpen}
              preferences={preferences}
              pushSyncState={pushSyncState}
              pushFeedback={pushFeedback}
              serverReminders={serverReminders}
              onClose={() => setProfileOpen(false)}
              onSaveProfile={handleSaveProfile}
              onToggleNotifications={handleToggleNotifications}
              onToggleNotificationCategory={handleToggleNotificationCategory}
              onUpdateBedtime={(bedtimePt) =>
                setPreferences((prev) => ({ ...prev, bedtime: bedtimePt }))
              }
              onToggleSound={() =>
                setPreferences((prev) => ({
                  ...prev,
                  notificationSoundEnabled: !(prev.notificationSoundEnabled ?? true),
                }))
              }
              onSendTestNotification={handleSendTestNotification}
              onToggleReminderEnabled={handleToggleTaskReminderEnabled}
              onSnoozeReminder={(id) => void snoozeTaskOnServer(id, 5)}
              onDeleteReminder={handleDeleteReminderOnly}
              onResyncPush={() => performServerSync({ forceResubscribe: false })}
              onReplayOnboarding={handleReplayOnboarding}
              onResetAllData={handleResetAllData}
              userEmail={authUser?.email ?? null}
              userName={preferences.userName}
              onSignOut={handleSignOut}
            />

            <PWAInstallPromptModal
              enabled={
                Boolean(authUser) &&
                preferences.onboardingComplete &&
                !profileOpen &&
                !focusOpen &&
                !taskModalOpen &&
                !habitModalOpen
              }
            />
          </>
        )}
      </main>
    </div>
  );
}
