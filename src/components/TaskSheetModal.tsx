import { useEffect, useState } from 'react';
import { Bell, Calendar, Clock, Flag, Trash2, X } from 'lucide-react';
import type { PlannerTask, TaskPriority } from '../types/daybb';
import { getTodayKey } from '../utils/routineStore';

interface TaskSheetModalProps {
  open: boolean;
  editingTask: PlannerTask | null;
  defaultDate?: string;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    title: string;
    description: string;
    date: string;
    time?: string;
    priority: TaskPriority;
    reminderEnabled?: boolean;
  }) => void;
  onDelete?: (id: string) => void;
}

const PRIORITY_OPTIONS: { id: TaskPriority; label: string; activeCls: string }[] = [
  { id: 'alta', label: 'Alta', activeCls: 'bg-[#FEE4EC] text-[#B93864] ring-1 ring-[#DF89AC]' },
  { id: 'media', label: 'Média', activeCls: 'bg-[#FFF3DC] text-[#B56D0B] ring-1 ring-[#F4C46A]' },
  { id: 'baixa', label: 'Baixa', activeCls: 'bg-[#E9F6EE] text-[#2C7F54] ring-1 ring-[#98D9B5]' },
];

export function TaskSheetModal({
  open,
  editingTask,
  defaultDate,
  onClose,
  onSave,
  onDelete,
}: TaskSheetModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(defaultDate ?? getTodayKey());
  const [time, setTime] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('media');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setDate(editingTask.date);
      setTime(editingTask.time ?? '');
      setPriority(editingTask.priority);
      setReminderEnabled(editingTask.reminderEnabled ?? true);
    } else {
      setTitle('');
      setDescription('');
      setDate(defaultDate ?? getTodayKey());
      setTime('');
      setPriority('media');
      setReminderEnabled(true);
    }
  }, [open, editingTask, defaultDate]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Digite o título da tarefa.');
      return;
    }
    onSave({
      id: editingTask?.id,
      title: cleanTitle,
      description: description.trim(),
      date: date || getTodayKey(),
      time: time || undefined,
      priority,
      reminderEnabled: time ? reminderEnabled : false,
    });
    onClose();
  };

  return (
    <div
      className="daybb-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-[#2B1726]/35 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="daybb-pop max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-t-[28px] bg-[#FFF8FC] px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-12px_40px_rgba(36,23,36,0.18)] daybb-no-scrollbar sm:rounded-[28px]"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E5D4DE] sm:hidden" />

        <div className="flex items-center justify-between">
          <h3 className="text-[18px] font-extrabold text-[#241724]">
            {editingTask ? 'Editar tarefa' : 'Nova tarefa'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#5A4858] shadow-sm"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[12.5px] font-bold text-[#6E5F6E]">Título</span>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Ex.: Finalizar relatório, estudar 30 min..."
              maxLength={80}
              autoFocus
              className="h-[46px] w-full rounded-[14px] border border-[#F0DCE6] bg-white px-4 text-[14.5px] font-medium text-[#241724] outline-none focus:border-[#D05C89]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[12.5px] font-bold text-[#6E5F6E]">Descrição (opcional)</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalhes, checklist rápido ou lembrete gentil"
              rows={2}
              maxLength={220}
              className="w-full resize-none rounded-[14px] border border-[#F0DCE6] bg-white px-4 py-2.5 text-[14px] text-[#241724] outline-none focus:border-[#D05C89]"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#6E5F6E]">
                <Calendar size={13} className="text-[#D05C89]" />
                Data
              </span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-[44px] w-full rounded-[14px] border border-[#F0DCE6] bg-white px-3 text-[13.5px] font-semibold text-[#241724] tabular-nums outline-none focus:border-[#D05C89]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#6E5F6E]">
                <Clock size={13} className="text-[#D05C89]" />
                Horário
              </span>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="h-[44px] w-full rounded-[14px] border border-[#F0DCE6] bg-white px-3 text-[13.5px] font-semibold text-[#241724] tabular-nums outline-none focus:border-[#D05C89]"
              />
            </label>
          </div>

          {time && (
            <button
              type="button"
              role="switch"
              aria-checked={reminderEnabled}
              onClick={() => setReminderEnabled((v) => !v)}
              className="flex items-center justify-between rounded-[14px] border border-[#F0DCE6] bg-white px-3.5 py-2.5 text-left"
            >
              <span className="flex items-center gap-2 text-[13px] font-semibold text-[#4F404F]">
                <Bell size={15} className={reminderEnabled ? 'text-[#D05C89]' : 'text-[#9B8A98]'} />
                <span>Avisar às {time} via notificação</span>
              </span>
              <span
                className={`relative flex h-[26px] w-[44px] shrink-0 items-center rounded-full p-0.5 transition-colors ${
                  reminderEnabled ? 'bg-[#D34F80]' : 'bg-[#D9C7D0]'
                }`}
              >
                <span
                  className={`h-[20px] w-[20px] rounded-full bg-white shadow-sm transition-transform ${
                    reminderEnabled ? 'translate-x-[18px]' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          )}

          <div className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#6E5F6E]">
              <Flag size={13} className="text-[#D05C89]" />
              Prioridade
            </span>
            <div className="grid grid-cols-3 gap-2">
              {PRIORITY_OPTIONS.map((opt) => {
                const active = priority === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPriority(opt.id)}
                    className={`h-[40px] rounded-[13px] text-[13px] font-bold transition-all active:scale-95 ${
                      active
                        ? opt.activeCls
                        : 'bg-white text-[#6E5F6E] shadow-[0_1px_4px_rgba(36,23,36,0.04)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="rounded-[12px] bg-[#FFF1F5] px-3 py-2 text-[12.5px] font-semibold text-[#A8385C]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="daybb-cta mt-2 h-[50px] w-full rounded-[16px] text-[15.5px] font-bold text-white"
          >
            {editingTask ? 'Salvar alterações' : 'Adicionar tarefa'}
          </button>

          {editingTask && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(editingTask.id);
                onClose();
              }}
              className="flex h-[40px] w-full items-center justify-center gap-1.5 rounded-[12px] text-[13px] font-semibold text-[#A35675] hover:bg-[#FEE8F1]"
            >
              <Trash2 size={14} />
              <span>Excluir tarefa</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
