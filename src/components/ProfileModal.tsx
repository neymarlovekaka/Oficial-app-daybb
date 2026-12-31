import { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  LogOut,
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
import { getNotificationPermission } from '../utils/notifications';
import {
  detectPushCompatibility,
  fetchPushServerStatus,
  type PushServerStatus,
  type PushSyncResult,
  type ServerReminder,
} from '../utils/pushClient';
import type { UserPreferences } from '../types/daybb';
import { PWAInstallCard } from './PWAInstallCard';

interface ProfileModalProps {
  open: boolean;
  preferences: UserPreferences;
  pushSyncState: PushSyncResult['code'] | 'idle' | 'syncing';
  pushFeedback: string | null;
  serverReminders: ServerReminder[];
  onClose: () => void;
  onToggleNotifications: () => Promise<void> | void;
  onToggleSound: () => void;
  onSendTestNotification: () => Promise<{ ok: boolean; error?: string }>;
  onToggleReminderEnabled: (id: string) => void;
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
  onToggleNotifications,
  onToggleSound,
  onSendTestNotification,
  onToggleReminderEnabled,
  onDeleteReminder,
  onResyncPush,
  onReplayOnboarding,
  onResetAllData,
  userEmail,
  userName,
  onSignOut,
}: ProfileModalProps) {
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

  useEffect(() => {
    if (!open) return;
    setPerm(getNotificationPermission());
    void fetchPushServerStatus().then(setServerStatus);
  }, [open]);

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

  const scheduledList = serverReminders.filter((r) => r.reminderTime || r.snoozeUntilIso);

  return (
    <div
      className="daybb-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-[#2B1726]/35 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="daybb-pop max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-t-[28px] bg-[#FFF8FC] px-6 pb-[max(28px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-12px_40px_rgba(36,23,36,0.18)] daybb-no-scrollbar sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E5D4DE] sm:hidden" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/assets/ivi/ivi_avatar_clean.png"
              alt="Ivi"
              className="h-12 w-12 rounded-full bg-white p-[2px] shadow-sm"
            />
            <div>
              <h2 className="text-[18px] font-extrabold text-[#241724]">DAYBB</h2>
              <p className="text-[12.5px] text-[#7C6F7C]">Suas preferências gentis</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#5A4858] shadow-sm"
          >
            <X size={18} strokeWidth={2.3} />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-3">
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
              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#5E8D6A]">
                <CheckCircle2 size={13} />
                <span>
                  Agendador ativo no servidor · {scheduledList.filter((r) => r.enabled && !r.completed).length}{' '}
                  lembretes ativos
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

          {/* Persisted Server Reminders Management */}
          {preferences.notificationsEnabled && scheduledList.length > 0 && (
            <div className="daybb-card-soft flex flex-col gap-2 rounded-[18px] p-4">
              <div className="flex items-center justify-between">
                <p className="text-[13.5px] font-bold text-[#241724]">
                  Lembretes agendados no servidor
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
                  return (
                    <div
                      key={rem.id}
                      className="flex items-center justify-between gap-2 rounded-[13px] bg-white px-3 py-2 shadow-[0_1px_6px_rgba(190,95,138,0.06)]"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-[12.5px] font-bold ${
                            rem.enabled && !rem.completed ? 'text-[#241724]' : 'text-[#9B8A98] line-through'
                          }`}
                        >
                          {rem.emoji} {rem.title}
                        </p>
                        <p className="text-[11px] text-[#7C6F7C] tabular-nums">
                          {rem.reminderTime ?? 'Sem horário fixo'}
                          {snoozedTime ? ` · Adiado para ${snoozedTime}` : ''}
                          {!rem.enabled ? ' · Pausado' : ''}
                          {rem.completed ? ' · Concluída' : ''}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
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

          {userEmail && (
            <div className="daybb-card-soft flex items-center justify-between gap-3 rounded-[18px] px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-bold text-[#241724]">
                  {userName || 'Sua conta'}
                </p>
                <p className="truncate text-[12px] text-[#7C6F7C]">{userEmail}</p>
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
      </div>
    </div>
  );
}
