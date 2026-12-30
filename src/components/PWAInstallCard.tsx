import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallCard() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <div className="flex items-center gap-3 rounded-[18px] bg-[#E8F8EE] px-4 py-3 text-[13px] font-semibold text-[#237E4E]">
        <Smartphone size={18} className="shrink-0" />
        <span>DAYBB instalado no aparelho e pronto para avisos!</span>
      </div>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="flex w-full items-center justify-between gap-3 rounded-[18px] bg-[#FEDFE7] p-4 text-left shadow-[0_4px_14px_rgba(208,92,137,0.12)] transition-transform active:scale-[0.99]"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-white text-[#D05C89] shadow-sm">
            {isIOS ? <Share size={18} /> : <Download size={18} />}
          </span>
          <div>
            <p className="text-[14.5px] font-extrabold text-[#241724]">
              Instalar DAYBB no celular
            </p>
            <p className="text-[12px] text-[#6B5461]">
              {isInstallable
                ? 'Toque para adicionar à tela inicial'
                : 'Receba avisos mesmo com o app fechado'}
            </p>
          </div>
        </div>
      </button>

      {showGuide && (
        <div
          className="daybb-backdrop-in fixed inset-0 z-[70] flex items-end justify-center bg-[#2B1726]/40 backdrop-blur-sm sm:items-center"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="daybb-pop w-full max-w-[400px] rounded-t-[28px] bg-[#FFF8FC] px-6 pb-8 pt-5 shadow-[0_-12px_40px_rgba(36,23,36,0.2)] sm:rounded-[28px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-extrabold text-[#241724]">
                {isIOS ? 'Instalar no iPhone / iPad' : 'Instalar no celular'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fechar guia"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#5A4858] shadow-sm"
              >
                <X size={16} />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 flex flex-col gap-2.5 text-[14px] leading-[1.45] text-[#4E3F4E]">
                <li>
                  <strong className="text-[#241724]">1.</strong> Abra o DAYBB no{' '}
                  <strong>Safari</strong>.
                </li>
                <li>
                  <strong className="text-[#241724]">2.</strong> Toque no botão{' '}
                  <strong>Compartilhar</strong> na barra inferior.
                </li>
                <li>
                  <strong className="text-[#241724]">3.</strong> Role para baixo e toque em{' '}
                  <strong>Adicionar à Tela de Início</strong>.
                </li>
                <li>
                  <strong className="text-[#241724]">4.</strong> Abra o ícone da Ivi pela tela
                  inicial e permita as notificações.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 flex flex-col gap-2.5 text-[14px] leading-[1.45] text-[#4E3F4E]">
                <li>
                  <strong className="text-[#241724]">1.</strong> Abra o menu{' '}
                  <strong>(⋮)</strong> do Chrome ou navegador no celular.
                </li>
                <li>
                  <strong className="text-[#241724]">2.</strong> Toque em{' '}
                  <strong>Instalar app</strong> ou{' '}
                  <strong>Adicionar à tela inicial</strong>.
                </li>
                <li>
                  <strong className="text-[#241724]">3.</strong> Abra o ícone do DAYBB e permita as
                  notificações para receber avisos com o app fechado.
                </li>
              </ol>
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
