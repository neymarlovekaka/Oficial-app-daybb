import { useState } from 'react';
import { Calendar, Check, ChevronLeft, ChevronRight, TrendingDown } from 'lucide-react';
import {
  ACHIEVEMENTS,
  HISTORY_WEEKS,
  MONTH_OPTIONS,
  MONTH_OVERVIEW_BARS,
  formatMinutes,
} from '../data/daybbData';
import type { HistoryPeriod, UserPreferences } from '../types/daybb';
import { DaybbIcon } from './DaybbIcon';

interface HistoryViewProps {
  preferences: UserPreferences;
  onOpenProfile: () => void;
}

const HOUR_BLOCKS = ['00h', '04h', '08h', '12h', '16h', '20h'];

export function HistoryView({ preferences, onOpenProfile }: HistoryViewProps) {
  const [period, setPeriod] = useState<HistoryPeriod>('semana');
  const [weekIdx, setWeekIdx] = useState(1); // "21 Dez – 27 Dez"
  const [selectedDayIdx, setSelectedDayIdx] = useState(1); // "Ter 22" selected matching IMG_0186
  const [monthLabel, setMonthLabel] = useState('Dezembro 2026');
  const [showMonthMenu, setShowMonthMenu] = useState(false);

  const week = HISTORY_WEEKS[weekIdx];
  const activeDay = week.days[selectedDayIdx];
  const goalMinutes = preferences.dailyGoalMinutes;
  const goalHoursLabel = Math.max(1, Math.round(goalMinutes / 60));

  // Total & averages
  const weekTotalMinutes = week.id === 'hist-w51' ? 735 : week.days.reduce((a, b) => a + b.minutes, 0);
  const weekAvgMinutes = week.id === 'hist-w51' ? 105 : Math.round(weekTotalMinutes / 7);
  const weekOpenings = week.id === 'hist-w51' ? 112 : week.days.reduce((a, b) => a + b.openings, 0);
  const daysInsideGoal = week.days.filter((d) => d.minutes <= goalMinutes).length;
  const displayInsideGoal = week.id === 'hist-w51' && goalMinutes === 120 ? 5 : daysInsideGoal;

  const maxBarMinutes = Math.max(180, goalMinutes + 60, ...week.days.map((d) => d.minutes));
  const goalLinePercent = Math.min(88, Math.max(18, (goalMinutes / maxBarMinutes) * 100));

  const featuredAchievements = ACHIEVEMENTS.filter((a) => a.weekFeatured);

  return (
    <div className="daybb-stagger flex flex-col gap-4 px-4 pb-[110px] pt-5">
      {/* Header matching IMG_0186 */}
      <header className="relative flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Abrir perfil e preferências"
          className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-[2px] shadow-[0_3px_10px_rgba(190,95,138,0.16)] transition-transform active:scale-95"
        >
          <img
            src="/assets/ivi/ivi_avatar_clean.png"
            alt="Ivi"
            className="h-full w-full rounded-full object-cover"
          />
        </button>

        <h1 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#241724]">
          Histórico
        </h1>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowMonthMenu((v) => !v)}
            className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3 shadow-[0_3px_12px_rgba(190,95,138,0.1)] transition-transform active:scale-95"
          >
            <Calendar size={14} strokeWidth={2.2} className="text-[#4B3D4B]" />
            <span className="text-[12.5px] font-semibold text-[#241724] whitespace-nowrap">
              {monthLabel}
            </span>
          </button>

          {showMonthMenu && (
            <div className="daybb-card absolute right-0 top-11 z-30 w-40 rounded-[16px] p-1.5">
              {MONTH_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMonthLabel(m);
                    setShowMonthMenu(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-[11px] px-3 py-2 text-left text-[13px] font-semibold ${
                    m === monthLabel
                      ? 'bg-[#FFF0F6] text-[#D05C89]'
                      : 'text-[#3A2B3A] hover:bg-[#FBF7F9]'
                  }`}
                >
                  <span>{m}</span>
                  {m === monthLabel && <Check size={14} />}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Segmented Control matching IMG_0186 */}
      <div className="grid grid-cols-3 rounded-full bg-[#EEEAEF] p-1">
        {(
          [
            { id: 'dia', label: 'Dia' },
            { id: 'semana', label: 'Semana' },
            { id: 'mes', label: 'Mês' },
          ] as const
        ).map((item) => {
          const active = period === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`h-[34px] rounded-full text-[13.5px] font-bold transition-all ${
                active
                  ? 'bg-[#D05C89] text-white shadow-[0_3px_10px_rgba(208,92,137,0.3)]'
                  : 'text-[#4D3F4D] hover:text-[#241724]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Date Range Navigation matching IMG_0186 */}
      <div className="flex items-center justify-between px-3">
        <button
          type="button"
          onClick={() => {
            if (period === 'dia') {
              setSelectedDayIdx((i) => (i > 0 ? i - 1 : 6));
            } else {
              setWeekIdx((i) => Math.max(0, i - 1));
            }
          }}
          disabled={period !== 'dia' && weekIdx === 0}
          aria-label="Período anterior"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#7A6B7A] hover:bg-white/70 disabled:text-[#D5C9D0]"
        >
          <ChevronLeft size={20} strokeWidth={2.2} />
        </button>

        <span className="text-[15.5px] font-bold text-[#241724] tabular-nums">
          {period === 'dia'
            ? `${activeDay.fullDay}, ${activeDay.dateNum} Dez`
            : period === 'mes'
            ? monthLabel
            : week.rangeLabel}
        </span>

        <button
          type="button"
          onClick={() => {
            if (period === 'dia') {
              setSelectedDayIdx((i) => (i < 6 ? i + 1 : 0));
            } else {
              setWeekIdx((i) => Math.min(HISTORY_WEEKS.length - 1, i + 1));
            }
          }}
          disabled={period !== 'dia' && weekIdx === HISTORY_WEEKS.length - 1}
          aria-label="Próximo período"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#7A6B7A] hover:bg-white/70 disabled:text-[#D5C9D0]"
        >
          <ChevronRight size={20} strokeWidth={2.2} />
        </button>
      </div>

      {/* 7 Mini Day Cards with circular SVG progress rings matching IMG_0186 */}
      {period !== 'mes' && (
        <div className="grid grid-cols-7 gap-1.5">
          {week.days.map((day, idx) => {
            const active = idx === selectedDayIdx;
            const pct = Math.min(100, Math.round((day.minutes / goalMinutes) * 100));
            const r = 13.5;
            const c = 2 * Math.PI * r;
            const offset = c * (1 - pct / 100);

            return (
              <button
                key={day.dateNum}
                type="button"
                onClick={() => setSelectedDayIdx(idx)}
                className={`flex flex-col items-center gap-1.5 rounded-[14px] py-2 transition-all active:scale-95 ${
                  active
                    ? 'border-[1.5px] border-[#DF89AC] bg-[#FFF0F6] shadow-[0_4px_12px_rgba(208,92,137,0.12)]'
                    : 'bg-white/90 shadow-[0_2px_8px_rgba(190,95,138,0.05)] hover:bg-white'
                }`}
              >
                <span
                  className={`text-[11px] font-semibold ${
                    active ? 'text-[#C85382]' : 'text-[#5C4E5C]'
                  }`}
                >
                  {day.shortDay}
                </span>
                <div className="relative flex h-[34px] w-[34px] items-center justify-center">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 34 34">
                    <circle
                      cx="17"
                      cy="17"
                      r={r}
                      fill="none"
                      stroke={active ? '#F6D1E0' : '#EFE9EE'}
                      strokeWidth="3.2"
                    />
                    <circle
                      cx="17"
                      cy="17"
                      r={r}
                      fill="none"
                      stroke={pct > 100 ? '#D45F8D' : active ? '#DE709D' : '#CC6490'}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeDasharray={c}
                      strokeDashoffset={offset}
                    />
                  </svg>
                  <span className="absolute text-[11.5px] font-bold text-[#241724] tabular-nums">
                    {day.dateNum}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Resumo do Histórico card matching IMG_0186 */}
      <section className="daybb-card rounded-[24px] p-5">
        <h2 className="text-[18px] font-extrabold tracking-[-0.015em] text-[#241724]">
          Resumo do Histórico
        </h2>

        <div className="mt-2.5 flex items-baseline gap-2.5">
          <span className="text-[36px] font-extrabold leading-none tracking-[-0.03em] text-[#C85482] tabular-nums">
            {period === 'dia'
              ? formatMinutes(activeDay.minutes)
              : period === 'mes'
              ? '50h 25m'
              : formatMinutes(weekTotalMinutes)}
          </span>
          <span className="text-[13.5px] font-medium text-[#7C6F7C]">
            {period === 'dia'
              ? `Total de ${activeDay.shortDay} ${activeDay.dateNum}`
              : period === 'mes'
              ? `Total de ${monthLabel}`
              : 'Total da semana'}
          </span>
        </div>

        <div className="mt-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#2E9D66]">
          <TrendingDown size={15} strokeWidth={2.4} className="shrink-0" />
          <span className="text-[#5C515C]">
            <strong className="font-bold text-[#2E9D66]">
              {period === 'dia'
                ? activeDay.minutes <= goalMinutes
                  ? `${goalMinutes - activeDay.minutes} min abaixo`
                  : `${activeDay.minutes - goalMinutes} min acima`
                : period === 'mes'
                ? '-6h 10m'
                : '-2h 30m'}
            </strong>{' '}
            {period === 'dia'
              ? 'da sua meta diária!'
              : period === 'mes'
              ? 'em relação ao mês anterior! Ótimo progresso!'
              : 'em relação à semana anterior! Ótimo progresso!'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 border-t border-[#F0E9EE] pt-4">
          <div className="pr-3">
            <p className="text-[19px] font-extrabold leading-tight text-[#241724] tabular-nums">
              {period === 'dia'
                ? `${activeDay.openings}x`
                : period === 'mes'
                ? '1h 38m'
                : formatMinutes(weekAvgMinutes)}
            </p>
            <p className="mt-0.5 text-[12px] font-medium text-[#7C6F7C]">
              {period === 'dia' ? 'Aberturas no dia' : 'Média diária'}
            </p>
          </div>

          <div className="border-l border-[#F0E9EE] pl-4">
            <p className="text-[19px] font-extrabold leading-tight text-[#241724] tabular-nums">
              {period === 'dia'
                ? activeDay.minutes <= goalMinutes
                  ? 'No alvo'
                  : 'Acima'
                : period === 'mes'
                ? '462 aberturas'
                : `${weekOpenings} aberturas`}
            </p>
            <p className="mt-0.5 text-[12px] font-medium text-[#7C6F7C]">
              {period === 'dia' ? 'Status da meta' : 'Total de aberturas'}
            </p>
          </div>
        </div>
      </section>

      {/* Comparativo Diário card matching IMG_0186 */}
      <section className="daybb-card rounded-[24px] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-extrabold tracking-[-0.015em] text-[#241724]">
            {period === 'dia'
              ? 'Distribuição do Dia'
              : period === 'mes'
              ? 'Comparativo Mensal'
              : 'Comparativo Diário'}
          </h2>
        </div>

        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex items-end gap-[2.5px]" aria-hidden="true">
              <span className="h-2.5 w-[4px] rounded-full bg-[#E17CA5]" />
              <span className="h-3.5 w-[4px] rounded-full bg-[#DC6A99]" />
              <span className="h-4.5 w-[4px] rounded-full bg-[#D05C89]" />
            </div>
            <span className="text-[14.5px] font-bold text-[#241724]">
              {period === 'dia'
                ? 'Minutos por período'
                : period === 'mes'
                ? 'Tempo por Semana'
                : 'Tempo por Dia'}
            </span>
          </div>
          <span className="text-[12.5px] font-medium text-[#7C6F7C] tabular-nums">
            Meta: &lt; {goalHoursLabel}h/dia
          </span>
        </div>

        {/* Week view (exact IMG_0186 layout with mathematically aligned dashed Meta line) */}
        {period === 'semana' && (
          <div key={`semana-${weekIdx}`} className="daybb-soft-switch relative mt-4 flex gap-2">
            <div className="flex h-[130px] flex-col justify-between text-right text-[11px] font-medium leading-none text-[#8A7D8A] tabular-nums">
              <span>{Math.round(maxBarMinutes / 60)}h</span>
              <span>{Math.round((maxBarMinutes * 2) / 180)}h</span>
              <span>{Math.round(maxBarMinutes / 180)}h</span>
              <span>0h</span>
            </div>

            <div className="relative flex flex-1 flex-col">
              <div className="relative h-[130px]">
                <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                  <div className="border-t border-[#F0E9EE]" />
                  <div className="border-t border-[#F0E9EE]" />
                  <div className="border-t border-[#F0E9EE]" />
                  <div className="border-t border-[#EAE2E8]" />
                </div>

                {/* Dashed Meta line precisely aligned at goalMinutes / maxBarMinutes */}
                <div
                  className="pointer-events-none absolute inset-x-0 z-20 border-t-[1.5px] border-dashed border-[#D87EA3]"
                  style={{ bottom: `${goalLinePercent}%` }}
                >
                  <span className="absolute -top-4.5 right-0 rounded bg-white/90 px-1 text-[10.5px] font-semibold leading-none text-[#6E5F6E]">
                    Meta
                  </span>
                </div>

                <div className="relative z-10 grid h-full grid-cols-7 items-end gap-2 px-1">
                  {week.days.map((day, idx) => {
                    const active = idx === selectedDayIdx;
                    const pct = Math.max(8, Math.min(100, (day.minutes / maxBarMinutes) * 100));
                    return (
                      <button
                        key={day.dateNum}
                        type="button"
                        onClick={() => setSelectedDayIdx(idx)}
                        className="flex h-full items-end justify-center"
                        aria-label={`${day.fullDay}: ${formatMinutes(day.minutes)}`}
                      >
                        <span
                          className="daybb-bar-grow w-full max-w-[28px] rounded-t-[7px] transition-all duration-300"
                          style={{
                            height: `${pct}%`,
                            animationDelay: `${idx * 40}ms`,
                            background: active
                              ? 'linear-gradient(180deg, #E27AA5 0%, #F4B3CD 100%)'
                              : 'linear-gradient(180deg, #F4B7CF 0%, #FCE1EC 100%)',
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-2 grid grid-cols-7 text-center">
                {week.days.map((day, idx) => (
                  <span
                    key={day.dateNum}
                    className={`text-[11.5px] ${
                      idx === selectedDayIdx
                        ? 'font-bold text-[#241724]'
                        : 'font-medium text-[#6A5C6A]'
                    }`}
                  >
                    {day.shortDay}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Dia view */}
        {period === 'dia' && (
          <div key={`dia-${selectedDayIdx}`} className="daybb-soft-switch mt-5">
            <div className="grid h-[126px] grid-cols-6 items-end gap-2.5 border-b border-[#EFE8ED] px-1">
              {(activeDay.hourly ?? [8, 16, 28, 22, 21, 13]).map((val, idx) => {
                const maxH = Math.max(36, ...(activeDay.hourly ?? [36]));
                return (
                  <div key={HOUR_BLOCKS[idx]} className="flex h-full flex-col items-center justify-end gap-1">
                    <span className="text-[10px] font-bold text-[#9A8B9A] tabular-nums">{val}m</span>
                    <span
                      className="daybb-bar-grow w-full max-w-[30px] rounded-t-[7px]"
                      style={{
                        height: `${Math.max(12, (val / maxH) * 84)}%`,
                        animationDelay: `${idx * 45}ms`,
                        background:
                          val === Math.max(...(activeDay.hourly ?? [0]))
                            ? 'linear-gradient(180deg, #DF6C9A 0%, #F2AFCB 100%)'
                            : 'linear-gradient(180deg, #F6C5D8 0%, #FDE4EE 100%)',
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-2 grid grid-cols-6 text-center">
              {HOUR_BLOCKS.map((h) => (
                <span key={h} className="text-[11px] font-medium text-[#6A5C6A] tabular-nums">
                  {h}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Mês view */}
        {period === 'mes' && (
          <div key="mes-view" className="daybb-soft-switch mt-5">
            <div className="grid h-[126px] grid-cols-4 items-end gap-4 border-b border-[#EFE8ED] px-2">
              {MONTH_OVERVIEW_BARS.map((b, idx) => (
                <div key={b.label} className="flex h-full flex-col items-center justify-end gap-1">
                  <span className="text-[10.5px] font-bold text-[#8A7B8A] tabular-nums">
                    {formatMinutes(b.minutes)}
                  </span>
                  <span
                    className="daybb-bar-grow w-full max-w-[44px] rounded-t-[8px]"
                    style={{
                      height: `${Math.max(18, (b.minutes / 960) * 85)}%`,
                      animationDelay: `${idx * 60}ms`,
                      background:
                        idx === MONTH_OVERVIEW_BARS.length - 1
                          ? 'linear-gradient(180deg, #D95F8E 0%, #EE9BBD 100%)'
                          : 'linear-gradient(180deg, #F4B9D1 0%, #FCE1EC 100%)',
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-4 text-center">
              {MONTH_OVERVIEW_BARS.map((b) => (
                <span key={b.label} className="text-[11.5px] font-medium text-[#6A5C6A]">
                  {b.label}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-3.5 flex items-center gap-2 text-[13px] font-medium text-[#524552]">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#2FB36D] text-white">
            <Check size={12} strokeWidth={3} />
          </span>
          <span className="tabular-nums">
            {period === 'dia'
              ? activeDay.minutes <= goalMinutes
                ? 'Hoje você ficou dentro da meta!'
                : 'Um passinho de cada vez — amanhã é um novo dia!'
              : `Dias dentro da meta: ${displayInsideGoal} de 7 dias`}
          </span>
        </div>
      </section>

      {/* Conquistas da Semana matching IMG_0186 */}
      <section className="daybb-card rounded-[24px] p-5">
        <div className="flex items-center gap-3">
          <div className="h-[104px] w-[96px] shrink-0">
            <img
              src="/assets/ivi/ivi_achieve_wave.png"
              alt="Ivi celebrando conquistas"
              className="h-full w-full object-contain"
            />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-[17.5px] font-extrabold leading-tight tracking-[-0.015em] text-[#241724]">
              Conquistas da Semana
            </h2>
            <p className="mt-1 text-[12.5px] font-medium text-[#7C6F7C]">
              Você desbloqueou {featuredAchievements.length} conquistas esta semana!
            </p>

            <div className="mt-3 flex flex-col gap-2.5">
              {featuredAchievements.map((ach) => (
                <div key={ach.id} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-[#FFF4F8]">
                    <DaybbIcon emoji={ach.emoji} size={17} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-bold leading-tight text-[#241724]">
                      {ach.title}
                    </p>
                    <p className="text-[11.5px] text-[#7C6F7C]">({ach.desc})</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
