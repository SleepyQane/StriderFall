import { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  BarChart3,
  Check,
  Gem,
  HelpCircle,
  Lock,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  BOSS_LIST,
  CHARACTER_LIST,
  CHARACTERS,
  DIFFICULTY_MULT,
  ENEMY_LIST,
  EVOLUTION_LIST,
  getDailyChallengeInfo,
  getPermUpgradeCost,
  MAP_LIST,
  MAPS,
  MODE_INFO,
  PERM_UPGRADES,
  RUN_LENGTH_SECONDS,
  WEAPON_LIST,
  WEAPONS,
} from '../game/data';
import { isCrazyGamesAvailable } from '../game/crazygames';
import { renderBossPortrait, renderEnemyPortrait } from '../game/enemyArtRenderer';
import {
  ENEMY_ROLE_COLORS,
  ENEMY_ROLE_ORDER,
  ENEMY_ROLES,
  EnemyRole,
} from '../game/enemyModels';
import {
  BossId,
  CharacterId,
  DifficultyId,
  EnemyType,
  GameModeId,
  GraphicsQuality,
  MapId,
  RunLengthId,
  RunSummary,
  SaveData,
} from '../game/types';
import { formatTime, WeaponIcon } from './GameIcons';
import { WeaponArtwork } from './UpgradeArtwork';

export type MenuPanel =
  | null
  | 'loadout'
  | 'upgrades'
  | 'achievements'
  | 'bestiary'
  | 'stats'
  | 'howto'
  | 'settings';

export function PanelShell({
  title,
  shards,
  onClose,
  children,
}: {
  title: string;
  shards?: number;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="mobile-modal-root fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4">
      <div className="mobile-modal-card px-panel flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b-[3px] border-[#120a0c] bg-[#1b1114] px-5 py-3.5">
          <h2 className="font-display px-text-stroke-sm text-lg font-bold uppercase tracking-wide text-white sm:text-xl">
            {title}
          </h2>
          <div className="flex items-center gap-3">
            {shards !== undefined && (
              <div className="px-panel-soft font-mono-num flex items-center gap-1.5 px-3 py-1 text-sm font-bold text-[#c4a7ff]">
                <Gem className="h-4 w-4" />
                <span>{shards}</span>
              </div>
            )}
            <button
              onClick={onClose}
              aria-label="Close panel"
              className="flex h-9 w-9 items-center justify-center border-[3px] border-[#120a0c] bg-[#b91c1c] text-white shadow-[inset_0_2px_0_#f87171,0_2px_0_#120a0c] transition hover:brightness-110 active:translate-y-0.5"
            >
              <X className="h-4 w-4 stroke-[3]" />
            </button>
          </div>
        </div>
        <div className="mobile-modal-body panel-scroll overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export function LoadoutPanel({
  save,
  onUpdate,
  onClose,
  onPlay,
}: {
  save: SaveData;
  onUpdate: (next: SaveData) => void;
  onClose: () => void;
  onPlay: () => void;
}) {
  const daily = getDailyChallengeInfo();

  const selectOrUnlockChar = (id: CharacterId) => {
    const ch = CHARACTERS[id];
    if (save.unlockedCharacters.includes(id)) {
      onUpdate({ ...save, selectedCharacter: id });
      return;
    }
    if (save.shards >= ch.unlockCost) {
      onUpdate({
        ...save,
        shards: save.shards - ch.unlockCost,
        unlockedCharacters: [...save.unlockedCharacters, id],
        selectedCharacter: id,
      });
    }
  };

  return (
    <PanelShell title="Characters, Arena & Mode" shards={save.shards} onClose={onClose}>
      <div className="flex flex-col gap-6">
        {/* Characters */}
        <section>
          <h3 className="mb-3 text-sm font-semibold text-white/85">Select Character</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CHARACTER_LIST.map((ch) => {
              const unlocked = save.unlockedCharacters.includes(ch.id);
              const selected = save.selectedCharacter === ch.id;
              const canAfford = save.shards >= ch.unlockCost;
              return (
                <button
                  key={ch.id}
                  onClick={() => selectOrUnlockChar(ch.id)}
                  disabled={!unlocked && !canAfford}
                  className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                    selected
                      ? 'border-[#c98a2e] bg-[#c98a2e]/12'
                      : unlocked
                      ? 'border-white/12 bg-white/[0.03] hover:border-white/28'
                      : canAfford
                      ? 'border-[#d4625a]/45 bg-[#d4625a]/8 hover:border-[#d4625a]'
                      : 'border-white/8 bg-white/[0.02] opacity-55'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-white">{ch.name}</span>
                      <span className="text-xs text-white/55">{ch.role}</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/70">{ch.description}</p>
                    <p className="mt-2 text-xs font-medium" style={{ color: ch.color }}>
                      {ch.passiveLabel}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                    <span className="flex items-center gap-1.5 text-white/80">
                      <WeaponIcon id={ch.startingWeapon} className="h-3.5 w-3.5" />
                      {WEAPONS[ch.startingWeapon].name}
                    </span>
                    {unlocked ? (
                      selected ? (
                        <span className="font-semibold text-[#c98a2e]">Selected</span>
                      ) : (
                        <span className="text-white/50">Choose</span>
                      )
                    ) : (
                      <span className="font-mono-num flex items-center gap-1 font-semibold text-[#c98a2e]">
                        <Lock className="h-3 w-3" /> {ch.unlockCost}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Maps */}
        <section>
          <h3 className="mb-3 text-sm font-semibold text-white/85">Select Biome</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {MAP_LIST.map((m) => {
              const selected = save.selectedMap === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => onUpdate({ ...save, selectedMap: m.id as MapId })}
                  className={`rounded-xl border p-4 text-left transition ${
                    selected
                      ? 'border-[#c98a2e] bg-[#c98a2e]/12'
                      : 'border-white/12 bg-white/[0.03] hover:border-white/28'
                  }`}
                >
                  <div className="font-display text-base font-bold" style={{ color: m.accent }}>
                    {m.name}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-white/70">{m.description}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Modes & Settings Row */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <h3 className="mb-3 text-sm font-semibold text-white/85">Game Mode</h3>
            <div className="flex flex-col gap-2">
              {(Object.keys(MODE_INFO) as GameModeId[]).map((modeId) => {
                const info = MODE_INFO[modeId];
                const active = save.selectedMode === modeId;
                return (
                  <button
                    key={modeId}
                    onClick={() => onUpdate({ ...save, selectedMode: modeId })}
                    className={`rounded-xl border px-4 py-2.5 text-left transition ${
                      active
                        ? 'border-[#c98a2e] bg-[#c98a2e]/12'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-white">{info.name}</span>
                      {modeId === 'daily' && (
                        <span className="text-xs font-medium text-[#d4625a]">{daily.title}</span>
                      )}
                    </div>
                    <div className="text-xs text-white/60">
                      {modeId === 'daily' ? daily.modifierLabel : info.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-5">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-white/85">Difficulty</h3>
              <div className="grid grid-cols-3 gap-2">
                {(['normal', 'hard', 'nightmare'] as DifficultyId[]).map((d) => {
                  const active = save.selectedDifficulty === d;
                  return (
                    <button
                      key={d}
                      onClick={() => onUpdate({ ...save, selectedDifficulty: d })}
                      className={`rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${
                        active
                          ? 'border-[#c98a2e] bg-[#c98a2e]/16 text-white'
                          : 'border-white/12 bg-white/[0.03] text-white/70 hover:text-white'
                      }`}
                    >
                      {DIFFICULTY_MULT[d].label}
                      <div className="font-mono-num mt-0.5 text-[10px] text-white/55">
                        {DIFFICULTY_MULT[d].coins}x coins
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {save.selectedMode === 'classic' && (
              <div>
                <h3 className="mb-3 text-sm font-semibold text-white/85">Run Length</h3>
                <div className="grid grid-cols-3 gap-2">
                  {(['short', 'standard', 'long'] as RunLengthId[]).map((len) => {
                    const active = save.selectedRunLength === len;
                    return (
                      <button
                        key={len}
                        onClick={() => onUpdate({ ...save, selectedRunLength: len })}
                        className={`rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${
                          active
                            ? 'border-[#c98a2e] bg-[#c98a2e]/16 text-white'
                            : 'border-white/12 bg-white/[0.03] text-white/70 hover:text-white'
                        }`}
                      >
                        {RUN_LENGTH_SECONDS[len].label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              onClick={onPlay}
              className="mt-auto flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#c98a2e] text-sm font-bold text-[#14110a] transition hover:bg-[#fcd34d]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Start Run</span>
            </button>
          </div>
        </section>
      </div>
    </PanelShell>
  );
}

export function UpgradesPanel({
  save,
  onUpdate,
  onClose,
}: {
  save: SaveData;
  onUpdate: (next: SaveData) => void;
  onClose: () => void;
}) {
  const buy = (id: string, cost: number, maxLv: number) => {
    const cur = save.permUpgrades[id] || 0;
    if (cur >= maxLv || save.shards < cost) return;
    onUpdate({
      ...save,
      shards: save.shards - cost,
      permUpgrades: { ...save.permUpgrades, [id]: cur + 1 },
    });
  };

  return (
    <PanelShell title="Permanent Upgrades" shards={save.shards} onClose={onClose}>
      <p className="mb-5 text-sm text-white/65">
        Spend rare Soul Shards earned from elite kills, bosses, survival milestones and achievements to permanently strengthen every survivor.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {PERM_UPGRADES.map((u) => {
          const lv = save.permUpgrades[u.id] || 0;
          const maxed = lv >= u.maxLevel;
          const cost = getPermUpgradeCost(u, lv);
          const canAfford = save.shards >= cost && !maxed;
          return (
            <div
              key={u.id}
              className="flex flex-col justify-between rounded-xl border border-white/12 bg-white/[0.03] p-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-bold text-white">{u.name}</span>
                  <span className="font-mono-num text-xs text-white/65">
                    {lv} / {u.maxLevel}
                  </span>
                </div>
                <p className="mt-1 text-xs text-white/65">{u.description}</p>
                <div className="mt-2.5 flex gap-1">
                  {Array.from({ length: u.maxLevel }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-1.5 flex-1 rounded-full ${
                        i < lv ? 'bg-[#c98a2e]' : 'bg-white/12'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#34d399]">{u.perLevelLabel}</span>
                <button
                  onClick={() => buy(u.id, cost, u.maxLevel)}
                  disabled={!canAfford}
                  className={`font-mono-num rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                    maxed
                      ? 'bg-white/10 text-white/45'
                      : canAfford
                      ? 'bg-[#d8b468] text-[#09080c] hover:bg-[#e6c780]'
                      : 'bg-white/8 text-white/40'
                  }`}
                >
                  {maxed ? 'Maxed' : `${cost} coins`}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </PanelShell>
  );
}

export function AchievementsPanel({ save, onClose }: { save: SaveData; onClose: () => void }) {
  return (
    <PanelShell
      title={`Achievements (${save.achievements.length}/${ACHIEVEMENTS.length})`}
      onClose={onClose}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ACHIEVEMENTS.map((a) => {
          const done = save.achievements.includes(a.id);
          const cur = Math.min(a.target, Math.floor(save.stats[a.statKey] || 0));
          const pct = Math.min(100, (cur / a.target) * 100);
          return (
            <div
              key={a.id}
              className={`rounded-xl border p-4 ${
                done
                  ? 'border-[#34d399]/50 bg-[#34d399]/10'
                  : 'border-white/10 bg-white/[0.03]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-base font-bold text-white">{a.name}</span>
                {done ? (
                  <span className="flex items-center gap-1 text-xs font-semibold text-[#34d399]">
                    <Check className="h-3.5 w-3.5" /> Unlocked
                  </span>
                ) : (
                  <span className="font-mono-num text-xs text-[#c98a2e]">+{a.rewardShards} Shards</span>
                )}
              </div>
              <p className="mt-1 text-xs text-white/65">{a.description}</p>
              <div className="mt-3 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12">
                  <div
                    className={`h-full ${done ? 'bg-[#34d399]' : 'bg-[#d4625a]'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="font-mono-num text-[11px] text-white/60">
                  {cur}/{a.target}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </PanelShell>
  );
}

function EnemyPortrait({ type, seen }: { type: EnemyType; seen: boolean }) {
  const [src, setSrc] = useState<string>('');
  useEffect(() => {
    let active = true;
    const id = window.requestAnimationFrame(() => {
      if (!active) return;
      setSrc(renderEnemyPortrait(type, !seen));
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(id);
    };
  }, [type, seen]);

  if (!src) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-black/50 text-xs font-semibold text-white/30">
        {seen ? 'Rendering...' : '?'}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={seen ? type : 'Unseen enemy silhouette'}
      className="h-full w-full object-cover"
      draggable={false}
    />
  );
}

const BOSS_SIGNATURES: Record<BossId, string> = {
  elder_bramble: 'Antlered Bone-Wave · Multi-lane slam surge',
  cinder_colossus: 'Meteor Shower · Staggered magma ring bombardment',
  glacial_leviathan: 'Shattering Frost Cross · Rotating ice lines & arc volley',
  pale_mother: 'Ring of Rot & Brood Birth · Grave Crawlers & rot halo',
  hollow_hunter: 'Backstab Blink · Arena-clamped ambush & crimson fan',
  void_overlord: 'Rift Teleport · Counter-rotating dual void spiral',
};

function BossPortrait({ bossId, seen }: { bossId: BossId; seen: boolean }) {
  const [src, setSrc] = useState<string>('');
  useEffect(() => {
    let active = true;
    const id = window.requestAnimationFrame(() => {
      if (!active) return;
      setSrc(renderBossPortrait(bossId, !seen));
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(id);
    };
  }, [bossId, seen]);

  if (!src) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-black/50 text-sm font-semibold text-white/30">
        {seen ? 'Rendering...' : '?'}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={seen ? bossId : 'Undiscovered boss silhouette'}
      className="h-full w-full object-cover"
      draggable={false}
    />
  );
}

export function BestiaryPanel({ save, onClose }: { save: SaveData; onClose: () => void }) {
  const [tab, setTab] = useState<'weapons' | 'enemies' | 'bosses'>('weapons');
  const [statusFilter, setStatusFilter] = useState<'all' | 'seen' | 'unseen'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | EnemyRole>('all');

  const enemyKillsMap = save.stats.enemyKills ?? {};
  const bossKillsMap = save.stats.bossKills ?? {};
  const discoveredEnemyCount = ENEMY_LIST.filter((e) => save.discoveredEnemies.includes(e.type)).length;
  const discoveredBossCount = BOSS_LIST.filter((b) => save.discoveredBosses.includes(b.id)).length;
  const totalTrackedKills = Object.values(enemyKillsMap).reduce((sum, n) => sum + (n || 0), 0);
  const totalBossSlain = Math.max(
    save.stats.bossesDefeated,
    Object.values(bossKillsMap).reduce((sum, n) => sum + (n || 0), 0)
  );
  const filteredEnemies = ENEMY_LIST.filter((e) => {
    const seen = save.discoveredEnemies.includes(e.type);
    if (statusFilter === 'seen' && !seen) return false;
    if (statusFilter === 'unseen' && seen) return false;
    if (roleFilter !== 'all' && ENEMY_ROLES[e.type] !== roleFilter) return false;
    return true;
  });

  return (
    <PanelShell title="Bestiary & Arsenal" onClose={onClose}>
      <div className="mb-5 flex gap-2 border-b border-white/10 pb-3">
        {(['weapons', 'enemies', 'bosses'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold capitalize transition ${
              tab === t ? 'bg-white/15 text-white' : 'text-white/55 hover:text-white'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'weapons' && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {WEAPON_LIST.map((w) => {
              const seen = save.discoveredWeapons.includes(w.id);
              return (
                <div
                  key={w.id}
                  className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]"
                >
                  <div className="relative h-24 w-full overflow-hidden border-b border-white/10 bg-black/40">
                    <WeaponArtwork id={w.id} className="h-full w-full object-cover" />
                    <div
                      className="absolute right-2 bottom-2 flex h-6 w-6 items-center justify-center rounded-md bg-black/65"
                      style={{ color: w.color }}
                    >
                      <WeaponIcon id={w.id} className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <div className="p-3.5">
                    <div className="text-sm font-bold text-white">{w.name}</div>
                    <div className="text-[11px] text-white/50">
                      {w.tag} · {seen ? 'Discovered' : 'Undiscovered'}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/70">{w.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold text-[#c98a2e]">Weapon Evolutions</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {EVOLUTION_LIST.map((e) => (
                <div
                  key={e.id}
                  className="overflow-hidden rounded-xl border border-[#c98a2e]/30 bg-[#c98a2e]/6"
                >
                  <div className="h-24 w-full overflow-hidden border-b border-[#c98a2e]/20 bg-black/40">
                    <WeaponArtwork id={`evo_${e.id}`} className="h-full w-full object-cover" />
                  </div>
                  <div className="p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold" style={{ color: e.color }}>
                        {e.name}
                      </span>
                      <span className="text-[11px] text-white/60">
                        {save.discoveredEvolutions.includes(e.id) ? 'Unlocked' : 'Recipe'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-white/85">{e.requirementLabel}</div>
                    <p className="mt-1 text-xs text-white/65">{e.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'enemies' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
            <div className="flex items-center gap-4 text-xs">
              <span className="font-mono-num font-bold text-white">
                {discoveredEnemyCount} / {ENEMY_LIST.length}{' '}
                <span className="font-sans font-normal text-white/55">Discovered</span>
              </span>
              <span className="font-mono-num font-bold text-[#fbbf24]">
                {totalTrackedKills.toLocaleString()}{' '}
                <span className="font-sans font-normal text-white/55">Slain</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'seen', 'unseen'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                    statusFilter === st
                      ? 'bg-[#c98a2e] text-[#111]'
                      : 'border border-white/10 bg-black/35 text-white/60 hover:text-white'
                  }`}
                >
                  {st === 'seen' ? 'Discovered' : st}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setRoleFilter('all')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                roleFilter === 'all'
                  ? 'bg-white/20 text-white'
                  : 'border border-white/10 bg-black/30 text-white/55 hover:text-white'
              }`}
            >
              All Roles
            </button>
            {ENEMY_ROLE_ORDER.map((role) => {
              const active = roleFilter === role;
              const col = ENEMY_ROLE_COLORS[role];
              return (
                <button
                  key={role}
                  onClick={() => setRoleFilter(role)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                    active ? 'text-white' : 'border-white/10 bg-black/30 text-white/55 hover:text-white'
                  }`}
                  style={
                    active
                      ? { borderColor: col, backgroundColor: `${col}26`, color: col }
                      : undefined
                  }
                >
                  {role}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEnemies.map((e) => {
              const seen = save.discoveredEnemies.includes(e.type);
              const role = ENEMY_ROLES[e.type];
              const roleColor = ENEMY_ROLE_COLORS[role];
              const kills = enemyKillsMap[e.type] ?? 0;
              return (
                <div
                  key={e.type}
                  className={`overflow-hidden rounded-xl border bg-white/[0.03] transition ${
                    seen ? 'border-white/12' : 'border-white/8 opacity-90'
                  }`}
                >
                  <div className="relative h-32 w-full overflow-hidden border-b border-white/10 bg-[#080b10]">
                    <EnemyPortrait type={e.type} seen={seen} />
                    <span
                      className="absolute top-2 left-2 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                      style={{
                        borderColor: `${roleColor}66`,
                        backgroundColor: 'rgba(8,11,16,0.82)',
                        color: roleColor,
                      }}
                    >
                      {role}
                    </span>
                    <span className="absolute top-2 right-2 rounded border border-white/15 bg-[#080b10]/85 px-1.5 py-0.5 text-[10px] font-semibold text-white/70">
                      {seen ? 'Encountered' : 'Unseen'}
                    </span>
                    {seen && (
                      <span className="font-mono-num absolute right-2 bottom-2 rounded border border-[#fbbf24]/35 bg-[#080b10]/85 px-1.5 py-0.5 text-[10px] font-bold text-[#fbbf24]">
                        {kills.toLocaleString()} Slain
                      </span>
                    )}
                  </div>
                  <div className="p-3.5">
                    <div className="font-display text-sm font-bold text-white">
                      {seen ? e.name : 'Undiscovered'}
                    </div>
                    <p className="mt-1 min-h-[2.2rem] text-xs leading-relaxed text-white/65">
                      {seen ? e.description : 'Encounter this creature in battle to reveal its entry.'}
                    </p>
                    <div className="font-mono-num mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 border-t border-white/10 pt-2 text-[11px] text-white/55">
                      <span>HP {seen ? e.baseHp : '—'}</span>
                      <span>SPD {seen ? e.speed : '—'}</span>
                      <span>DMG {seen ? e.damage : '—'}</span>
                      <span>XP {seen ? e.xp : '—'}</span>
                      <span>{seen ? `${e.gold}g` : '—'}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredEnemies.length === 0 && (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-8 text-center text-xs text-white/50">
              No creatures match the selected filters.
            </div>
          )}
        </div>
      )}

      {tab === 'bosses' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f43f5e]/25 bg-[#f43f5e]/[0.06] px-4 py-3 text-xs">
            <div className="flex items-center gap-4">
              <span className="font-mono-num font-bold text-white">
                {discoveredBossCount} / {BOSS_LIST.length}{' '}
                <span className="font-sans font-normal text-white/60">Discovered</span>
              </span>
              <span className="font-mono-num font-bold text-[#fda4af]">
                {totalBossSlain.toLocaleString()}{' '}
                <span className="font-sans font-normal text-white/60">Defeated</span>
              </span>
            </div>
            <span className="text-[11px] text-white/50">
              All bosses enrage at 50% HP with intensified patterns
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {BOSS_LIST.map((b) => {
              const seen = save.discoveredBosses.includes(b.id);
              const kills = bossKillsMap[b.id] ?? 0;
              return (
                <div
                  key={b.id}
                  className={`overflow-hidden rounded-xl border bg-[#f43f5e]/[0.05] transition ${
                    seen ? 'border-[#f43f5e]/35' : 'border-white/10 opacity-90'
                  }`}
                >
                  <div className="relative h-44 w-full overflow-hidden border-b border-white/10 bg-[#080b10]">
                    <BossPortrait bossId={b.id} seen={seen} />
                    <span className="absolute top-2.5 left-2.5 rounded border border-white/15 bg-[#080b10]/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/80">
                      {MAPS[b.mapId].name}
                    </span>
                    <span className="absolute top-2.5 right-2.5 rounded border border-[#f43f5e]/40 bg-[#080b10]/85 px-2 py-0.5 text-[10px] font-semibold text-[#fda4af]">
                      {seen ? 'Encountered' : 'Undiscovered'}
                    </span>
                    {seen && (
                      <span className="font-mono-num absolute right-2.5 bottom-2.5 rounded border border-[#fbbf24]/35 bg-[#080b10]/85 px-2 py-0.5 text-[10px] font-bold text-[#fbbf24]">
                        {kills.toLocaleString()} Defeated
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-display text-lg font-bold text-white">
                        {seen ? b.name : 'Undiscovered Boss'}
                      </span>
                      {seen && <span className="text-xs text-[#fda4af]">{b.title}</span>}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/70">
                      {seen ? b.description : 'Face this apex threat in battle to unseal its record.'}
                    </p>
                    {seen && (
                      <div className="mt-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px] text-[#fde68a]">
                        {BOSS_SIGNATURES[b.id]}
                      </div>
                    )}
                    <div className="font-mono-num mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-white/10 pt-2 text-[11px] text-white/55">
                      <span>HP {seen ? b.baseHp.toLocaleString() : '—'}</span>
                      <span>SPD {seen ? b.speed : '—'}</span>
                      <span>DMG {seen ? b.damage : '—'}</span>
                      <span>XP {seen ? b.xp : '—'}</span>
                      <span>{seen ? `${b.gold}g` : '—'}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </PanelShell>
  );
}

export function StatsPanel({ save, onClose }: { save: SaveData; onClose: () => void }) {
  const s = save.stats;
  const rows = [
    ['Total Runs', String(s.totalRuns)],
    ['Total Playtime', formatTime(s.totalPlaytime)],
    ['Enemies Defeated', s.totalKills.toLocaleString()],
    ['Bosses Defeated', String(s.bossesDefeated)],
    ['Highest Survival Time', formatTime(s.bestTime)],
    ['Highest Level Reached', String(s.bestLevel)],
    ['Highest Single Hit', s.highestDamage.toLocaleString()],
    ['Evolutions Triggered', String(s.evolutionsCount)],
    ['Chests Opened', String(s.chestsOpened)],
    ['Favorite Weapon', s.favoriteWeapon || '—'],
  ];
  return (
    <PanelShell title="Statistics" onClose={onClose}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {rows.map(([label, val]) => (
          <div
            key={label}
            className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3.5"
          >
            <span className="text-sm text-white/70">{label}</span>
            <span className="font-mono-num text-base font-bold text-white">{val}</span>
          </div>
        ))}
      </div>
    </PanelShell>
  );
}

export function HowToPlayPanel({
  onClose,
  onReplayTutorial,
}: {
  onClose: () => void;
  onReplayTutorial?: () => void;
}) {
  return (
    <PanelShell title="How to Play" onClose={onClose}>
      <div className="flex flex-col gap-5 text-sm text-white/80">
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="font-display text-base font-bold text-[#c98a2e]">PC Controls</h3>
            <div className="mt-2 flex flex-col gap-1.5 text-xs text-white/75">
              <div><span className="font-mono-num font-bold text-white">W / S or Up / Down</span> — Move forward &amp; back</div>
              <div><span className="font-mono-num font-bold text-white">A / D or Left / Right</span> — Turn hero &amp; camera</div>
              <div><span className="font-mono-num font-bold text-white">Space</span> — Jump (double jump &amp; slam shockwave)</div>
              <div><span className="font-mono-num font-bold text-white">1 / 2 / 3 · R</span> — Pick upgrade / Reroll</div>
              <div><span className="font-mono-num font-bold text-white">Esc</span> — Pause game</div>
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="font-display text-base font-bold text-[#d4625a]">Mobile Controls</h3>
            <div className="mt-2 flex flex-col gap-1.5 text-xs text-white/75">
              <div><span className="font-semibold text-white">Left Joystick</span> — Up/Down moves, Left/Right turns</div>
              <div><span className="font-semibold text-white">Jump Button</span> — Vault over swarms & trigger slam shockwaves</div>
              <div><span className="font-semibold text-white">Auto-Attack</span> — Weapons fire automatically at nearby foes</div>
              <div><span className="font-semibold text-white">Touch Cards</span> — Tap an upgrade card to equip it</div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="font-display text-sm font-bold text-white">1. Field Artifacts</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-white/65">
              Collect glowing relics in the arena: <span className="text-[#5eead4]">Gale Greaves</span>, <span className="text-[#60a5fa]">Abyssal Lodestone</span>, <span className="text-[#d4625a]">Magnet Core</span>, <span className="text-[#4ade80]">Elixir Potion</span>, <span className="text-[#a78bfa]">XP Tome</span>, <span className="text-[#67e8f9]">Chrono Hourglass</span>, <span className="text-[#f97316]">Solar Nova</span>, <span className="text-[#facc15]">Golden Clover</span>, <span className="text-[#c98a2e]">Wisdom Crown</span> & <span className="text-[#e879f9]">Duplicator Prism</span>.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="font-display text-sm font-bold text-white">2. Synergies & Evolutions</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-white/65">
              Pair 2+ weapons from the same family (Strike, Storm, Flame, Frost, Arcane, Shadow, Tech) to activate real set bonuses, and evolve Lv.4+ weapons!
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="font-display text-sm font-bold text-white">3. Overdrive & Shrines</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-white/65">
              Rapid kills charge <span className="text-[#c98a2e]">Overdrive Surge</span> for huge haste & damage bursts. Stand inside Shrine rings to claim sanctuary buffs.
            </p>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c084fc]/30 bg-[#c084fc]/8 p-4 text-xs leading-relaxed text-white/75">
          <div className="max-w-xl">
            <span className="font-semibold text-[#d8b4fe]">Tip:</span> Spend coins earned from every run in <span className="text-white">Upgrades</span> for permanent boosts. Complete the interactive tutorial for <span className="text-[#4ade80]">+50 bonus coins</span>!
          </div>
          {onReplayTutorial && (
            <button
              type="button"
              onClick={onReplayTutorial}
              className="rounded-lg border border-[#d4625a]/45 bg-[#0e2230] px-4 py-2 text-xs font-bold text-[#7dd3fc] transition hover:bg-[#143348] hover:text-white"
            >
              Replay Tutorial
            </button>
          )}
        </div>
      </div>
    </PanelShell>
  );
}

export function SettingsPanel({
  save,
  onUpdate,
  onReset,
  onClose,
}: {
  save: SaveData;
  onUpdate: (next: SaveData) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const st = save.settings;
  const set = (patch: Partial<SaveData['settings']>) =>
    onUpdate({ ...save, settings: { ...st, ...patch } });

  return (
    <PanelShell title="Settings" onClose={onClose}>
      <div className="flex flex-col gap-5">
        <label className="flex flex-col gap-2">
          <div className="flex justify-between text-sm">
            <span className="text-white/85">Music Volume</span>
            <span className="font-mono-num text-white/60">{Math.round(st.musicVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={st.musicVolume}
            onChange={(e) => set({ musicVolume: Number(e.target.value) })}
            className="accent-[#c98a2e]"
          />
        </label>

        <label className="flex flex-col gap-2">
          <div className="flex justify-between text-sm">
            <span className="text-white/85">Sound Effects Volume</span>
            <span className="font-mono-num text-white/60">{Math.round(st.sfxVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={st.sfxVolume}
            onChange={(e) => set({ sfxVolume: Number(e.target.value) })}
            className="accent-[#c98a2e]"
          />
        </label>

        <label className="flex flex-col gap-2">
          <div className="flex justify-between text-sm">
            <span className="text-white/85">Screen Shake Intensity</span>
            <span className="font-mono-num text-white/60">{Math.round(st.screenShake * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={st.screenShake}
            onChange={(e) => set({ screenShake: Number(e.target.value) })}
            className="accent-[#c98a2e]"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <span className="text-sm text-white/85">Graphics Quality</span>
          <div className="flex gap-2">
            {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                onClick={() => set({ graphicsQuality: q })}
                className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold capitalize ${
                  st.graphicsQuality === q
                    ? 'border-[#c98a2e] bg-[#c98a2e]/18 text-white'
                    : 'border-white/12 bg-white/5 text-white/65'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-white/85">Mobile Touch Controls</span>
          <div className="flex gap-2">
            {(['auto', 'on', 'off'] as const).map((m) => (
              <button
                key={m}
                onClick={() => set({ mobileControls: m })}
                className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold capitalize ${
                  st.mobileControls === m
                    ? 'border-[#c98a2e] bg-[#c98a2e]/18 text-white'
                    : 'border-white/12 bg-white/5 text-white/65'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-white/85">Floating Damage Numbers</span>
          <button
            onClick={() => set({ showDamageNumbers: !st.showDamageNumbers })}
            className={`rounded-lg border px-4 py-1.5 text-xs font-semibold ${
              st.showDamageNumbers
                ? 'border-[#34d399] bg-[#34d399]/18 text-[#6ee7b7]'
                : 'border-white/12 bg-white/5 text-white/60'
            }`}
          >
            {st.showDamageNumbers ? 'Enabled' : 'Hidden'}
          </button>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-4 text-xs text-white/55">
          <span>
            Save data stored locally in browser · CrazyGames SDK:{' '}
            {isCrazyGamesAvailable() ? 'Connected' : 'Not loaded (standalone mode)'}
          </span>
          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="rounded-lg border border-[#ef4444]/40 px-3 py-1.5 text-xs font-semibold text-[#fca5a5] hover:bg-[#ef4444]/15"
            >
              Reset Progress
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => {
                  onReset();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-[#ef4444] px-3 py-1.5 text-xs font-bold text-white"
              >
                Confirm Reset
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white/75"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </PanelShell>
  );
}

export function PauseModal({
  onResume,
  onRestart,
  onMenu,
  onSettings,
  onEndRun,
}: {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
  onSettings: () => void;
  onEndRun: () => void;
}) {
  const [confirmEndRun, setConfirmEndRun] = useState(false);

  return (
    <div className="mobile-modal-root fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4">
      <div className="px-panel flex w-full max-w-sm flex-col gap-3 p-6 text-center">
        <h2 className="font-display px-title-stroke text-3xl font-bold uppercase tracking-wide text-white">
          {confirmEndRun ? 'End this run?' : 'Paused'}
        </h2>
        <p className="mb-1 text-xs font-bold text-white/70">
          {confirmEndRun
            ? 'Your run will end and your earned rewards will be saved.'
            : 'Take a breath. The horde is waiting.'}
        </p>
        {!confirmEndRun ? (
          <>
            <button
              onClick={onResume}
              className="px-btn-blue flex h-12 items-center justify-center gap-2 font-display text-sm font-bold uppercase text-white"
            >
              <Play className="h-4 w-4 fill-current" />
              <span className="px-text-stroke-sm">Resume</span>
            </button>
            <button
              onClick={onSettings}
              className="px-btn flex h-11 items-center justify-center gap-2 font-display text-xs font-bold uppercase"
            >
              <SettingsIcon className="h-4 w-4" />
              <span>Settings</span>
            </button>
            <button
              onClick={onRestart}
              className="px-btn flex h-11 items-center justify-center gap-2 font-display text-xs font-bold uppercase"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Restart Run</span>
            </button>
            <button
              onClick={() => setConfirmEndRun(true)}
              className="flex h-10 items-center justify-center gap-2 border border-red-400/40 bg-red-950/60 font-display text-xs font-bold uppercase text-red-200 transition hover:bg-red-900/70"
            >
              End Run
            </button>
            <button
              onClick={onMenu}
              className="px-btn flex h-10 items-center justify-center font-display text-xs font-bold uppercase text-white/80"
            >
              Main Menu
            </button>
          </>
        ) : (
          <>
            <button
              onClick={onEndRun}
              className="flex h-11 items-center justify-center gap-2 border border-red-300/60 bg-red-700 font-display text-sm font-bold uppercase text-white transition hover:bg-red-600"
            >
              Confirm End Run
            </button>
            <button
              onClick={() => setConfirmEndRun(false)}
              className="px-btn flex h-11 items-center justify-center font-display text-xs font-bold uppercase text-white/85"
            >
              Keep Playing
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function RunSummaryModal({
  summary,
  onPlayAgain,
  onMenu,
  onRewardedDouble,
}: {
  summary: RunSummary;
  onPlayAgain: () => void;
  onMenu: () => void;
  onRewardedDouble: () => void;
}) {
  const showRewardAd = isCrazyGamesAvailable() && summary.rewardedDoubleAvailable;
  return (
    <div className="mobile-modal-root fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4">
      <div className="panel-scroll px-panel flex max-h-[90vh] w-full max-w-lg flex-col gap-5 overflow-y-auto p-6">
        <div className="text-center">
          <div
            className="font-display px-text-stroke-sm text-xs font-bold uppercase tracking-wider"
            style={{ color: summary.victory ? '#4ade80' : '#f87171' }}
          >
            {MODE_INFO[summary.mode].name} · {MAPS[summary.mapId].name}
          </div>
          <h2 className="font-display px-title-stroke mt-1 text-3xl font-bold uppercase tracking-wide text-white sm:text-4xl">
            {summary.victory ? 'Victory' : 'Run Ended'}
          </h2>
          {(summary.isNewBestTime || summary.isNewBestLevel) && (
            <div className="mt-1 font-display text-xs font-bold text-[#d9a441]">
              {summary.isNewBestTime ? 'New Best Time!' : ''}
              {summary.isNewBestTime && summary.isNewBestLevel ? ' · ' : ''}
              {summary.isNewBestLevel ? 'New Best Level!' : ''}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {[
            ['Survived', formatTime(summary.time)],
            ['Kills', summary.kills.toLocaleString()],
            ['Level', String(summary.level)],
            ['XP Collected', summary.totalXpCollected.toLocaleString()],
            ['Bosses', String(summary.bossesDefeated)],
            ['Best Hit', summary.highestHit.toLocaleString()],
            ['Gold Earned', `+${summary.coinsEarned + summary.bonusCoins}`],
            ['Soul Shards', `+${summary.shardsEarned}`],
          ].map(([k, v]) => (
            <div key={k} className="border-2 border-[#120a0c] bg-[#1b1114] px-3 py-2.5 text-center">
              <div className="text-[10px] font-bold uppercase text-white/60">{k}</div>
              <div className="font-mono-num px-text-stroke-sm mt-0.5 text-base font-bold text-white">{v}</div>
            </div>
          ))}
        </div>

        {summary.topWeapons.length > 0 && (
          <div className="border-t-2 border-[#120a0c] pt-3">
            <div className="mb-2 font-display text-xs font-bold uppercase text-white/75">Damage Breakdown</div>
            <div className="flex flex-col gap-1.5">
              {summary.topWeapons.map((w) => (
                <div key={w.name} className="flex items-center justify-between border border-[#120a0c] bg-[#1b1114] px-2.5 py-1 text-xs">
                  <span className="font-bold text-white/90">{w.name}</span>
                  <span className="font-mono-num text-[#d9a441]">{w.damage.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {summary.newAchievements.length > 0 && (
          <div className="border-2 border-[#4ade80] bg-[#132a1c] px-4 py-3">
            <div className="font-display text-xs font-bold uppercase text-[#4ade80]">Achievements Unlocked</div>
            <div className="mt-1 text-sm font-bold text-white">
              {summary.newAchievements.join(' · ')}
            </div>
          </div>
        )}

        {showRewardAd && (
          <button
            onClick={onRewardedDouble}
            className="px-btn-gold flex h-11 w-full items-center justify-center gap-2 font-display text-xs font-bold uppercase"
          >
            Watch Ad to Double Soul Shards
          </button>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={onMenu}
            className="px-btn h-12 font-display text-xs font-bold uppercase text-white"
          >
            Main Menu
          </button>
          <button
            onClick={onPlayAgain}
            className="px-btn-blue flex h-12 items-center justify-center gap-2 font-display text-xs font-bold uppercase text-white"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="px-text-stroke-sm">Play Again</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export { Award, BookOpen, BarChart3, HelpCircle, SettingsIcon, ShoppingBag, Users };
