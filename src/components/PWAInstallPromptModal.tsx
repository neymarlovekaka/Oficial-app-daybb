import { useEffect, useState } from 'react';
import { Bell, Download, ExternalLink, PlusSquare, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const AUTO_PROMPT_SEEN_KEY = 'daybb_pwa_auto_prompt_seen_v1';

interface PWAInstallPromptModalProps {
  /** Only show when user is inside the main app with no other modal open */
  enabled: boolean;
}

function wasAutoPromptSeen(): boolean {
  try {
    return window.localStorage.getItem(AUTO_PROMPT_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markAutoPromptSeen() {
  try {
    window.localStorage.setItem(AUTO_PROMPT_SEEN_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function PWAInstallPromptModal({ enabled }: PWAInstallPromptModalProps) {
  const { isInstallable, isInstalled, isIOS, isInAppBrowser, install } = usePWAInstall();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!enabled || isInstalled || wasAutoPromptSeen()) {
      setOpen(false);
      return;
    }

    // Only auto-prompt when we can genuinely help right now:
    // 1) Android / Chrome / Edge fired beforeinstallprompt (1-tap authorize & install!)
    // 2) iPhone / iPad mobile Safari (needs 2-tap Share -> Add to Home Screen)
    const isMobileUA =
      typeof window !== 'undefined' &&
      /android|iphone|ipad|ipod|mobile/i.test(window.navigator.userAgent);
    const shouldOffer = isInstallable || (isIOS && isMobileUA);
    if (!shouldOffer) return;

    const timer = window.setTimeout(() => {
      if (!wasAutoPromptSeen()) {
        setOpen(true);
      }
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [enabled, isInstalled, isInstallable, isIOS]);

  if (!open || isInstalled) return null;

  const handleClose = () => {
    markAutoPromptSeen();
    setOpen(false);
  };

  const handleAuthorizeInstall = async () => {
    if (isInstallable) {
      const outcome = await install();
      markAutoPromptSeen();
      if (outcome === 'accepted' || outcome === 'dismissed') {
        setOpen(false);
      }
      return;
    }
    handleClose();
  };

  return (
    <div
      className="daybb-backdrop-in fixed inset-0 z-[75] flex items-end justify-center bg-[#2B1726]/45 backdrop-blur-sm sm:items-center"
      onClick={handleClose}
    >
      <div
        className="daybb-pop w-full max-w-[390px] rounded-t-[28px] bg-[#FFF8FC] px-6 pb-[max(26px,env(safe-area-inset-bottom))] pt-5 shadow-[0_-12px_40px_rgba(36,23,36,0.24)] sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#5A4858] shadow-sm"
          >
            <X size={16} strokeWidth={2.3} />
          </button>
        </div>

        <div className="-mt-5 flex flex-col items-center text-center">
          <div className="flex h-[68px] w-[68px] items-center justify-center overflow-hidden rounded-[20px] bg-white p-1.5 shadow-[0_8px_22px_rgba(224,40,117,0.18)] ring-2 ring-[#F5BDD7]">
            <img
              src="/pwa-192x192.png"
              alt="DAYBB"
              className="h-full w-full rounded-[15px] object-cover"
            />
          </div>

          <h3 className="mt-3 text-[19px] font-extrabold leading-tight tracking-[-0.02em] text-[#241724]">
            {isInAppBrowser
              ? 'Abra no navegador para instalar'
              : 'Adicionar DAYBB à tela inicial?'}
          </h3>

          <p className="mt-1.5 max-w-[300px] text-[13px] font-medium leading-[1.45] text-[#6B5461]">
            {isInAppBrowser
              ? `Você abriu o link dentro de outro app. Toque nos 3 pontinhos (⋯) e abra no ${
                  isIOS ? 'Safari' : 'Chrome'
                } para instalar e receber avisos.`
              : isInstallable
              ? 'Autorize no próximo passo e o DAYBB vai direto para sua tela inicial, com notificações mesmo fechado.'
              : 'No iPhone, a Apple pede 2 toques no Safari para o ícone ir para a tela inicial e liberar as notificações:'}
          </p>

          {!isInstallable && isIOS && !isInAppBrowser && (
            <div className="mt-3.5 flex w-full flex-col gap-2 text-left">
              <div className="flex items-center gap-3 rounded-[15px] bg-white px-3.5 py-2.5 shadow-sm">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#FFE6F1] text-[#E02875]">
                  <Share size={16} strokeWidth={2.3} />
                </span>
                <span className="text-[13px] font-semibold text-[#3B2E3B]">
                  1. Toque em <strong>Compartilhar</strong> lá embaixo
                </span>
              </div>
              <div className="flex items-center gap-3 rounded-[15px] bg-white px-3.5 py-2.5 shadow-sm">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#FFE6F1] text-[#E02875]">
                  <PlusSquare size={16} strokeWidth={2.3} />
                </span>
                <span className="text-[13px] font-semibold text-[#3B2E3B]">
                  2. Escolha <strong>Adicionar à Tela de Início</strong>
                </span>
              </div>
            </div>
          )}

          {isInAppBrowser && (
            <div className="mt-3 flex items-center gap-2 rounded-[14px] bg-white px-3.5 py-2.5 text-[12px] font-semibold text-[#C91F67] shadow-sm">
              <ExternalLink size={15} className="shrink-0" />
              <span>Depois é só abrir por lá e instalar!</span>
            </div>
          )}

          <div className="mt-3 flex items-center gap-1.5 text-[11.5px] font-semibold text-[#8A7583]">
            <Bell size={13} className="text-[#E02875]" />
            <span>Gratuito · Leve · Recebe lembretes da Ivi</span>
          </div>

          <button
            type="button"
            onClick={() => void handleAuthorizeInstall()}
            className="daybb-cta mt-4 flex h-[48px] w-full items-center justify-center gap-2 rounded-[16px] text-[15px] font-extrabold text-white active:scale-[0.99]"
          >
            {isInstallable && <Download size={17} strokeWidth={2.4} />}
            <span>
              {isInstallable ? 'Autorizar e instalar' : 'Entendi'}
            </span>
          </button>

          {isInstallable && (
            <button
              type="button"
              onClick={handleClose}
              className="mt-2 py-1 text-[12.5px] font-semibold text-[#8A7583]"
            >
              Agora não
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
