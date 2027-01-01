import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  LogOut,
  Moon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Settings,
  Smartphone,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { getNotificationPermission, ptBedtimeToHHMM } from '../utils/notifications';
import {
  MAX_BIO_LENGTH,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_USERNAME_LENGTH,
  PRESET_AVATARS,
  compressProfilePhoto,
  getUserAvatarSrc,
  normalizeUsername,
  sanitizeBio,
} from '../utils/profileUtils';
import {
  DEFAULT_NOTIFICATION_CATEGORIES,
  detectPushCompatibility,
  fetchPushServerStatus,
  type PushServerStatus,
  type PushSyncResult,
  type ServerReminder,
} from '../utils/pushClient';
import { formatPointsPt, getUserScoreBreakdown } from '../utils/routineStore';
import type { NotificationCategories, UserPreferences } from '../types/daybb';
import { PWAInstallCard } from './PWAInstallCard';

export interface ProfileUpdatePayload {
  userName: string;
  username?: string;
  bio?: string;
  avatarUrl?: string;
}

interface ProfileModalProps {
  open: boolean;
  preferences: UserPreferences;
  pushSyncState: PushSyncResult['code'] | 'idle' | 'syncing';
  pushFeedback: string | null;
  serverReminders: ServerReminder[];
  onClose: () => void;
  onSaveProfile: (profile: ProfileUpdatePayload) => Promise<void> | void;
  onToggleNotifications: () => Promise<void> | void;
  onToggleNotificationCategory: (category: keyof NotificationCategories) => void;
  onUpdateBedtime: (bedtimePt: string) => void;
  onToggleSound: () => void;
  onSendTestNotification: () => Promise<{ ok: boolean; error?: string }>;
  onToggleReminderEnabled: (id: string) => void;
  onSnoozeReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onResyncPush: () => Promise<void>;
  onReplayOnboarding: () => void;
  onResetAllData: () => void;
  userEmail?: string | null;
  userName?: string | null;
  onSignOut?: () => Promise<void> | void;
}

export function ProfileModal({
  open,
  preferences,
  pushSyncState,
  pushFeedback,
  serverReminders,
  onClose,
  onSaveProfile,
  onToggleNotifications,
  onToggleNotificationCategory,
  onUpdateBedtime,
  onToggleSound,
  onSendTestNotification,
  onToggleReminderEnabled,
  onSnoozeReminder,
  onDeleteReminder,
  onResyncPush,
  onReplayOnboarding,
  onResetAllData,
  userEmail,
  userName,
  onSignOut,
}: ProfileModalProps) {
  const [tab, setTab] = useState<'perfil' | 'ajustes'>('perfil');
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(
    getNotificationPermission
  );
  const [showSettingsHelp, setShowSettingsHelp] = useState(false);
  const [serverStatus, setServerStatus] = useState<PushServerStatus | null>(null);
  const [testState, setTestState] = useState<{
    sending: boolean;
    ok?: boolean;
    message?: string;
  }>({ sending: false });

  // Editable profile draft state
  const [draftName, setDraftName] = useState(preferences.userName || userName || '');
  const [draftUsername, setDraftUsername] = useState(preferences.username || '');
  const [draftBio, setDraftBio] = useState(preferences.bio || '');
  const [draftAvatar, setDraftAvatar] = useState<string | undefined>(preferences.avatarUrl);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const score = useMemo(() => getUserScoreBreakdown(preferences), [preferences]);

  useEffect(() => {
    if (!open) return;
    setPerm(getNotificationPermission());
    void fetchPushServerStatus().then(setServerStatus);
    setDraftName(preferences.userName || userName || '');
    setDraftUsername(preferences.username || '');
    setDraftBio(preferences.bio || '');
    setDraftAvatar(preferences.avatarUrl);
    setPhotoError(null);
    setProfileSaved(false);
  }, [open, preferences.userName, preferences.username, preferences.bio, preferences.avatarUrl, userName]);

  if (!open) return null;

  const compat = detectPushCompatibility();

  const statusLabel = compat.needsIOSInstall
    ? 'Instale na Tela de Início (iOS 16.4+)'
    : perm === 'granted' && pushSyncState === 'synced'
    ? 'Push real ativo no servidor'
    : perm === 'granted' && pushSyncState === 'syncing'
    ? 'Sincronizando com o servidor...'
    : perm === 'granted' && pushSyncState === 'server-unconfigured'
    ? 'Servidor sem chaves VAPID'
    : perm === 'granted'
    ? 'Permissão liberada'
    : perm === 'denied'
    ? 'Bloqueadas nas configurações'
    : perm === 'unsupported'
    ? 'Navegador sem suporte a Web Push'
    : 'Toque para permitir avisos';

  const refreshPermission = async () => {
    const next = getNotificationPermission();
    setPerm(next);
    if (next === 'granted') {
      await onResyncPush();
    }
    void fetchPushServerStatus().then(setServerStatus);
  };

  const handleTest = async () => {
    setTestState({ sending: true });
    const res = await onSendTestNotification();
    setTestState({
      sending: false,
      ok: res.ok,
      message: res.ok
        ? 'Push real enviado pelo servidor! Confira suas notificações.'
        : res.error ?? 'Não foi possível enviar o Push agora.',
    });
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    setProfileSaved(false);
    try {
      const compressed = await compressProfilePhoto(file);
      setDraftAvatar(compressed);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Não foi possível carregar essa foto.'
      );
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = draftName.trim().slice(0, MAX_DISPLAY_NAME_LENGTH) || 'Você';
    const cleanUsername = normalizeUsername(draftUsername) || undefined;
    const cleanBio = sanitizeBio(draftBio) || undefined;

    setSavingProfile(true);
    setProfileSaved(false);
    try {
      await onSaveProfile({
        userName: cleanName,
        username: cleanUsername,
        bio: cleanBio,
        avatarUrl: draftAvatar,
      });
      setDraftName(cleanName);
      setDraftUsername(cleanUsername ?? '');
      setDraftBio(cleanBio ?? '');
      setProfileSaved(true);
      window.setTimeout(() => setProfileSaved(false), 2400);
    } finally {
      setSavingProfile(false);
    }
  };

  const scheduledList = serverReminders.filter((r) => r.reminderTime || r.snoozeUntilIso);

  return (
    <div
      className="daybb-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-[#2B1726]/35 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="daybb-pop daybb-no-scrollbar max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-t-[28px] bg-[#FFF8FC] px-5 pb-[max(28px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-12px_40px_rgba(36,23,36,0.18)] sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E5D4DE] sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[19px] font-extrabold text-[#241724]">
              {tab === 'perfil' ? 'Seu perfil' : 'Ajustes'}
            </h2>
            <p className="text-[12px] text-[#7C6F7C]">
              {tab === 'perfil'
                ? 'Foto, @username e bio aparecem no Ranking'
                : 'Notificações, som e preferências'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#5A4858] shadow-sm"
          >
            <X size={18} strokeWidth={2.3} />
          </button>
        </div>

        {/* Clean Segmented Tabs */}
        <div className="mt-4 grid grid-cols-2 rounded-full bg-[#EEEAEF] p-1">
          <button
            type="button"
            onClick={() => setTab('perfil')}
            className={`h-[34px] rounded-full text-[13px] font-bold transition-all ${
              tab === 'perfil'
                ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.28)]'
                : 'text-[#4D3F4D]'
            }`}
          >
            Perfil
          </button>
          <button
            type="button"
            onClick={() => setTab('ajustes')}
            className={`h-[34px] rounded-full text-[13px] font-bold transition-all ${
              tab === 'ajustes'
                ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.28)]'
                : 'text-[#4D3F4D]'
            }`}
          >
            Ajustes
          </button>
        </div>

        {tab === 'perfil' ? (
          <form onSubmit={(e) => void handleSave(e)} className="daybb-soft-switch mt-4 flex flex-col gap-3.5">
            {/* Avatar Picker */}
            <div className="daybb-card-soft flex flex-col items-center rounded-[22px] p-4">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Alterar foto de perfil"
                  className="flex h-[88px] w-[88px] items-center justify-center overflow-hidden rounded-full bg-white p-[3px] shadow-[0_8px_22px_rgba(208,92,137,0.2)] ring-2 ring-[#F4C4D8] transition-transform active:scale-95"
                >
                  <img
                    src={getUserAvatarSrc(draftAvatar)}
                    alt="Foto de perfil"
                    className="h-full w-full rounded-full object-cover"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Escolher foto da galeria"
                  className="daybb-cta absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-white"
                >
                  <Camera size={14} strokeWidth={2.5} />
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handlePhotoSelect(e)}
              />

              <div className="mt-2.5 flex items-center gap-3 text-[12px] font-bold">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[#C85382]"
                >
                  Enviar foto
                </button>
                {draftAvatar && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftAvatar(undefined);
                      setProfileSaved(false);
                    }}
                    className="text-[#7C6F7C]"
                  >
                    Remover
                  </button>
                )}
              </div>

              {photoError && (
                <p className="mt-2 text-center text-[11.5px] font-semibold text-[#B3435E]">
                  {photoError}
                </p>
              )}

              {/* Quick Ivi Avatar Presets */}
              <div className="mt-3 flex items-center gap-2">
                {PRESET_AVATARS.map((preset) => {
                  const active = getUserAvatarSrc(draftAvatar) === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setDraftAvatar(preset.url);
                        setProfileSaved(false);
                      }}
                      title={preset.label}
                      className={`h-9 w-9 overflow-hidden rounded-full bg-white p-[1.5px] transition-all active:scale-95 ${
                        active ? 'ring-2 ring-[#D05C89]' : 'opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="h-full w-full rounded-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>

              {/* Compact Real Stats */}
              <div className="mt-3.5 grid w-full grid-cols-4 gap-1.5 border-t border-[#F0E9EE] pt-3 text-center">
                {[
                  { label: 'Pontos', value: formatPointsPt(score.totalPoints) },
                  { label: 'Sequência', value: `${score.currentStreak}d` },
                  { label: 'Tarefas', value: `${score.tasksCompleted}` },
                  { label: 'Hábitos', value: `${score.habitsCompleted}` },
                ].map((stat) => (
                  <div key={stat.label}>
                    <p className="text-[13.5px] font-extrabold text-[#241724] tabular-nums">
                      {stat.value}
                    </p>
                    <p className="text-[10px] font-semibold text-[#7C6F7C]">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Editable Fields */}
            <div className="daybb-card-soft flex flex-col gap-3 rounded-[20px] p-4">
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-bold text-[#5C4E5C]">Nome de exibição</span>
                <input
                  type="text"
                  maxLength={MAX_DISPLAY_NAME_LENGTH}
                  value={draftName}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    setProfileSaved(false);
                  }}
                  placeholder="Seu nome"
                  className="h-[42px] rounded-[13px] border border-[#F0DCE6] bg-[#FFF8FB] px-3.5 text-[14px] font-semibold text-[#241724] outline-none focus:border-[#D05C89]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-bold text-[#5C4E5C]">Username</span>
                <div className="flex h-[42px] items-center rounded-[13px] border border-[#F0DCE6] bg-[#FFF8FB] px-3.5 focus-within:border-[#D05C89]">
                  <span className="mr-1 text-[14px] font-extrabold text-[#C85382]">@</span>
                  <input
                    type="text"
                    maxLength={MAX_USERNAME_LENGTH}
                    value={draftUsername}
                    onChange={(e) => {
                      setDraftUsername(normalizeUsername(e.target.value));
                      setProfileSaved(false);
                    }}
                    placeholder="seu.usuario"
                    className="w-full bg-transparent text-[14px] font-semibold text-[#241724] outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-[#5C4E5C]">Bio</span>
                  <span className="text-[10.5px] font-semibold text-[#9B8A98] tabular-nums">
                    {draftBio.length}/{MAX_BIO_LENGTH}
                  </span>
                </div>
                <textarea
                  rows={2}
                  maxLength={MAX_BIO_LENGTH}
                  value={draftBio}
                  onChange={(e) => {
                    setDraftBio(e.target.value);
                    setProfileSaved(false);
                  }}
                  placeholder="Conte sua meta ou uma frase que te motiva..."
                  className="resize-none rounded-[13px] border border-[#F0DCE6] bg-[#FFF8FB] px-3.5 py-2.5 text-[13.5px] text-[#241724] outline-none focus:border-[#D05C89]"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="daybb-cta flex h-[46px] w-full items-center justify-center gap-2 rounded-[16px] text-[14.5px] font-bold text-white disabled:opacity-65"
            >
              {profileSaved ? <Check size={17} strokeWidth={2.7} /> : null}
              <span>
                {savingProfile
                  ? 'Salvando perfil...'
                  : profileSaved
                  ? 'Perfil salvo!'
                  : 'Salvar perfil'}
              </span>
            </button>

            {userEmail && (
              <div className="daybb-card-soft flex items-center justify-between gap-3 rounded-[18px] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-[#241724]">Conta conectada</p>
                  <p className="truncate text-[11.5px] text-[#7C6F7C]">{userEmail}</p>
                </div>
                {onSignOut && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      void onSignOut();
                    }}
                    className="flex h-9 shrink-0 items-center gap-1.5 rounded-[12px] bg-[#FFF0F5] px-3 text-[12.5px] font-bold text-[#B94A76] transition-colors hover:bg-[#FEE3EE] active:scale-95"
                  >
                    <LogOut size={14} />
                    <span>Sair</span>
                  </button>
                )}
              </div>
            )}
          </form>
        ) : (
          <div className="daybb-soft-switch mt-4 flex flex-col gap-3">
            {/* Installable PWA button / iOS guide */}
            <PWAInstallCard />

            {/* Push Notifications Switch + Real Server Status */}
            <div className="daybb-card-soft flex flex-col gap-2.5 rounded-[18px] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {preferences.notificationsEnabled ? (
                    <Bell size={19} className="text-[#D05C89]" />
                  ) : (
                    <BellOff size={19} className="text-[#9B8A98]" />
                  )}
                  <div>
                    <p className="text-[14.5px] font-bold text-[#241724]">Notificações Push</p>
                    <p className="text-[12px] text-[#7C6F7C]">{statusLabel}</p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.notificationsEnabled}
                  onClick={async () => {
                    await onToggleNotifications();
                    setPerm(getNotificationPermission());
                    void fetchPushServerStatus().then(setServerStatus);
                  }}
                  className={`relative flex h-[30px] w-[50px] shrink-0 items-center rounded-full p-1 transition-colors ${
                    preferences.notificationsEnabled ? 'bg-[#D34F80]' : 'bg-[#D9C7D0]'
                  }`}
                >
                  <span
                    className={`h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform ${
                      preferences.notificationsEnabled ? 'translate-x-[20px]' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {compat.needsIOSInstall && (
                <div className="flex items-start gap-2 rounded-[13px] bg-[#FFF2F6] p-3 text-[12px] leading-[1.45] text-[#6B4A5B]">
                  <Smartphone size={15} className="mt-0.5 shrink-0 text-[#C85382]" />
                  <p>
                    <strong>iPhone/iPad (iOS 16.4+):</strong> toque em <strong>Compartilhar</strong>{' '}
                    no Safari e depois em <strong>Adicionar à Tela de Início</strong>. Abra o DAYBB
                    instalado para ativar Push com o app fechado.
                  </p>
                </div>
              )}

              {serverStatus && !serverStatus.vapidConfigured && (
                <div className="rounded-[13px] bg-[#FFF4EB] p-3 text-[12px] leading-[1.45] text-[#7B4B2A]">
                  Chaves VAPID não detectadas neste servidor. Verifique{' '}
                  <strong>VAPID_PUBLIC_KEY</strong>, <strong>VAPID_PRIVATE_KEY</strong> e{' '}
                  <strong>VAPID_SUBJECT</strong> nas Secrets e reinicie o servidor.
                </div>
              )}

              {serverStatus?.vapidConfigured && pushSyncState === 'synced' && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-semibold text-[#5E8D6A]">
                  <CheckCircle2 size={13} />
                  <span>
                    Agendador ativo ·{' '}
                    {scheduledList.filter((r) => r.enabled && !r.completed).length} lembretes
                    {serverStatus.storageType === 'supabase' ? ' · Supabase' : ' · Local'}
                  </span>
                </div>
              )}

              {pushFeedback && pushSyncState !== 'synced' && !compat.needsIOSInstall && (
                <p className="text-[11.5px] font-medium text-[#A35675]">{pushFeedback}</p>
              )}

              {perm === 'denied' && (
                <div className="rounded-[13px] bg-[#FFF2F6] p-3 text-[12px] leading-[1.45] text-[#6B4A5B]">
                  <p>
                    Para o DAYBB avisar fora do app, ative as notificações nas configurações do seu
                    navegador ou aparelho.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSettingsHelp((v) => !v)}
                      className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11.5px] font-bold text-[#C85382] shadow-sm"
                    >
                      <Settings size={12} />
                      <span>Como liberar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void refreshPermission()}
                      className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11.5px] font-bold text-[#5C4E5C] shadow-sm"
                    >
                      <RefreshCw size={12} />
                      <span>Verificar</span>
                    </button>
                  </div>
                  {showSettingsHelp && (
                    <p className="mt-2 text-[11.5px] text-[#5B3E4E]">
                      Android/Chrome: toque no cadeado ao lado do endereço → <strong>Permissões</strong>{' '}
                      → <strong>Notificações</strong> → <strong>Permitir</strong>. iPhone: Ajustes →{' '}
                      <strong>DAYBB</strong> → <strong>Notificações</strong>.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Notification Categories + Bedtime Schedule */}
            {preferences.notificationsEnabled && (
              <div className="daybb-card-soft flex flex-col gap-3 rounded-[18px] p-4">
                <div>
                  <p className="text-[13.5px] font-bold text-[#241724]">
                    Categorias que desejo receber
                  </p>
                  <p className="text-[11.5px] text-[#7C6F7C]">
                    Escolha os avisos ativos sem perder seu progresso
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'routine', label: 'Trilha do dia' },
                      { key: 'task', label: 'Tarefas' },
                      { key: 'habit', label: 'Hábitos' },
                      { key: 'bedtime', label: 'Modo Sono' },
                    ] as const
                  ).map((cat) => {
                    const cats =
                      preferences.notificationCategories ?? DEFAULT_NOTIFICATION_CATEGORIES;
                    const active = cats[cat.key];
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        role="switch"
                        aria-checked={active}
                        onClick={() => onToggleNotificationCategory(cat.key)}
                        className={`flex h-[38px] items-center justify-between rounded-[12px] px-3 text-[12px] font-bold transition-colors ${
                          active
                            ? 'bg-[#FFE8F1] text-[#C85382] ring-1 ring-[#F2B9D0]'
                            : 'bg-white text-[#8C7E8C]'
                        }`}
                      >
                        <span className="truncate">{cat.label}</span>
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            active ? 'bg-[#D34F80]' : 'bg-[#D8CDD6]'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                <label className="flex items-center justify-between rounded-[13px] bg-white px-3 py-2 shadow-[0_1px_6px_rgba(190,95,138,0.06)]">
                  <span className="flex items-center gap-2 text-[12.5px] font-bold text-[#4F404F]">
                    <Moon size={14} className="text-[#D05C89]" />
                    <span>Horário de dormir (aviso)</span>
                  </span>
                  <input
                    type="time"
                    value={
                      preferences.bedtime.includes(':')
                        ? preferences.bedtime
                        : ptBedtimeToHHMM(preferences.bedtime)
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      onUpdateBedtime(val.replace(':', 'h'));
                    }}
                    className="h-8 rounded-[9px] bg-[#FFF4F8] px-2 text-[12.5px] font-bold text-[#C85382] tabular-nums outline-none"
                  />
                </label>
              </div>
            )}

            {/* Persisted Server Reminders Management */}
            {preferences.notificationsEnabled && scheduledList.length > 0 && (
              <div className="daybb-card-soft flex flex-col gap-2 rounded-[18px] p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[13.5px] font-bold text-[#241724]">
                    Lembretes agendados (Trilha, Tarefas e Hábitos)
                  </p>
                  <button
                    type="button"
                    onClick={() => void onResyncPush()}
                    aria-label="Sincronizar lembretes com o servidor"
                    className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#C85382] shadow-sm"
                  >
                    <RefreshCw size={11} />
                    <span>Atualizar</span>
                  </button>
                </div>

                <div className="flex flex-col gap-1.5">
                  {scheduledList.map((rem) => {
                    const snoozedTime = rem.snoozeUntilIso
                      ? new Date(rem.snoozeUntilIso).toLocaleTimeString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : null;
                    const categoryLabel =
                      rem.sourceType === 'task'
                        ? 'Tarefa'
                        : rem.sourceType === 'habit'
                        ? 'Hábito'
                        : rem.sourceType === 'bedtime'
                        ? 'Sono'
                        : 'Trilha';
                    const freqLabel =
                      rem.sourceType === 'habit'
                        ? rem.frequency === 'dias-uteis'
                          ? ' · Dias úteis'
                          : rem.frequency === 'fds'
                          ? ' · Fim de sem.'
                          : ' · Diário'
                        : rem.sourceType === 'task' && rem.targetDate
                        ? ` · ${rem.targetDate.slice(8, 10)}/${rem.targetDate.slice(5, 7)}`
                        : '';
                    return (
                      <div
                        key={rem.id}
                        className="flex items-center justify-between gap-2 rounded-[13px] bg-white px-3 py-2 shadow-[0_1px_6px_rgba(190,95,138,0.06)]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="shrink-0 rounded-full bg-[#FFF2F6] px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-[#C85382]">
                              {categoryLabel}
                            </span>
                            <p
                              className={`truncate text-[12.5px] font-bold ${
                                rem.enabled && !rem.completed
                                  ? 'text-[#241724]'
                                  : 'text-[#9B8A98] line-through'
                              }`}
                            >
                              {rem.emoji} {rem.title}
                            </p>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#7C6F7C] tabular-nums">
                            {rem.reminderTime ?? 'Sem horário fixo'}
                            {freqLabel}
                            {snoozedTime ? ` · Adiado para ${snoozedTime}` : ''}
                            {!rem.enabled ? ' · Pausado' : ''}
                            {rem.completed ? ' · Concluída' : ''}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {rem.enabled && !rem.completed && (
                            <button
                              type="button"
                              onClick={() => onSnoozeReminder(rem.id)}
                              aria-label="Adiar lembrete por 5 minutos"
                              title="Adiar 5 min"
                              className="flex h-7 items-center gap-0.5 rounded-full bg-[#FFF2F6] px-2 text-[10.5px] font-bold text-[#C85382] active:scale-95"
                            >
                              <Clock size={11} />
                              <span>5m</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleReminderEnabled(rem.id)}
                            aria-label={rem.enabled ? 'Pausar lembrete' : 'Reativar lembrete'}
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFF2F6] text-[#C85382] active:scale-95"
                          >
                            {rem.enabled ? <Pause size={12} /> : <Play size={12} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteReminder(rem.id)}
                            aria-label="Excluir lembrete"
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F8EFF3] text-[#9E5270] active:scale-95"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="daybb-card-soft flex items-center justify-between rounded-[18px] p-4">
              <div className="flex items-center gap-3">
                <Volume2 size={19} className="text-[#D05C89]" />
                <div>
                  <p className="text-[14.5px] font-bold text-[#241724]">Som suave</p>
                  <p className="text-[12px] text-[#7C6F7C]">Toque delicado ao receber aviso aberto</p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={preferences.notificationSoundEnabled ?? true}
                onClick={onToggleSound}
                className={`relative flex h-[30px] w-[50px] shrink-0 items-center rounded-full p-1 transition-colors ${
                  (preferences.notificationSoundEnabled ?? true) ? 'bg-[#D34F80]' : 'bg-[#D9C7D0]'
                }`}
              >
                <span
                  className={`h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform ${
                    (preferences.notificationSoundEnabled ?? true)
                      ? 'translate-x-[20px]'
                      : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              disabled={testState.sending}
              onClick={() => void handleTest()}
              className="flex h-[46px] w-full items-center justify-center gap-2 rounded-[16px] border-[1.5px] border-[#F0C2D5] bg-[#FFF4F8] text-[14px] font-bold text-[#C85382] active:scale-[0.985] disabled:opacity-60"
            >
              <Bell size={16} />
              <span>
                {testState.sending
                  ? 'Enviando Push real pelo servidor...'
                  : 'Enviar Push real de teste'}
              </span>
            </button>

            {testState.message && (
              <p
                className={`rounded-[12px] px-3 py-2 text-center text-[12px] font-semibold ${
                  testState.ok
                    ? 'bg-[#EEF8F1] text-[#3F7A4D]'
                    : 'bg-[#FFF1F3] text-[#B3435E]'
                }`}
              >
                {testState.message}
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onReplayOnboarding();
              }}
              className="daybb-card-soft flex w-full items-center gap-3 rounded-[18px] p-4 text-left transition-transform active:scale-[0.99]"
            >
              <RotateCcw size={18} className="text-[#D05C89]" />
              <div>
                <p className="text-[14.5px] font-bold text-[#241724]">Rever apresentação da Ivi</p>
                <p className="text-[12px] text-[#7C6F7C]">Ver novamente as 6 telas iniciais</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                onResetAllData();
                onClose();
              }}
              className="mt-1 h-[46px] w-full rounded-[15px] text-[13.5px] font-semibold text-[#A35675] hover:bg-[#FEE8F1]"
            >
              Restaurar dados iniciais
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
