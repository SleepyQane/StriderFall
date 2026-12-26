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
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 border-b border-[#d8b468]/15 bg-[#070609]/94 px-4 py-3 sm:px-7">
        <div className="flex items-center gap-3">
          <button
            onClick={goPrev}
            className="flex h-10 items-center gap-2 rounded-xl border border-white/16 bg-[#110f15] px-3.5 text-sm font-semibold text-[#ebe7df]/90 shadow-md transition hover:border-[#d8b468]/45 hover:bg-[#191620] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4 text-[#d8b468]" />
            <span className="hidden sm:inline">{step === 'character' ? 'Menu' : 'Back'}</span>
          </button>

          <nav aria-label="Run setup steps" className="flex items-center gap-1.5 sm:gap-2">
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
                  className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition sm:text-sm ${
                    isCurrent
                      ? 'border-[#d8b468] bg-[#d8b468]/14 text-[#f5ecd7] shadow-[0_0_16px_rgba(216,180,104,0.18)]'
                      : isDone
                      ? 'border-[#34d399]/35 bg-[#34d399]/8 text-[#a7f3d0] hover:border-[#34d399]/65'
                      : 'border-white/12 bg-white/[0.02] text-white/55 hover:border-white/25 hover:text-white/85'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-extrabold ${
                      isCurrent
                        ? 'bg-[#d8b468] text-[#0b0907]'
                        : isDone
                        ? 'bg-[#34d399] text-[#052e16]'
                        : 'bg-white/12 text-white/75'
                    }`}
                  >
                    {isDone ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : s.num}
                  </span>
                  <span className="hidden md:inline">{s.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div
            className="hidden items-center gap-1.5 rounded-xl border bg-[#0d0c11] px-3 py-1.5 text-xs font-bold sm:flex"
            style={{
              borderColor: `${MODE_ACCENTS[activeModeId]}55`,
              color: MODE_ACCENTS[activeModeId],
            }}
          >
            <Swords className="h-3.5 w-3.5" />
            <span>{selectedMode.name}</span>
          </div>
          <div className="font-mono-num flex items-center gap-2 rounded-xl border border-[#d8b468]/28 bg-[#d8b468]/10 px-3.5 py-2 text-sm font-bold text-[#d8b468]">
            <Coins className="h-4 w-4" />
            <span>{save.coins}</span>
          </div>
        </div>
      </div>

      {/* SCREEN 1: CHARACTER SELECTION (Names Left | Live 3D Hero + Default Attack Below on Right) */}
      {step === 'character' && (
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* LEFT: Clean Vertical List of Character Names */}
          <div className="pointer-events-auto flex w-full flex-col border-b border-[#d8b468]/14 bg-[#09080c]/94 md:h-full md:w-[320px] md:border-r md:border-b-0 lg:w-[350px]">
            <div className="border-b border-white/10 px-5 py-4">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
                Choose Hero
              </h1>
              <p className="mt-0.5 text-xs text-white/55">
                {save.unlockedCharacters.length}/{CHARACTER_LIST.length} Champions Unlocked
              </p>
            </div>

            <div className="panel-scroll flex flex-1 flex-col gap-2 overflow-y-auto p-3.5">
              {CHARACTER_LIST.map((ch) => {
                const unlocked = save.unlockedCharacters.includes(ch.id);
                const selected = save.selectedCharacter === ch.id;
                return (
                  <button
                    key={ch.id}
                    onClick={() => selectCharPreview(ch.id)}
                    style={{
                      borderColor: selected ? ch.color : undefined,
                      boxShadow: selected ? `0 0 22px ${ch.color}30` : undefined,
                      background: selected
                        ? `linear-gradient(90deg, ${ch.color}24, rgba(16,24,33,0.92))`
                        : undefined,
                    }}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition ${
                      selected
                        ? 'text-white'
                        : 'border-white/10 bg-white/[0.03] text-white/80 hover:border-white/30 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
                        style={{
                          borderColor: `${ch.color}55`,
                          backgroundColor: `${ch.color}20`,
                          color: ch.color,
                        }}
                      >
                        <WeaponIcon id={ch.startingWeapon} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-display truncate text-base font-extrabold">
                          {ch.name}
                        </div>
                        <div className="truncate text-[11px] font-medium text-white/55">
                          {ch.role}
                        </div>
                      </div>
                    </div>

                    {!unlocked ? (
                      <span className="font-mono-num flex shrink-0 items-center gap-1 rounded-md border border-[#fbbf24]/35 bg-black/55 px-2 py-0.5 text-[11px] font-bold text-[#fbbf24]">
                        <Lock className="h-3 w-3" /> {ch.unlockCost}
                      </span>
                    ) : selected ? (
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#0b1116]"
                        style={{ backgroundColor: ch.color }}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Wide Live 3D Hero Doing Random Attacks + Default Attack Card Below */}
          <div className="pointer-events-none flex min-h-0 flex-1 flex-col justify-between p-4 sm:p-6">
            {/* Top floating hero header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="rounded-2xl border border-white/15 bg-[#080d12]/80 px-4 py-2.5 shadow-xl">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                    {selectedChar.name}
                  </h2>
                  <span className="text-xs font-bold" style={{ color: selectedChar.color }}>
                    {selectedChar.role}
                  </span>
                </div>
                <p className="mt-0.5 max-w-md text-xs text-white/75">
                  {selectedChar.description}
                </p>
              </div>

              {!charUnlocked && (
                <button
                  onClick={unlockSelectedChar}
                  disabled={!canAffordChar}
                  className={`pointer-events-auto flex items-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-extrabold shadow-xl transition ${
                    canAffordChar
                      ? 'border-[#38bdf8] bg-[#38bdf8] text-[#082f49] hover:-translate-y-0.5 hover:bg-[#7dd3fc]'
                      : 'cursor-not-allowed border-white/15 bg-[#0d141c]/90 text-white/45'
                  }`}
                >
                  <Lock className="h-4 w-4" />
                  <span>
                    {canAffordChar ? `Unlock for ${selectedChar.unlockCost}` : `Need ${selectedChar.unlockCost} Coins`}
                  </span>
                </button>
              )}
            </div>

            {/* Bottom Default Attack & Hero Stats Panel directly below the live 3D view */}
            <div className="pointer-events-auto mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-[#d8b468]/18 bg-[#09080c]/92 shadow-2xl">
              <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                {/* Default Weapon 3D Artwork */}
                <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-xl border border-white/12 bg-[#070b10] sm:h-24 sm:w-44">
                  <WeaponArtwork
                    id={selectedChar.startingWeapon}
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <span
                    className="absolute bottom-1.5 left-2 text-[10px] font-bold uppercase tracking-wide"
                    style={{ color: startingWeapon.color }}
                  >
                    Default Attack
                  </span>
                </div>

                {/* Weapon Description & Stats */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <WeaponIcon id={selectedChar.startingWeapon} className="h-4 w-4" />
                      <h3 className="font-display text-lg font-extrabold text-white">
                        {startingWeapon.name}
                      </h3>
                    </div>
                    <span
                      className="text-xs font-bold"
                      style={{ color: selectedChar.color }}
                    >
                      {startingWeapon.tag} · {selectedChar.passiveLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-white/70">
                    {startingWeapon.description}
                  </p>
                  <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                    <div className="rounded-lg bg-white/[0.05] py-1.5">
                      <div className="text-[10px] text-white/50">HP</div>
                      <div className="font-mono-num text-xs font-bold text-white">
                        {selectedChar.stats.maxHp}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white/[0.05] py-1.5">
                      <div className="text-[10px] text-white/50">Base Dmg</div>
                      <div className="font-mono-num text-xs font-bold text-white">
                        {startingWeapon.baseDamage}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white/[0.05] py-1.5">
                      <div className="text-[10px] text-white/50">Speed</div>
                      <div className="font-mono-num text-xs font-bold text-white">
                        {selectedChar.stats.moveSpeed.toFixed(1)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white/[0.05] py-1.5">
                      <div className="text-[10px] text-white/50">Cooldown</div>
                      <div className="font-mono-num text-xs font-bold text-white">
                        {startingWeapon.baseCooldown.toFixed(2)}s
                      </div>
                    </div>
                  </div>
                  {exclusiveWeapons.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2.5">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-[#fde68a]">
                        Exclusive Pool
                      </span>
                      {exclusiveWeapons.map((ew) => (
                        <span
                          key={ew.id}
                          style={{ borderColor: `${ew.color}55`, color: ew.color }}
                          className="flex items-center gap-1 rounded-md border bg-black/40 px-2 py-0.5 text-[11px] font-bold"
                        >
                          <WeaponIcon id={ew.id} className="h-3 w-3" />
                          <span>{ew.name}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 2: BIOME / LEVEL SELECTION (Live 3D Panorama + Zero-Glitch Stylized Cards) */}
      {step === 'biome' && (
        <div className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden">
          <div className="pointer-events-none p-5 sm:p-8">
            <div
              className="w-fit rounded-2xl border bg-[#080d12]/84 px-5 py-3.5 shadow-xl"
              style={{ borderColor: `${selectedMap.accent}66` }}
            >
              <div className="text-xs font-bold tracking-wide text-white/55">
                Choose Arena Biome
              </div>
              <h1
                className="font-display mt-0.5 text-3xl font-extrabold tracking-tight sm:text-4xl"
                style={{ color: selectedMap.accent }}
              >
                {selectedMap.name}
              </h1>
              <p className="mt-1 max-w-md text-xs text-white/75 sm:text-sm">
                {selectedMap.description}
              </p>
            </div>
          </div>

          <div className="pointer-events-auto border-t border-[#d8b468]/15 bg-[#070609]/94 px-4 py-4 sm:px-7 sm:py-5">
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {MAP_LIST.map((m) => {
                const selected = save.selectedMap === m.id;
                const boss = BOSSES[m.bossId];
                const hazard = m.hasLavaHazards
                  ? 'Active magma vents'
                  : m.slowFactor && m.slowFactor < 1
                  ? 'Slippery frozen ice'
                  : m.id === 'corrupted_void'
                  ? 'Void rift & obelisks'
                  : 'Balanced forest clearing';

                return (
                  <button
                    key={m.id}
                    onClick={() => onUpdate({ ...save, selectedMap: m.id as MapId })}
                    style={{
                      borderColor: selected ? m.accent : undefined,
                      boxShadow: selected ? `0 0 26px ${m.accent}44` : undefined,
                    }}
                    className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition ${
                      selected
                        ? 'bg-white/[0.08] -translate-y-0.5'
                        : 'border-white/14 bg-white/[0.03] hover:-translate-y-0.5 hover:border-white/35'
                    }`}
                  >
                    <div className="relative h-28 w-full overflow-hidden border-b border-white/10 bg-[#090d14] sm:h-32">
                      <WeaponArtwork
                        id={`biome_${m.id}`}
                        className="block h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                      {selected && (
                        <div
                          className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-[#0b1116] shadow-lg"
                          style={{ backgroundColor: m.accent }}
                        >
                          <Check className="h-4 w-4 stroke-[3]" />
                        </div>
                      )}
                      <div
                        className="font-display absolute bottom-2 left-3 text-base font-extrabold drop-shadow"
                        style={{ color: m.accent }}
                      >
                        {m.name}
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-3">
                      <div className="text-xs font-semibold text-white/85">
                        Boss: {boss.name}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-white/55">
                        <span>{hazard}</span>
                        {selected && (
                          <span className="font-bold" style={{ color: m.accent }}>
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
        <div className="pointer-events-auto flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#070609]/92 px-4 py-6 sm:px-7">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Difficulty & Run Settings
              </h1>
              <p className="mt-1 text-xs text-white/60 sm:text-sm">
                Fine-tune challenge multipliers before launching into {selectedMap.name}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
                <h2 className="font-display mb-3.5 text-base font-bold text-white">
                  Difficulty Tier
                </h2>
                <div className="grid grid-cols-3 gap-3">
                  {(['normal', 'hard', 'nightmare'] as DifficultyId[]).map((d) => {
                    const active = save.selectedDifficulty === d;
                    const mult = DIFFICULTY_MULT[d];
                    const accent =
                      d === 'nightmare' ? '#f43f5e' : d === 'hard' ? '#fb923c' : '#34d399';
                    const Icon = d === 'nightmare' ? Skull : d === 'hard' ? Flame : Shield;
                    return (
                      <button
                        key={d}
                        onClick={() => onUpdate({ ...save, selectedDifficulty: d })}
                        style={{
                          borderColor: active ? accent : undefined,
                          boxShadow: active ? `0 0 22px ${accent}3a` : undefined,
                          background: active
                            ? `linear-gradient(160deg, ${accent}2b, rgba(11,17,22,0.92))`
                            : undefined,
                        }}
                        className={`flex flex-col items-center rounded-xl border px-3 py-5 text-center transition ${
                          active
                            ? 'text-white -translate-y-0.5'
                            : 'border-white/12 bg-[#0d141b] text-white/75 hover:-translate-y-0.5 hover:border-white/30 hover:text-white'
                        }`}
                      >
                        <div
                          className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl border"
                          style={{
                            borderColor: `${accent}55`,
                            backgroundColor: `${accent}22`,
                            color: accent,
                          }}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="font-display text-sm font-extrabold">{mult.label}</div>
                        <div
                          className="font-mono-num mt-1 text-xs font-bold"
                          style={{ color: accent }}
                        >
                          {mult.coins}x Coins
                        </div>
                        <div className="mt-0.5 text-[10px] text-white/50">
                          {Math.round(mult.hp * 100)}% enemy HP
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
                {activeModeId === 'classic' ? (
                  <>
                    <h2 className="font-display mb-3.5 text-base font-bold text-white">
                      Run Length
                    </h2>
                    <div className="grid grid-cols-3 gap-3">
                      {(['short', 'standard', 'long'] as RunLengthId[]).map((len) => {
                        const active = save.selectedRunLength === len;
                        const accent = '#fbbf24';
                        const subtitle =
                          len === 'short'
                            ? 'Quick run'
                            : len === 'standard'
                            ? 'Balanced'
                            : 'Epic battle';
                        return (
                          <button
                            key={len}
                            onClick={() => onUpdate({ ...save, selectedRunLength: len })}
                            style={{
                              borderColor: active ? accent : undefined,
                              boxShadow: active ? '0 0 22px rgba(251,191,36,0.3)' : undefined,
                              background: active
                                ? 'linear-gradient(160deg, rgba(251,191,36,0.24), rgba(11,17,22,0.92))'
                                : undefined,
                            }}
                            className={`flex flex-col items-center rounded-xl border px-3 py-5 text-center transition ${
                              active
                                ? 'text-white -translate-y-0.5'
                                : 'border-white/12 bg-[#0d141b] text-white/75 hover:-translate-y-0.5 hover:border-white/30 hover:text-white'
                            }`}
                          >
                            <div
                              className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl border"
                              style={{
                                borderColor: active ? '#fbbf2480' : 'rgba(255,255,255,0.15)',
                                backgroundColor: active ? '#fbbf2424' : 'rgba(255,255,255,0.06)',
                                color: active ? '#fbbf24' : '#cbd5e1',
                              }}
                            >
                              <Clock className="h-5 w-5" />
                            </div>
                            <div className="font-display text-sm font-extrabold">
                              {RUN_LENGTH_SECONDS[len].label}
                            </div>
                            <div className="mt-1 text-[11px] text-white/55">{subtitle}</div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : activeModeId === 'daily' ? (
                  <div className="flex h-full flex-col justify-center rounded-xl border border-[#2dd4bf]/35 bg-[#2dd4bf]/10 p-4">
                    <div className="flex items-center gap-2 font-display text-base font-bold text-[#5eead4]">
                      <Sparkles className="h-5 w-5" />
                      <span>Daily Challenge Override</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-white/80">
                      Today&apos;s featured run locks you into{' '}
                      <strong className="text-white">{CHARACTERS[daily.characterId].name}</strong>{' '}
                      on <strong className="text-white">{MAPS[daily.mapId].name}</strong> for a 6
                      minute challenge with a +150 bonus coin bounty.
                    </p>
                  </div>
                ) : (
                  <div className="flex h-full flex-col justify-center rounded-xl border border-white/12 bg-[#0d141b] p-4">
                    <div
                      className="font-display text-base font-bold"
                      style={{ color: MODE_ACCENTS[activeModeId] }}
                    >
                      {selectedMode.name}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/70">
                      {selectedMode.description}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Run Mutators (Mix-and-Match Replayability Modifiers) */}
            <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-white/50">Optional Challenge Modifiers</div>
                  <h3 className="font-display text-lg font-extrabold text-white">Run Mutators</h3>
                </div>
                {(() => {
                  const activeMuts = save.selectedMutators ?? [];
                  const pct = Math.round(getMutatorCoinBonus(activeMuts) * 100);
                  return (
                    <div className="rounded-lg border border-[#fbbf24]/35 bg-[#fbbf24]/12 px-3 py-1.5 text-xs font-bold text-[#fde047]">
                      {activeMuts.length === 0
                        ? 'None active'
                        : `${activeMuts.length} Active · +${pct}% Coins`}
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
                      className="flex flex-col rounded-xl border p-3 text-left transition hover:-translate-y-0.5"
                      style={{
                        borderColor: active ? `${m.color}aa` : 'rgba(255,255,255,0.12)',
                        backgroundColor: active ? `${m.color}18` : '#0d141b',
                        boxShadow: active ? `0 0 18px ${m.color}28` : undefined,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-extrabold" style={{ color: active ? m.color : '#f1f5f9' }}>
                          {m.name}
                        </span>
                        <span
                          className="rounded-md px-1.5 py-0.5 text-[10px] font-extrabold"
                          style={{
                            backgroundColor: active ? `${m.color}30` : 'rgba(255,255,255,0.08)',
                            color: active ? '#fde047' : 'rgba(255,255,255,0.6)',
                          }}
                        >
                          +{Math.round(m.coinBonus * 100)}% Coins
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-white/65">{m.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Mode Card */}
            <div className="flex flex-col gap-4 rounded-2xl border border-white/12 bg-white/[0.03] p-4 sm:flex-row sm:items-center">
              <div className="h-20 w-36 shrink-0 overflow-hidden rounded-xl border border-white/12 bg-[#070b10]">
                <WeaponArtwork
                  id={`mode_${activeModeId}`}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-white/50">Selected Game Mode</div>
                <div
                  className="font-display text-xl font-extrabold"
                  style={{ color: MODE_ACCENTS[activeModeId] }}
                >
                  {selectedMode.name}
                </div>
                <p className="mt-0.5 text-xs text-white/70">
                  {activeModeId === 'daily' ? daily.modifierLabel : selectedMode.description}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Bottom Action Bar */}
      <div className="pointer-events-auto flex flex-col gap-3 border-t border-[#d8b468]/15 bg-[#070609]/96 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d8b468]/20 bg-[#100e14]">
            <WeaponIcon id={selectedChar.startingWeapon} className="h-5 w-5" />
          </div>
          <div className="min-w-0 text-xs">
            <div className="truncate font-bold text-[#ebe7df]">
              {selectedChar.name} ·{' '}
              <span style={{ color: selectedMap.accent }}>{selectedMap.name}</span>
            </div>
            <div className="truncate text-[#ebe7df]/60">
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
          {step !== 'character' && (
            <button
              onClick={goPrev}
              className="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/16 bg-[#110f15] px-5 text-sm font-bold text-[#ebe7df]/90 transition hover:border-[#d8b468]/45 hover:bg-[#191620]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
          )}
          <button
            onClick={goNext}
            disabled={step === 'character' && !charUnlocked}
            className={`flex h-12 flex-1 items-center justify-center gap-2.5 rounded-xl px-8 font-display text-base font-extrabold tracking-wide transition sm:flex-none ${
              step === 'character' && !charUnlocked
                ? 'cursor-not-allowed bg-white/12 text-white/40'
                : 'bg-gradient-to-r from-[#d8b468] to-[#b89246] text-[#09080c] shadow-[0_8px_28px_rgba(216,180,104,0.28)] hover:-translate-y-0.5 hover:from-[#e6c780] hover:to-[#caa354] active:translate-y-0'
            }`}
          >
            {step === 'mode' ? (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>Start Run</span>
              </>
            ) : step === 'character' && !charUnlocked ? (
              <>
                <Lock className="h-4 w-4" />
                <span>Unlock Hero First</span>
              </>
            ) : (
              <>
                <span>{step === 'character' ? 'Next: Choose Biome' : 'Next: Difficulty'}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
