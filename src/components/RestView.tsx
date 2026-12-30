import { useState } from 'react';
import { Check, Moon, Plus, Sunrise, Trash2 } from 'lucide-react';
import type { UserPreferences } from '../types/daybb';

interface RestViewProps {
  preferences: UserPreferences;
  onToggleSleepMode: () => void;
  onUpdateSchedule: (bedtime: string, wakeupTime: string) => void;
  onToggleWindDown: (id: string) => void;
  onAddWindDown: (title: string) => void;
  onRemoveWindDown: (id: string) => void;
  onOpenProfile: () => void;
}

const BEDTIME_OPTIONS = ['21h30', '22h00', '22h30', '23h00', '23h30'];
const WAKEUP_OPTIONS = ['06h00', '06h30', '07h00', '07h30', '08h00'];

function parsePtTime(str: string): number {
  const [h, m] = str.split('h').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function RestView({
  preferences,
  onToggleSleepMode,
  onUpdateSchedule,
  onToggleWindDown,
  onAddWindDown,
  onRemoveWindDown,
  onOpenProfile,
}: RestViewProps) {
  const [newItemText, setNewItemText] = useState('');
  const completedCount = preferences.windDown.filter((w) => w.completed).length;

  const bedMin = parsePtTime(preferences.bedtime);
  const wakeMin = parsePtTime(preferences.wakeupTime);
  const sleepMinutes = wakeMin >= bedMin ? wakeMin - bedMin : 24 * 60 - bedMin + wakeMin;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newItemText.trim();
    if (!trimmed) return;
    onAddWindDown(trimmed);
    setNewItemText('');
  };

  return (
    <div className="daybb-stagger flex flex-col gap-4 px-4 pb-[110px] pt-5">
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Abrir perfil"
          className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-white p-[2px] shadow-[0_3px_10px_rgba(190,95,138,0.16)] transition-transform active:scale-95"
        >
          <img
            src="/assets/ivi/ivi_avatar_clean.png"
            alt="Ivi"
            className="h-full w-full rounded-full object-cover"
          />
        </button>

        <h1 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#241724]">
          Descanso
        </h1>

        <div className="w-11" aria-hidden="true" />
      </header>

      {/* Hero Sleep Card */}
      <section className="rounded-[24px] bg-[#FEDFE7] p-5 shadow-[0_8px_22px_rgba(208,92,137,0.14)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/assets/ivi/ivi_sleep.png"
              alt="Ivi dormindo"
              className="h-[72px] w-[86px] shrink-0 object-contain"
            />
            <div>
              <h2 className="text-[19px] font-extrabold tracking-[-0.015em] text-[#241724]">
                Modo Sono
              </h2>
              <p className="mt-0.5 text-[13.5px] font-medium text-[#6B5461]">
                {preferences.sleepModeEnabled
                  ? `Ativo às ${preferences.bedtime}`
                  : 'Desativado hoje'}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={preferences.sleepModeEnabled}
            aria-label="Ativar modo sono"
            onClick={onToggleSleepMode}
            className={`relative flex h-[32px] w-[54px] shrink-0 items-center rounded-full p-1 transition-colors duration-200 ${
              preferences.sleepModeEnabled ? 'bg-[#D34F80]' : 'bg-[#D9C7D0]'
            }`}
          >
            <span
              className={`h-[24px] w-[24px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
                preferences.sleepModeEnabled ? 'translate-x-[22px]' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-[14px] bg-white/55 px-3.5 py-2.5 text-[13px] text-[#5B3D4C]">
          <span>Previsão de sono</span>
          <strong className="font-extrabold text-[#B84572] tabular-nums">
            {formatDuration(sleepMinutes)}
          </strong>
        </div>
      </section>

      {/* Schedule Selector */}
      <section className="daybb-card rounded-[24px] p-5">
        <h2 className="text-[17px] font-extrabold text-[#241724]">Sua janela de descanso</h2>

        <div className="mt-4">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#6E5F6E]">
            <Moon size={16} className="text-[#D05C89]" />
            <span>Hora de dormir</span>
          </div>
          <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1 daybb-no-scrollbar">
            {BEDTIME_OPTIONS.map((time) => {
              const active = preferences.bedtime === time;
              return (
                <button
                  key={time}
                  type="button"
                  onClick={() => onUpdateSchedule(time, preferences.wakeupTime)}
                  className={`shrink-0 rounded-[14px] px-3.5 py-2 text-[13.5px] font-bold tabular-nums transition-all ${
                    active
                      ? 'bg-[#D05C89] text-white shadow-[0_4px_12px_rgba(208,92,137,0.28)]'
                      : 'bg-[#F8F3F6] text-[#4D3F4D] hover:bg-[#F3E9EF]'
                  }`}
                >
                  {time}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 border-t border-[#F0E9EE] pt-4">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#6E5F6E]">
            <Sunrise size={16} className="text-[#E69324]" />
            <span>Hora de acordar</span>
          </div>
          <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1 daybb-no-scrollbar">
            {WAKEUP_OPTIONS.map((time) => {
              const active = preferences.wakeupTime === time;
              return (
                <button
                  key={time}
                  type="button"
                  onClick={() => onUpdateSchedule(preferences.bedtime, time)}
                  className={`shrink-0 rounded-[14px] px-3.5 py-2 text-[13.5px] font-bold tabular-nums transition-all ${
                    active
                      ? 'bg-[#D05C89] text-white shadow-[0_4px_12px_rgba(208,92,137,0.28)]'
                      : 'bg-[#F8F3F6] text-[#4D3F4D] hover:bg-[#F3E9EF]'
                  }`}
                >
                  {time}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Wind-down checklist */}
      <section className="daybb-card rounded-[24px] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-extrabold text-[#241724]">Ritual antes de dormir</h2>
          <span className="text-[12.5px] font-bold text-[#C85382] tabular-nums">
            {completedCount}/{preferences.windDown.length}
          </span>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          {preferences.windDown.map((item) => (
            <div
              key={item.id}
              className={`flex w-full items-center gap-2 rounded-[16px] p-3 transition-all ${
                item.completed ? 'bg-[#FFF3F8]' : 'bg-[#F9F6F8]'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleWindDown(item.id)}
                className="flex flex-1 items-center gap-3 text-left"
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                    item.completed
                      ? 'bg-[#D05C89] text-white'
                      : 'border-2 border-[#D7C6CF] bg-white'
                  }`}
                >
                  {item.completed && <Check size={13} strokeWidth={3} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-[14.5px] font-bold ${
                      item.completed ? 'text-[#8C5B71] line-through' : 'text-[#241724]'
                    }`}
                  >
                    {item.title}
                  </p>
                  <p className="text-[12px] text-[#7C6F7C]">{item.subtitle}</p>
                </div>
              </button>

              {preferences.windDown.length > 1 && (
                <button
                  type="button"
                  onClick={() => onRemoveWindDown(item.id)}
                  aria-label={`Remover ${item.title}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#B8A6B0] hover:bg-white hover:text-[#D05C89]"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleAdd} className="mt-4 flex gap-2">
          <input
            type="text"
            value={newItemText}
            onChange={(e) => setNewItemText(e.target.value)}
            placeholder="Adicionar passo ao ritual..."
            className="h-[42px] flex-1 rounded-[14px] border border-[#F0DCE6] bg-[#FFFBFD] px-3.5 text-[13.5px] text-[#241724] outline-none focus:border-[#D05C89]"
          />
          <button
            type="submit"
            aria-label="Adicionar passo"
            className="daybb-cta flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[14px] text-white"
          >
            <Plus size={19} strokeWidth={2.5} />
          </button>
        </form>
      </section>
    </div>
  );
}
