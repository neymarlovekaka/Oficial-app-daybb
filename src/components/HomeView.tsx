import { useState } from 'react';
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  Hourglass,
  MessageCircle,
  MessageSquareHeart,
  Play,
  Smartphone,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { HOME_WEEKS, formatMinutes } from '../data/daybbData';
import type { UserPreferences } from '../types/daybb';

interface HomeViewProps {
  preferences: UserPreferences;
  onStartFocus: () => void;
  onOpenProfile: () => void;
  onToggleSleepMode: () => void;
  onOpenRest: () => void;
  onOpenProgress: () => void;
}

export function HomeView({
  preferences,
  onStartFocus,
  onOpenProfile,
  onToggleSleepMode,
  onOpenRest,
  onOpenProgress,
}: HomeViewProps) {
  const [weekIdx, setWeekIdx] = useState(1); // "Esta Semana" (27 Dez – 2 Jan)
  const [selectedScreenDay, setSelectedScreenDay] = useState<number | null>(null);
  const [selectedOpenDay, setSelectedOpenDay] = useState<number | null>(null);
  const [appAdjustments, setAppAdjustments] = useState<Record<string, number>>({});
  const [activeAppId, setActiveAppId] = useState<string | null>(null);

  const week = HOME_WEEKS[weekIdx];
  const goalHours = Math.max(1, Math.round(preferences.dailyGoalMinutes / 60));

  const adjustedApps = week.topApps.map((app) => ({
    ...app,
    minutes: Math.max(0, app.minutes + (appAdjustments[app.id] ?? 0)),
  }));
  const appDeltaSum = adjustedApps.reduce((acc, app, i) => acc + (app.minutes - week.topApps[i].minutes), 0);

  // Total/average screen time matching IMG_0184: "1h 42m" peak display for default week
  const peakDayMinutes = Math.max(...week.days.map((d) => d.minutes));
  const displayScreenTime =
    week.id === '2026-w53'
      ? formatMinutes(Math.max(0, 102 + preferences.extraMinutesToday + appDeltaSum))
      : formatMinutes(Math.max(0, peakDayMinutes + appDeltaSum));
  const displayAvg =
    week.id === '2026-w53'
      ? '22 min'
      : formatMinutes(Math.round(week.days.reduce((a, b) => a + b.minutes, 0) / 7));

  const maxChartMinutes = Math.max(180, goalHours * 60, peakDayMinutes);
  const maxOpenings = Math.max(36, ...week.days.map((d) => d.openings));
  const maxAppMin = Math.max(60, ...adjustedApps.map((a) => a.minutes));

  const todayMinutesNum = Math.max(0, 102 + preferences.extraMinutesToday + appDeltaSum);
  const dynamicGoalPct =
    week.id === '2026-w53'
      ? Math.min(100, Math.round((todayMinutesNum / Math.max(1, preferences.dailyGoalMinutes)) * 100))
      : week.dailyGoalPercent;

  const ringRadius = 30;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - dynamicGoalPct / 100);

  const adjustApp = (appId: string, delta: number) => {
    setAppAdjustments((prev) => ({
      ...prev,
      [appId]: (prev[appId] ?? 0) + delta,
    }));
  };

  return (
    <div className="daybb-stagger flex flex-col gap-4 px-4 pb-[110px] pt-5">
      {/* Header matching IMG_0184 */}
      <header className="flex items-center justify-between gap-2">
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

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={weekIdx === 0}
            onClick={() => {
              setWeekIdx((i) => Math.max(0, i - 1));
              setSelectedScreenDay(null);
              setSelectedOpenDay(null);
            }}
            aria-label="Semana anterior"
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
              weekIdx === 0
                ? 'text-[#D6C5CF]'
                : 'text-[#C85382] hover:bg-white/70 active:scale-95'
            }`}
          >
            <ChevronLeft size={20} strokeWidth={2.5} />
          </button>

          <div className="flex flex-col items-center">
            <h1 className="text-[18px] font-extrabold leading-tight tracking-[-0.02em] text-[#241724] whitespace-nowrap">
              {week.label}
            </h1>
            <span className="text-[12.5px] font-medium text-[#7B6D7B] tabular-nums whitespace-nowrap">
              {week.rangeLabel}
            </span>
          </div>

          <button
            type="button"
            disabled={weekIdx === HOME_WEEKS.length - 1}
            onClick={() => {
              setWeekIdx((i) => Math.min(HOME_WEEKS.length - 1, i + 1));
              setSelectedScreenDay(null);
              setSelectedOpenDay(null);
            }}
            aria-label="Próxima semana"
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
              weekIdx === HOME_WEEKS.length - 1
                ? 'text-[#C7BFC7]'
                : 'text-[#C85382] hover:bg-white/70 active:scale-95'
            }`}
          >
            <ChevronRight size={20} strokeWidth={2.5} />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenProgress}
          className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-white px-3 shadow-[0_3px_12px_rgba(190,95,138,0.1)] transition-transform active:scale-95"
        >
          <span className="text-[14px] leading-none" aria-hidden="true">
            🔥
          </span>
          <span className="text-[13px] font-bold text-[#D56E25] tabular-nums whitespace-nowrap">
            {week.streakDays} dias
          </span>
        </button>
      </header>

      {/* Hero Greeting Card matching IMG_0184 */}
      <section className="daybb-card relative overflow-visible rounded-[24px] px-4 py-4">
        <div className="flex items-center gap-2">
          <div className="-my-3 -ml-1 h-[112px] w-[112px] shrink-0 overflow-hidden">
            <img
              src="/assets/ivi/ivi_hero_wave.png"
              alt="Ivi acenando"
              className="h-full w-full object-contain object-bottom"
            />
          </div>

          <div className="flex flex-1 flex-col gap-2.5 pr-1">
            <p className="text-[14.5px] font-bold leading-[1.32] text-[#241724]">
              Oi! Bom te ver! Que tal focar um pouco agora?
            </p>
            <button
              type="button"
              onClick={onStartFocus}
              className="flex h-[42px] w-full items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-[#F0C2D5] bg-[#FFF4F8] text-[14.5px] font-bold text-[#C95282] transition-all hover:bg-[#FEE8F1] active:scale-[0.98]"
            >
              <Timer size={17} strokeWidth={2.3} className="text-[#C95282]" />
              <span>Iniciar Foco</span>
            </button>
          </div>
        </div>
      </section>

      {/* Resumo da Semana card matching IMG_0184 */}
      <section className="daybb-card rounded-[24px] p-5">
        <div className="flex items-center gap-2">
          <div className="flex items-end gap-[2.5px] pb-[2px]" aria-hidden="true">
            <span className="h-2.5 w-[4px] rounded-full bg-[#E17CA5]" />
            <span className="h-3.5 w-[4px] rounded-full bg-[#DC6A99]" />
            <span className="h-4.5 w-[4px] rounded-full bg-[#D05C89]" />
          </div>
          <h2 className="text-[18px] font-extrabold tracking-[-0.015em] text-[#241724]">
            Resumo da Semana
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#FDE8F1]">
              <Clock size={21} strokeWidth={2.2} className="text-[#D45F8D]" />
            </span>
            <div className="min-w-0">
              <p className="text-[18px] font-extrabold leading-tight text-[#241724] tabular-nums">
                {displayScreenTime}
              </p>
              <p className="text-[11.5px] font-medium text-[#7C6F7C]">Tempo de Tela</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#E3F7EB]">
              <TrendingUp size={21} strokeWidth={2.2} className="text-[#2EAE6D]" />
            </span>
            <div className="min-w-0">
              <p className="text-[18px] font-extrabold leading-tight text-[#241724] tabular-nums">
                {displayAvg}
              </p>
              <p className="text-[11.5px] font-medium text-[#7C6F7C]">Média Diária</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#FFEEDB]">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F7A42D] text-white">
                <ArrowUp size={14} strokeWidth={3} />
              </span>
            </span>
            <div className="min-w-0">
              <p className="truncate text-[16.5px] font-extrabold leading-tight text-[#241724]">
                {week.peakDayName}
              </p>
              <p className="text-[11.5px] font-medium text-[#7C6F7C]">Dia de Pico</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#F1ECFA]">
              <Smartphone size={20} strokeWidth={2} className="text-[#8E68D4]" />
            </span>
            <div className="min-w-0">
              <p className="text-[18px] font-extrabold leading-tight text-[#241724] tabular-nums">
                {week.todayOpenings}
              </p>
              <p className="text-[11.5px] font-medium text-[#7C6F7C]">Aberturas</p>
            </div>
          </div>
        </div>
      </section>

      {/* Tempo de Tela bar chart matching IMG_0184 */}
      <section className="daybb-card rounded-[24px] p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Hourglass size={18} strokeWidth={2.2} className="text-[#D45F8D]" />
            <h2 className="text-[17.5px] font-extrabold tracking-[-0.015em] text-[#241724]">
              Tempo de Tela
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenProgress}
            className="text-[13px] font-medium text-[#7C6F7C] tabular-nums transition-colors hover:text-[#D05C89]"
          >
            Metas: {goalHours}h/dia
          </button>
        </div>

        <div className="relative mt-5 flex gap-2">
          {/* Y-axis labels */}
          <div className="flex h-[132px] flex-col justify-between text-right text-[11px] font-medium leading-none text-[#8A7D8A] tabular-nums">
            <span>{Math.round(maxChartMinutes / 60)}h</span>
            <span>{Math.round((maxChartMinutes * 2) / 180)}h</span>
            <span>{Math.round(maxChartMinutes / 180)}h</span>
            <span>0h</span>
          </div>

          {/* Plot area */}
          <div className="relative flex flex-1 flex-col">
            <div className="relative h-[132px]">
              {/* Horizontal grid lines */}
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                <div className="border-t border-[#F0E9EE]" />
                <div className="border-t border-[#F0E9EE]" />
                <div className="border-t border-[#F0E9EE]" />
                <div className="border-t border-[#EAE2E8]" />
              </div>

              {/* Bars */}
              <div className="relative z-10 grid h-full grid-cols-7 items-end gap-2 px-1">
              {week.days.map((day, idx) => {
                const isPeak = day.minutes === peakDayMinutes && day.minutes > 0;
                const isSelected = selectedScreenDay === idx;
                const pct =
                  day.minutes > 0 ? Math.max(10, (day.minutes / maxChartMinutes) * 100) : 0;

                return (
                  <button
                    key={day.shortDay}
                    type="button"
                    onClick={() => setSelectedScreenDay(isSelected ? null : idx)}
                    className="group relative flex h-full flex-col items-center justify-end"
                    aria-label={`${day.fullDay}: ${formatMinutes(day.minutes)}`}
                  >
                    {isSelected && (
                      <span className="absolute -top-6 z-20 whitespace-nowrap rounded-lg bg-[#241724] px-2 py-0.5 text-[10.5px] font-bold text-white tabular-nums shadow-sm">
                        {formatMinutes(day.minutes)}
                      </span>
                    )}
                    {day.minutes > 0 && (
                      <span
                        className="daybb-bar-grow w-full max-w-[30px] rounded-t-[8px] transition-all duration-300"
                        style={{
                          height: `${pct}%`,
                          animationDelay: `${idx * 45}ms`,
                          background:
                            isPeak || isSelected
                              ? 'linear-gradient(180deg, #DC6A99 0%, #F2AFCB 100%)'
                              : 'linear-gradient(180deg, #F8D1E2 0%, #FDE2EE 100%)',
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            </div>

            {/* X-axis labels */}
            <div className="mt-2 grid grid-cols-7 text-center">
              {week.days.map((day, idx) => (
                <span
                  key={day.shortDay}
                  className={`text-[11.5px] font-medium ${
                    selectedScreenDay === idx ? 'font-bold text-[#D05C89]' : 'text-[#5C4E5C]'
                  }`}
                >
                  {day.shortDay}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Aberturas bar chart matching IMG_0185 */}
      <section className="daybb-card rounded-[24px] p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone size={18} strokeWidth={2.2} className="text-[#D45F8D]" />
            <h2 className="text-[17.5px] font-extrabold tracking-[-0.015em] text-[#241724]">
              Aberturas
            </h2>
          </div>
          <span className="text-[13px] font-semibold text-[#5C4E5C] tabular-nums">
            {week.todayOpenings} hoje
          </span>
        </div>

        <div className="mt-5">
          <div className="relative grid h-[126px] grid-cols-7 items-end gap-2.5 border-b border-[#EFE8ED] px-1">
            {week.days.map((day, idx) => {
              const isSelected = selectedOpenDay === idx;
              const pct = day.openings > 0 ? Math.max(12, (day.openings / maxOpenings) * 100) : 0;

              return (
                <button
                  key={day.shortDay}
                  type="button"
                  onClick={() => setSelectedOpenDay(isSelected ? null : idx)}
                  className="relative flex h-full flex-col items-center justify-end"
                  aria-label={`${day.fullDay}: ${day.openings} aberturas`}
                >
                  {isSelected && (
                    <span className="absolute -top-6 z-20 whitespace-nowrap rounded-lg bg-[#241724] px-2 py-0.5 text-[10.5px] font-bold text-white tabular-nums shadow-sm">
                      {day.openings}x
                    </span>
                  )}
                  {day.openings > 0 && (
                    <span
                      className="daybb-bar-grow w-full max-w-[34px] rounded-t-[8px] transition-all duration-300"
                      style={{
                        height: `${pct}%`,
                        animationDelay: `${idx * 45}ms`,
                        background: 'linear-gradient(180deg, #FFC046 0%, #FCA11A 100%)',
                        opacity: day.shortDay === 'Qui' || day.shortDay === 'Ter' || day.shortDay === 'Seg' ? 1 : 0.85,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-2 grid grid-cols-7 text-center">
            {week.days.map((day, idx) => (
              <span
                key={day.shortDay}
                className={`text-[11.5px] font-medium ${
                  selectedOpenDay === idx ? 'font-bold text-[#E68B00]' : 'text-[#6A5C6A]'
                }`}
              >
                {day.shortDay}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Apps mais usados matching IMG_0185 */}
      <section className="daybb-card rounded-[24px] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-extrabold tracking-[-0.015em] text-[#241724]">
            Apps mais usados
          </h2>
          <span className="text-[11.5px] font-medium text-[#9A8B9A]">Toque para ajustar</span>
        </div>

        <div className="mt-4 flex flex-col gap-4">
          {adjustedApps.map((app) => {
            const pct = Math.min(100, Math.round((app.minutes / maxAppMin) * 100));
            const expanded = activeAppId === app.id;
            const styleMap = {
              social: {
                bg: 'bg-[#FDE8F1]',
                icon: <MessageSquareHeart size={20} strokeWidth={2.2} className="text-[#DE5F93]" />,
                bar: 'bg-[#E573A3]',
              },
              video: {
                bg: 'bg-[#FFEBE8]',
                icon: (
                  <span className="flex h-5 w-6 items-center justify-center rounded-[5px] bg-[#EF4444] text-white">
                    <Play size={11} fill="white" strokeWidth={0} />
                  </span>
                ),
                bar: 'bg-[#F67C74]',
              },
              messages: {
                bg: 'bg-[#E4F8E9]',
                icon: (
                  <MessageCircle
                    size={21}
                    strokeWidth={2}
                    fill="#34C759"
                    className="text-[#34C759]"
                  />
                ),
                bar: 'bg-[#F4BDC5]',
              },
            }[app.category];

            return (
              <div key={app.id} className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setActiveAppId(expanded ? null : app.id)}
                  className="flex w-full items-center gap-3 text-left transition-opacity active:opacity-80"
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] ${styleMap.bg}`}
                  >
                    {styleMap.icon}
                  </span>

                  <div className="flex flex-1 flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[14.5px] font-bold text-[#241724]">{app.name}</span>
                      <span className="text-[14px] font-bold text-[#241724] tabular-nums">
                        {app.minutes} min
                      </span>
                    </div>
                    <div className="h-[8px] w-full overflow-hidden rounded-full bg-[#F3ECF0]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${styleMap.bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </button>

                {expanded && (
                  <div className="ml-14 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => adjustApp(app.id, -5)}
                      className="rounded-full bg-[#F8F1F5] px-3 py-1 text-[12px] font-bold text-[#6E5F6E] active:scale-95"
                    >
                      −5 min
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustApp(app.id, 5)}
                      className="rounded-full bg-[#FFF0F6] px-3 py-1 text-[12px] font-bold text-[#C85382] active:scale-95"
                    >
                      +5 min
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustApp(app.id, 15)}
                      className="rounded-full bg-[#FFF0F6] px-3 py-1 text-[12px] font-bold text-[#C85382] active:scale-95"
                    >
                      +15 min
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Sequência & Metas matching IMG_0185 */}
      <section className="daybb-card relative overflow-hidden rounded-[24px] p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-[18px] font-extrabold tracking-[-0.015em] text-[#241724]">
              Sequência &amp; Metas
            </h2>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-[22px] leading-none" aria-hidden="true">
                🔥
              </span>
              <span className="text-[20px] font-extrabold tracking-[-0.02em] text-[#241724] tabular-nums">
                {week.streakDays} dias seguidos
              </span>
            </div>
            <p className="text-[13.5px] font-medium text-[#7C6F7C]">Sua melhor sequência!</p>
          </div>

          <div className="relative flex flex-col items-center">
            <img
              src="/assets/ivi/ivi_doodle.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 -right-1 h-11 w-11 object-contain"
            />
            <div className="relative mt-4 flex h-[74px] w-[74px] items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 74 74">
                <circle
                  cx="37"
                  cy="37"
                  r={ringRadius}
                  fill="none"
                  stroke="#F3E6EC"
                  strokeWidth="7"
                />
                <circle
                  cx="37"
                  cy="37"
                  r={ringRadius}
                  fill="none"
                  stroke="#DC73A0"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute text-[16px] font-extrabold text-[#241724] tabular-nums">
                {dynamicGoalPct}%
              </span>
            </div>
            <span className="mt-1 text-[11.5px] font-medium text-[#7C6F7C] whitespace-nowrap">
              da meta diária
            </span>
          </div>
        </div>
      </section>

      {/* Hora de descansar pink banner matching IMG_0185 */}
      <section className="flex items-center justify-between gap-3 rounded-[22px] bg-[#FEDFE7] px-4 py-3.5 shadow-[0_6px_20px_rgba(208,92,137,0.12)]">
        <button
          type="button"
          onClick={onOpenRest}
          className="flex flex-1 items-center gap-3 text-left"
        >
          <img
            src="/assets/ivi/ivi_sleep.png"
            alt="Ivi dormindo"
            className="h-[58px] w-[72px] shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="text-[17px] font-extrabold leading-tight tracking-[-0.015em] text-[#241724]">
              Hora de descansar
            </p>
            <p className="mt-0.5 truncate text-[13px] font-medium text-[#6B5461]">
              {preferences.sleepModeEnabled
                ? `Modo sono ativado às ${preferences.bedtime}`
                : 'Modo sono desativado'}
            </p>
          </div>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={preferences.sleepModeEnabled}
          aria-label="Ativar ou desativar modo sono"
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
      </section>
    </div>
  );
}
