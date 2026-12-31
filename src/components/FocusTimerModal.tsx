import { useEffect, useRef, useState } from 'react';
import { Check, History, Minus, Pause, Play, Plus, RotateCcw, X } from 'lucide-react';
import type { FocusSession, PlannerTask } from '../types/daybb';
import { SCORE_RULES } from '../utils/routineStore';

interface FocusTimerModalProps {
  open: boolean;
  onClose: () => void;
  onCompleteSession: (durationMinutes: number, label: string, linkedTaskId?: string) => void;
  pendingTasks?: PlannerTask[];
  recentSessions?: FocusSession[];
  initialLabel?: string;
  initialTaskId?: string;
}

const PRESETS = [15, 25, 45, 60];

export function FocusTimerModal({
  open,
  onClose,
  onCompleteSession,
  pendingTasks = [],
  recentSessions = [],
  initialLabel,
  initialTaskId,
}: FocusTimerModalProps) {
  const [selectedMinutes, setSelectedMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [loggedMinutes, setLoggedMinutes] = useState(0);
  const [label, setLabel] = useState('Foco gentil');
  const [linkedTaskId, setLinkedTaskId] = useState<string | undefined>(undefined);
  const [showHistory, setShowHistory] = useState(false);
  const [elapsedRealSeconds, setElapsedRealSeconds] = useState(0);
  const runStartAtRef = useRef<number | null>(null);
  const accumulatedSecondsRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    setCompleted(false);
    setRunning(false);
    setShowHistory(false);
    setLoggedMinutes(0);
    setElapsedRealSeconds(0);
    runStartAtRef.current = null;
    accumulatedSecondsRef.current = 0;
    setSecondsLeft(selectedMinutes * 60);
    setLinkedTaskId(initialTaskId);
    setLabel(initialLabel ?? 'Foco gentil');
  }, [open, initialLabel, initialTaskId]);

  useEffect(() => {
    if (!open || running || completed) return;
    if (accumulatedSecondsRef.current > 0) return;
    setSecondsLeft(selectedMinutes * 60);
    setElapsedRealSeconds(0);
  }, [selectedMinutes, open, running, completed]);

  useEffect(() => {
    if (!open || !running) return;
    if (runStartAtRef.current === null) {
      runStartAtRef.current = Date.now();
    }
    const totalSecs = Math.max(60, selectedMinutes * 60);
    const id = window.setInterval(() => {
      const startedAt = runStartAtRef.current ?? Date.now();
      const currentRunSecs = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
      const realElapsed = Math.min(totalSecs, accumulatedSecondsRef.current + currentRunSecs);
      setElapsedRealSeconds(realElapsed);
      setSecondsLeft(Math.max(0, totalSecs - realElapsed));
    }, 500);
    return () => window.clearInterval(id);
  }, [open, running, selectedMinutes]);

  useEffect(() => {
    if (!open || !running || secondsLeft > 0 || completed) return;
    const realMins = Math.max(
      SCORE_RULES.minFocusSessionMinutes,
      Math.min(selectedMinutes, Math.floor(elapsedRealSeconds / 60) || selectedMinutes)
    );
    setRunning(false);
    setCompleted(true);
    setLoggedMinutes(realMins);
    runStartAtRef.current = null;
    accumulatedSecondsRef.current = 0;
    onCompleteSession(realMins, label.trim() || 'Foco gentil', linkedTaskId);
  }, [
    open,
    running,
    secondsLeft,
    completed,
    selectedMinutes,
    elapsedRealSeconds,
    label,
    linkedTaskId,
    onCompleteSession,
  ]);

  if (!open) return null;

  const totalSeconds = Math.max(60, selectedMinutes * 60);
  const progress = Math.min(1, Math.max(0, 1 - secondsLeft / totalSeconds));
  const r = 86;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - progress);
  const realElapsedMinutes = Math.floor(elapsedRealSeconds / 60);
  const canCompleteManually = realElapsedMinutes >= SCORE_RULES.minFocusSessionMinutes;

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="daybb-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#2B1726]/35 p-4 backdrop-blur-sm">
      <div className="daybb-shell daybb-pop relative flex max-h-[92dvh] w-full max-w-[400px] flex-col items-center overflow-y-auto rounded-[30px] px-6 pb-6 pt-5 shadow-[0_24px_60px_rgba(36,23,36,0.25)] daybb-no-scrollbar">
        <div className="absolute right-4 top-4 flex items-center gap-1.5">
          {recentSessions.length > 0 && !completed && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              aria-label="Histórico de foco"
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                showHistory ? 'bg-[#FEDFE7] text-[#C85382]' : 'bg-white/80 text-[#5A4858] hover:bg-white'
              }`}
            >
              <History size={17} strokeWidth={2.2} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar timer"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/80 text-[#5A4858] hover:bg-white"
          >
            <X size={19} strokeWidth={2.3} />
          </button>
        </div>

        <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#241724]">
          {completed ? 'Muito bem!' : showHistory ? 'Histórico de Foco' : 'Modo Foco'}
        </h2>
        <p className="mt-0.5 text-[13px] text-[#7C6F7C]">
          {completed
            ? 'Sessão salva na sua evolução de hoje.'
            : showHistory
            ? `${recentSessions.length} ${recentSessions.length === 1 ? 'sessão registrada' : 'sessões registradas'}`
            : 'A Ivi fica aqui torcendo por você'}
        </p>

        {showHistory && !completed ? (
          <div className="mt-5 flex w-full flex-col gap-2.5">
            {recentSessions.slice(0, 10).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-[15px] bg-white px-4 py-3 shadow-[0_2px_10px_rgba(190,95,138,0.08)]"
              >
                <div className="min-w-0 pr-2">
                  <p className="truncate text-[14px] font-bold text-[#241724]">{s.label}</p>
                  <p className="text-[11.5px] text-[#7C6F7C]">{s.completedAt}</p>
                </div>
                <span className="shrink-0 rounded-full bg-[#FFF0F6] px-2.5 py-1 text-[12.5px] font-extrabold text-[#C85382] tabular-nums">
                  {s.durationMinutes} min
                </span>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="daybb-cta mt-2 h-[46px] w-full rounded-[15px] text-[14.5px] font-bold text-white"
            >
              Voltar ao timer
            </button>
          </div>
        ) : !completed ? (
          <>
            {/* Duration presets + custom stepper */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
              {PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={running || elapsedRealSeconds > 0}
                  onClick={() => setSelectedMinutes(m)}
                  className={`rounded-full px-3 py-1.5 text-[12.5px] font-bold tabular-nums transition-all ${
                    selectedMinutes === m
                      ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.3)]'
                      : 'bg-white text-[#5C4E5C] disabled:opacity-50'
                  }`}
                >
                  {m}m
                </button>
              ))}
              <div className="flex items-center gap-1 rounded-full bg-white px-1.5 py-1">
                <button
                  type="button"
                  disabled={running || elapsedRealSeconds > 0 || selectedMinutes <= 5}
                  onClick={() => setSelectedMinutes((m) => Math.max(5, m - 5))}
                  aria-label="Diminuir duração"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[#C85382] hover:bg-[#FFF0F6] disabled:opacity-40"
                >
                  <Minus size={13} strokeWidth={2.6} />
                </button>
                <span className="min-w-[34px] text-center text-[12px] font-bold text-[#241724] tabular-nums">
                  {selectedMinutes}m
                </span>
                <button
                  type="button"
                  disabled={running || elapsedRealSeconds > 0 || selectedMinutes >= 120}
                  onClick={() => setSelectedMinutes((m) => Math.min(120, m + 5))}
                  aria-label="Aumentar duração"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[#C85382] hover:bg-[#FFF0F6] disabled:opacity-40"
                >
                  <Plus size={13} strokeWidth={2.6} />
                </button>
              </div>
            </div>

            {/* Ring timer */}
            <div className="relative mt-5 flex h-[206px] w-[206px] items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 206 206">
                <circle cx="103" cy="103" r={r} fill="#FFFFFF" stroke="#F4DFEA" strokeWidth="12" />
                <circle
                  cx="103"
                  cy="103"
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
                  className="h-[62px] w-auto object-contain"
                />
                <span className="mt-1 text-[36px] font-extrabold leading-none tracking-[-0.03em] text-[#241724] tabular-nums">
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
              className="mt-4 h-[44px] w-full rounded-[14px] border border-[#F0DCE6] bg-white px-4 text-center text-[14px] font-medium text-[#241724] outline-none focus:border-[#D05C89]"
            />

            {/* Optional task link */}
            {pendingTasks.length > 0 && !running && (
              <div className="mt-2.5 w-full">
                <p className="mb-1.5 text-center text-[11.5px] font-semibold text-[#7C6F7C]">
                  Vincular a uma tarefa de hoje (opcional)
                </p>
                <div className="flex gap-1.5 overflow-x-auto pb-1 daybb-no-scrollbar">
                  {pendingTasks.slice(0, 5).map((t) => {
                    const active = linkedTaskId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          if (active) {
                            setLinkedTaskId(undefined);
                          } else {
                            setLinkedTaskId(t.id);
                            setLabel(t.title);
                          }
                        }}
                        className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold transition-all ${
                          active
                            ? 'bg-[#FEDFE7] text-[#B94A76] ring-1 ring-[#D05C89]'
                            : 'bg-white text-[#5C4E5C]'
                        }`}
                      >
                        {t.title.length > 22 ? `${t.title.slice(0, 22)}…` : t.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Controls */}
            <div className="mt-4 flex w-full items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  runStartAtRef.current = null;
                  accumulatedSecondsRef.current = 0;
                  setElapsedRealSeconds(0);
                  setSecondsLeft(selectedMinutes * 60);
                }}
                aria-label="Reiniciar timer"
                className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[16px] bg-white text-[#6E5F6E] shadow-sm active:scale-95"
              >
                <RotateCcw size={20} strokeWidth={2.2} />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (running) {
                    const startedAt = runStartAtRef.current ?? Date.now();
                    accumulatedSecondsRef.current += Math.max(
                      0,
                      Math.floor((Date.now() - startedAt) / 1000)
                    );
                    runStartAtRef.current = null;
                    setElapsedRealSeconds(Math.min(totalSeconds, accumulatedSecondsRef.current));
                    setRunning(false);
                  } else {
                    runStartAtRef.current = Date.now();
                    setRunning(true);
                  }
                }}
                className="daybb-cta flex h-[52px] flex-1 items-center justify-center gap-2 rounded-[16px] text-[16px] font-bold text-white"
              >
                {running ? <Pause size={18} strokeWidth={2.5} /> : <Play size={18} fill="white" />}
                <span>{running ? 'Pausar' : elapsedRealSeconds > 0 ? 'Continuar' : 'Começar'}</span>
              </button>

              <button
                type="button"
                disabled={!canCompleteManually}
                onClick={() => {
                  if (!canCompleteManually) return;
                  const finalMins = Math.min(selectedMinutes, realElapsedMinutes);
                  setRunning(false);
                  runStartAtRef.current = null;
                  accumulatedSecondsRef.current = 0;
                  setLoggedMinutes(finalMins);
                  setCompleted(true);
                  onCompleteSession(finalMins, label.trim() || 'Foco gentil', linkedTaskId);
                }}
                title={
                  canCompleteManually
                    ? `Concluir e registrar ${realElapsedMinutes} min`
                    : `Aguarde pelo menos ${SCORE_RULES.minFocusSessionMinutes} min reais de foco`
                }
                aria-label="Concluir sessão com tempo real"
                className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[16px] bg-[#E3F7EB] text-[#2EAE6D] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Check size={22} strokeWidth={2.6} />
              </button>
            </div>
            {!canCompleteManually && (
              <p className="mt-2 text-center text-[11px] font-medium text-[#7C6F7C]">
                O registro manual libera após {SCORE_RULES.minFocusSessionMinutes} min reais de foco.
              </p>
            )}
          </>
        ) : (
          <div className="mt-4 flex w-full flex-col items-center">
            <img
              src="/assets/ivi/ivi_peace_stand.png"
              alt="Ivi comemorando"
              className="h-[180px] w-auto object-contain"
            />
            <p className="mt-3 text-center text-[15px] font-semibold text-[#C85382]">
              +{loggedMinutes} min registrados na sua evolução!
            </p>
            {linkedTaskId && (
              <p className="mt-1 text-center text-[12.5px] font-medium text-[#6E5F6E]">
                A tarefa vinculada também foi marcada como concluída.
              </p>
            )}
            <button
              type="button"
              onClick={onClose}
              className="daybb-cta mt-6 h-[52px] w-full rounded-[16px] text-[16px] font-bold text-white"
            >
              Continuar meu dia
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
