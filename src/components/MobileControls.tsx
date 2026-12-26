import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';

interface MobileControlsProps {
  onMove: (dx: number, dz: number) => void;
  onDash: () => void;
  onSlideChange?: (active: boolean) => void;
  dashReadyRatio: number;
}

export function MobileControls({ onMove, onDash, onSlideChange, dashReadyRatio }: MobileControlsProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sliding, setSliding] = useState(false);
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

  const endSlide = () => {
    setSliding(false);
    onSlideChange?.(false);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between p-6">
      {/* Virtual Joystick */}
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
        className="pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border border-white/25 bg-[#0d1418]/60"
      >
        <div
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          className="h-12 w-12 rounded-full border border-white/50 bg-white/30"
        />
      </div>

      {/* Action Buttons: Slide (hold) & Jump */}
      <div className="flex items-end gap-3">
        <button
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setSliding(true);
            onSlideChange?.(true);
          }}
          onPointerUp={endSlide}
          onPointerCancel={endSlide}
          aria-label="Slide"
          className={`pointer-events-auto flex h-16 w-16 touch-none flex-col items-center justify-center gap-0.5 rounded-full border text-[11px] font-bold transition ${
            sliding
              ? 'scale-95 border-[#7dd3fc] bg-[#0c2738]/90 text-[#bae6fd]'
              : 'border-white/30 bg-[#0d1418]/80 text-white/80'
          }`}
        >
          <ArrowDown className="h-5 w-5" />
          <span>Slide</span>
        </button>

        <button
          onPointerDown={(e) => {
            e.preventDefault();
            onDash();
          }}
          aria-label="Jump"
          className={`pointer-events-auto flex h-20 w-20 touch-none flex-col items-center justify-center gap-0.5 rounded-full border text-xs font-bold transition ${
            dashReadyRatio >= 0.99
              ? 'border-[#d8b468] bg-[#241c10]/85 text-[#f0d394] active:scale-95'
              : 'border-white/20 bg-[#0d1418]/70 text-white/50'
          }`}
        >
          <ArrowUp className="h-6 w-6" />
          <span>Jump</span>
        </button>
      </div>
    </div>
  );
}
