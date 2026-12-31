import { useMemo, useState } from 'react';
import { Bell, Check, Plus, RotateCcw, Star, Timer, Trash2, X } from 'lucide-react';
import type { RoutineTask } from '../types/daybb';
import { DaybbIcon } from './DaybbIcon';

interface RoutinePathProps {
  tasks: RoutineTask[];
  stars: number;
  onToggleTask: (id: string) => void;
  onUpdateReminder: (id: string, time: string | undefined) => void;
  onToggleReminderEnabled?: (id: string) => void;
  onAddTask: (task: Omit<RoutineTask, 'id' | 'completed'>) => void;
  onRemoveTask: (id: string) => void;
  onResetDay: () => void;
  onStartFocus: () => void;
  onTestTaskNotification: (task: RoutineTask) => void;
}

const NODE_OFFSETS = [0, 56, 86, 40, -34, -84, -48, 18]; // Gentle S-curve X offsets (px)
const ROW_STEP = 112;
const NODE_CENTER_Y = 58;
const EMOJI_CHOICES = ['🌸', '💧', '📖', '🎯', '🧘', '🍵', '✨', '🌙'];

interface PositionedPhaseProps {
  phase: 1 | 2;
  title: string;
  subtitle: string;
  mascotSrc: string;
  mascotAlt: string;
  tasks: RoutineTask[];
  activeTaskId: string | null;
  celebratedId: string | null;
  onSelectTask: (task: RoutineTask) => void;
}

function PhaseSection({
  phase,
  title,
  subtitle,
  mascotSrc,
  mascotAlt,
  tasks,
  activeTaskId,
  celebratedId,
  onSelectTask,
}: PositionedPhaseProps) {
  const completedCount = tasks.filter((t) => t.completed).length;
  const totalHeight = Math.max(tasks.length, 1) * ROW_STEP + 20;

  const points = useMemo(
    () =>
      tasks.map((_, idx) => {
        const xOffset = NODE_OFFSETS[(idx + (phase === 2 ? 3 : 0)) % NODE_OFFSETS.length];
        return {
          cx: 185 + xOffset,
          cy: idx * ROW_STEP + NODE_CENTER_Y,
          xOffset,
        };
      }),
    [tasks, phase]
  );

  // Build smooth curved SVG path segments between consecutive stepping stones
  const segments = useMemo(() => {
    const segs: { d: string; completed: boolean; key: string }[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const midY = (a.cy + b.cy) / 2;
      segs.push({
        key: `${tasks[i].id}-${tasks[i + 1].id}`,
        d: `M ${a.cx} ${a.cy} C ${a.cx} ${midY}, ${b.cx} ${midY}, ${b.cx} ${b.cy}`,
        completed: tasks[i].completed,
      });
    }
    return segs;
  }, [points, tasks]);

  const activeIdx = tasks.findIndex((t) => t.id === activeTaskId);
  const mascotOnLeft = activeIdx >= 0 ? points[activeIdx].xOffset >= 0 : phase === 1;

  return (
    <section className="flex flex-col gap-3">
      {/* Phase Banner */}
      <div
        className={`relative flex items-center justify-between overflow-hidden rounded-[22px] px-5 py-4 shadow-[0_6px_20px_rgba(208,92,137,0.12)] ${
          phase === 1
            ? 'bg-gradient-to-r from-[#D96B96] to-[#E689AE] text-white'
            : 'bg-[#FEDFE7] text-[#241724]'
        }`}
      >
        <div className="min-w-0 flex-1 pr-2">
          <p
            className={`text-[11px] font-bold uppercase tracking-[0.06em] ${
              phase === 1 ? 'text-white/85' : 'text-[#B94A76]'
            }`}
          >
            Fase {phase}
          </p>
          <h2 className="mt-0.5 text-[18px] font-extrabold leading-tight tracking-[-0.015em]">
            {title}
          </h2>
          <p
            className={`mt-1 text-[12.5px] font-medium ${
              phase === 1 ? 'text-white/90' : 'text-[#6A505E]'
            }`}
          >
            {subtitle}
          </p>
        </div>

        <div
          className={`flex h-12 min-w-[54px] shrink-0 flex-col items-center justify-center rounded-[15px] px-2.5 ${
            phase === 1 ? 'bg-white/20 text-white' : 'bg-white/85 text-[#C85382]'
          }`}
        >
          <span className="text-[15px] font-extrabold leading-none tabular-nums">
            {completedCount}/{tasks.length}
          </span>
          <span className="mt-0.5 text-[10px] font-semibold opacity-90">feitas</span>
        </div>
      </div>

      {/* Winding Path Canvas */}
      <div
        className="relative mx-auto w-full max-w-[370px] select-none"
        style={{ height: `${totalHeight}px` }}
      >
        {/* Curved SVG connectors */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          viewBox={`0 0 370 ${totalHeight}`}
          preserveAspectRatio="xMidYMin meet"
          aria-hidden="true"
        >
          {segments.map((seg) => (
            <path
              key={seg.key}
              d={seg.d}
              fill="none"
              stroke={seg.completed ? '#E27CA6' : '#E7D8E1'}
              strokeWidth={seg.completed ? 6 : 5}
              strokeDasharray={seg.completed ? 'none' : '9 10'}
              strokeLinecap="round"
              className="transition-all duration-500"
            />
          ))}
        </svg>

        {/* Ivi Mascot perched beside the active node or phase center */}
        <div
          className={`pointer-events-none absolute z-10 transition-all duration-500 ease-out ${
            mascotOnLeft ? 'left-3' : 'right-3'
          }`}
          style={{
            top:
              activeIdx >= 0
                ? `${Math.max(8, points[activeIdx].cy - 44)}px`
                : `${Math.max(20, totalHeight * 0.35)}px`,
          }}
        >
          <img
            src={mascotSrc}
            alt={mascotAlt}
            className="daybb-float h-[96px] w-[96px] object-contain drop-shadow-[0_8px_14px_rgba(208,92,137,0.16)]"
          />
        </div>

        {/* Stepping-stone task nodes */}
        {tasks.map((task, idx) => {
          const pt = points[idx];
          const isActive = task.id === activeTaskId;
          const isCelebrating = task.id === celebratedId;

          const nodeClasses = task.completed
            ? 'bg-gradient-to-b from-[#EB89B0] to-[#DC6D9A] border-b-[5px] border-[#BA4E7B] text-white shadow-[0_8px_18px_rgba(218,108,153,0.28)]'
            : isActive
            ? 'bg-gradient-to-b from-[#DF6B9A] to-[#C84E80] border-b-[6px] border-[#9E3862] text-white shadow-[0_12px_24px_rgba(208,92,137,0.36)]'
            : 'bg-[#F8F3F6] border-b-[5px] border-[#DFD2DA] text-[#8E7C88] shadow-[0_4px_12px_rgba(120,85,105,0.08)]';

          return (
            <div
              key={task.id}
              className="absolute z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
              style={{
                left: `${(pt.cx / 370) * 100}%`,
                top: `${pt.cy}px`,
              }}
            >
              {/* Floating speech pill above current task */}
              {isActive && (
                <div className="absolute -top-10 z-30 whitespace-nowrap rounded-full bg-white px-3.5 py-1 text-[11.5px] font-extrabold text-[#C85382] shadow-[0_6px_16px_rgba(208,92,137,0.2)] ring-1 ring-[#F5CBD9]">
                  COMEÇAR
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-white"
                  />
                </div>
              )}

              {/* Floating +stars pop animation on completion */}
              {isCelebrating && (
                <span className="daybb-star-pop pointer-events-none absolute -top-9 z-40 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#FDB338] px-2.5 py-0.5 text-[11.5px] font-extrabold text-white shadow-sm">
                  <span>+{task.stars}</span>
                  <Star size={11} fill="#FFFFFF" className="text-white" />
                </span>
              )}

              {/* Pulsing halo behind active stepping stone */}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="daybb-node-ring pointer-events-none absolute h-[74px] w-[74px] rounded-full border-[3px] border-[#E07AA4]"
                />
              )}

              {/* 3D Tactile Circle Button */}
              <button
                type="button"
                onClick={() => onSelectTask(task)}
                aria-label={`${task.title}${task.completed ? ' (concluída)' : isActive ? ' (próxima meta)' : ''}`}
                className={`relative flex h-[68px] w-[72px] items-center justify-center rounded-full transition-all duration-150 hover:scale-[1.04] active:translate-y-[3px] active:border-b-[2px] ${nodeClasses}`}
              >
                {task.completed ? (
                  <Check size={28} strokeWidth={3.2} />
                ) : (
                  <span className={`flex items-center justify-center ${isActive ? '' : 'opacity-80'}`}>
                    <DaybbIcon emoji={task.emoji} size={28} />
                  </span>
                )}

                {task.completed && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#FDB338] ring-2 ring-white"
                  >
                    <Star size={11} fill="#FFFFFF" className="text-white" />
                  </span>
                )}
              </button>

              {/* Short task label & subtle reminder time under each stone */}
              <div className="mt-1.5 flex flex-col items-center gap-0.5">
                <span
                  className={`max-w-[116px] truncate rounded-full bg-white/85 px-2 py-0.5 text-center text-[11px] font-bold leading-tight shadow-[0_2px_6px_rgba(190,95,138,0.08)] backdrop-blur-sm ${
                    isActive
                      ? 'text-[#B84572]'
                      : task.completed
                      ? 'text-[#6A4A5A]'
                      : 'text-[#7F6F7B]'
                  }`}
                >
                  {task.title}
                </span>
                {task.reminderTime && !task.completed && (
                  <span
                    className={`flex items-center gap-0.5 text-[10px] font-semibold tabular-nums ${
                      task.reminderEnabled === false
                        ? 'text-[#B8A8B2] line-through'
                        : 'text-[#A1788B]'
                    }`}
                  >
                    <Bell size={9} strokeWidth={2.5} />
                    {task.reminderTime}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function RoutinePath({
  tasks,
  stars,
  onToggleTask,
  onUpdateReminder,
  onToggleReminderEnabled,
  onAddTask,
  onRemoveTask,
  onResetDay,
  onStartFocus,
  onTestTaskNotification,
}: RoutinePathProps) {
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [celebratedId, setCelebratedId] = useState<string | null>(null);
  const [showAddSheet, setShowAddSheet] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDuration, setNewDuration] = useState('10 min');
  const [newReminderTime, setNewReminderTime] = useState('15:00');
  const [newPhase, setNewPhase] = useState<1 | 2>(1);
  const [newEmoji, setNewEmoji] = useState('🌸');

  const selectedTask = tasks.find((t) => t.id === selectedTaskId) ?? null;

  const phase1 = tasks.filter((t) => t.phase === 1);
  const phase2 = tasks.filter((t) => t.phase === 2);
  const completedTotal = tasks.filter((t) => t.completed).length;
  const activeTask = tasks.find((t) => !t.completed) ?? null;
  const allCompleted = tasks.length > 0 && completedTotal === tasks.length;
  const progressPct = tasks.length > 0 ? Math.round((completedTotal / tasks.length) * 100) : 0;

  const handleToggleAndCelebrate = (task: RoutineTask) => {
    const willComplete = !task.completed;
    onToggleTask(task.id);
    if (willComplete) {
      setCelebratedId(task.id);
      window.setTimeout(() => setCelebratedId((curr) => (curr === task.id ? null : curr)), 1000);
    }
    setSelectedTaskId(null);
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    onAddTask({
      title,
      description: newDesc.trim() || 'Um passo gentil criado especialmente para sua rotina.',
      emoji: newEmoji,
      durationLabel: newDuration.trim() || '10 min',
      reminderTime: newReminderTime || undefined,
      stars: 15,
      phase: newPhase,
      isCustom: true,
    });
    setNewTitle('');
    setNewDesc('');
    setNewDuration('10 min');
    setShowAddSheet(false);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Compact Trail Progress Summary Card */}
      <section className="daybb-card rounded-[22px] p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-[#7C6F7C]">Caminho de hoje</p>
            <p className="mt-0.5 text-[18px] font-extrabold leading-tight text-[#241724] tabular-nums">
              {completedTotal} de {tasks.length} passos
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-full bg-[#FFF4DC] px-3 py-1.5 text-[#C97B0E]">
            <Star size={15} fill="#FDB338" className="text-[#FDB338]" />
            <span className="text-[13.5px] font-extrabold tabular-nums">{stars}</span>
          </div>
        </div>

        <div className="mt-3 h-[10px] w-full overflow-hidden rounded-full bg-[#F5EBF0]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#E27DA6] to-[#D05C89] transition-all duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </section>

      {/* All done celebration card */}
      {allCompleted && (
        <section className="daybb-pop flex flex-col items-center rounded-[24px] bg-[#FEDFE7] px-5 py-5 text-center shadow-[0_8px_22px_rgba(208,92,137,0.14)]">
          <img
            src="/assets/ivi/ivi_hearts_happy.png"
            alt="Ivi muito feliz"
            className="h-[118px] w-auto object-contain"
          />
          <h3 className="mt-2 text-[19px] font-extrabold text-[#241724]">
            Você completou a trilha de hoje!
          </h3>
          <p className="mt-1 text-[13.5px] text-[#6A505E]">
            Sem pressa, no seu ritmo — cada passo conta muito.
          </p>
          <button
            type="button"
            onClick={onResetDay}
            className="mt-4 flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[13px] font-bold text-[#C85382] shadow-sm active:scale-95"
          >
            <RotateCcw size={14} />
            <span>Recomeçar trilha</span>
          </button>
        </section>
      )}

      {/* Phase 1 Winding Trail */}
      <PhaseSection
        phase={1}
        title="Manhã & Foco Leve"
        subtitle="Pequenos passos para começar bem"
        mascotSrc="/assets/ivi/ivi_peace_stand.png"
        mascotAlt="Ivi torcendo por você"
        tasks={phase1}
        activeTaskId={activeTask?.id ?? null}
        celebratedId={celebratedId}
        onSelectTask={(t) => setSelectedTaskId(t.id)}
      />

      {/* Phase 2 Winding Trail */}
      <PhaseSection
        phase={2}
        title="Tarde & Noite Serena"
        subtitle="Desacelere sem culpa até a hora de dormir"
        mascotSrc="/assets/ivi/ivi_sleep.png"
        mascotAlt="Ivi descansando"
        tasks={phase2}
        activeTaskId={activeTask?.id ?? null}
        celebratedId={celebratedId}
        onSelectTask={(t) => setSelectedTaskId(t.id)}
      />

      {/* Bottom Trail Actions */}
      <div className="flex items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => setShowAddSheet(true)}
          className="daybb-cta flex h-[50px] flex-1 items-center justify-center gap-2 rounded-[16px] text-[14.5px] font-bold text-white"
        >
          <Plus size={18} strokeWidth={2.6} />
          <span>Adicionar meta na trilha</span>
        </button>

        <button
          type="button"
          onClick={onResetDay}
          aria-label="Reiniciar progresso da trilha"
          className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[16px] bg-white text-[#7C6F7C] shadow-[0_4px_14px_rgba(190,95,138,0.09)] active:scale-95"
        >
          <RotateCcw size={18} />
        </button>
      </div>

      {/* Selected Node Bottom Sheet */}
      {selectedTask && (
        <div
          className="daybb-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-[#2B1726]/35 backdrop-blur-sm sm:items-center"
          onClick={() => setSelectedTaskId(null)}
        >
          <div
            className="daybb-pop max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-t-[28px] bg-[#FFF8FC] px-6 pb-[max(28px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-12px_40px_rgba(36,23,36,0.18)] daybb-no-scrollbar sm:rounded-[28px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E5D4DE] sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-[#FEDFE7]">
                  <DaybbIcon emoji={selectedTask.emoji} size={30} />
                </span>
                <div>
                  <h3 className="text-[18px] font-extrabold leading-tight text-[#241724]">
                    {selectedTask.title}
                  </h3>
                  <p className="mt-1 text-[12.5px] font-semibold text-[#C85382]">
                    {selectedTask.durationLabel} · +{selectedTask.stars} estrelas
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTaskId(null)}
                aria-label="Fechar"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#5A4858] shadow-sm"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-4 text-[14.5px] leading-[1.55] text-[#615261]">
              {selectedTask.description}
            </p>

            {/* Scheduled Reminder Control */}
            <div className="mt-4 flex flex-col gap-2 rounded-[16px] bg-white px-3.5 py-2.5 shadow-[0_2px_10px_rgba(190,95,138,0.08)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] font-bold text-[#241724]">
                  <Bell size={16} className="text-[#D05C89]" />
                  <span>Horário do lembrete</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="time"
                    value={selectedTask.reminderTime ?? ''}
                    onChange={(e) =>
                      onUpdateReminder(selectedTask.id, e.target.value || undefined)
                    }
                    aria-label="Horário do lembrete"
                    className="h-8 rounded-[10px] border border-[#F0DCE6] bg-[#FFF8FB] px-2 text-[13px] font-bold text-[#C85382] tabular-nums outline-none focus:border-[#D05C89]"
                  />
                  {selectedTask.reminderTime && (
                    <button
                      type="button"
                      onClick={() => onUpdateReminder(selectedTask.id, undefined)}
                      aria-label="Remover horário do lembrete"
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[#9B8A98] hover:bg-[#FFF0F6]"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>

              {selectedTask.reminderTime && onToggleReminderEnabled && (
                <div className="flex items-center justify-between border-t border-[#F7EAF0] pt-2">
                  <span className="text-[11.5px] font-medium text-[#7C6F7C]">
                    {selectedTask.reminderEnabled === false
                      ? 'Lembrete pausado no servidor'
                      : 'Agendado diariamente no servidor'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleReminderEnabled(selectedTask.id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      selectedTask.reminderEnabled === false
                        ? 'bg-[#FEDFE7] text-[#B94A76]'
                        : 'bg-[#F5EBF0] text-[#6E5F6E]'
                    }`}
                  >
                    {selectedTask.reminderEnabled === false ? 'Reativar' : 'Pausar'}
                  </button>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => handleToggleAndCelebrate(selectedTask)}
                className={`flex h-[52px] w-full items-center justify-center gap-2 rounded-[16px] text-[16px] font-bold transition-transform active:scale-[0.985] ${
                  selectedTask.completed
                    ? 'border-[1.5px] border-[#E4CBD7] bg-white text-[#6E5F6E]'
                    : 'daybb-cta text-white'
                }`}
              >
                <Check size={19} strokeWidth={2.7} />
                <span>
                  {selectedTask.completed ? 'Marcar como pendente' : 'Concluir tarefa'}
                </span>
              </button>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-1">
                {selectedTask.isFocusTask && !selectedTask.completed && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTaskId(null);
                      onStartFocus();
                    }}
                    className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[15px] border-[1.5px] border-[#F0C2D5] bg-[#FFF4F8] text-[14px] font-bold text-[#C85382] active:scale-[0.985]"
                  >
                    <Timer size={16} />
                    <span>Abrir Timer de Foco</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onTestTaskNotification(selectedTask);
                    setSelectedTaskId(null);
                  }}
                  className="flex h-[40px] w-full items-center justify-center gap-1.5 rounded-[14px] bg-white text-[13px] font-bold text-[#7C6F7C] shadow-sm active:scale-[0.985]"
                >
                  <Bell size={14} className="text-[#D05C89]" />
                  <span>Testar notificação desta tarefa</span>
                </button>
              </div>

              {selectedTask.isCustom && (
                <button
                  type="button"
                  onClick={() => {
                    onRemoveTask(selectedTask.id);
                    setSelectedTaskId(null);
                  }}
                  className="mt-0.5 flex h-[38px] w-full items-center justify-center gap-1.5 rounded-[12px] text-[13px] font-semibold text-[#A35675] hover:bg-[#FEE8F1]"
                >
                  <Trash2 size={14} />
                  <span>Remover meta</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Task Sheet */}
      {showAddSheet && (
        <div
          className="daybb-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-[#2B1726]/35 backdrop-blur-sm sm:items-center"
          onClick={() => setShowAddSheet(false)}
        >
          <form
            onSubmit={handleCreateTask}
            onClick={(e) => e.stopPropagation()}
            className="daybb-pop max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-t-[28px] bg-[#FFF8FC] px-6 pb-[max(28px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-12px_40px_rgba(36,23,36,0.18)] daybb-no-scrollbar sm:rounded-[28px]"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E5D4DE] sm:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-extrabold text-[#241724]">Nova meta na trilha</h3>
              <button
                type="button"
                onClick={() => setShowAddSheet(false)}
                aria-label="Fechar"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#5A4858] shadow-sm"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              <div>
                <p className="mb-1.5 text-[12px] font-bold text-[#6E5F6E]">Ícone</p>
                <div className="flex gap-2 overflow-x-auto pb-1 daybb-no-scrollbar">
                  {EMOJI_CHOICES.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setNewEmoji(em)}
                      aria-label="Selecionar ícone"
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] transition-all ${
                        newEmoji === em
                          ? 'bg-[#FEDFE7] ring-2 ring-[#D05C89]'
                          : 'bg-white'
                      }`}
                    >
                      <DaybbIcon emoji={em} size={22} />
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Nome da meta (ex.: Ler 10 páginas)"
                className="h-[44px] w-full rounded-[14px] border border-[#F0DCE6] bg-white px-4 text-[14px] font-medium text-[#241724] outline-none focus:border-[#D05C89]"
              />

              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Lembrete gentil (opcional)"
                className="h-[44px] w-full rounded-[14px] border border-[#F0DCE6] bg-white px-4 text-[14px] text-[#241724] outline-none focus:border-[#D05C89]"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newDuration}
                  onChange={(e) => setNewDuration(e.target.value)}
                  placeholder="Duração (ex.: 10 min)"
                  className="h-[44px] rounded-[14px] border border-[#F0DCE6] bg-white px-3.5 text-[13.5px] text-[#241724] outline-none focus:border-[#D05C89]"
                />
                <div className="grid grid-cols-2 rounded-[14px] bg-[#EEEAEF] p-1">
                  <button
                    type="button"
                    onClick={() => setNewPhase(1)}
                    className={`rounded-[10px] text-[12.5px] font-bold ${
                      newPhase === 1 ? 'bg-white text-[#C85382] shadow-sm' : 'text-[#6E5F6E]'
                    }`}
                  >
                    Fase 1
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewPhase(2)}
                    className={`rounded-[10px] text-[12.5px] font-bold ${
                      newPhase === 2 ? 'bg-white text-[#C85382] shadow-sm' : 'text-[#6E5F6E]'
                    }`}
                  >
                    Fase 2
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-[14px] border border-[#F0DCE6] bg-white px-3.5 py-2">
                <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#4F404F]">
                  <Bell size={15} className="text-[#D05C89]" />
                  <span>Lembrete no horário</span>
                </div>
                <input
                  type="time"
                  value={newReminderTime}
                  onChange={(e) => setNewReminderTime(e.target.value)}
                  className="h-8 rounded-[9px] bg-[#FFF4F8] px-2 text-[13px] font-bold text-[#C85382] tabular-nums outline-none"
                />
              </div>

              <button
                type="submit"
                className="daybb-cta mt-2 h-[52px] w-full rounded-[16px] text-[16px] font-bold text-white"
              >
                Adicionar ao caminho
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
