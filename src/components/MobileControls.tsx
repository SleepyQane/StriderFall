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
  const maxR = 40;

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
    onMove(dx / maxR, dy / maxR);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between p-6">
      {/* Virtual Joystick: Up/Down moves forward & back, Left/Right turns hero & camera */}
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          pointerIdRef.current = null;
          setKnob({ x: 0, y: 0 });
          onMove(0, 0);
        }}
        onPointerCancel={() => {
          pointerIdRef.current = null;
          setKnob({ x: 0, y: 0 });
          onMove(0, 0);
        }}
        className="pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border-[3px] border-[#0b0e12] bg-[#1f242a]/78 shadow-[0_0_0_2px_#5e6873]"
      >
        <div
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          className="h-12 w-12 rounded-full border-[3px] border-[#0b0e12] bg-[#7e8996]/90"
        />
      </div>

      {/* Jump Action Button */}
      <button
        onPointerDown={(e) => {
          e.preventDefault();
          onDash();
        }}
        aria-label="Jump"
        className={`pointer-events-auto flex h-20 w-20 touch-none flex-col items-center justify-center gap-0.5 rounded-full font-display text-[11px] font-bold uppercase transition ${
          dashReadyRatio >= 0.99
            ? 'px-btn-gold active:scale-95'
            : 'px-btn opacity-65'
        }`}
      >
        <ArrowUp className="h-6 w-6" />
        <span>Jump</span>
      </button>
    </div>
  );
}
