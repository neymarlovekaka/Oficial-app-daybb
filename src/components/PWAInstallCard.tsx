import { useState } from 'react';
import { Bell, Download, ExternalLink, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const BANNER_DISMISS_KEY = 'daybb_pwa_banner_dismissed_until_v1';

interface PWAInstallCardProps {
  variant?: 'card' | 'banner';
}

function isBannerDismissed(): boolean {
  try {
    const raw = window.localStorage.getItem(BANNER_DISMISS_KEY);
    if (!raw) return false;
    return Date.now() < Number(raw);
  } catch {
    return false;
  }
}

export function PWAInstallCard({ variant = 'card' }: PWAInstallCardProps) {
  const { isInstallable, isInstalled, isIOS, isInAppBrowser, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [dismissed, setDismissed] = useState<boolean>(() =>
    variant === 'banner' ? isBannerDismissed() : false
  );

  if (isInstalled) {
    if (variant === 'banner') return null;
    return (
      <div className="flex items-center gap-3 rounded-[18px] bg-[#E8F8EE] px-4 py-3 text-[13px] font-semibold text-[#237E4E]">
        <Smartphone size={18} className="shrink-0" />
        <span>DAYBB instalado na tela inicial e pronto para notificações!</span>
      </div>
    );
  }

  if (variant === 'banner' && dismissed) {
    return null;
  }

  const handleDismissBanner = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissed(true);
    try {
      // Hide for 3 days when dismissed; always stays accessible in Perfil → Ajustes
      window.localStorage.setItem(
        BANNER_DISMISS_KEY,
        String(Date.now() + 3 * 24 * 60 * 60 * 1000)
      );
    } catch {
      // Ignore storage errors
    }
  };

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setShowGuide(true);
      }
    } else {
      setShowGuide(true);
    }
  };

  const buttonLabel = isInstallable
    ? 'Instalar agora'
    : isIOS
    ? 'Como adicionar'
    : 'Instalar app';

  return (
    <>
      {variant === 'banner' ? (
        <div className="relative flex items-center justify-between gap-2.5 rounded-[20px] border border-[#F3BBD4] bg-white/95 px-3.5 py-3 shadow-[0_6px_18px_rgba(224,40,117,0.12)]">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#FFE6F1] text-[#E02875]">
              {isInstallable ? <Download size={17} strokeWidth={2.4} /> : <Bell size={17} strokeWidth={2.4} />}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-extrabold text-[#241724]">
                {isInstallable ? 'Adicionar à tela inicial' : 'Instale o DAYBB no celular'}
              </p>
              <p className="truncate text-[11px] font-medium text-[#6B5461]">
                {isInstallable
                  ? '1 toque e pronto — recebe avisos offline'
                  : isIOS
                  ? 'Necessário no iPhone para notificações'
                  : 'Ative para receber notificações com o app fechado'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleClick()}
              className="daybb-cta rounded-full px-3 py-1.5 text-[11.5px] font-extrabold text-white active:scale-95"
            >
              {buttonLabel}
            </button>
            <button
              type="button"
              onClick={handleDismissBanner}
              aria-label="Fechar aviso de instalação"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#8E7B88] hover:bg-[#FFF0F6]"
            >
              <X size={14} strokeWidth={2.4} />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="flex w-full items-center justify-between gap-3 rounded-[18px] bg-[#FEDFE7] p-4 text-left shadow-[0_4px_14px_rgba(208,92,137,0.12)] transition-transform active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-white text-[#E02875] shadow-sm">
              {isIOS ? <Share size={18} /> : <Download size={18} />}
            </span>
            <div>
              <p className="text-[14.5px] font-extrabold text-[#241724]">
                {isInstallable ? 'Instalar DAYBB (1 toque)' : 'Instalar DAYBB no celular'}
              </p>
              <p className="text-[12px] text-[#6B5461]">
                {isInstallable
                  ? 'Toque e confirme para ir direto à tela inicial'
                  : 'Receba notificações mesmo com o app fechado'}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#C91F67] shadow-sm">
            {buttonLabel}
          </span>
        </button>
      )}

      {showGuide && (
        <div
          className="daybb-backdrop-in fixed inset-0 z-[70] flex items-end justify-center bg-[#2B1726]/45 backdrop-blur-sm sm:items-center"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="daybb-pop w-full max-w-[400px] rounded-t-[28px] bg-[#FFF8FC] px-6 pb-[max(28px,env(safe-area-inset-bottom))] pt-5 shadow-[0_-12px_40px_rgba(36,23,36,0.22)] sm:rounded-[28px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[18px] font-extrabold text-[#241724]">
                {isInAppBrowser
                  ? 'Abra no navegador primeiro'
                  : isIOS
                  ? 'Adicionar no iPhone / iPad'
                  : 'Adicionar à tela inicial'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fechar guia"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#5A4858] shadow-sm"
              >
                <X size={16} />
              </button>
            </div>

            {isInAppBrowser ? (
              <div className="mt-4 flex flex-col gap-3">
                <div className="flex items-start gap-3 rounded-[16px] bg-white p-3.5 shadow-sm">
                  <ExternalLink size={19} className="mt-0.5 shrink-0 text-[#E02875]" />
                  <p className="text-[13.5px] leading-[1.45] text-[#4E3F4E]">
                    Você abriu o link dentro de outro app (Instagram, WhatsApp etc.). Toque nos{' '}
                    <strong>3 pontinhos (⋯)</strong> e escolha{' '}
                    <strong>{isIOS ? 'Abrir no Safari' : 'Abrir no Chrome'}</strong> para instalar
                    com 1 toque e ativar as notificações.
                  </p>
                </div>
              </div>
            ) : isIOS ? (
              <div className="mt-4 flex flex-col gap-2.5">
                <p className="text-[12.5px] leading-[1.4] text-[#6B5461]">
                  No iPhone, a Apple não permite instalação automática — mas leva só{' '}
                  <strong>2 toques</strong> no Safari:
                </p>

                <div className="flex items-center gap-3 rounded-[16px] bg-white p-3 shadow-sm">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#FFE6F1] text-[#E02875]">
                    <Share size={18} strokeWidth={2.3} />
                  </span>
                  <p className="text-[13.5px] text-[#3B2E3B]">
                    <strong className="text-[#241724]">1.</strong> Toque em{' '}
                    <strong>Compartilhar</strong> na barra inferior do Safari.
                  </p>
                </div>

                <div className="flex items-center gap-3 rounded-[16px] bg-white p-3 shadow-sm">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#FFE6F1] text-[#E02875]">
                    <PlusSquare size={18} strokeWidth={2.3} />
                  </span>
                  <p className="text-[13.5px] text-[#3B2E3B]">
                    <strong className="text-[#241724]">2.</strong> Role e toque em{' '}
                    <strong>Adicionar à Tela de Início</strong>.
                  </p>
                </div>

                <p className="mt-1 text-[11.5px] leading-[1.4] text-[#7C6F7C]">
                  Depois é só abrir o ícone do <strong>DAYBB</strong> pela tela inicial e permitir
                  as notificações.
                </p>
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-2.5">
                <div className="flex items-center gap-3 rounded-[16px] bg-white p-3 shadow-sm">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#FFE6F1] text-[13px] font-extrabold text-[#E02875]">
                    ⋮
                  </span>
                  <p className="text-[13.5px] text-[#3B2E3B]">
                    <strong className="text-[#241724]">1.</strong> Toque no menu{' '}
                    <strong>(⋮)</strong> do Chrome no canto superior.
                  </p>
                </div>
                <div className="flex items-center gap-3 rounded-[16px] bg-white p-3 shadow-sm">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#FFE6F1] text-[#E02875]">
                    <Download size={17} strokeWidth={2.3} />
                  </span>
                  <p className="text-[13.5px] text-[#3B2E3B]">
                    <strong className="text-[#241724]">2.</strong> Toque em{' '}
                    <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.
                  </p>
                </div>
                <p className="mt-1 text-[11.5px] leading-[1.4] text-[#7C6F7C]">
                  Depois abra o ícone do <strong>DAYBB</strong> pela tela inicial para receber
                  lembretes mesmo com o app fechado.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="daybb-cta mt-5 h-[48px] w-full rounded-[15px] text-[15px] font-bold text-white"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
