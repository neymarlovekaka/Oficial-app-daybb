import { useEffect } from 'react';
import { Sparkles } from 'lucide-react';

export interface CelebrationPayload {
  id: number;
  label: string;
  tone: 'check' | 'milestone' | 'newday';
}

interface CelebrationBurstProps {
  event: CelebrationPayload | null;
  onDone: () => void;
}

const BURST_PARTICLES = [
  { dx: '-58px', dy: '-38px', color: '#E02875', delay: '0ms', size: 7 },
  { dx: '56px', dy: '-36px', color: '#F5B727', delay: '20ms', size: 7 },
  { dx: '-42px', dy: '-54px', color: '#FF7EB6', delay: '40ms', size: 6 },
  { dx: '42px', dy: '-52px', color: '#34B370', delay: '30ms', size: 6 },
  { dx: '-72px', dy: '-8px', color: '#FBBF24', delay: '55ms', size: 5 },
  { dx: '72px', dy: '-10px', color: '#FF5EA3', delay: '45ms', size: 5 },
  { dx: '0px', dy: '-62px', color: '#C084FC', delay: '10ms', size: 7 },
  { dx: '-24px', dy: '-44px', color: '#FB7185', delay: '35ms', size: 5 },
  { dx: '24px', dy: '-46px', color: '#60A5FA', delay: '25ms', size: 5 },
  { dx: '-52px', dy: '14px', color: '#F472B6', delay: '60ms', size: 5 },
  { dx: '52px', dy: '16px', color: '#FBBF24', delay: '50ms', size: 5 },
  { dx: '0px', dy: '-32px', color: '#FFE066', delay: '15ms', size: 6 },
];

export function CelebrationBurst({ event, onDone }: CelebrationBurstProps) {
  useEffect(() => {
    if (!event) return;
    const ms = event.tone === 'milestone' ? 1900 : event.tone === 'newday' ? 2600 : 1350;
    const t = window.setTimeout(onDone, ms);
    return () => window.clearTimeout(t);
  }, [event, onDone]);

  if (!event) return null;

  const isMilestone = event.tone === 'milestone';
  const isNewDay = event.tone === 'newday';

  return (
    <div
      key={event.id}
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[max(74px,env(safe-area-inset-top))] z-[90] flex justify-center px-4"
    >
      <div className="relative flex items-center justify-center">
        {(isMilestone || event.tone === 'check') &&
          (isMilestone ? BURST_PARTICLES : BURST_PARTICLES.slice(0, 7)).map((p, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className="daybb-confetti-piece absolute rounded-full"
              style={
                {
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  backgroundColor: p.color,
                  animationDelay: p.delay,
                  '--dx': p.dx,
                  '--dy': p.dy,
                } as React.CSSProperties
              }
            />
          ))}

        <div
          className={`daybb-float-points flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-extrabold shadow-[0_10px_28px_rgba(224,40,117,0.32)] ${
            isMilestone
              ? 'bg-gradient-to-r from-[#E02875] via-[#EC4899] to-[#F59E0B] text-white'
              : isNewDay
              ? 'bg-white text-[#C91F67] ring-2 ring-[#F5BDD7]'
              : 'bg-[#E02875] text-white'
          }`}
        >
          <Sparkles size={14} strokeWidth={2.5} className="shrink-0" />
          <span>{event.label}</span>
        </div>
      </div>
    </div>
  );
}
