import { BarChart3, Calendar, Home, Moon } from 'lucide-react';
import type { AppTab } from '../types/daybb';

interface BottomNavProps {
  activeTab: AppTab;
  onSelect: (tab: AppTab) => void;
}

export function BottomNav({ activeTab, onSelect }: BottomNavProps) {
  const isHome = activeTab === 'inicio';
  const isHistory = activeTab === 'historico';
  const isIvi = activeTab === 'ivi';
  const isRest = activeTab === 'descanso';
  const isProgress = activeTab === 'progresso';

  return (
    <div className="pointer-events-none fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 px-4 pb-[max(12px,env(safe-area-inset-bottom))]">
      <nav
        aria-label="Navegação principal"
        className="daybb-nav-glass pointer-events-auto relative grid h-[68px] grid-cols-5 items-center rounded-[28px] px-2"
      >
        <button
          type="button"
          onClick={() => onSelect('inicio')}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 transition-transform active:scale-95"
          aria-current={isHome ? 'page' : undefined}
        >
          <Home
            size={22}
            strokeWidth={isHome ? 2.4 : 1.9}
            fill={isHome ? '#D84F82' : 'none'}
            className={isHome ? 'text-[#D84F82]' : 'text-[#736E79]'}
          />
          <span
            className={`text-[11px] font-semibold leading-tight tracking-tight ${
              isHome ? 'text-[#D84F82]' : 'text-[#66616C]'
            }`}
          >
            Início
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelect('historico')}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 transition-transform active:scale-95"
          aria-current={isHistory ? 'page' : undefined}
        >
          <div className="relative">
            <Calendar
              size={21}
              strokeWidth={isHistory ? 2.4 : 1.9}
              className={isHistory ? 'text-[#D84F82]' : 'text-[#736E79]'}
            />
          </div>
          <span
            className={`text-[11px] font-semibold leading-tight tracking-tight ${
              isHistory ? 'text-[#D84F82]' : 'text-[#66616C]'
            }`}
          >
            Histórico
          </span>
        </button>

        {/* Centered elevated Ivi avatar */}
        <div className="flex flex-col items-center justify-end">
          <button
            type="button"
            onClick={() => onSelect('ivi')}
            aria-label="Falar com a Ivi"
            aria-current={isIvi ? 'page' : undefined}
            className="group relative -mt-8 flex flex-col items-center transition-transform active:scale-95"
          >
            <span
              key={isIvi ? 'ivi-active' : 'ivi-idle'}
              className={`${isIvi ? 'daybb-ivi-hop' : ''} flex h-[64px] w-[64px] items-center justify-center overflow-hidden rounded-full bg-white p-[2.5px] shadow-[0_6px_18px_rgba(208,92,137,0.28)] transition-all duration-300 ${
                isIvi
                  ? 'ring-[3px] ring-[#D84F82]/60'
                  : 'ring-[2px] ring-white/90 group-hover:ring-[#F3B2CC]'
              }`}
            >
              <img
                src="/assets/ivi/ivi_avatar_clean.png"
                alt="Ivi"
                className="h-full w-full rounded-full object-cover"
              />
            </span>
            <span
              className={`mt-0.5 text-[11px] font-semibold leading-tight tracking-tight ${
                isIvi ? 'text-[#D84F82]' : 'text-[#5A5461]'
              }`}
            >
              Ivi
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onSelect('descanso')}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 transition-transform active:scale-95"
          aria-current={isRest ? 'page' : undefined}
        >
          <div className="relative">
            <Moon
              size={21}
              strokeWidth={isRest ? 2.4 : 1.9}
              fill={isRest ? '#D84F82' : '#736E79'}
              className={isRest ? 'text-[#D84F82]' : 'text-[#736E79]'}
            />
            <span
              aria-hidden="true"
              className={`absolute -right-2 -top-1 text-[8px] font-extrabold leading-none ${
                isRest ? 'text-[#D84F82]' : 'text-[#736E79]'
              }`}
            >
              z<sup className="text-[6px]">z</sup>
            </span>
          </div>
          <span
            className={`text-[11px] font-semibold leading-tight tracking-tight ${
              isRest ? 'text-[#D84F82]' : 'text-[#66616C]'
            }`}
          >
            Descanso
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelect('progresso')}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 transition-transform active:scale-95"
          aria-current={isProgress ? 'page' : undefined}
        >
          <BarChart3
            size={22}
            strokeWidth={isProgress ? 2.4 : 2}
            className={isProgress ? 'text-[#D84F82]' : 'text-[#736E79]'}
          />
          <span
            className={`text-[11px] font-semibold leading-tight tracking-tight ${
              isProgress ? 'text-[#D84F82]' : 'text-[#66616C]'
            }`}
          >
            Progresso
          </span>
        </button>
      </nav>
    </div>
  );
}
