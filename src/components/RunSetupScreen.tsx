import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Flame,
  Lock,
  Play,
  Shield,
  Skull,
  Sparkles,
  Swords,
} from 'lucide-react';
import {
  BOSSES,
  CHARACTER_LIST,
  CHARACTERS,
  DIFFICULTY_MULT,
  getDailyChallengeInfo,
  getModeUnlockStatus,
  getMutatorCoinBonus,
  MAP_LIST,
  MAPS,
  MODE_INFO,
  MUTATOR_LIST,
  RUN_LENGTH_SECONDS,
  WEAPON_LIST,
  WEAPONS,
} from '../game/data';
import {
  CharacterId,
  DifficultyId,
  GameModeId,
  MapId,
  MutatorId,
  RunLengthId,
  SaveData,
} from '../game/types';
import { Coins, WeaponIcon } from './GameIcons';
import { WeaponArtwork } from './UpgradeArtwork';

export type SetupStep = 'character' | 'biome' | 'mode';

interface RunSetupScreenProps {
  save: SaveData;
  onUpdate: (next: SaveData) => void;
  onBack: () => void;
  onStartRun: () => void;
  onStepChange?: (step: SetupStep) => void;
}

const STEPS: Array<{ id: SetupStep; num: string; label: string }> = [
  { id: 'character', num: '1', label: 'Character' },
  { id: 'biome', num: '2', label: 'Biome' },
  { id: 'mode', num: '3', label: 'Difficulty & Launch' },
];

const MODE_ACCENTS: Record<GameModeId, string> = {
  classic: '#fbbf24',
  daily: '#2dd4bf',
  endless: '#38bdf8',
  boss_rush: '#f43f5e',
  challenge: '#e879f9',
};

export function RunSetupScreen({
  save,
  onUpdate,
  onBack,
  onStartRun,
  onStepChange,
}: RunSetupScreenProps) {
  const [step, setStep] = useState<SetupStep>('character');

  useEffect(() => {
    onStepChange?.(step);
  }, [step, onStepChange]);

  const daily = getDailyChallengeInfo();
  const selectedChar = CHARACTERS[save.selectedCharacter] || CHARACTERS.wanderer;
  const startingWeapon = WEAPONS[selectedChar.startingWeapon];
  const exclusiveWeapons = WEAPON_LIST.filter((w) => w.exclusiveTo?.includes(selectedChar.id));
  const charUnlocked = save.unlockedCharacters.includes(selectedChar.id);
  const canAffordChar = save.coins >= selectedChar.unlockCost;
  const selectedMap = MAPS[save.selectedMap] || MAPS.forgotten_forest;
  const modeUnlock = getModeUnlockStatus(save.selectedMode, save.stats);
  const activeModeId: GameModeId = modeUnlock.unlocked ? save.selectedMode : 'classic';
  const selectedMode = MODE_INFO[activeModeId];
  const selectedDiff = DIFFICULTY_MULT[save.selectedDifficulty];

  const selectCharPreview = (id: CharacterId) => {
    onUpdate({ ...save, selectedCharacter: id });
  };

  const unlockSelectedChar = () => {
    if (charUnlocked || !canAffordChar) return;
    onUpdate({
      ...save,
      coins: save.coins - selectedChar.unlockCost,
      unlockedCharacters: [...save.unlockedCharacters, selectedChar.id],
    });
  };

  const goPrev = () => {
    if (step === 'character') onBack();
    else if (step === 'biome') setStep('character');
    else setStep('biome');
  };

  const goNext = () => {
    if (step === 'character') {
      if (!charUnlocked) return;
      setStep('biome');
    } else if (step === 'biome') {
      setStep('mode');
    } else {
      onStartRun();
    }
  };

  const stepIndex = STEPS.findIndex((s) => s.id === step);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col">
      {/* Top Navigation & Sequential Step Breadcrumb */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-[#0b0e12] bg-[#1f242a]/95 px-4 py-2.5 shadow-[0_3px_0_rgba(0,0,0,0.45)] sm:px-6">
        <div className="flex items-center gap-2.5">
          <button
            onClick={goPrev}
            className="px-btn flex h-9 items-center gap-1.5 px-3 font-display text-xs font-bold uppercase"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#f7cf6c]" />
            <span className="hidden sm:inline">{step === 'character' ? 'Menu' : 'Back'}</span>
          </button>

          <nav aria-label="Run setup steps" className="flex items-center gap-1.5">
            {STEPS.map((s, idx) => {
              const isCurrent = s.id === step;
              const isDone = idx < stepIndex;
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    if (s.id !== 'character' && !charUnlocked) return;
                    setStep(s.id);
                  }}
                  className={`flex h-9 items-center gap-2 px-3 font-display text-[11px] font-bold uppercase transition ${
                    isCurrent
                      ? 'px-btn-blue text-white'
                      : isDone
                      ? 'px-panel-soft border-[#4ade80] text-[#86efac]'
                      : 'px-panel-soft text-white/60 hover:text-white'
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center border border-[#0b0e12] text-[10px] font-bold ${
                      isCurrent
                        ? 'bg-[#fde047] text-[#0b0e12]'
                        : isDone
                        ? 'bg-[#4ade80] text-[#052e16]'
                        : 'bg-black/40 text-white/80'
                    }`}
                  >
                    {isDone ? <Check className="h-3 w-3 stroke-[3]" /> : s.num}
                  </span>
                  <span className="hidden md:inline">{s.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="px-panel-soft hidden h-9 items-center gap-1.5 px-3 font-display text-[11px] font-bold uppercase sm:flex"
            style={{ color: MODE_ACCENTS[activeModeId] }}
          >
            <Swords className="h-3.5 w-3.5" />
            <span>{selectedMode.name}</span>
          </div>
          <div className="px-panel-soft font-mono-num flex h-9 items-center gap-2 px-3 text-sm font-bold text-[#fde047]">
            <Coins className="h-4 w-4" />
            <span className="px-text-stroke-sm">{save.coins}</span>
          </div>
        </div>
      </div>

      {/* SCREEN 1: CHARACTER SELECTION (Left Grid | Open Live 3D Hero Center | Right Dossier + CONFIRM) */}
      {step === 'character' && (
        <div className="flex min-h-0 flex-1 flex-col items-stretch justify-between gap-4 p-4 md:flex-row md:items-center md:p-6">
          {/* LEFT: Beveled Stone Grid of Hero Tiles */}
          <div className="px-panel pointer-events-auto flex max-h-[42vh] w-full flex-col md:max-h-[78vh] md:w-[320px] lg:w-[356px]">
            <div className="flex items-center justify-between border-b-[3px] border-[#0b0e12] bg-[#161a1f] px-4 py-2.5">
              <div>
                <h1 className="font-display px-text-stroke-sm text-sm font-bold uppercase tracking-wider text-white sm:text-base">
                  Character Selection
                </h1>
                <p className="text-[11px] font-bold text-white/60">
                  {save.unlockedCharacters.length}/{CHARACTER_LIST.length} Unlocked
                </p>
              </div>
            </div>

            <div className="panel-scroll grid grid-cols-3 gap-2.5 overflow-y-auto p-3.5 sm:grid-cols-3">
              {CHARACTER_LIST.map((ch) => {
                const unlocked = save.unlockedCharacters.includes(ch.id);
                const selected = save.selectedCharacter === ch.id;
                return (
                  <button
                    key={ch.id}
                    onClick={() => selectCharPreview(ch.id)}
                    style={{
                      borderColor: selected ? '#ffffff' : '#0b0e12',
                      boxShadow: selected
                        ? `inset 0 0 0 2px ${ch.color}, 0 0 0 2px #0b0e12`
                        : 'inset 0 2px 0 rgba(255,255,255,0.12)',
                    }}
                    className={`relative flex flex-col items-center justify-between border-[3px] p-2 text-center transition ${
                      selected
                        ? 'bg-[#2c343d] -translate-y-0.5'
                        : unlocked
                        ? 'bg-[#171b21] hover:bg-[#242a33]'
                        : 'bg-[#111419] opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div
                      className="flex h-12 w-full items-center justify-center border-2 border-[#0b0e12]"
                      style={{
                        backgroundColor: unlocked ? `${ch.color}28` : '#0b0d10',
                        color: unlocked ? ch.color : '#64748b',
                      }}
                    >
                      {unlocked ? (
                        <WeaponIcon id={ch.startingWeapon} className="h-6 w-6" />
                      ) : (
                        <Lock className="h-5 w-5 text-[#fde047]" />
                      )}
                    </div>
                    <span className="px-text-stroke-sm font-display mt-1.5 w-full truncate text-[10px] font-bold text-white">
                      {ch.name.split(' ')[0]}
                    </span>
                    {!unlocked && (
                      <span className="font-mono-num text-[9px] font-bold text-[#fde047]">
                        {ch.unlockCost}g
                      </span>
                    )}
                    {selected && (
                      <span
                        className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center border-2 border-[#0b0e12] text-[#0b0e12]"
                        style={{ backgroundColor: '#fde047' }}
                      >
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* CENTER: Unobstructed Live 3D Pixel Hero */}
          <div className="hidden flex-1 md:block" />

          {/* RIGHT: Framed Retro Dossier Card with Weapon, Passive, Stats & Blue CONFIRM */}
          <div className="px-panel pointer-events-auto flex max-h-[44vh] w-full flex-col overflow-hidden md:max-h-[78vh] md:w-[330px] lg:w-[360px]">
            <div className="panel-scroll flex flex-1 flex-col gap-3.5 overflow-y-auto p-4">
              {/* Header row with square icon */}
              <div className="flex items-center gap-3 border-b-2 border-[#0b0e12] pb-3">
                <div
                  className="flex h-16 w-16 shrink-0 items-center justify-center border-[3px] border-[#0b0e12]"
                  style={{ backgroundColor: `${selectedChar.color}28`, color: selectedChar.color }}
                >
                  <WeaponIcon id={selectedChar.startingWeapon} className="h-8 w-8" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display px-text-stroke-sm truncate text-lg font-bold text-white">
                    {selectedChar.name}
                  </h2>
                  <div className="text-xs font-bold" style={{ color: selectedChar.color }}>
                    {selectedChar.role}
                  </div>
                  <div className="mt-0.5 text-[11px] font-bold text-white/60">
                    {charUnlocked ? 'Ready for battle' : `Locked · ${selectedChar.unlockCost} Coins`}
                  </div>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-white/85">
                {selectedChar.description}
              </p>

              {/* Starting Weapon Block */}
              <div className="flex items-center gap-3 border-2 border-[#0b0e12] bg-[#161a1f] p-2.5">
                <div className="relative h-14 w-20 shrink-0 overflow-hidden border-2 border-[#0b0e12] bg-[#0b0d10]">
                  <WeaponArtwork
                    id={selectedChar.startingWeapon}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-xs font-bold" style={{ color: startingWeapon.color }}>
                    {startingWeapon.name}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-white/75">
                    {startingWeapon.description}
                  </div>
                </div>
              </div>

              {/* Passive Block */}
              <div className="border-2 border-[#0b0e12] bg-[#161a1f] px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#fde047]">
                  Passive
                </div>
                <div className="text-xs font-bold text-white">{selectedChar.passiveLabel}</div>
              </div>

              {/* Compact Stats Grid */}
              <div className="grid grid-cols-4 gap-1.5 text-center">
                {[
                  ['HP', String(selectedChar.stats.maxHp)],
                  ['DMG', String(startingWeapon.baseDamage)],
                  ['SPD', selectedChar.stats.moveSpeed.toFixed(1)],
                  ['CD', `${startingWeapon.baseCooldown.toFixed(1)}s`],
                ].map(([k, v]) => (
                  <div key={k} className="border-2 border-[#0b0e12] bg-[#161a1f] py-1.5">
                    <div className="text-[9px] font-bold text-white/55">{k}</div>
                    <div className="font-mono-num text-xs font-bold text-white">{v}</div>
                  </div>
                ))}
              </div>

              {exclusiveWeapons.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-[#fde047]">Exclusive:</span>
                  {exclusiveWeapons.map((ew) => (
                    <span
                      key={ew.id}
                      style={{ borderColor: ew.color, color: ew.color }}
                      className="flex items-center gap-1 border-2 bg-[#12161b] px-1.5 py-0.5 text-[10px] font-bold"
                    >
                      <WeaponIcon id={ew.id} className="h-3 w-3" />
                      {ew.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t-[3px] border-[#0b0e12] bg-[#161a1f] p-3">
              {!charUnlocked ? (
                <button
                  onClick={unlockSelectedChar}
                  disabled={!canAffordChar}
                  className={`flex h-12 w-full items-center justify-center gap-2 font-display text-sm font-bold uppercase ${
                    canAffordChar
                      ? 'px-btn-gold'
                      : 'cursor-not-allowed border-[3px] border-[#0b0e12] bg-[#2a2f36] text-white/40'
                  }`}
                >
                  <Lock className="h-4 w-4" />
                  <span>
                    {canAffordChar ? `Unlock · ${selectedChar.unlockCost}g` : `Need ${selectedChar.unlockCost}g`}
                  </span>
                </button>
              ) : (
                <button
                  onClick={goNext}
                  className="px-btn-blue flex h-12 w-full items-center justify-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-white"
                >
                  <span className="px-text-stroke-sm">Confirm</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 2: BIOME / LEVEL SELECTION */}
      {step === 'biome' && (
        <div className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden">
          <div className="pointer-events-none p-5 sm:p-7">
            <div className="px-panel w-fit px-5 py-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#f7cf6c]">
                Choose Arena Biome
              </div>
              <h1
                className="font-display px-text-stroke mt-0.5 text-2xl font-bold uppercase sm:text-4xl"
                style={{ color: selectedMap.accent }}
              >
                {selectedMap.name}
              </h1>
              <p className="mt-1 max-w-md text-xs text-white/85 sm:text-sm">
                {selectedMap.description}
              </p>
            </div>
          </div>

          <div className="pointer-events-auto border-t-[3px] border-[#0b0e12] bg-[#1f242a]/96 px-4 py-4 sm:px-7">
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3.5 sm:grid-cols-3">
              {MAP_LIST.map((m) => {
                const selected = save.selectedMap === m.id;
                const boss = BOSSES[m.bossId];
                const hazard =
                  m.id === 'volcanic_wasteland'
                    ? 'Sand dunes & sandstone towers'
                    : m.id === 'frozen_abyss' || m.id === 'corrupted_void'
                    ? 'Belltower & 4 crimson beacons'
                    : 'Castle towers & mossy hills';

                return (
                  <button
                    key={m.id}
                    onClick={() => onUpdate({ ...save, selectedMap: m.id as MapId })}
                    style={{ borderColor: selected ? '#ffffff' : '#0b0e12' }}
                    className={`group flex flex-col overflow-hidden border-[3px] text-left shadow-[0_4px_0_rgba(0,0,0,0.55)] transition ${
                      selected
                        ? 'bg-[#2c343d] -translate-y-0.5'
                        : 'bg-[#161a1f] hover:-translate-y-0.5 hover:bg-[#232931]'
                    }`}
                  >
                    <div className="relative h-28 w-full overflow-hidden border-b-[3px] border-[#0b0e12] bg-[#0b0d10] sm:h-32">
                      <WeaponArtwork
                        id={`biome_${m.id}`}
                        className="block h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                      {selected && (
                        <div className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center border-2 border-[#0b0e12] bg-[#fde047] text-[#0b0e12]">
                          <Check className="h-4 w-4 stroke-[3]" />
                        </div>
                      )}
                      <div
                        className="font-display px-text-stroke-sm absolute bottom-2 left-3 text-base font-bold uppercase"
                        style={{ color: m.accent }}
                      >
                        {m.name}
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-3">
                      <div className="text-xs font-bold text-white">Boss: {boss.name}</div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-white/70">
                        <span>{hazard}</span>
                        {selected && (
                          <span className="font-display text-[10px] font-bold uppercase text-[#fde047]">
                            Active
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 3: DIFFICULTY, RUN LENGTH & LAUNCH */}
      {step === 'mode' && (
        <div className="pointer-events-auto flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#161a1f]/95 px-4 py-6 sm:px-7">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
            <div>
              <h1 className="font-display px-text-stroke text-2xl font-bold uppercase text-white sm:text-3xl">
                Difficulty & Run Settings
              </h1>
              <p className="mt-1 text-xs text-white/75 sm:text-sm">
                Configure multipliers before launching into {selectedMap.name}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="px-panel p-4">
                <h2 className="font-display mb-3 text-sm font-bold uppercase text-white">
                  Difficulty Tier
                </h2>
                <div className="grid grid-cols-3 gap-2.5">
                  {(['normal', 'hard', 'nightmare'] as DifficultyId[]).map((d) => {
                    const active = save.selectedDifficulty === d;
                    const mult = DIFFICULTY_MULT[d];
                    const accent =
                      d === 'nightmare' ? '#f43f5e' : d === 'hard' ? '#fb923c' : '#4ade80';
                    const Icon = d === 'nightmare' ? Skull : d === 'hard' ? Flame : Shield;
                    return (
                      <button
                        key={d}
                        onClick={() => onUpdate({ ...save, selectedDifficulty: d })}
                        style={{ borderColor: active ? '#ffffff' : '#0b0e12' }}
                        className={`flex flex-col items-center border-[3px] px-2.5 py-4 text-center transition ${
                          active
                            ? 'bg-[#2c343d] text-white -translate-y-0.5'
                            : 'bg-[#161a1f] text-white/75 hover:bg-[#232931] hover:text-white'
                        }`}
                      >
                        <div
                          className="mb-2 flex h-10 w-10 items-center justify-center border-2 border-[#0b0e12]"
                          style={{ backgroundColor: `${accent}26`, color: accent }}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="font-display text-xs font-bold uppercase">{mult.label}</div>
                        <div className="font-mono-num mt-1 text-xs font-bold" style={{ color: accent }}>
                          {mult.coins}x Gold
                        </div>
                        <div className="mt-0.5 text-[10px] text-white/60">
                          {Math.round(mult.hp * 100)}% HP
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="px-panel p-4">
                {activeModeId === 'classic' ? (
                  <>
                    <h2 className="font-display mb-3 text-sm font-bold uppercase text-white">
                      Run Length
                    </h2>
                    <div className="grid grid-cols-3 gap-2.5">
                      {(['short', 'standard', 'long'] as RunLengthId[]).map((len) => {
                        const active = save.selectedRunLength === len;
                        const subtitle =
                          len === 'short' ? 'Quick run' : len === 'standard' ? 'Balanced' : 'Epic';
                        return (
                          <button
                            key={len}
                            onClick={() => onUpdate({ ...save, selectedRunLength: len })}
                            style={{ borderColor: active ? '#ffffff' : '#0b0e12' }}
                            className={`flex flex-col items-center border-[3px] px-2.5 py-4 text-center transition ${
                              active
                                ? 'bg-[#2c343d] text-white -translate-y-0.5'
                                : 'bg-[#161a1f] text-white/75 hover:bg-[#232931] hover:text-white'
                            }`}
                          >
                            <div
                              className="mb-2 flex h-10 w-10 items-center justify-center border-2 border-[#0b0e12]"
                              style={{
                                backgroundColor: active ? '#fde04730' : 'rgba(255,255,255,0.06)',
                                color: active ? '#fde047' : '#cbd5e1',
                              }}
                            >
                              <Clock className="h-5 w-5" />
                            </div>
                            <div className="font-display text-xs font-bold uppercase">
                              {RUN_LENGTH_SECONDS[len].label}
                            </div>
                            <div className="mt-1 text-[11px] text-white/60">{subtitle}</div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : activeModeId === 'daily' ? (
                  <div className="flex h-full flex-col justify-center border-2 border-[#2dd4bf] bg-[#102624] p-4">
                    <div className="flex items-center gap-2 font-display text-sm font-bold uppercase text-[#5eead4]">
                      <Sparkles className="h-4 w-4" />
                      <span>Daily Challenge Override</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-white/85">
                      Locked into <strong className="text-white">{CHARACTERS[daily.characterId].name}</strong>{' '}
                      on <strong className="text-white">{MAPS[daily.mapId].name}</strong> (6 min, +150 coins).
                    </p>
                  </div>
                ) : (
                  <div className="flex h-full flex-col justify-center border-2 border-[#0b0e12] bg-[#161a1f] p-4">
                    <div className="font-display text-sm font-bold uppercase" style={{ color: MODE_ACCENTS[activeModeId] }}>
                      {selectedMode.name}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                      {selectedMode.description}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Run Mutators */}
            <div className="px-panel p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold uppercase text-white">Run Mutators</h3>
                {(() => {
                  const activeMuts = save.selectedMutators ?? [];
                  const pct = Math.round(getMutatorCoinBonus(activeMuts) * 100);
                  return (
                    <div className="border-2 border-[#0b0e12] bg-[#161a1f] px-3 py-1 font-display text-[11px] font-bold text-[#fde047]">
                      {activeMuts.length === 0 ? 'None Active' : `${activeMuts.length} Active · +${pct}% Gold`}
                    </div>
                  );
                })()}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {MUTATOR_LIST.map((m) => {
                  const currentList: MutatorId[] = save.selectedMutators ?? [];
                  const active = currentList.includes(m.id);
                  const toggle = () => {
                    const next = active
                      ? currentList.filter((id) => id !== m.id)
                      : [...currentList, m.id];
                    onUpdate({ ...save, selectedMutators: next });
                  };
                  return (
                    <button
                      key={`mut_${m.id}`}
                      type="button"
                      onClick={toggle}
                      className="flex flex-col border-2 p-3 text-left transition hover:-translate-y-0.5"
                      style={{
                        borderColor: active ? m.color : '#0b0e12',
                        backgroundColor: active ? '#28313a' : '#161a1f',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold uppercase" style={{ color: active ? m.color : '#f1f5f9' }}>
                          {m.name}
                        </span>
                        <span className="font-mono-num bg-black/40 px-1.5 py-0.5 text-[10px] font-bold text-[#fde047]">
                          +{Math.round(m.coinBonus * 100)}%
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-white/70">{m.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Bottom Action Bar (shown for Biome & Mode steps; Character step uses right card CONFIRM) */}
      {step !== 'character' && (
        <div className="pointer-events-auto flex flex-col gap-3 border-t-[3px] border-[#0b0e12] bg-[#1f242a]/96 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-[#0b0e12] bg-[#161a1f]">
              <WeaponIcon id={selectedChar.startingWeapon} className="h-5 w-5" />
            </div>
            <div className="min-w-0 text-xs">
              <div className="truncate font-bold text-white">
                {selectedChar.name} ·{' '}
                <span style={{ color: selectedMap.accent }}>{selectedMap.name}</span>
              </div>
              <div className="truncate text-white/70">
                {selectedMode.name} · {selectedDiff.label}
                {activeModeId === 'classic'
                  ? ` · ${RUN_LENGTH_SECONDS[save.selectedRunLength].label}`
                  : ''}
                {(save.selectedMutators?.length ?? 0) > 0
                  ? ` · ${save.selectedMutators!.length} Mutator${save.selectedMutators!.length > 1 ? 's' : ''} (+${Math.round(getMutatorCoinBonus(save.selectedMutators) * 100)}%)`
                  : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={goPrev}
              className="px-btn flex h-11 items-center justify-center gap-2 px-5 font-display text-xs font-bold uppercase"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <button
              onClick={goNext}
              className="px-btn-blue flex h-11 flex-1 items-center justify-center gap-2 px-7 font-display text-sm font-bold uppercase tracking-wider text-white sm:flex-none"
            >
              {step === 'mode' ? (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span className="px-text-stroke-sm">Start Run</span>
                </>
              ) : (
                <>
                  <span className="px-text-stroke-sm">Next: Difficulty</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
