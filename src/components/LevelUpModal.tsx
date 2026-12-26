import { useCallback, useEffect, useRef, useState } from 'react';
import { Ban, RefreshCw } from 'lucide-react';
import { RARITY_CONFIG } from '../game/data';
import { sound } from '../game/audio';
import { ActiveSynergyState, UpgradeChoice } from '../game/types';
import { CategoryIcon, WeaponIcon } from './GameIcons';
import { UpgradeArtwork } from './UpgradeArtwork';

interface LevelUpModalProps {
  level: number;
  queueCount: number;
  choices: UpgradeChoice[];
  rerollsLeft: number;
  banishesLeft: number;
  activeSynergies: ActiveSynergyState[];
  onSelect: (id: string) => void;
  onReroll: () => void;
  onBanish: (id: string) => void;
}

export function LevelUpModal({
  level,
  queueCount,
  choices,
  rerollsLeft,
  banishesLeft,
  activeSynergies,
  onSelect,
  onReroll,
  onBanish,
}: LevelUpModalProps) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setPickedId(null);
  }, [choices]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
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
      }, 175);
    },
    [onSelect, pickedId]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1' && choices[0]) handlePick(choices[0].id);
      else if (e.key === '2' && choices[1]) handlePick(choices[1].id);
      else if (e.key === '3' && choices[2]) handlePick(choices[2].id);
      else if ((e.key === 'r' || e.key === 'R') && rerollsLeft > 0 && !pickedId) onReroll();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choices, handlePick, onReroll, pickedId, rerollsLeft]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="flex w-full max-w-5xl flex-col items-center gap-6">
        <div className="text-center">
          <div className="text-xs font-semibold tracking-widest uppercase text-[#d8b468]">
            Level {level} Reached{queueCount > 1 ? ` · ${queueCount} Choices Remaining` : ''}
          </div>
          <h2 className="font-display mt-1 text-3xl font-bold tracking-wide text-[#ebe7df] sm:text-4xl">
            Choose an upgrade
          </h2>
          {activeSynergies.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              {activeSynergies.map((s) => (
                <span
                  key={s.id}
                  style={{
                    borderColor: s.active ? s.color : 'rgba(255,255,255,0.16)',
                    color: s.active ? s.color : 'rgba(255,255,255,0.65)',
                  }}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                    s.active ? 'bg-white/10' : 'bg-black/35'
                  }`}
                >
                  {s.label} {s.count}/{s.target}
                  {s.active ? ` · ${s.bonus}` : ''}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-3">
          {choices.map((c, idx) => {
            const rarity = RARITY_CONFIG[c.rarity];
            const isEvo = c.category === 'evolution';
            const isLegendary = c.rarity === 'legendary' || isEvo;
            const isPicked = pickedId === c.id;
            const isDimmed = pickedId !== null && !isPicked;
            const borderColor = isEvo ? '#d8b468' : rarity.border;
            const canBanish = !isEvo && banishesLeft > 0 && pickedId === null;

            return (
              <div key={c.id} className="relative flex flex-col">
                <button
                  data-sfx="none"
                  onClick={() => handlePick(c.id)}
                  disabled={pickedId !== null}
                  style={{
                    backgroundColor: rarity.bg,
                    borderColor,
                    boxShadow: isLegendary
                      ? `0 0 28px ${borderColor}40, inset 0 1px 0 rgba(255,255,255,0.22)`
                      : `0 12px 28px rgba(0,0,0,0.42), 0 0 18px ${borderColor}24`,
                    animationDelay: isPicked ? '0ms' : `${idx * 45}ms`,
                  }}
                  className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fbbf24] ${
                    isPicked
                      ? 'animate-card-select z-10'
                      : isDimmed
                      ? 'scale-[0.97] opacity-40'
                      : 'animate-card-in hover:-translate-y-1.5 hover:brightness-110 active:scale-[0.98]'
                  }`}
                >
                  {isLegendary && (
                    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                      <div className="legendary-sheen absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                    </div>
                  )}

                  <div className="flex flex-col gap-3">
                    {/* Card Header */}
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className="font-bold tracking-wide"
                        style={{ color: isEvo ? '#fbbf24' : rarity.color }}
                      >
                        {isEvo ? 'Evolution' : rarity.label}
                      </span>
                      <span className="font-mono-num text-white/45">Key {idx + 1}</span>
                    </div>

                    {/* Prominent Illustrated Artwork Frame */}
                    <div
                      className="relative h-32 w-full overflow-hidden rounded-xl border bg-black/40"
                      style={{ borderColor: `${borderColor}55` }}
                    >
                      <UpgradeArtwork
                        choice={c}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                      <div
                        className="absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-lg bg-black/65"
                        style={{ color: c.accentColor }}
                      >
                        {c.weaponId ? (
                          <WeaponIcon id={c.weaponId} className="h-4 w-4" />
                        ) : (
                          <CategoryIcon category={c.category} className="h-4 w-4" />
                        )}
                      </div>
                    </div>

                    {/* Title & Subtitle */}
                    <div>
                      <div className="font-display text-lg font-bold leading-tight text-white">
                        {c.title}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-white/60">
                        <span>
                          {c.isNewWeapon
                            ? 'New Weapon'
                            : c.levelAfter
                            ? `Rank ${c.levelAfter}`
                            : c.category.charAt(0).toUpperCase() + c.category.slice(1)}
                        </span>
                        {c.isExclusive && (
                          <span className="rounded border border-[#fbbf24]/50 bg-[#fbbf24]/15 px-1.5 py-0 text-[10px] font-bold uppercase tracking-wide text-[#fde68a]">
                            Exclusive
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-white/80">{c.description}</p>
                    {(c.synergyHint || c.evolutionHint) && (
                      <div className="flex flex-col gap-1 pt-0.5">
                        {c.synergyHint && (
                          <div
                            className={`w-fit rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                              c.synergyActive
                                ? 'border-[#4ade80]/55 bg-[#4ade80]/15 text-[#86efac]'
                                : 'border-white/15 bg-white/5 text-white/70'
                            }`}
                          >
                            {c.synergyHint}
                          </div>
                        )}
                        {c.evolutionHint && (
                          <div className="text-[10px] font-semibold text-[#fbbf24]/90">
                            {c.evolutionHint}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <div className="text-xs font-semibold" style={{ color: c.accentColor }}>
                      {c.statSummary}
                    </div>
                  </div>
                </button>

                {/* Banish action sits cleanly below-right without nesting buttons */}
                {!isEvo && (
                  <button
                    type="button"
                    data-sfx="none"
                    disabled={!canBanish}
                    onClick={() => onBanish(c.id)}
                    title="Banish this upgrade from appearing for the rest of this run"
                    className={`absolute right-3 bottom-2.5 z-20 flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-bold transition ${
                      canBanish
                        ? 'border-rose-400/35 bg-[#1b0f14]/90 text-rose-300 hover:border-rose-300 hover:bg-rose-500/25 hover:text-white'
                        : 'cursor-not-allowed border-white/10 bg-black/50 text-white/25'
                    }`}
                  >
                    <Ban className="h-3 w-3" />
                    <span>Banish</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Reroll / Banish Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-sfx="none"
            disabled={rerollsLeft <= 0 || pickedId !== null}
            onClick={onReroll}
            className={`flex h-10 items-center gap-2 rounded-xl border px-4 text-xs font-bold transition ${
              rerollsLeft > 0 && pickedId === null
                ? 'border-[#38bdf8]/45 bg-[#0c1a24]/92 text-[#7dd3fc] hover:border-[#7dd3fc] hover:bg-[#122a3a] hover:text-white'
                : 'cursor-not-allowed border-white/10 bg-black/45 text-white/30'
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reroll (R)</span>
            <span className="font-mono-num rounded bg-white/10 px-1.5 py-0.5 text-[11px] text-white">
              {rerollsLeft}
            </span>
          </button>

          <div className="flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-[#0d1418]/80 px-4 text-xs font-semibold text-white/70">
            <Ban className="h-3.5 w-3.5 text-rose-300" />
            <span>Banishes left</span>
            <span className="font-mono-num rounded bg-white/10 px-1.5 py-0.5 text-[11px] text-white">
              {banishesLeft}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
