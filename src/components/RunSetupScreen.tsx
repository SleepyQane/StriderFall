import { useEffect } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Flame,
  Gem,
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
  MAP_LIST,
  MAPS,
  MODE_INFO,
  RUN_LENGTH_SECONDS,
  WEAPON_LIST,
  WEAPONS,
} from '../game/data';
import {
  CharacterId,
  DifficultyId,
  GameModeId,
  MapId,
  RunLengthId,
  SaveData,
} from '../game/types';
import { WeaponIcon } from './GameIcons';
import { WeaponArtwork } from './UpgradeArtwork';

export type SetupStep = 'character' | 'biome' | 'mode';

interface RunSetupScreenProps {
  save: SaveData;
  onUpdate: (next: SaveData) => void;
  onBack: () => void;
  onStartRun: () => void;
  onStepChange?: (step: SetupStep) => void;
}

const MODE_ACCENTS: Record<GameModeId, string> = {
  classic: '#c98a2e',
  daily: '#2dd4bf',
  endless: '#d4625a',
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
  useEffect(() => {
    onStepChange?.('character');
  }, [onStepChange]);

  const daily = getDailyChallengeInfo();
  const selectedChar = CHARACTERS[save.selectedCharacter] || CHARACTERS.wanderer;
  const startingWeapon = WEAPONS[selectedChar.startingWeapon];
  const exclusiveWeapons = WEAPON_LIST.filter((w) => w.exclusiveTo?.includes(selectedChar.id));
  const charUnlocked = save.unlockedCharacters.includes(selectedChar.id);
  const canAffordChar = save.shards >= selectedChar.unlockCost;
  const selectedMap = MAPS[save.selectedMap] || MAPS.forgotten_forest;
  const modeUnlock = getModeUnlockStatus(save.selectedMode, save.stats);
  const activeModeId: GameModeId = modeUnlock.unlocked ? save.selectedMode : 'classic';
  const selectedMode = MODE_INFO[activeModeId];

  const selectCharPreview = (id: CharacterId) => {
    onUpdate({ ...save, selectedCharacter: id });
  };

  const unlockSelectedChar = () => {
    if (charUnlocked || !canAffordChar) return;
    onUpdate({
      ...save,
      shards: save.shards - selectedChar.unlockCost,
      unlockedCharacters: [...save.unlockedCharacters, selectedChar.id],
    });
  };

  const handleStart = () => {
    if (!charUnlocked) return;
    onStartRun();
  };

  return (
    <div className="mobile-setup-root pointer-events-none fixed inset-0 z-30 flex flex-col">
      {/* Slim Top Bar */}
      <div className="pointer-events-auto flex items-center justify-between gap-3 border-b-[3px] border-[#120a0c] bg-[#241619]/95 px-4 py-2.5 shadow-[0_3px_0_rgba(0,0,0,0.45)] sm:px-6">
        <div className="flex items-center gap-2.5">
          <button
            onClick={onBack}
            className="px-btn flex h-9 items-center gap-1.5 px-3 font-display text-xs font-bold uppercase"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#f7cf6c]" />
            <span>Menu</span>
          </button>
          <span className="font-display px-text-stroke-sm hidden text-sm font-bold uppercase tracking-wider text-white sm:inline">
            Prepare Run
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="px-panel-soft hidden h-9 items-center gap-1.5 px-3 font-display text-[11px] font-bold uppercase sm:flex"
            style={{ color: MODE_ACCENTS[activeModeId] }}
          >
            <Swords className="h-3.5 w-3.5" />
            <span>{selectedMode.name}</span>
          </div>
          <div className="px-panel-soft font-mono-num flex h-9 items-center gap-2 px-3 text-sm font-bold text-[#d9a441]">
            <Gem className="h-4 w-4" />
            <span className="px-text-stroke-sm">{save.shards}</span>
          </div>
        </div>
      </div>

      {/* Unified Single Screen: Left (Heroes -> Biomes -> Difficulty -> Start Run) | Center (Live 3D Hero) | Right (Dossier) */}
      <div className="mobile-setup-layout flex min-h-0 flex-1 flex-col items-stretch justify-between gap-3 p-3 sm:p-4 md:flex-row md:items-center md:gap-4 md:p-5">
        {/* LEFT: Hero list, then Biome list, then Difficulty, then Start Run */}
        <div className="mobile-setup-card px-panel pointer-events-auto flex max-h-[54vh] w-full flex-col overflow-hidden md:max-h-[84vh] md:w-[340px] lg:w-[372px]">
          <div className="panel-scroll flex flex-1 flex-col gap-3 overflow-y-auto p-3">
            {/* 1. HEROES */}
            <section>
              <div className="mb-1.5 flex items-baseline justify-between">
                <h2 className="font-display px-text-stroke-sm text-xs font-bold uppercase tracking-wider text-white">
                  1. Heroes
                </h2>
                <span className="text-[10px] font-bold text-white/60">
                  {save.unlockedCharacters.length}/{CHARACTER_LIST.length} Unlocked
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {CHARACTER_LIST.map((ch) => {
                  const unlocked = save.unlockedCharacters.includes(ch.id);
                  const selected = save.selectedCharacter === ch.id;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => selectCharPreview(ch.id)}
                      style={{
                        borderColor: selected ? '#ffffff' : '#120a0c',
                        boxShadow: selected
                          ? `inset 0 0 0 2px ${ch.color}, 0 0 0 2px #120a0c`
                          : 'inset 0 2px 0 rgba(255,255,255,0.1)',
                      }}
                      className={`mobile-hero-card relative flex flex-col items-center justify-between border-[3px] p-1.5 text-center transition ${
                        selected
                          ? 'bg-[#3a1f24]'
                          : unlocked
                          ? 'bg-[#171b21] hover:bg-[#242a33]'
                          : 'bg-[#111419] opacity-80 hover:opacity-100'
                      }`}
                    >
                      <div
                        className="flex h-9 w-full items-center justify-center border-2 border-[#120a0c]"
                        style={{
                          backgroundColor: unlocked ? `${ch.color}28` : '#0b0d10',
                          color: unlocked ? ch.color : '#64748b',
                        }}
                      >
                        {unlocked ? (
                          <WeaponIcon id={ch.startingWeapon} className="h-4 w-4" />
                        ) : (
                          <Lock className="h-4 w-4 text-[#d9a441]" />
                        )}
                      </div>
                      <span className="px-text-stroke-sm font-display mt-1 w-full truncate text-[9px] font-bold text-white">
                        {ch.name.split(' ')[0]}
                      </span>
                      {!unlocked && (
                        <span className="font-mono-num text-[9px] font-bold text-[#d9a441]">
                          {ch.unlockCost} shards
                        </span>
                      )}
                      {selected && (
                        <span
                          className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center border-2 border-[#120a0c] text-[#120a0c]"
                          style={{ backgroundColor: '#d9a441' }}
                        >
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. BIOMES */}
            <section className="border-t-2 border-[#120a0c] pt-2.5">
              <div className="mb-1.5 flex items-baseline justify-between">
                <h2 className="font-display px-text-stroke-sm text-xs font-bold uppercase tracking-wider text-white">
                  2. Biomes
                </h2>
                <span className="text-[10px] font-bold" style={{ color: selectedMap.accent }}>
                  {selectedMap.name}
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                {MAP_LIST.map((m) => {
                  const active = save.selectedMap === m.id;
                  const unlocked = save.unlockedMaps.includes(m.id);
                  const canAfford = save.shards >= m.unlockCost;
                  const chooseMap = () => {
                    if (unlocked) {
                      onUpdate({ ...save, selectedMap: m.id });
                      return;
                    }
                    if (!canAfford) return;
                    onUpdate({
                      ...save,
                      shards: save.shards - m.unlockCost,
                      unlockedMaps: [...save.unlockedMaps, m.id],
                      selectedMap: m.id,
                    });
                  };
                  return (
                    <button
                      key={m.id}
                      onClick={chooseMap}
                      disabled={!unlocked && !canAfford}
                      style={{
                        borderColor: active ? '#ffffff' : '#120a0c',
                        boxShadow: active ? `inset 3px 0 0 ${m.accent}` : undefined,
                        opacity: !unlocked && !canAfford ? 0.58 : 1,
                      }}
                      className={`mobile-biome-card flex items-center justify-between border-[3px] px-2.5 py-2 text-left transition ${
                        active ? 'bg-[#3a1f24]' : 'bg-[#1b1114] hover:bg-[#2a181c]'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-display text-xs font-bold uppercase" style={{ color: m.accent }}>
                          {m.name}
                        </div>
                        <div className="text-[10px] text-white/70">{m.description}</div>
                        <div className="text-[10px] text-white/55">Boss: {BOSSES[m.bossId].name}</div>
                      </div>
                      {!unlocked ? (
                        <span className="flex shrink-0 items-center gap-1 font-mono-num text-[10px] font-bold text-[#f4c96b]">
                          <Lock className="h-3 w-3" /> {m.unlockCost} shards
                        </span>
                      ) : active ? (
                        <Check className="h-4 w-4 shrink-0 text-[#d9a441] stroke-[3]" />
                      ) : (
                        <span className="text-[9px] font-bold uppercase text-white/50">Select</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3. DIFFICULTY (+ Run Length for Classic) */}
            <section className="border-t-2 border-[#120a0c] pt-2.5">
              <h2 className="font-display px-text-stroke-sm mb-1.5 text-xs font-bold uppercase tracking-wider text-white">
                3. Difficulty
              </h2>
              <div className="grid grid-cols-3 gap-1.5">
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
                      style={{ borderColor: active ? '#ffffff' : '#120a0c' }}
                      className={`flex flex-col items-center border-[3px] px-1.5 py-2 text-center transition ${
                        active
                          ? 'bg-[#3a1f24] text-white'
                          : 'bg-[#1b1114] text-white/75 hover:bg-[#2a181c] hover:text-white'
                      }`}
                    >
                      <Icon className="mb-0.5 h-3.5 w-3.5" style={{ color: accent }} />
                      <div className="font-display text-[10px] font-bold uppercase">{mult.label}</div>
                      <div className="font-mono-num text-[9px] font-bold" style={{ color: accent }}>
                        {mult.coins}x Gold
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeModeId === 'classic' ? (
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {(['short', 'standard', 'long'] as RunLengthId[]).map((len) => {
                    const active = save.selectedRunLength === len;
                    return (
                      <button
                        key={len}
                        onClick={() => onUpdate({ ...save, selectedRunLength: len })}
                        style={{ borderColor: active ? '#d9a441' : '#120a0c' }}
                        className={`flex items-center justify-center gap-1 border-2 px-1.5 py-1.5 text-[10px] font-bold uppercase transition ${
                          active ? 'bg-[#3a1f24] text-[#f7cf6c]' : 'bg-[#171113] text-white/65 hover:text-white'
                        }`}
                      >
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>{RUN_LENGTH_SECONDS[len].label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : activeModeId === 'daily' ? (
                <div className="mt-2 flex items-center gap-1.5 border-2 border-[#2dd4bf] bg-[#102624] px-2.5 py-1.5 text-[10px] font-bold text-[#5eead4]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Daily: {CHARACTERS[daily.characterId].name} · {MAPS[daily.mapId].name} (+150g)
                  </span>
                </div>
              ) : null}
            </section>
          </div>

          {/* 4. START RUN (or Unlock Hero if locked) */}
          <div className="mobile-setup-footer border-t-[3px] border-[#120a0c] bg-[#1b1114] p-3">
            {!charUnlocked ? (
              <button
                onClick={unlockSelectedChar}
                disabled={!canAffordChar}
                className={`flex h-12 w-full items-center justify-center gap-2 font-display text-sm font-bold uppercase ${
                  canAffordChar
                    ? 'px-btn-gold'
                    : 'cursor-not-allowed border-[3px] border-[#120a0c] bg-[#2a2f36] text-white/40'
                }`}
              >
                <Lock className="h-4 w-4" />
                <span>
                  {canAffordChar
                    ? `Unlock ${selectedChar.name.split(' ')[0]} · ${selectedChar.unlockCost} shards`
                    : `Need ${selectedChar.unlockCost} shards`}
                </span>
              </button>
            ) : (
              <button
                onClick={handleStart}
                className="px-btn-blue flex h-12 w-full items-center justify-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-white"
              >
                <Play className="h-4 w-4 fill-current" />
                <span className="px-text-stroke-sm">Start Run</span>
              </button>
            )}
          </div>
        </div>

        {/* CENTER: Unobstructed Live 3D Hero Preview */}
        <div className="hidden flex-1 md:block" />

        {/* RIGHT: Compact Hero Dossier (desktop) */}
        <div className="px-panel pointer-events-auto hidden max-h-[84vh] w-[300px] flex-col overflow-hidden lg:flex lg:w-[330px]">
          <div className="panel-scroll flex flex-1 flex-col gap-3 overflow-y-auto p-4">
            <div className="flex items-center gap-3 border-b-2 border-[#120a0c] pb-3">
              <div
                className="flex h-14 w-14 shrink-0 items-center justify-center border-[3px] border-[#120a0c]"
                style={{ backgroundColor: `${selectedChar.color}28`, color: selectedChar.color }}
              >
                <WeaponIcon id={selectedChar.startingWeapon} className="h-7 w-7" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display px-text-stroke-sm truncate text-base font-bold text-white">
                  {selectedChar.name}
                </h2>
                <div className="text-xs font-bold" style={{ color: selectedChar.color }}>
                  {selectedChar.role}
                </div>
                <div className="mt-0.5 text-[10px] font-bold text-white/60">
                  {charUnlocked ? 'Ready for battle' : `Locked · ${selectedChar.unlockCost} shards`}
                </div>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-white/85">{selectedChar.description}</p>

            <div className="flex items-center gap-2.5 border-2 border-[#120a0c] bg-[#1b1114] p-2">
              <div className="relative h-12 w-16 shrink-0 overflow-hidden border-2 border-[#120a0c] bg-[#0b0d10]">
                <WeaponArtwork
                  id={selectedChar.startingWeapon}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-xs font-bold" style={{ color: startingWeapon.color }}>
                  {startingWeapon.name}
                </div>
                <div className="mt-0.5 text-[10px] leading-snug text-white/75">
                  {startingWeapon.description}
                </div>
              </div>
            </div>

            <div className="border-2 border-[#120a0c] bg-[#1b1114] px-3 py-2">
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#d9a441]">
                Passive
              </div>
              <div className="text-xs font-bold text-white">{selectedChar.passiveLabel}</div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-center">
              {[
                ['HP', String(selectedChar.stats.maxHp)],
                ['DMG', String(startingWeapon.baseDamage)],
                ['SPD', selectedChar.stats.moveSpeed.toFixed(1)],
                ['CD', `${startingWeapon.baseCooldown.toFixed(1)}s`],
              ].map(([k, v]) => (
                <div key={k} className="border-2 border-[#120a0c] bg-[#1b1114] py-1.5">
                  <div className="text-[9px] font-bold text-white/55">{k}</div>
                  <div className="font-mono-num text-xs font-bold text-white">{v}</div>
                </div>
              ))}
            </div>

            {exclusiveWeapons.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase text-[#d9a441]">Exclusive:</span>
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
        </div>
      </div>
    </div>
  );
}
