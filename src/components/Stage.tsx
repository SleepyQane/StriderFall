import React, { useEffect, useState } from 'react';
import { getCrazyGamesDeviceType } from '../game/crazygames';

// Phones show the real PC interface: laid out on a virtual desktop screen, then scaled to fit.
const BASE_W = 800;
const BASE_H = 450;
export const isTouch = () => {
  if (typeof window === 'undefined') return false;
  const deviceType = getCrazyGamesDeviceType();
  if (deviceType) return deviceType !== 'desktop';
  return window.matchMedia('(pointer: coarse)').matches;
};

export function useViewport() {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [size, setSize] = useState(read);
  useEffect(() => {
    const update = () => setSize(read());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  return size;
}

export function Stage({ children }: { children: React.ReactNode }) {
  const { w, h } = useViewport();
  if (!window.matchMedia('(pointer: coarse), (max-width: 1099px), (max-height: 599px)').matches) return <>{children}</>;
  const scale = Math.min(1, w / BASE_W, h / BASE_H);
  // A transformed box also contains its `fixed` children, so every screen scales together
  const style = {
    width: w / scale,
    height: h / scale,
    transform: `scale(${scale})`,
    '--stage-h': `${h / scale}px`,
    '--stage-scale': scale,
  } as React.CSSProperties;
  return (
    <div className="ui-stage" style={style}>
      {children}
    </div>
  );
}

export function RotateNotice() {
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 bg-[#120a0c] p-8 text-center text-white">
      <div className="text-5xl">⟳</div>
      <p className="font-display text-xl font-bold uppercase">Rotate your phone</p>
      <p className="text-sm text-white/70">StriderFall plays in landscape.</p>
    </div>
  );
}
