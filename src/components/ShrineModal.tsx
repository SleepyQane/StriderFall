import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Crosshair,
  Flame,
  Heart,
  Magnet,
  Shield,
  Sparkles,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';
import { sound } from '../game/audio';
import { RARITY_CONFIG } from '../game/data';
import { ShrineChoice } from '../game/types';

interface ShrineModalProps {
  choices: ShrineChoice[];
  onSelect: (id: string) => void;
}

function ShrineStatIcon({ kind, className }: { kind: ShrineChoice['applyKind']; className?: string }) {
  switch (kind) {
    case 'damage':
      return <Swords className={className} />;
    case 'attack_speed':
      return <Zap className={className} />;
    case 'move_speed':
    case 'jump':
      return <Wind className={className} />;
    case 'max_hp':
      return <Heart className={className} />;
    case 'crit_chance':
    case 'crit_dmg':
      return <Crosshair className={className} />;
    case 'area':
      return <Flame className={className} />;
    case 'pickup':
      return <Magnet className={className} />;
    case 'gold':
      return <Coins className={className} />;
    case 'armor':
    case 'shield':
      return <Shield className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export function ShrineModal({ choices, onSelect }: ShrineModalProps) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setPickedId(null);
  }, [choices]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handlePick = useCallback(
    (id: string) => {
      if (pickedId) return;
      setPickedId(id);
      sound.playSelect();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        onSelect(id);
      }, 150);
    },
    [onSelect, pickedId]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1' && choices[0]) handlePick(choices[0].id);
      else if (e.key === '2' && choices[1]) handlePick(choices[1].id);
      else if (e.key === '3' && choices[2]) handlePick(choices[2].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choices, handlePick]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="flex w-full max-w-4xl flex-col items-center gap-6">
        <div className="text-center">
          <div className="text-xs font-semibold tracking-widest uppercase text-[#7dd3fc]">
            Charge Shrine Awakened
          </div>
          <h2 className="font-display mt-1 text-3xl font-bold tracking-wide text-[#ebe7df] sm:text-4xl">
            Claim a blessing
          </h2>
        </div>

        <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-3">
          {choices.map((c, idx) => {
            const rarity = RARITY_CONFIG[c.rarity];
            const isPicked = pickedId === c.id;
            const isDimmed = pickedId !== null && !isPicked;

            return (
              <button
                key={c.id}
                data-sfx="none"
                onClick={() => handlePick(c.id)}
                disabled={pickedId !== null}
                style={{
                  backgroundColor: rarity.bg,
                  borderColor: isPicked ? '#7dd3fc' : rarity.border,
                }}
                className={`group flex flex-col items-center gap-4 rounded-xl border-2 px-5 py-7 text-center transition duration-150 ${
                  isPicked
                    ? 'scale-[1.03] shadow-[0_0_28px_rgba(125,211,252,0.35)]'
                    : isDimmed
                    ? 'opacity-40'
                    : 'hover:-translate-y-1 hover:shadow-xl'
                }`}
              >
                <div className="flex w-full items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                  <span style={{ color: rarity.color }}>{rarity.label}</span>
                  <span className="font-mono-num rounded border border-white/15 bg-black/35 px-1.5 py-0.5 text-white/70">
                    {idx + 1}
                  </span>
                </div>

                <div
                  className="flex h-16 w-16 items-center justify-center rounded-full border-2 bg-black/45"
                  style={{ borderColor: c.color, color: c.color }}
                >
                  <ShrineStatIcon kind={c.applyKind} className="h-8 w-8" />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="font-display text-lg font-bold text-[#ebe7df]">{c.name}</div>
                  <div
                    className="font-mono-num text-sm font-extrabold tracking-wide"
                    style={{ color: c.color }}
                  >
                    {c.statLabel}
                  </div>
                  <div className="mt-1 text-xs leading-relaxed text-white/70">{c.description}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
