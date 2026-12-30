import { useState } from 'react';
import { Bell, Check, ChevronLeft, Moon, Sparkles } from 'lucide-react';
import { PHONE_TIME_OPTIONS, PRIORITY_OPTIONS } from '../data/daybbData';
import { DaybbIcon } from './DaybbIcon';

interface OnboardingFlowProps {
  initialPriorities: string[];
  initialPhoneEstimate: string;
  onComplete: (data: {
    priorities: string[];
    dailyPhoneEstimate: string;
    notificationsEnabled: boolean;
  }) => void;
}

const TOTAL_STEPS = 6;

export function OnboardingFlow({
  initialPriorities,
  initialPhoneEstimate,
  onComplete,
}: OnboardingFlowProps) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const [priorities, setPriorities] = useState<string[]>(initialPriorities);
  const [phoneEstimate, setPhoneEstimate] = useState<string>(initialPhoneEstimate || '5-6');

  const goToStep = (nextStep: number) => {
    setDirection(nextStep >= step ? 'next' : 'prev');
    setStep(nextStep);
  };

  const selectedImpact =
    PHONE_TIME_OPTIONS.find((opt) => opt.id === phoneEstimate) ?? PHONE_TIME_OPTIONS[2];

  const togglePriority = (id: string) => {
    setPriorities((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleFinish = async (enableNotifications: boolean) => {
    let granted = false;
    if (enableNotifications && typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const res =
          Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();
        granted = res === 'granted';
      } catch {
        granted = false;
      }
    }
    onComplete({
      priorities: priorities.length > 0 ? priorities : ['screen-time'],
      dailyPhoneEstimate: phoneEstimate,
      notificationsEnabled: granted || enableNotifications,
    });
  };

  return (
    <div className="daybb-shell relative flex min-h-dvh w-full flex-col justify-between px-6 pb-8 pt-6">
      {/* Top bar with progress dots and optional back arrow */}
      <div className="relative flex h-10 items-center justify-center">
        {step > 0 && (
          <button
            type="button"
            onClick={() => goToStep(Math.max(0, step - 1))}
            aria-label="Voltar"
            className="absolute left-0 flex h-10 w-10 items-center justify-center rounded-full text-[#241724] transition-all hover:bg-white/60 active:scale-90"
          >
            <ChevronLeft size={24} strokeWidth={2.2} />
          </button>
        )}

        <div className="flex items-center gap-2" aria-label={`Etapa ${step + 1} de ${TOTAL_STEPS}`}>
          {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => idx <= step && goToStep(idx)}
              aria-label={`Ir para etapa ${idx + 1}`}
              className={`rounded-full transition-all duration-300 ease-out ${
                idx === step
                  ? 'h-2.5 w-6 bg-[#D05C89]'
                  : idx < step
                  ? 'h-2 w-2 bg-[#E3A9C1]'
                  : 'h-2 w-2 bg-[#DDD2DA]'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Step Content */}
      <div
        key={step}
        className={`${
          direction === 'next' ? 'daybb-slide-next' : 'daybb-slide-prev'
        } flex flex-1 flex-col items-center justify-between pt-2`}
      >
        {step === 0 && (
          <div className="flex w-full flex-1 flex-col items-center justify-between pt-6">
            <div className="flex flex-col items-center">
              {/* Speech Bubble */}
              <div className="relative mb-3 rounded-[22px] bg-white px-7 py-3.5 shadow-[0_8px_24px_rgba(190,95,138,0.12)]">
                <p className="flex items-center gap-1.5 text-[16px] font-semibold tracking-tight text-[#241724]">
                  <span>Oi! Sou a Ivi!</span>
                  <DaybbIcon name="bunny" size={20} />
                </p>
                <span
                  aria-hidden="true"
                  className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 rounded-[2px] bg-white"
                />
              </div>

              {/* Hero Ivi */}
              <img
                src="/assets/ivi/ivi_wave_sit.png"
                alt="Mascote Ivi acenando"
                className="daybb-float mt-1 h-[310px] w-auto max-w-[290px] object-contain"
              />
            </div>

            <div className="flex w-full flex-col items-center">
              <h1 className="text-center text-[31px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#241724] text-balance">
                Menos tempo de tela, mais vida
              </h1>
              <p className="mt-3 max-w-[330px] text-center text-[15.5px] leading-[1.52] text-[#6E5F6E]">
                A Ivi ajuda você a recuperar seu tempo — sem culpa, sem pressão, apenas incentivos
                gentis.
              </p>

              <button
                type="button"
                onClick={() => goToStep(1)}
                className="daybb-cta mt-8 h-[56px] w-full rounded-[16px] text-[17px] font-bold text-white"
              >
                Começar
              </button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="flex w-full flex-1 flex-col items-center justify-between pt-1">
            <div className="flex w-full flex-col items-center">
              <img
                src="/assets/ivi/ivi_cloud_think.png"
                alt="Ivi pensando em uma nuvem"
                className="h-[124px] w-auto object-contain"
                style={{
                  maskImage: 'linear-gradient(180deg, black 0%, black 88%, transparent 100%)',
                  WebkitMaskImage:
                    'linear-gradient(180deg, black 0%, black 88%, transparent 100%)',
                }}
              />
              <h1 className="mt-2 text-center text-[27px] font-extrabold leading-[1.18] tracking-[-0.02em] text-[#241724] text-balance">
                O que é mais importante para você?
              </h1>
              <p className="mt-2 text-center text-[15px] text-[#6E5F6E]">
                Escolha quantos quiser
              </p>

              <div className="mt-5 flex w-full flex-col gap-3">
                {PRIORITY_OPTIONS.map((opt) => {
                  const selected = priorities.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => togglePriority(opt.id)}
                      className={`flex h-[60px] w-full items-center justify-between rounded-[18px] px-5 text-left transition-all active:scale-[0.99] ${
                        selected
                          ? 'border-[1.5px] border-[#D05C89] bg-[#FFF2F7] shadow-[0_6px_18px_rgba(208,92,137,0.12)]'
                          : 'daybb-card-soft border border-transparent hover:border-[#F2C5D8]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <DaybbIcon emoji={opt.emoji} size={22} />
                        <span className="text-[16px] font-semibold text-[#241724]">
                          {opt.label}
                        </span>
                      </div>
                      {selected && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#D05C89] text-white">
                          <Check size={14} strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => goToStep(2)}
              className="daybb-cta mt-5 h-[56px] w-full rounded-[16px] text-[17px] font-bold text-white"
            >
              Continuar
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="flex w-full flex-1 flex-col items-center justify-between pt-2">
            <div className="flex w-full flex-col items-center">
              <img
                src="/assets/ivi/ivi_pillow_relax.png"
                alt="Ivi descansando com seu travesseiro"
                className="h-[158px] w-auto object-contain"
              />
              <h1 className="mt-3 text-center text-[27px] font-extrabold leading-[1.18] tracking-[-0.02em] text-[#241724] text-balance">
                Quanto tempo você passa no seu celular?
              </h1>
              <p className="mt-2 text-center text-[15px] text-[#6E5F6E]">
                Uma estimativa aproximada já serve
              </p>

              <div className="mt-5 flex w-full flex-col gap-3">
                {PHONE_TIME_OPTIONS.map((opt) => {
                  const selected = phoneEstimate === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPhoneEstimate(opt.id)}
                      className={`flex h-[60px] w-full items-center justify-between rounded-[18px] px-5 text-left transition-all active:scale-[0.99] ${
                        selected
                          ? 'border-[1.5px] border-[#D05C89] bg-[#FFF2F7] shadow-[0_6px_18px_rgba(208,92,137,0.12)]'
                          : 'daybb-card-soft border border-transparent hover:border-[#F2C5D8]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <DaybbIcon name="phone" size={21} />
                        <span className="text-[16px] font-semibold text-[#241724] tabular-nums">
                          {opt.label}
                        </span>
                      </div>
                      {selected && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#D05C89] text-white">
                          <Check size={14} strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => goToStep(3)}
              className="daybb-cta mt-5 h-[56px] w-full rounded-[16px] text-[17px] font-bold text-white"
            >
              Ver meu impacto
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="flex w-full flex-1 flex-col items-center justify-between pt-8">
            <div className="flex flex-col items-center">
              <div className="flex items-baseline gap-2">
                <span className="text-[68px] font-extrabold leading-none tracking-[-0.04em] text-[#CE5684] tabular-nums">
                  {selectedImpact.months}
                </span>
                <span className="text-[36px] font-extrabold leading-none tracking-[-0.02em] text-[#CE5684]">
                  {selectedImpact.months === 1 ? 'mês' : 'meses'}
                </span>
              </div>

              <p className="mt-2.5 text-center text-[20px] font-bold tracking-tight text-[#241724]">
                por ano olhando para a tela
              </p>

              <p className="mt-4 max-w-[330px] text-center text-[15px] leading-[1.55] text-[#6E5F6E]">
                Em média, passamos {selectedImpact.fraction} do ano conectados. Imagine o que você
                poderia realizar com{' '}
                <strong className="font-semibold text-[#514251]">
                  {selectedImpact.days} dias inteiros
                </strong>{' '}
                livres para você.
              </p>

              {/* Speech bubble */}
              <div className="relative mt-7 mb-2 rounded-[22px] bg-white px-7 py-3.5 shadow-[0_8px_24px_rgba(190,95,138,0.12)]">
                <p className="text-[15.5px] font-semibold tracking-tight text-[#241724]">
                  Vamos mudar isso juntos?
                </p>
                <span
                  aria-hidden="true"
                  className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 rounded-[2px] bg-white"
                />
              </div>

              <img
                src="/assets/ivi/ivi_dizzy.png"
                alt="Ivi cansada do excesso de tela"
                className="mt-1 h-[250px] w-auto object-contain"
              />
            </div>

            <button
              type="button"
              onClick={() => goToStep(4)}
              className="daybb-cta mt-6 h-[56px] w-full rounded-[16px] text-[17px] font-bold text-white"
            >
              Recuperar meu tempo
            </button>
          </div>
        )}

        {step === 4 && (
          <div className="flex w-full flex-1 flex-col items-center justify-between pt-2">
            <div className="flex w-full flex-col items-center">
              <img
                src="/assets/ivi/ivi_peace_stand.png"
                alt="Ivi animada fazendo sinal de paz"
                className="h-[195px] w-auto object-contain"
              />

              <h1 className="mt-3 text-center text-[27px] font-extrabold leading-[1.18] tracking-[-0.02em] text-[#241724]">
                Você não está só nessa
              </h1>
              <p className="mt-2 max-w-[320px] text-center text-[15px] leading-[1.45] text-[#6E5F6E]">
                Mais de 12.000 pessoas já estão recuperando seu tempo com a Ivi
              </p>

              {/* Expected first 7 days card */}
              <div className="daybb-card mt-5 w-full rounded-[22px] p-5">
                <p className="text-[14px] font-medium text-[#6E5F6E]">
                  O que esperar nos primeiros 7 dias:
                </p>

                <div className="mt-3.5 flex flex-col gap-3">
                  <div className="flex items-start gap-2.5 text-[14px] leading-[1.4] text-[#241724]">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF0F6]">
                      <DaybbIcon name="flower" size={16} />
                    </span>
                    <p>
                      <strong className="font-bold">Dia 1:</strong> Menos impulsos de abrir redes
                      sociais
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5 text-[14px] leading-[1.4] text-[#241724]">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF0F6]">
                      <DaybbIcon name="target" size={16} />
                    </span>
                    <p>
                      <strong className="font-bold">Dia 3:</strong> Mais foco e presença nas suas
                      tarefas
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5 text-[14px] leading-[1.4] text-[#241724]">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF8E1]">
                      <DaybbIcon name="heart" size={16} />
                    </span>
                    <p>
                      <strong className="font-bold">Dia 7:</strong> Menos cansaço mental e tempo de
                      tela reduzido
                    </p>
                  </div>
                </div>

                {/* Inner testimonial box matching IMG_0183 */}
                <div className="mt-4 rounded-[14px] border border-[#EFE7EC] bg-[#FFFCFE] p-3.5">
                  <p className="text-[12.5px] leading-[1.5] text-[#423542]">
                    <span className="mr-1.5 inline-flex items-center gap-0.5 align-middle" aria-label="5 estrelas">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <DaybbIcon key={i} name="star" size={13} />
                      ))}
                    </span>
                    “A Ivi me ajudou a cortar 2h por dia de scrolling sem parecer uma obrigação
                    chata. Recomendo muito!” — Mariana, 24 anos
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex w-full flex-col items-center">
              <button
                type="button"
                onClick={() => goToStep(5)}
                className="daybb-cta h-[56px] w-full rounded-[16px] text-[17px] font-bold text-white"
              >
                Continuar
              </button>
              <p className="mt-3 text-[13.5px] font-medium text-[#7C6D7C]">
                Pronto para dar o primeiro passo?
              </p>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="flex w-full flex-1 flex-col items-center justify-between pt-3">
            <div className="flex w-full flex-col items-center">
              <img
                src="/assets/ivi/ivi_hearts_happy.png"
                alt="Ivi feliz com corações"
                className="daybb-float h-[200px] w-auto object-contain"
              />

              <h1 className="mt-3 text-center text-[28px] font-extrabold leading-[1.18] tracking-[-0.02em] text-[#241724] text-balance">
                A Ivi ajuda você a manter o foco
              </h1>

              {/* Gentle reminders card matching IMG_0182 */}
              <div className="daybb-card mt-6 w-full rounded-[22px] p-5">
                <p className="text-[14.5px] font-medium text-[#6E5F6E]">
                  Alguns lembretes gentis, nunca spam:
                </p>

                <div className="mt-4 flex flex-col gap-4">
                  <div className="flex items-center gap-3.5">
                    <Bell size={21} strokeWidth={1.8} className="shrink-0 text-[#D05C89]" />
                    <span className="text-[15.5px] font-medium text-[#241724]">
                      Lembretes de tempo de foco
                    </span>
                  </div>
                  <div className="flex items-center gap-3.5">
                    <Moon size={21} strokeWidth={1.8} className="shrink-0 text-[#D05C89]" />
                    <span className="text-[15.5px] font-medium text-[#241724]">
                      Pausa para descansar antes de dormir
                    </span>
                  </div>
                  <div className="flex items-center gap-3.5">
                    <Sparkles size={21} strokeWidth={1.8} className="shrink-0 text-[#D05C89]" />
                    <span className="text-[15.5px] font-medium text-[#241724]">
                      Celebração das suas metas e conquistas
                    </span>
                  </div>
                </div>

                <p className="mt-5 text-[13.5px] leading-[1.45] text-[#837483]">
                  Apenas 2 a 3 por dia, no máximo. Respeitamos seu tempo.
                </p>
              </div>
            </div>

            <div className="mt-6 flex w-full flex-col items-center">
              <button
                type="button"
                onClick={() => handleFinish(true)}
                className="daybb-cta h-[56px] w-full rounded-[16px] text-[17px] font-bold text-white"
              >
                Ativar notificações
              </button>
              <button
                type="button"
                onClick={() => handleFinish(false)}
                className="mt-4 h-10 px-6 text-[15px] font-semibold text-[#7A6A7A] transition-colors hover:text-[#241724]"
              >
                Agora não
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
