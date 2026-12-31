import { BarChart3, Calendar, Home, Moon } from 'lucide-react';
import type { AppTab } from '../types/daybb';

interface BottomNavProps {
  activeTab: AppTab;
  onSelect: (tab: AppTab) => void;
}

const TAB_INDEX: Record<AppTab, number> = {
  inicio: 0,
  historico: 1,
  ivi: 2,
  descanso: 3,
  progresso: 4,
};

export function BottomNav({ activeTab, onSelect }: BottomNavProps) {
  const isHome = activeTab === 'inicio';
  const isHistory = activeTab === 'historico';
  const isIvi = activeTab === 'ivi';
  const isRest = activeTab === 'descanso';
  const isProgress = activeTab === 'progresso';
  const activeIdx = TAB_INDEX[activeTab];

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 px-4 pb-[max(12px,env(safe-area-inset-bottom))]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 -top-6 bg-gradient-to-t from-[#FCEFF8]/95 via-[#FCEFF8]/60 to-transparent"
      />
      <nav
        aria-label="Navegação principal"
        className="daybb-nav-glass pointer-events-auto relative grid h-[68px] grid-cols-5 items-center rounded-[28px] px-2"
      >
        {/* Sliding animated pill & dot indicator */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 inset-y-[7px]"
        >
          <div
            className="h-full w-1/5 transition-transform duration-[420ms] ease-[cubic-bezier(0.34,1.42,0.64,1)]"
            style={{ transform: `translateX(${activeIdx * 100}%)` }}
          >
            <div
              className={`relative mx-auto flex h-full w-[92%] flex-col items-center justify-end rounded-[21px] transition-all duration-300 ${
                isIvi
                  ? 'scale-75 bg-[#FEE0EE]/55 opacity-0'
                  : 'scale-100 bg-gradient-to-b from-[#FFFFFF]/95 to-[#FDE4EF]/95 shadow-[0_6px_16px_rgba(208,92,137,0.18),inset_0_1px_0_rgba(255,255,255,0.9)] ring-1 ring-[#F4C4D8]/80 opacity-100'
              }`}
            >
              <span className="mb-[3px] h-[3px] w-4 rounded-full bg-[#D84F82]/85 transition-all duration-300" />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelect('inicio')}
          className="relative z-10 flex h-full flex-col items-center justify-center gap-0.5 py-1.5 transition-transform duration-200 active:scale-90"
          aria-current={isHome ? 'page' : undefined}
        >
          <span
            key={isHome ? 'home-on' : 'home-off'}
            className={`transition-transform duration-300 ${isHome ? 'daybb-nav-icon-pop' : ''}`}
          >
            <Home
              size={21}
              strokeWidth={isHome ? 2.4 : 1.9}
              fill={isHome ? '#D84F82' : 'none'}
              className={`transition-colors duration-300 ${isHome ? 'text-[#D84F82]' : 'text-[#736E79]'}`}
            />
          </span>
          <span
            className={`whitespace-nowrap text-[10.5px] font-semibold leading-tight tracking-tight transition-colors duration-300 ${
              isHome ? 'text-[#D84F82]' : 'text-[#66616C]'
            }`}
          >
            Meu Dia
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelect('historico')}
          className="relative z-10 flex h-full flex-col items-center justify-center gap-0.5 py-1.5 transition-transform duration-200 active:scale-90"
          aria-current={isHistory ? 'page' : undefined}
        >
          <span
            key={isHistory ? 'hist-on' : 'hist-off'}
            className={`relative transition-transform duration-300 ${isHistory ? 'daybb-nav-icon-pop' : ''}`}
          >
            <Calendar
              size={20}
              strokeWidth={isHistory ? 2.4 : 1.9}
              className={`transition-colors duration-300 ${isHistory ? 'text-[#D84F82]' : 'text-[#736E79]'}`}
            />
          </span>
          <span
            className={`whitespace-nowrap text-[10.5px] font-semibold leading-tight tracking-tight transition-colors duration-300 ${
              isHistory ? 'text-[#D84F82]' : 'text-[#66616C]'
            }`}
          >
            Evolução
          </span>
        </button>

        {/* Centered elevated Ivi avatar */}
        <div className="relative z-10 flex flex-col items-center justify-end">
          <button
            type="button"
            onClick={() => onSelect('ivi')}
            aria-label="Falar com a Ivi"
            aria-current={isIvi ? 'page' : undefined}
            className="group relative -mt-8 flex flex-col items-center transition-transform duration-200 active:scale-90"
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-0 h-[64px] w-[64px] rounded-full bg-[#F290B7]/35 blur-md transition-all duration-300 ${
                isIvi ? 'scale-115 opacity-100' : 'scale-75 opacity-0'
              }`}
            />
            <span
              key={isIvi ? 'ivi-active' : 'ivi-idle'}
              className={`${isIvi ? 'daybb-ivi-hop' : ''} relative flex h-[64px] w-[64px] items-center justify-center overflow-hidden rounded-full bg-white p-[2.5px] shadow-[0_6px_18px_rgba(208,92,137,0.28)] transition-all duration-300 ${
                isIvi
                  ? 'ring-[3px] ring-[#D84F82]/75'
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
              className={`mt-0.5 text-[10.5px] font-semibold leading-tight tracking-tight transition-colors duration-300 ${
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
          className="relative z-10 flex h-full flex-col items-center justify-center gap-0.5 py-1.5 transition-transform duration-200 active:scale-90"
          aria-current={isRest ? 'page' : undefined}
        >
          <span
            key={isRest ? 'rest-on' : 'rest-off'}
            className={`relative transition-transform duration-300 ${isRest ? 'daybb-nav-icon-pop' : ''}`}
          >
            <Moon
              size={20}
              strokeWidth={isRest ? 2.4 : 1.9}
              fill={isRest ? '#D84F82' : '#736E79'}
              className={`transition-colors duration-300 ${isRest ? 'text-[#D84F82]' : 'text-[#736E79]'}`}
            />
            <span
              aria-hidden="true"
              className={`absolute -right-2 -top-1 text-[8px] font-extrabold leading-none transition-colors duration-300 ${
                isRest ? 'text-[#D84F82]' : 'text-[#736E79]'
              }`}
            >
              z<sup className="text-[6px]">z</sup>
            </span>
          </span>
          <span
            className={`text-[10.5px] font-semibold leading-tight tracking-tight transition-colors duration-300 ${
              isRest ? 'text-[#D84F82]' : 'text-[#66616C]'
            }`}
          >
            Descanso
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelect('progresso')}
          className="relative z-10 flex h-full flex-col items-center justify-center gap-0.5 py-1.5 transition-transform duration-200 active:scale-90"
          aria-current={isProgress ? 'page' : undefined}
        >
          <span
            key={isProgress ? 'prog-on' : 'prog-off'}
            className={`transition-transform duration-300 ${isProgress ? 'daybb-nav-icon-pop' : ''}`}
          >
            <BarChart3
              size={21}
              strokeWidth={isProgress ? 2.4 : 2}
              className={`transition-colors duration-300 ${isProgress ? 'text-[#D84F82]' : 'text-[#736E79]'}`}
            />
          </span>
          <span
            className={`text-[10.5px] font-semibold leading-tight tracking-tight transition-colors duration-300 ${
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
