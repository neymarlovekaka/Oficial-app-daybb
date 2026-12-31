import { useEffect, useMemo, useState } from 'react';
import { Send, Timer, Wind } from 'lucide-react';
import { MOOD_RESPONSES } from '../data/daybbData';
import type { MoodId, UserPreferences } from '../types/daybb';
import {
  getGlobalStreak,
  getIviContextualMessage,
  getPriorityMeta,
  getTodayKey,
  getWeekdayShort,
  shiftDateKey,
} from '../utils/routineStore';
import { DaybbIcon } from './DaybbIcon';
import { getUserAvatarSrc } from '../utils/profileUtils';

interface IviViewProps {
  preferences: UserPreferences;
  onSelectMood: (mood: MoodId) => void;
  onAddGratitudeNote: (text: string) => void;
  onStartFocus: (initialLabel?: string, initialTaskId?: string) => void;
  onToggleTask: (id: string) => void;
  onOpenProfile: () => void;
  onReplayOnboarding: () => void;
}

const MOOD_LIST: MoodId[] = ['bem', 'focada', 'cansada', 'ansiosa'];

const EXTRA_MESSAGES = [
  'Pequenas pausas valem mais do que grandes cobranças.',
  'Um passinho leve hoje já faz diferença amanhã.',
  'Sem culpa nos dias corridos — recomeçar também é força.',
];

type IviSubTab = 'prioridades' | 'notas' | 'humor';

export function IviView({
  preferences,
  onSelectMood,
  onAddGratitudeNote,
  onStartFocus,
  onToggleTask,
  onOpenProfile,
  onReplayOnboarding,
}: IviViewProps) {
  const activeMood = MOOD_RESPONSES[preferences.mood];
  const [subTab, setSubTab] = useState<IviSubTab>('prioridades');
  const [tipIndex, setTipIndex] = useState<number | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [breathingActive, setBreathingActive] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'Inspire' | 'Segure' | 'Expire'>('Inspire');
  const [breathCount, setBreathCount] = useState(4);

  const todayKey = getTodayKey();
  const streak = useMemo(() => getGlobalStreak(preferences, todayKey), [preferences, todayKey]);
  const contextual = useMemo(() => getIviContextualMessage(preferences), [preferences]);

  const suggestedPriorities = useMemo(() => {
    return (preferences.tasks ?? [])
      .filter((t) => t.date === todayKey && !t.completed)
      .sort((a, b) => {
        const wa = getPriorityMeta(a.priority).weight;
        const wb = getPriorityMeta(b.priority).weight;
        if (wa !== wb) return wa - wb;
        return (a.time ?? '99:99').localeCompare(b.time ?? '99:99');
      })
      .slice(0, 3);
  }, [preferences.tasks, todayKey]);

  const last7Moods = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const key = shiftDateKey(todayKey, i - 6);
      const found = (preferences.moodHistory ?? []).find((m) => m.date === key);
      return {
        dateKey: key,
        day: getWeekdayShort(key),
        mood: found?.mood ?? (key === todayKey && preferences.moodHistory?.length ? preferences.mood : undefined),
      };
    });
  }, [preferences.moodHistory, preferences.mood, todayKey]);

  useEffect(() => {
    if (!breathingActive) return;
    let phaseIdx = 0;
    const phases: ('Inspire' | 'Segure' | 'Expire')[] = ['Inspire', 'Segure', 'Expire'];
    let tick = 4;

    setBreathPhase('Inspire');
    setBreathCount(4);

    const timer = window.setInterval(() => {
      tick -= 1;
      if (tick <= 0) {
        phaseIdx = (phaseIdx + 1) % 3;
        tick = 4;
        setBreathPhase(phases[phaseIdx]);
      }
      setBreathCount(tick);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [breathingActive]);

  const bubbleMessage = tipIndex === null ? contextual.headline : EXTRA_MESSAGES[tipIndex];

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) return;
    onAddGratitudeNote(trimmed);
    setNoteInput('');
  };

  const notes = preferences.gratitudeNotes ?? [];

  return (
    <div className="daybb-stagger flex flex-col gap-3.5 px-4 pb-[calc(126px+env(safe-area-inset-bottom))] pt-5">
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Abrir perfil"
          className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-white p-[2px] shadow-[0_3px_10px_rgba(190,95,138,0.16)] transition-transform active:scale-95"
        >
          <img
            src={getUserAvatarSrc(preferences.avatarUrl)}
            alt={preferences.userName || 'Perfil'}
            className="h-full w-full rounded-full object-cover"
          />
        </button>

        <h1 className="text-[19px] font-extrabold tracking-[-0.02em] text-[#241724]">
          Sua Ivi
        </h1>

        <button
          type="button"
          onClick={onReplayOnboarding}
          className="rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-[#C85382] shadow-[0_3px_12px_rgba(190,95,138,0.1)] active:scale-95"
        >
          Guia
        </button>
      </header>

      {/* Main Ivi Speech & Mood Card */}
      <section className="daybb-card flex flex-col items-center rounded-[26px] px-5 pb-4 pt-5 text-center">
        <div className="relative mb-1 rounded-[18px] bg-[#FFF4F8] px-4 py-2.5 shadow-[0_4px_14px_rgba(208,92,137,0.08)]">
          <p className="text-[14px] font-bold leading-[1.38] text-[#241724]">
            {bubbleMessage}
          </p>
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px] bg-[#FFF4F8]"
          />
        </div>

        <button
          type="button"
          onClick={() =>
            setTipIndex((prev) =>
              prev === null ? 0 : (prev + 1) % EXTRA_MESSAGES.length
            )
          }
          aria-label="Ouvir outro incentivo da Ivi"
          className="mt-1 transition-transform active:scale-95"
        >
          <img
            key={`${preferences.mood}-${tipIndex ?? 'm'}`}
            src={activeMood.image}
            alt={`Ivi sentindo-se ${activeMood.label}`}
            className="daybb-enter daybb-float h-[156px] w-auto object-contain"
          />
        </button>

        {streak > 0 && (
          <div className="mb-2 inline-flex items-center gap-1 rounded-full bg-[#FFF5E8] px-2.5 py-0.5 text-[11px] font-bold text-[#C86F1A]">
            <DaybbIcon name="flame" size={13} />
            <span>{streak} {streak === 1 ? 'dia seguido' : 'dias seguidos'}</span>
          </div>
        )}

        {/* Mood Selector */}
        <div className="mt-1 grid w-full grid-cols-4 gap-2">
          {MOOD_LIST.map((moodId) => {
            const m = MOOD_RESPONSES[moodId];
            const active = preferences.mood === moodId;
            return (
              <button
                key={moodId}
                type="button"
                onClick={() => {
                  setTipIndex(null);
                  onSelectMood(moodId);
                }}
                className={`flex flex-col items-center gap-1 rounded-[15px] py-2 transition-all active:scale-95 ${
                  active
                    ? 'border-[1.5px] border-[#D05C89] bg-[#FFF0F6]'
                    : 'bg-[#F8F4F7] hover:bg-[#F3ECF1]'
                }`}
              >
                <DaybbIcon emoji={m.emoji} size={22} />
                <span
                  className={`text-[11px] font-bold ${
                    active ? 'text-[#C85382]' : 'text-[#5C4E5C]'
                  }`}
                >
                  {m.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Actions: Foco & Respirar */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() =>
            onStartFocus(suggestedPriorities[0]?.title, suggestedPriorities[0]?.id)
          }
          className="daybb-card flex items-center gap-3 rounded-[20px] p-3.5 text-left transition-transform active:scale-[0.98]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#FDE8F1] text-[#D05C89]">
            <Timer size={20} strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <p className="text-[14.5px] font-extrabold text-[#241724]">Foco</p>
            <p className="text-[11.5px] text-[#7C6F7C]">Iniciar timer</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setBreathingActive((v) => !v)}
          className={`flex items-center gap-3 rounded-[20px] p-3.5 text-left transition-all active:scale-[0.98] ${
            breathingActive
              ? 'border-[1.5px] border-[#D05C89] bg-[#FEDFE7]'
              : 'daybb-card'
          }`}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#E3F7EB] text-[#2EAE6D]">
            <Wind size={20} strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <p className="text-[14.5px] font-extrabold text-[#241724]">
              {breathingActive ? 'Parar' : 'Respirar'}
            </p>
            <p className="text-[11.5px] text-[#7C6F7C]">Ciclo 4-4-4</p>
          </div>
        </button>
      </div>

      {/* Interactive Breathing Guide */}
      {breathingActive && (
        <section className="daybb-card daybb-pop flex flex-col items-center rounded-[24px] p-5 text-center">
          <div
            className="flex h-[112px] w-[112px] flex-col items-center justify-center rounded-full bg-gradient-to-br from-[#FDE2EE] to-[#F6BFD6] transition-transform duration-[1000ms]"
            style={{
              transform:
                breathPhase === 'Inspire'
                  ? 'scale(1.12)'
                  : breathPhase === 'Expire'
                  ? 'scale(0.88)'
                  : 'scale(1.04)',
            }}
          >
            <span className="text-[28px] font-extrabold text-[#C85382] tabular-nums leading-none">
              {breathCount}
            </span>
            <span className="mt-1 text-[12px] font-bold text-[#6E3650]">{breathPhase}</span>
          </div>
        </section>
      )}

      {/* Compact Tabbed Panel: Prioridades | Notas | Humor */}
      <section className="daybb-card rounded-[24px] p-4">
        <div className="grid grid-cols-3 rounded-full bg-[#F3EDF1] p-1">
          {(
            [
              { id: 'prioridades', label: 'Agora' },
              { id: 'notas', label: 'Notas' },
              { id: 'humor', label: 'Humor' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`h-[32px] rounded-full text-[12.5px] font-bold transition-all ${
                subTab === t.id
                  ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.28)]'
                  : 'text-[#5C4E5C]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {subTab === 'prioridades' && (
          <div key="ivi-prio" className="daybb-soft-switch mt-3.5">
            {suggestedPriorities.length > 0 ? (
              <div className="flex flex-col gap-2">
                {suggestedPriorities.map((task) => {
                  const pMeta = getPriorityMeta(task.priority);
                  return (
                    <div
                      key={task.id}
                      className="flex items-center gap-2.5 rounded-[14px] bg-[#FFF8FB] px-3 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        aria-label={`Concluir ${task.title}`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#D7C6CF] bg-white"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-bold text-[#241724]">{task.title}</p>
                        <p className="text-[11px] font-medium text-[#7C6F7C]">
                          {pMeta.label}
                          {task.time ? ` · ${task.time}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onStartFocus(task.title, task.id)}
                        aria-label={`Focar em ${task.title}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF0F6] text-[#C85382] active:scale-95"
                      >
                        <Timer size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="py-4 text-center text-[13px] font-medium text-[#7C6F7C]">
                Tudo tranquilo por aqui. Adicione uma tarefa em “Meu Dia” se quiser focar em algo.
              </p>
            )}
          </div>
        )}

        {subTab === 'notas' && (
          <div key="ivi-notas" className="daybb-soft-switch mt-3.5 flex flex-col gap-2.5">
            <form onSubmit={handleSaveNote} className="flex gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Escreva uma nota rápida..."
                className="h-[40px] flex-1 rounded-[13px] border border-[#F0DCE6] bg-[#FFFBFD] px-3.5 text-[13.5px] text-[#241724] outline-none focus:border-[#D05C89]"
              />
              <button
                type="submit"
                aria-label="Salvar nota"
                className="daybb-cta flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[13px] text-white"
              >
                <Send size={15} strokeWidth={2.4} />
              </button>
            </form>
            {notes.length > 0 ? (
              notes.slice(0, 3).map((n) => (
                <div key={n.id} className="rounded-[13px] bg-[#FFF6FA] px-3.5 py-2">
                  <p className="text-[13px] font-medium text-[#241724]">{n.text}</p>
                  <p className="mt-0.5 text-[10.5px] text-[#968796]">{n.createdAt}</p>
                </div>
              ))
            ) : (
              <p className="py-2 text-center text-[12.5px] text-[#7C6F7C]">
                Suas notas gentis aparecerão aqui.
              </p>
            )}
          </div>
        )}

        {subTab === 'humor' && (
          <div key="ivi-humor" className="daybb-soft-switch mt-3.5 grid grid-cols-7 gap-1.5 text-center">
            {last7Moods.map((entry) => (
              <div key={entry.dateKey} className="flex flex-col items-center gap-1.5">
                <span className="text-[10.5px] font-semibold text-[#7C6F7C]">{entry.day}</span>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-[12px] ${
                    entry.mood ? 'bg-[#FFF0F6]' : 'bg-[#F5F1F4]'
                  }`}
                >
                  {entry.mood ? (
                    <DaybbIcon emoji={MOOD_RESPONSES[entry.mood].emoji} size={20} />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#D8CBD3]" />
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
