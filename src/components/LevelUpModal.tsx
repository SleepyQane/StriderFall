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
    <div className="mobile-choice-overlay fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="flex w-full max-w-5xl flex-col items-center gap-5">
        <div className="text-center">
          <div className="font-display px-text-stroke-sm text-xs font-bold uppercase tracking-widest text-[#d9a441]">
            Level {level} Reached{queueCount > 1 ? ` · ${queueCount} Left` : ''}
          </div>
          <h2 className="font-display px-title-stroke mt-1 text-2xl font-bold uppercase tracking-wide text-white sm:text-4xl">
            Choose Upgrade
          </h2>
          {activeSynergies.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              {activeSynergies.map((s) => (
                <span
                  key={s.id}
                  style={{
                    borderColor: s.active ? s.color : '#120a0c',
                    color: s.active ? s.color : 'rgba(255,255,255,0.75)',
                  }}
                  className="border-2 bg-[#1b1114] px-2 py-0.5 text-[11px] font-bold"
                >
                  {s.label} {s.count}/{s.target}
                  {s.active ? ` · ${s.bonus}` : ''}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mobile-choice-grid grid w-full grid-cols-1 gap-4 md:grid-cols-3">
          {choices.map((c, idx) => {
            const rarity = RARITY_CONFIG[c.rarity];
            const isEvo = c.category === 'evolution';
            const isLegendary = c.rarity === 'legendary' || isEvo;
            const isPicked = pickedId === c.id;
            const isDimmed = pickedId !== null && !isPicked;
            const borderColor = isEvo ? '#d9a441' : rarity.border;
            const canBanish = !isEvo && banishesLeft > 0 && pickedId === null;

            return (
              <div key={c.id} className="mobile-upgrade-option relative flex flex-col">
                <button
                  data-sfx="none"
                  onClick={() => handlePick(c.id)}
                  disabled={pickedId !== null}
                  style={{
                    backgroundColor: '#241619',
                    borderColor: isPicked ? '#ffffff' : borderColor,
                    boxShadow: isPicked
                      ? `0 0 34px ${rarity.color}66, inset 0 2px 0 rgba(255,255,255,0.22), 0 5px 0 #120a0c`
                      : `inset 0 2px 0 rgba(255,255,255,0.16), 0 5px 0 #120a0c, 0 0 ${isLegendary ? 28 : c.rarity === 'epic' ? 18 : c.rarity === 'rare' ? 12 : 5}px ${rarity.color}${isLegendary ? '55' : '28'}`,
                    animationDelay: isPicked ? '0ms' : `${idx * 45}ms`,
                  }}
                  className={`mobile-upgrade-card group relative flex h-full flex-col justify-between overflow-hidden border-[3px] p-4 text-left transition-all duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d9a441] ${
                    isPicked
                      ? 'animate-card-select z-10'
                      : isDimmed
                      ? 'scale-[0.97] opacity-40'
                      : 'animate-card-in hover:-translate-y-1 hover:brightness-110 active:translate-y-0.5'
                  }`}
                >
                  {isLegendary && (
                    <div className="pointer-events-none absolute inset-0 overflow-hidden">
                      <div className="legendary-sheen absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                    </div>
                  )}

                  <div className="mobile-upgrade-content flex flex-col gap-3">
                    <div className="mobile-upgrade-rarity flex items-center justify-between text-xs">
                      <span
                        className="font-display px-text-stroke-sm font-bold uppercase tracking-wide"
                        style={{ color: isEvo ? '#d9a441' : rarity.color }}
                      >
                        {isEvo ? 'Evolution' : rarity.label}
                      </span>
                      <span className="font-mono-num border border-[#120a0c] bg-[#14181d] px-1.5 py-0.5 text-[10px] font-bold text-white/80">
                        [{idx + 1}]
                      </span>
                    </div>

                    <div
                      className="mobile-upgrade-art relative h-32 w-full overflow-hidden border-[3px] bg-black/50"
                      style={{ borderColor: `${borderColor}` }}
                    >
                      <UpgradeArtwork
                        choice={c}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                      <div
                        className="absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center border-2 border-[#120a0c] bg-[#1b1114]"
                        style={{ color: c.accentColor }}
                      >
                        {c.weaponId ? (
                          <WeaponIcon id={c.weaponId} className="h-4 w-4" />
                        ) : (
                          <CategoryIcon category={c.category} className="h-4 w-4" />
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="font-display px-text-stroke-sm text-base font-bold leading-tight text-white">
                        {c.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-white/70">
                        <span>
                          {c.isNewWeapon
                            ? 'New Weapon'
                            : c.levelAfter
                            ? `Rank ${c.levelAfter}`
                            : c.category.charAt(0).toUpperCase() + c.category.slice(1)}
                        </span>
                        {c.isExclusive && (
                          <span className="border border-[#d9a441] bg-[#d9a441]/20 px-1.5 py-0 text-[10px] font-bold uppercase text-[#d9a441]">
                            Exclusive
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="mobile-upgrade-description text-sm leading-snug text-white/85">{c.description}</p>
                    {(c.synergyHint || c.evolutionHint) && (
                      <div className="mobile-upgrade-hints flex flex-col gap-1 pt-0.5">
                        {c.synergyHint && (
                          <div
                            className={`w-fit border px-2 py-0.5 text-[10px] font-bold ${
                              c.synergyActive
                                ? 'border-[#4ade80] bg-[#4ade80]/15 text-[#86efac]'
                                : 'border-white/20 bg-black/30 text-white/75'
                            }`}
                          >
                            {c.synergyHint}
                          </div>
                        )}
                        {c.evolutionHint && (
                          <div className="text-[10px] font-bold text-[#d9a441]">
                            {c.evolutionHint}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mobile-upgrade-summary mt-4 flex items-center justify-between gap-2 border-t-2 border-[#120a0c] pt-2.5">
                    <div className="font-display text-xs font-bold leading-snug" style={{ color: c.accentColor }}>
                      {c.statSummary}
                    </div>
                  </div>
                </button>

                {!isEvo && (
                  <div
                    style={{ borderColor: isPicked ? '#ffffff' : borderColor }}
                    className="flex items-center justify-end border-x-[3px] border-b-[3px] bg-[#160c0f] px-3 py-1.5"
                  >
                    <button
                      type="button"
                      data-sfx="none"
                      disabled={!canBanish}
                      onClick={() => onBanish(c.id)}
                      title="Banish this upgrade from appearing for the rest of this run"
                      className={`flex h-7 items-center gap-1 border-2 px-2.5 font-display text-[10px] font-bold uppercase transition ${
                        canBanish
                          ? 'border-[#120a0c] bg-[#7f1d1d] text-[#fecaca] hover:bg-[#991b1b] hover:text-white'
                          : 'cursor-not-allowed border-[#120a0c] bg-[#1b1114] text-white/30'
                      }`}
                    >
                      <Ban className="h-3 w-3" />
                      <span>Banish</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-sfx="none"
            disabled={rerollsLeft <= 0 || pickedId !== null}
            onClick={onReroll}
            className={`flex h-10 items-center gap-2 px-4 font-display text-xs font-bold uppercase transition ${
              rerollsLeft > 0 && pickedId === null
                ? 'px-btn-blue text-white'
                : 'cursor-not-allowed border-2 border-[#120a0c] bg-[#241619] text-white/35'
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reroll [R]</span>
            <span className="font-mono-num border border-[#120a0c] bg-black/40 px-1.5 py-0.5 text-[11px] text-[#d9a441]">
              {rerollsLeft}
            </span>
          </button>

          <div className="px-panel-soft flex h-10 items-center gap-2 px-4 font-display text-xs font-bold uppercase text-white/80">
            <Ban className="h-3.5 w-3.5 text-rose-400" />
            <span>Banish</span>
            <span className="font-mono-num border border-[#120a0c] bg-black/40 px-1.5 py-0.5 text-[11px] text-white">
              {banishesLeft}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
