import { useEffect, useState } from 'react';
import { Send, Sparkles, Timer, Wind } from 'lucide-react';
import { MOOD_RESPONSES } from '../data/daybbData';
import type { MoodId, UserPreferences } from '../types/daybb';

interface IviViewProps {
  preferences: UserPreferences;
  onSelectMood: (mood: MoodId) => void;
  onAddGratitudeNote: (text: string) => void;
  onStartFocus: () => void;
  onOpenProfile: () => void;
  onReplayOnboarding: () => void;
}

const MOOD_LIST: MoodId[] = ['bem', 'focada', 'cansada', 'ansiosa'];

const EXTRA_MESSAGES = [
  'Pequenas pausas valem mais do que grandes cobranças. Estou orgulhosa de você!',
  'Cada minuto fora do feed é um minuto inteiro seu de volta.',
  'Sem culpa se hoje for mais difícil — recomeçar gentilmente também é força.',
];

export function IviView({
  preferences,
  onSelectMood,
  onAddGratitudeNote,
  onStartFocus,
  onOpenProfile,
  onReplayOnboarding,
}: IviViewProps) {
  const activeMood = MOOD_RESPONSES[preferences.mood];
  const [tipIndex, setTipIndex] = useState<number | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [breathingActive, setBreathingActive] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'Inspire' | 'Segure' | 'Expire'>('Inspire');
  const [breathCount, setBreathCount] = useState(4);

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

  const bubbleMessage = tipIndex === null ? activeMood.message : EXTRA_MESSAGES[tipIndex];

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) return;
    onAddGratitudeNote(trimmed);
    setNoteInput('');
  };

  const notes = preferences.gratitudeNotes ?? [];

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
          Sua Ivi
        </h1>

        <button
          type="button"
          onClick={onReplayOnboarding}
          className="rounded-full bg-white px-3 py-2 text-[12px] font-semibold text-[#C85382] shadow-[0_3px_12px_rgba(190,95,138,0.1)] active:scale-95"
        >
          Rever guia
        </button>
      </header>

      {/* Main Ivi Speech Card */}
      <section className="daybb-card flex flex-col items-center rounded-[26px] px-5 pb-5 pt-6 text-center">
        <div className="relative mb-2 rounded-[20px] bg-[#FFF4F8] px-5 py-3 shadow-[0_4px_14px_rgba(208,92,137,0.08)]">
          <p className="text-[14.5px] font-semibold leading-[1.45] text-[#241724]">
            {bubbleMessage}
          </p>
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 rounded-[2px] bg-[#FFF4F8]"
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
          className="mt-2 transition-transform active:scale-95"
        >
          <img
            key={`${preferences.mood}-${tipIndex ?? 'm'}`}
            src={activeMood.image}
            alt={`Ivi sentindo-se ${activeMood.label}`}
            className="daybb-enter daybb-float h-[185px] w-auto object-contain"
          />
        </button>

        <p className="mt-2 text-[13px] font-medium text-[#7C6F7C]">{activeMood.tip}</p>

        {/* Mood Selector */}
        <div className="mt-4 grid w-full grid-cols-4 gap-2">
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
                className={`flex flex-col items-center gap-1 rounded-[16px] py-2.5 transition-all active:scale-95 ${
                  active
                    ? 'border-[1.5px] border-[#D05C89] bg-[#FFF0F6] shadow-[0_4px_12px_rgba(208,92,137,0.14)]'
                    : 'bg-[#F8F4F7] hover:bg-[#F3ECF1]'
                }`}
              >
                <span className="text-[20px] leading-none" aria-hidden="true">
                  {m.emoji}
                </span>
                <span
                  className={`text-[11.5px] font-bold ${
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

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onStartFocus}
          className="daybb-card flex flex-col items-start gap-2 rounded-[22px] p-4 text-left transition-transform active:scale-[0.98]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#FDE8F1] text-[#D05C89]">
            <Timer size={20} strokeWidth={2.2} />
          </span>
          <div>
            <p className="text-[15px] font-extrabold text-[#241724]">Sessão de Foco</p>
            <p className="text-[12px] text-[#7C6F7C]">Timer gentil sem pressão</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setBreathingActive((v) => !v)}
          className={`flex flex-col items-start gap-2 rounded-[22px] p-4 text-left transition-all active:scale-[0.98] ${
            breathingActive
              ? 'border-[1.5px] border-[#D05C89] bg-[#FEDFE7] shadow-[0_6px_18px_rgba(208,92,137,0.16)]'
              : 'daybb-card'
          }`}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#E3F7EB] text-[#2EAE6D]">
            <Wind size={20} strokeWidth={2.2} />
          </span>
          <div>
            <p className="text-[15px] font-extrabold text-[#241724]">
              {breathingActive ? 'Parar pausa' : 'Respirar agora'}
            </p>
            <p className="text-[12px] text-[#7C6F7C]">Ciclo calmo 4-4-4</p>
          </div>
        </button>
      </div>

      {/* Interactive Breathing Guide */}
      {breathingActive && (
        <section className="daybb-card daybb-pop flex flex-col items-center rounded-[24px] p-6 text-center">
          <div
            className="flex h-[126px] w-[126px] flex-col items-center justify-center rounded-full bg-gradient-to-br from-[#FDE2EE] to-[#F6BFD6] transition-transform duration-[1000ms]"
            style={{
              transform:
                breathPhase === 'Inspire'
                  ? 'scale(1.12)'
                  : breathPhase === 'Expire'
                  ? 'scale(0.88)'
                  : 'scale(1.04)',
            }}
          >
            <span className="text-[32px] font-extrabold text-[#C85382] tabular-nums leading-none">
              {breathCount}
            </span>
            <span className="mt-1 text-[13px] font-bold text-[#6E3650]">{breathPhase}</span>
          </div>
          <p className="mt-4 text-[13.5px] font-medium text-[#6E5F6E]">
            Acompanhe o círculo no seu ritmo. Você está indo muito bem.
          </p>
        </section>
      )}

      {/* Quick Gratitude Note */}
      <section className="daybb-card rounded-[24px] p-5">
        <h2 className="text-[17px] font-extrabold text-[#241724]">Nota gentil do dia</h2>
        <p className="mt-0.5 text-[12.5px] text-[#7C6F7C]">
          Guarde um pensamento leve fora das redes sociais.
        </p>

        <form onSubmit={handleSaveNote} className="mt-3 flex gap-2">
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="O que te fez sorrir hoje?"
            className="h-[42px] flex-1 rounded-[14px] border border-[#F0DCE6] bg-[#FFFBFD] px-3.5 text-[13.5px] text-[#241724] outline-none focus:border-[#D05C89]"
          />
          <button
            type="submit"
            aria-label="Salvar nota"
            className="daybb-cta flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[14px] text-white"
          >
            <Send size={16} strokeWidth={2.4} />
          </button>
        </form>

        {notes.length > 0 && (
          <div className="mt-3 flex flex-col gap-2">
            {notes.slice(0, 3).map((n) => (
              <div key={n.id} className="rounded-[14px] bg-[#FFF6FA] px-3.5 py-2.5">
                <p className="text-[13.5px] font-medium text-[#241724]">{n.text}</p>
                <p className="mt-0.5 text-[11px] text-[#968796]">{n.createdAt}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Today's Focus Sessions */}
      <section className="daybb-card rounded-[24px] p-5">
        <div className="flex items-center gap-2">
          <Sparkles size={18} strokeWidth={2.2} className="text-[#D05C89]" />
          <h2 className="text-[17px] font-extrabold text-[#241724]">Sessões recentes</h2>
        </div>

        <div className="mt-3.5 flex flex-col gap-2.5">
          {preferences.focusSessions.slice(0, 4).map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between rounded-[15px] bg-[#FFF8FB] px-3.5 py-2.5"
            >
              <div>
                <p className="text-[14px] font-bold text-[#241724]">{s.label}</p>
                <p className="text-[11.5px] text-[#7C6F7C]">{s.completedAt}</p>
              </div>
              <span className="text-[13.5px] font-extrabold text-[#C85382] tabular-nums">
                {s.durationMinutes} min
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
