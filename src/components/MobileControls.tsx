import { useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';

interface MobileControlsProps {
  onMove: (dx: number, dz: number) => void;
  onDash: () => void;
  dashReadyRatio: number;
}

export function MobileControls({ onMove, onDash, dashReadyRatio }: MobileControlsProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const maxR = 48;

  const releaseStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    // Horizontal steers, vertical drives forward/back to match the game's tank controls.
    onMove(dx / maxR, dy / maxR);
  };

  return (
    <div className="mobile-controls pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-end justify-between">
      <div className="mobile-control-group flex flex-col items-center gap-1">
        <div
          ref={baseRef}
          onPointerDown={(e) => {
            e.preventDefault();
            pointerIdRef.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            updateStick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (pointerIdRef.current === e.pointerId) releaseStick();
          }}
          onPointerCancel={releaseStick}
          onLostPointerCapture={releaseStick}
          aria-label="Movement joystick"
          className="mobile-joystick pointer-events-auto relative flex h-[124px] w-[124px] touch-none items-center justify-center rounded-full border-[3px] border-[#120a0c] bg-[#241619]/85 shadow-[0_0_0_2px_#a8844a,0_8px_24px_rgba(0,0,0,.45)]"
        >
          <div className="pointer-events-none absolute inset-3 rounded-full border border-white/15" />
          <div
            style={{ transform: `translate3d(${knob.x}px, ${knob.y}px, 0)` }}
            className="pointer-events-none h-[54px] w-[54px] rounded-full border-[3px] border-[#120a0c] bg-gradient-to-b from-[#b9c1ca] to-[#59636e] shadow-[0_3px_8px_rgba(0,0,0,.55)]"
          />
        </div>
        <span className="mobile-control-label font-display text-[10px] font-bold uppercase tracking-wider text-white">Move · Turn</span>
      </div>

      <div className="mobile-control-group flex flex-col items-center gap-1">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onDash();
          }}
          aria-label="Jump and dash"
          className={`mobile-jump pointer-events-auto flex h-[86px] w-[86px] touch-none flex-col items-center justify-center gap-0.5 rounded-full border-[3px] border-[#120a0c] font-display text-xs font-bold uppercase shadow-[0_0_0_2px_#a8844a,0_8px_24px_rgba(0,0,0,.45)] active:scale-95 ${
            dashReadyRatio >= 0.99
              ? 'bg-gradient-to-b from-[#f5ce72] to-[#a66b19] text-[#1b1114]'
              : 'bg-gradient-to-b from-[#65717d] to-[#303944] text-white'
          }`}
        >
          <ArrowUp className="h-7 w-7" />
          <span>Jump</span>
        </button>
        <span className="mobile-control-label font-display text-[10px] font-bold uppercase tracking-wider text-white">
          {dashReadyRatio >= 0.99 ? 'Ready' : 'Recharging'}
        </span>
      </div>
    </div>
  );
}
