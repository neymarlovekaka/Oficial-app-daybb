import { Check, Clock, X } from 'lucide-react';
import { DaybbIcon } from './DaybbIcon';

export interface ActiveBannerNotification {
  id: string;
  taskId?: string;
  emoji: string;
  title: string;
  body: string;
  timeLabel: string;
  isTest?: boolean;
}

interface NotificationBannerProps {
  notification: ActiveBannerNotification | null;
  onComplete?: (taskId: string) => void;
  onSnooze: (notification: ActiveBannerNotification) => void;
  onDismiss: () => void;
}

export function NotificationBanner({
  notification,
  onComplete,
  onSnooze,
  onDismiss,
}: NotificationBannerProps) {
  if (!notification) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-[60] px-3">
      <div
        role="alert"
        className="daybb-pop pointer-events-auto rounded-[22px] border border-[#F6CADB] bg-white/95 p-3.5 shadow-[0_14px_38px_rgba(190,95,138,0.24)] backdrop-blur-md"
      >
        <div className="flex items-start gap-3">
          <div className="relative shrink-0">
            <img
              src="/assets/ivi/ivi_avatar_clean.png"
              alt="Ivi"
              className="h-11 w-11 rounded-full bg-[#FFF2F7] p-[2px]"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-[#F6D5E3]"
            >
              <DaybbIcon emoji={notification.emoji} size={12.5} />
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#D05C89]">
                Lembrete da Ivi · {notification.timeLabel}
              </p>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Fechar aviso"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#8B7A88] hover:bg-[#FFF0F6]"
              >
                <X size={14} strokeWidth={2.5} />
              </button>
            </div>
            <p className="mt-0.5 text-[14.5px] font-extrabold leading-tight text-[#241724]">
              {notification.title}
            </p>
            <p className="mt-0.5 text-[12.5px] leading-[1.4] text-[#6E5F6E]">
              {notification.body}
            </p>

            <div className="mt-2.5 flex items-center gap-2">
              {notification.taskId && onComplete && (
                <button
                  type="button"
                  onClick={() => {
                    onComplete(notification.taskId!);
                    onDismiss();
                  }}
                  className="flex h-8 items-center gap-1 rounded-full bg-[#D05C89] px-3 text-[12px] font-bold text-white shadow-sm active:scale-95"
                >
                  <Check size={13} strokeWidth={3} />
                  <span>Concluir</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onSnooze(notification)}
                className="flex h-8 items-center gap-1 rounded-full bg-[#FFF0F6] px-3 text-[12px] font-bold text-[#C85382] active:scale-95"
              >
                <Clock size={12.5} strokeWidth={2.5} />
                <span>Adiar 5 min</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
