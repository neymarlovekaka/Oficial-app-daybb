import { useMemo, useState } from 'react';
import { CalendarCheck, Check, Moon, Plus, Sunrise, Trash2 } from 'lucide-react';
import type { UserPreferences } from '../types/daybb';
import { getTodayKey, getWeekdayShort, shiftDateKey } from '../utils/routineStore';
import { getUserAvatarSrc } from '../utils/profileUtils';

interface RestViewProps {
  preferences: UserPreferences;
  onToggleSleepMode: () => void;
  onUpdateSchedule: (bedtime: string, wakeupTime: string) => void;
  onToggleWindDown: (id: string) => void;
  onAddWindDown: (title: string) => void;
  onRemoveWindDown: (id: string) => void;
  onToggleTomorrowPrep: (id: string) => void;
  onAddTomorrowPrep: (text: string) => void;
  onRemoveTomorrowPrep: (id: string) => void;
  onLogSleepRoutineToday: () => void;
  onOpenProfile: () => void;
}

function parsePtTime(str: string): number {
  const [h, m] = str.split('h').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

function ptToInputTime(str: string): string {
  const [h, m] = str.split('h');
  return `${String(parseInt(h, 10) || 0).padStart(2, '0')}:${String(parseInt(m, 10) || 0).padStart(2, '0')}`;
}

function inputTimeToPt(str: string): string {
  if (!str.includes(':')) return str;
  const [h, m] = str.split(':');
  return `${String(parseInt(h, 10) || 0).padStart(2, '0')}h${String(parseInt(m, 10) || 0).padStart(2, '0')}`;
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
  onToggleTomorrowPrep,
  onAddTomorrowPrep,
  onRemoveTomorrowPrep,
  onLogSleepRoutineToday,
  onOpenProfile,
}: RestViewProps) {
  const [listTab, setListTab] = useState<'ritual' | 'amanha'>('ritual');
  const [newItemText, setNewItemText] = useState('');
  const [newPrepText, setNewPrepText] = useState('');

  const todayKey = getTodayKey();
  const tomorrowKey = shiftDateKey(todayKey, 1);
  const tomorrowTasks = useMemo(
    () => (preferences.tasks ?? []).filter((t) => t.date === tomorrowKey),
    [preferences.tasks, tomorrowKey]
  );

  const completedCount = preferences.windDown.filter((w) => w.completed).length;
  const prepItems = preferences.tomorrowPrep ?? [];
  const prepDone = prepItems.filter((p) => p.completed).length;
  const todayLogged = Boolean(preferences.sleepLog?.[todayKey]);

  const bedMin = parsePtTime(preferences.bedtime);
  const wakeMin = parsePtTime(preferences.wakeupTime);
  const sleepMinutes = wakeMin >= bedMin ? wakeMin - bedMin : 24 * 60 - bedMin + wakeMin;

  const last7SleepDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const key = shiftDateKey(todayKey, i - 6);
      const entry = preferences.sleepLog?.[key];
      return {
        dateKey: key,
        day: getWeekdayShort(key),
        entry,
      };
    });
  }, [preferences.sleepLog, todayKey]);

  const loggedDaysCount = last7SleepDays.filter((d) => Boolean(d.entry)).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newItemText.trim();
    if (!trimmed) return;
    onAddWindDown(trimmed);
    setNewItemText('');
  };

  const handleAddPrep = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPrepText.trim();
    if (!trimmed) return;
    onAddTomorrowPrep(trimmed);
    setNewPrepText('');
  };

  return (
    <div className="daybb-stagger flex flex-col gap-3.5 px-4 pb-[calc(126px+env(safe-area-inset-bottom))] pt-5">
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Abrir perfil"
          className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-white p-[2px] shadow-[0_3px_10px_rgba(190,95,138,0.16)] transition-transform active:scale-95"
        >
          <img
            src={getUserAvatarSrc(preferences.avatarUrl)}
            alt={preferences.userName || 'Perfil'}
            className="h-full w-full rounded-full object-cover"
          />
        </button>

        <h1 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#241724]">
          Descanso
        </h1>

        <div className="w-11" aria-hidden="true" />
      </header>

      {/* Card 1: Modo Sono + Horários integrados */}
      <section className="rounded-[24px] bg-[#FEDFE7] p-5 shadow-[0_8px_22px_rgba(208,92,137,0.14)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/assets/ivi/ivi_sleep.png"
              alt="Ivi dormindo"
              className="h-[68px] w-[80px] shrink-0 object-contain"
            />
            <div>
              <h2 className="text-[19px] font-extrabold tracking-[-0.015em] text-[#241724]">
                Modo Sono
              </h2>
              <p className="mt-0.5 text-[12.5px] font-medium text-[#6B5461]">
                {preferences.sleepModeEnabled
                  ? 'Modo escuro ativo'
                  : `Previsão: ${formatDuration(sleepMinutes)}`}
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

        {/* Inline Dormir & Acordar controls */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-1 rounded-[16px] bg-white/65 px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#6B5461]">
              <Moon size={14} className="text-[#D05C89]" />
              Dormir
            </span>
            <input
              type="time"
              aria-label="Definir hora de dormir"
              value={ptToInputTime(preferences.bedtime)}
              onChange={(e) =>
                onUpdateSchedule(inputTimeToPt(e.target.value), preferences.wakeupTime)
              }
              className="w-full bg-transparent text-[16px] font-extrabold text-[#241724] tabular-nums outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 rounded-[16px] bg-white/65 px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#6B5461]">
              <Sunrise size={14} className="text-[#E69324]" />
              Acordar
            </span>
            <input
              type="time"
              aria-label="Definir hora de acordar"
              value={ptToInputTime(preferences.wakeupTime)}
              onChange={(e) =>
                onUpdateSchedule(preferences.bedtime, inputTimeToPt(e.target.value))
              }
              className="w-full bg-transparent text-[16px] font-extrabold text-[#241724] tabular-nums outline-none"
            />
          </label>
        </div>

        <p className="mt-2.5 text-center text-[11.5px] font-bold text-[#8B4C67] tabular-nums">
          Janela de sono: {formatDuration(sleepMinutes)}
        </p>
      </section>

      {/* Card 2: Tabbed Checklist (Ritual | Amanhã) */}
      <section className="daybb-card rounded-[24px] p-4">
        <div className="grid grid-cols-2 rounded-full bg-[#EEEAEF] p-1">
          <button
            type="button"
            onClick={() => setListTab('ritual')}
            className={`h-[34px] rounded-full text-[13px] font-bold transition-all ${
              listTab === 'ritual'
                ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.28)]'
                : 'text-[#4D3F4D]'
            }`}
          >
            Ritual ({completedCount}/{preferences.windDown.length})
          </button>
          <button
            type="button"
            onClick={() => setListTab('amanha')}
            className={`h-[34px] rounded-full text-[13px] font-bold transition-all ${
              listTab === 'amanha'
                ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.28)]'
                : 'text-[#4D3F4D]'
            }`}
          >
            Amanhã ({prepDone}/{prepItems.length})
          </button>
        </div>

        {listTab === 'ritual' ? (
          <div key="ritual-tab" className="daybb-soft-switch mt-3.5">
            <div className="flex flex-col gap-2">
              {preferences.windDown.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center gap-2 rounded-[15px] p-2.5 transition-all ${
                    item.completed ? 'bg-[#FFF4F8]' : 'bg-[#F5F1F4]'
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
                        className={`text-[14px] font-bold ${
                          item.completed ? 'text-[#8C5B71] line-through' : 'text-[#241724]'
                        }`}
                      >
                        {item.title}
                      </p>
                      {item.subtitle && (
                        <p className="text-[11.5px] text-[#7C6F7C]">{item.subtitle}</p>
                      )}
                    </div>
                  </button>

                  {preferences.windDown.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveWindDown(item.id)}
                      aria-label={`Remover ${item.title}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#B8A6B0] hover:bg-white hover:text-[#D05C89]"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAdd} className="mt-3 flex gap-2">
              <input
                type="text"
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                placeholder="Novo passo do ritual..."
                className="h-[40px] flex-1 rounded-[14px] border border-[#F0DCE6] bg-[#FFF8FB] px-3.5 text-[13.5px] text-[#241724] outline-none focus:border-[#D05C89]"
              />
              <button
                type="submit"
                aria-label="Adicionar passo"
                className="daybb-cta flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[14px] text-white"
              >
                <Plus size={18} strokeWidth={2.5} />
              </button>
            </form>

            <button
              type="button"
              onClick={onLogSleepRoutineToday}
              className={`mt-3 flex h-[42px] w-full items-center justify-center gap-2 rounded-[14px] text-[13px] font-bold transition-all active:scale-[0.985] ${
                todayLogged
                  ? 'bg-[#E9F6EE] text-[#2C7F54]'
                  : 'border-[1.5px] border-[#F0C2D5] bg-[#FFF4F8] text-[#C85382]'
              }`}
            >
              <CalendarCheck size={16} />
              <span>{todayLogged ? 'Rotina registrada hoje!' : 'Registrar rotina hoje'}</span>
            </button>
          </div>
        ) : (
          <div key="amanha-tab" className="daybb-soft-switch mt-3.5">
            {tomorrowTasks.length > 0 && (
              <p className="mb-2.5 rounded-[12px] bg-[#FFF4F8] px-3 py-2 text-[12px] font-medium text-[#7C6F7C]">
                <strong className="text-[#C85382]">{tomorrowTasks.length}</strong>{' '}
                {tomorrowTasks.length === 1 ? 'tarefa já planejada' : 'tarefas já planejadas'}{' '}
                para amanhã.
              </p>
            )}

            <div className="flex flex-col gap-2">
              {prepItems.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center gap-2 rounded-[15px] p-2.5 ${
                    item.completed ? 'bg-[#FFF4F8]' : 'bg-[#F5F1F4]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleTomorrowPrep(item.id)}
                    className="flex flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                        item.completed
                          ? 'bg-[#D05C89] text-white'
                          : 'border-2 border-[#D7C6CF] bg-white'
                      }`}
                    >
                      {item.completed && <Check size={12} strokeWidth={3} />}
                    </span>
                    <span
                      className={`text-[13.5px] font-semibold ${
                        item.completed ? 'text-[#8C5B71] line-through' : 'text-[#241724]'
                      }`}
                    >
                      {item.text}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveTomorrowPrep(item.id)}
                    aria-label={`Remover ${item.text}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#B8A6B0] hover:bg-white hover:text-[#D05C89]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddPrep} className="mt-3 flex gap-2">
              <input
                type="text"
                value={newPrepText}
                onChange={(e) => setNewPrepText(e.target.value)}
                placeholder="Ex.: Separar roupa ou mochila..."
                className="h-[40px] flex-1 rounded-[14px] border border-[#F0DCE6] bg-[#FFF8FB] px-3.5 text-[13.5px] text-[#241724] outline-none focus:border-[#D05C89]"
              />
              <button
                type="submit"
                aria-label="Adicionar preparação"
                className="daybb-cta flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[14px] text-white"
              >
                <Plus size={18} strokeWidth={2.5} />
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Card 3: Slim 7-day Sleep Strip */}
      <section className="daybb-card rounded-[24px] px-4 py-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[15.5px] font-extrabold text-[#241724]">Últimos 7 dias</h2>
          <span className="text-[12px] font-bold text-[#C85382] tabular-nums">
            {loggedDaysCount}/7 noites
          </span>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-1.5 text-center">
          {last7SleepDays.map((d) => {
            const pct =
              d.entry && d.entry.windDownTotal > 0
                ? Math.round((d.entry.windDownDone / d.entry.windDownTotal) * 100)
                : 0;
            return (
              <div key={d.dateKey} className="flex flex-col items-center gap-1">
                <span className="text-[10.5px] font-semibold text-[#7C6F7C]">{d.day}</span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-[11px] text-[10.5px] font-extrabold tabular-nums ${
                    d.entry ? 'bg-[#FEDFE7] text-[#B84572]' : 'bg-[#F5F1F4] text-[#B3A4AE]'
                  }`}
                >
                  {d.entry ? `${pct}%` : '—'}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
