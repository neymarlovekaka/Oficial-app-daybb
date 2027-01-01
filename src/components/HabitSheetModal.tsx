import { useEffect, useState } from 'react';
import { Bell, Clock, Repeat, Trash2, X } from 'lucide-react';
import type { HabitFrequency, HabitItem } from '../types/daybb';
import { DaybbIcon } from './DaybbIcon';

interface HabitSheetModalProps {
  open: boolean;
  editingHabit: HabitItem | null;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    title: string;
    emoji: string;
    frequency: HabitFrequency;
    scheduledTime?: string;
    reminderEnabled?: boolean;
  }) => void;
  onDelete?: (id: string) => void;
}

const ICON_CHOICES = ['💧', '🥗', '📖', '🧘', '🌿', '🎯', '☀️', '🍵', '🌙', '🌸', '✨'];

const FREQ_OPTIONS: { id: HabitFrequency; label: string }[] = [
  { id: 'diario', label: 'Diário' },
  { id: 'dias-uteis', label: 'Dias úteis' },
  { id: 'fds', label: 'Fim de sem.' },
];

export function HabitSheetModal({
  open,
  editingHabit,
  onClose,
  onSave,
  onDelete,
}: HabitSheetModalProps) {
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('💧');
  const [frequency, setFrequency] = useState<HabitFrequency>('diario');
  const [scheduledTime, setScheduledTime] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingHabit) {
      setTitle(editingHabit.title);
      setEmoji(editingHabit.emoji);
      setFrequency(editingHabit.frequency);
      setScheduledTime(editingHabit.scheduledTime ?? '');
      setReminderEnabled(editingHabit.reminderEnabled ?? true);
    } else {
      setTitle('');
      setEmoji('💧');
      setFrequency('diario');
      setScheduledTime('');
      setReminderEnabled(true);
    }
  }, [open, editingHabit]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Digite o nome do hábito.');
      return;
    }
    onSave({
      id: editingHabit?.id,
      title: cleanTitle,
      emoji,
      frequency,
      scheduledTime: scheduledTime || undefined,
      reminderEnabled: scheduledTime ? reminderEnabled : false,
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
            {editingHabit ? 'Editar hábito' : 'Novo hábito'}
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

        <div className="mt-4 flex flex-col gap-3.5">
          <div>
            <p className="mb-1.5 text-[12.5px] font-bold text-[#6E5F6E]">Ícone</p>
            <div className="flex gap-2 overflow-x-auto pb-1 daybb-no-scrollbar">
              {ICON_CHOICES.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setEmoji(em)}
                  aria-label="Selecionar ícone do hábito"
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] transition-all ${
                    emoji === em ? 'bg-[#FEDFE7] ring-2 ring-[#D05C89]' : 'bg-white'
                  }`}
                >
                  <DaybbIcon emoji={em} size={22} />
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[12.5px] font-bold text-[#6E5F6E]">Nome do hábito</span>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Ex.: Beber 2L de água, ler 15 min..."
              maxLength={60}
              autoFocus
              className="h-[46px] w-full rounded-[14px] border border-[#F0DCE6] bg-white px-4 text-[14.5px] font-medium text-[#241724] outline-none focus:border-[#D05C89]"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#6E5F6E]">
              <Repeat size={13} className="text-[#D05C89]" />
              Frequência
            </span>
            <div className="grid grid-cols-3 gap-2">
              {FREQ_OPTIONS.map((opt) => {
                const active = frequency === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFrequency(opt.id)}
                    className={`h-[40px] rounded-[13px] text-[12.5px] font-bold transition-all active:scale-95 ${
                      active
                        ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.28)]'
                        : 'bg-white text-[#6E5F6E] shadow-[0_1px_4px_rgba(36,23,36,0.04)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-[14px] border border-[#F0DCE6] bg-white px-3.5 py-2.5">
            <span className="flex items-center gap-2 text-[13.5px] font-semibold text-[#4F404F]">
              <Clock size={15} className="text-[#D05C89]" />
              <span>Horário sugerido (opcional)</span>
            </span>
            <input
              type="time"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
              className="h-8 rounded-[9px] bg-[#FFF4F8] px-2 text-[13px] font-bold text-[#C85382] tabular-nums outline-none"
            />
          </label>

          {scheduledTime && (
            <button
              type="button"
              role="switch"
              aria-checked={reminderEnabled}
              onClick={() => setReminderEnabled((v) => !v)}
              className="flex items-center justify-between rounded-[14px] border border-[#F0DCE6] bg-white px-3.5 py-2.5 text-left"
            >
              <span className="flex items-center gap-2 text-[13px] font-semibold text-[#4F404F]">
                <Bell size={15} className={reminderEnabled ? 'text-[#D05C89]' : 'text-[#9B8A98]'} />
                <span>Avisar às {scheduledTime} via notificação</span>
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

          {error && (
            <p className="rounded-[12px] bg-[#FFF1F5] px-3 py-2 text-[12.5px] font-semibold text-[#A8385C]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="daybb-cta mt-1 h-[50px] w-full rounded-[16px] text-[15.5px] font-bold text-white"
          >
            {editingHabit ? 'Salvar hábito' : 'Criar hábito'}
          </button>

          {editingHabit && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(editingHabit.id);
                onClose();
              }}
              className="flex h-[40px] w-full items-center justify-center gap-1.5 rounded-[12px] text-[13px] font-semibold text-[#A35675] hover:bg-[#FEE8F1]"
            >
              <Trash2 size={14} />
              <span>Excluir hábito</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
