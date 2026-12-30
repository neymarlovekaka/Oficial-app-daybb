import { useEffect, useState } from 'react';
import { Check, Pause, Play, RotateCcw, X } from 'lucide-react';

interface FocusTimerModalProps {
  open: boolean;
  onClose: () => void;
  onCompleteSession: (durationMinutes: number, label: string) => void;
}

const PRESETS = [15, 25, 45, 60];

export function FocusTimerModal({ open, onClose, onCompleteSession }: FocusTimerModalProps) {
  const [selectedMinutes, setSelectedMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [label, setLabel] = useState('Foco gentil');

  useEffect(() => {
    if (!open) return;
    setCompleted(false);
    setRunning(false);
    setSecondsLeft(selectedMinutes * 60);
  }, [open, selectedMinutes]);

  useEffect(() => {
    if (!open || !running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setCompleted(true);
          onCompleteSession(selectedMinutes, label.trim() || 'Foco gentil');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, running, selectedMinutes, label, onCompleteSession]);

  if (!open) return null;

  const totalSeconds = selectedMinutes * 60;
  const progress = 1 - secondsLeft / totalSeconds;
  const r = 92;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - progress);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="daybb-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#2B1726]/35 p-4 backdrop-blur-sm">
      <div className="daybb-shell daybb-pop relative flex w-full max-w-[400px] flex-col items-center rounded-[30px] px-6 pb-7 pt-6 shadow-[0_24px_60px_rgba(36,23,36,0.25)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar timer"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/80 text-[#5A4858] hover:bg-white"
        >
          <X size={19} strokeWidth={2.3} />
        </button>

        <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#241724]">
          {completed ? 'Muito bem!' : 'Tempo de Foco'}
        </h2>
        <p className="mt-1 text-[13.5px] text-[#7C6F7C]">
          {completed
            ? 'Você completou mais uma pausa longe da tela.'
            : 'A Ivi fica aqui torcendo por você'}
        </p>

        {!completed ? (
          <>
            {/* Duration presets */}
            <div className="mt-4 flex gap-2">
              {PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={running}
                  onClick={() => setSelectedMinutes(m)}
                  className={`rounded-full px-3.5 py-1.5 text-[13px] font-bold tabular-nums transition-all ${
                    selectedMinutes === m
                      ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.3)]'
                      : 'bg-white text-[#5C4E5C] disabled:opacity-50'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>

            {/* Ring timer */}
            <div className="relative mt-6 flex h-[220px] w-[220px] items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 220 220">
                <circle cx="110" cy="110" r={r} fill="#FFFFFF" stroke="#F4DFEA" strokeWidth="12" />
                <circle
                  cx="110"
                  cy="110"
                  r={r}
                  fill="none"
                  stroke="#D05C89"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={c}
                  strokeDashoffset={offset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <img
                  src={running ? '/assets/ivi/ivi_hearts_happy.png' : '/assets/ivi/ivi_wave_sit.png'}
                  alt="Ivi"
                  className="h-[68px] w-auto object-contain"
                />
                <span className="mt-1 text-[38px] font-extrabold leading-none tracking-[-0.03em] text-[#241724] tabular-nums">
                  {mm}:{ss}
                </span>
              </div>
            </div>

            {/* Session label input */}
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="No que você quer focar?"
              className="mt-5 h-[44px] w-full rounded-[14px] border border-[#F0DCE6] bg-white px-4 text-center text-[14px] font-medium text-[#241724] outline-none focus:border-[#D05C89]"
            />

            {/* Controls */}
            <div className="mt-5 flex w-full items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(selectedMinutes * 60);
                }}
                aria-label="Reiniciar timer"
                className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[16px] bg-white text-[#6E5F6E] shadow-sm active:scale-95"
              >
                <RotateCcw size={20} strokeWidth={2.2} />
              </button>

              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="daybb-cta flex h-[52px] flex-1 items-center justify-center gap-2 rounded-[16px] text-[16px] font-bold text-white"
              >
                {running ? <Pause size={18} strokeWidth={2.5} /> : <Play size={18} fill="white" />}
                <span>{running ? 'Pausar' : 'Começar'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setCompleted(true);
                  onCompleteSession(selectedMinutes, label.trim() || 'Foco gentil');
                }}
                aria-label="Concluir sessão agora"
                className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[16px] bg-[#E3F7EB] text-[#2EAE6D] active:scale-95"
              >
                <Check size={22} strokeWidth={2.6} />
              </button>
            </div>
          </>
        ) : (
          <div className="mt-4 flex w-full flex-col items-center">
            <img
              src="/assets/ivi/ivi_peace_stand.png"
              alt="Ivi comemorando"
              className="h-[190px] w-auto object-contain"
            />
            <p className="mt-3 text-[15px] font-semibold text-[#C85382]">
              +{selectedMinutes} min registrados no seu progresso!
            </p>
            <button
              type="button"
              onClick={onClose}
              className="daybb-cta mt-6 h-[52px] w-full rounded-[16px] text-[16px] font-bold text-white"
            >
              Voltar ao início
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
