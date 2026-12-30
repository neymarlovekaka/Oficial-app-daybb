import type { User } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthView, type AuthMode } from './components/AuthView';
import { BottomNav } from './components/BottomNav';
import { FocusTimerModal } from './components/FocusTimerModal';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { IviView } from './components/IviView';
import {
  NotificationBanner,
  type ActiveBannerNotification,
} from './components/NotificationBanner';
import { OnboardingFlow } from './components/OnboardingFlow';
import { ProfileModal } from './components/ProfileModal';
import { ProgressView } from './components/ProgressView';
import { RestView } from './components/RestView';
import { DEFAULT_PREFERENCES } from './data/daybbData';
import {
  getDisplayNameFromUser,
  shouldShowOnboardingForUser,
  supabase,
} from './lib/supabase';
import type { AppTab, MoodId, RoutineTask, UserPreferences } from './types/daybb';
import {
  playGentleChime,
  requestBrowserNotificationPermission,
} from './utils/notifications';
import {
  deleteServerReminder,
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

const STORAGE_PREFIX = 'daybb_preferences_v1';
const HAS_ACCOUNT_KEY = 'daybb_has_account_v1';

function getStorageKey(userId?: string | null): string {
  return userId ? `${STORAGE_PREFIX}_${userId}` : STORAGE_PREFIX;
}

function readStoredPreferences(userId?: string | null): Partial<UserPreferences> | null {
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return null;
    return JSON.parse(raw) as Partial<UserPreferences>;
  } catch {
    return null;
  }
}

function loadPreferencesForUser(user: User): UserPreferences {
  const stored = readStoredPreferences(user.id);
  const showOnboarding = shouldShowOnboardingForUser(user, stored?.onboardingComplete);
  return {
    ...DEFAULT_PREFERENCES,
    ...(stored ?? {}),
    onboardingComplete: !showOnboarding,
    userName: getDisplayNameFromUser(user),
  };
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
  const [tabDirection, setTabDirection] = useState<'next' | 'prev'>('next');
  const [focusOpen, setFocusOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeNotification, setActiveNotification] =
    useState<ActiveBannerNotification | null>(null);
  const [pushSyncState, setPushSyncState] = useState<PushSyncResult['code'] | 'idle' | 'syncing'>('idle');
  const [pushFeedback, setPushFeedback] = useState<string | null>(null);
  const [serverReminders, setServerReminders] = useState<ServerReminder[]>([]);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const scrollToTop = useCallback((behavior: ScrollBehavior = 'smooth') => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior });
  }, []);

  // Listen to Supabase Auth session & apply per-user onboarding state
  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;

    const applySessionUser = (user: User | null) => {
      if (!active) return;
      setAuthUser(user);
      if (user) {
        try {
          window.localStorage.setItem(HAS_ACCOUNT_KEY, '1');
        } catch {
          // Ignore storage quota errors
        }
        setPreferences(loadPreferencesForUser(user));
        setActiveTab('inicio');
      } else {
        setPreferences(DEFAULT_PREFERENCES);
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

  // Persist preferences strictly scoped to the authenticated user
  useEffect(() => {
    if (!authUser) return;
    try {
      window.localStorage.setItem(getStorageKey(authUser.id), JSON.stringify(preferences));
    } catch {
      // Ignore storage quota errors
    }
  }, [preferences, authUser]);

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
      const tasks = preferences.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      const result = opts?.forceResubscribe
        ? await subscribeAndSyncDevice({
            tasks,
            sleepModeEnabled: preferences.sleepModeEnabled,
            bedtime: preferences.bedtime,
            notificationsEnabled: true,
            forceResubscribe: true,
          })
        : await syncScheduleWithServer({
            tasks,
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
      preferences.onboardingComplete,
      preferences.notificationsEnabled,
      preferences.routineTasks,
      preferences.sleepModeEnabled,
      preferences.bedtime,
    ]
  );

  const completeTaskById = useCallback((taskId: string) => {
    setPreferences((prev) => {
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
        routineStars: (prev.routineStars ?? 45) + delta,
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

  // Register Service Worker, handle lock-screen notification actions, and listen for REAL pushes
  useEffect(() => {
    void registerServiceWorker();

    const params = new URLSearchParams(window.location.search);
    const completeId = params.get('completeTask');
    const snoozeId = params.get('snoozeTask');

    if (completeId) {
      completeTaskById(completeId);
      setActiveTab('progresso');
      params.delete('completeTask');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    } else if (snoozeId) {
      void snoozeTaskOnServer(snoozeId, 5);
      setActiveTab('progresso');
      params.delete('snoozeTask');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }

    if (!('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as
        | {
            type?: string;
            taskId?: string | null;
            payload?: {
              taskId?: string;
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
        completeTaskById(data.taskId);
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

  const handleCompleteFocusSession = (durationMinutes: number, label: string) => {
    const now = new Date();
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
      return {
        ...prev,
        focusSessions: [
          {
            id: `${Date.now()}`,
            durationMinutes,
            label,
            completedAt: `Hoje, ${hh}:${mm}`,
          },
          ...prev.focusSessions,
        ],
        routineTasks: updatedTasks,
        routineStars: (prev.routineStars ?? 45) + starBonus,
      };
    });

    completedFocusIds.forEach((id) => {
      void updateServerReminder(id, { completed: true, clearSnooze: true });
    });
  };

  const handleSelectMood = (mood: MoodId) => {
    setPreferences((prev) => ({ ...prev, mood }));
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

  const handleUpdateGoal = (dailyGoalMinutes: number) => {
    setPreferences((prev) => ({ ...prev, dailyGoalMinutes }));
  };

  const handleToggleRoutineTask = (id: string) => {
    let nextCompletedState: boolean | null = null;
    setPreferences((prev) => {
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      let starDelta = 0;
      const updated = list.map((t) => {
        if (t.id !== id) return t;
        const nextCompleted = !t.completed;
        nextCompletedState = nextCompleted;
        starDelta = nextCompleted ? t.stars : -t.stars;
        return { ...t, completed: nextCompleted };
      });
      return {
        ...prev,
        routineTasks: updated,
        routineStars: Math.max(0, (prev.routineStars ?? 45) + starDelta),
      };
    });
    if (nextCompletedState !== null) {
      void updateServerReminder(id, {
        completed: nextCompletedState,
        ...(nextCompletedState ? { clearSnooze: true } : {}),
      });
    }
  };

  const handleAddRoutineTask = (task: Omit<RoutineTask, 'id' | 'completed'>) => {
    setPreferences((prev) => {
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      return {
        ...prev,
        routineTasks: [
          ...list,
          {
            ...task,
            id: `rt-custom-${Date.now()}`,
            completed: false,
            reminderEnabled: Boolean(task.reminderTime),
          },
        ],
      };
    });
  };

  const handleRemoveRoutineTask = (id: string) => {
    setPreferences((prev) => {
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      return {
        ...prev,
        routineTasks: list.filter((t) => t.id !== id),
      };
    });
    setServerReminders((prev) => prev.filter((r) => r.id !== id));
    void deleteServerReminder(id);
  };

  const handleResetRoutineDay = () => {
    setPreferences((prev) => {
      const list = prev.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
      return {
        ...prev,
        routineTasks: list.map((t) => ({ ...t, completed: false })),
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

  const handleToggleTaskReminderEnabled = (id: string) => {
    let nextEnabled: boolean | null = null;
    setPreferences((prev) => {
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
        const tasks = preferences.routineTasks ?? DEFAULT_PREFERENCES.routineTasks ?? [];
        const res = await subscribeAndSyncDevice({
          tasks,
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
    <div className="fixed inset-0 flex w-full justify-center overflow-hidden bg-[radial-gradient(circle_at_top,#FDEAF4_0%,#F6E6F0_55%,#F1DFEA_100%)]">
      <main className="daybb-shell relative flex h-full w-full max-w-[430px] flex-col overflow-hidden shadow-[0_18px_60px_rgba(190,95,138,0.14)]">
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
                    onStartFocus={() => setFocusOpen(true)}
                    onOpenProfile={() => setProfileOpen(true)}
                    onToggleSleepMode={handleToggleSleepMode}
                    onOpenRest={() => handleTabSelect('descanso')}
                    onOpenProgress={() => handleTabSelect('progresso')}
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
                    onStartFocus={() => setFocusOpen(true)}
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
                    onOpenProfile={() => setProfileOpen(true)}
                  />
                )}

                {activeTab === 'progresso' && (
                  <ProgressView
                    preferences={preferences}
                    onUpdateGoal={handleUpdateGoal}
                    onToggleRoutineTask={handleToggleRoutineTask}
                    onUpdateTaskReminder={handleUpdateTaskReminder}
                    onToggleTaskReminderEnabled={handleToggleTaskReminderEnabled}
                    onAddRoutineTask={handleAddRoutineTask}
                    onRemoveRoutineTask={handleRemoveRoutineTask}
                    onResetRoutineDay={handleResetRoutineDay}
                    onStartFocus={() => setFocusOpen(true)}
                    onTestTaskNotification={(task) => void handleTestTaskNotification(task)}
                    onOpenProfile={() => setProfileOpen(true)}
                  />
                )}
                </div>
              </div>
            </div>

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
            />

            <ProfileModal
              open={profileOpen}
              preferences={preferences}
              pushSyncState={pushSyncState}
              pushFeedback={pushFeedback}
              serverReminders={serverReminders}
              onClose={() => setProfileOpen(false)}
              onToggleNotifications={handleToggleNotifications}
              onToggleSound={() =>
                setPreferences((prev) => ({
                  ...prev,
                  notificationSoundEnabled: !(prev.notificationSoundEnabled ?? true),
                }))
              }
              onSendTestNotification={handleSendTestNotification}
              onToggleReminderEnabled={handleToggleTaskReminderEnabled}
              onDeleteReminder={handleDeleteReminderOnly}
              onResyncPush={() => performServerSync({ forceResubscribe: false })}
              onReplayOnboarding={handleReplayOnboarding}
              onResetAllData={handleResetAllData}
              userEmail={authUser?.email ?? null}
              userName={preferences.userName}
              onSignOut={handleSignOut}
            />
          </>
        )}
      </main>
    </div>
  );
}
