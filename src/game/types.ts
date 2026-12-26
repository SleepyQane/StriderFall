export type WeaponId =
  | 'thunder_hammer'
  | 'arcane_orb'
  | 'void_scythe'
  | 'fire_wand'
  | 'lightning_chain'
  | 'toxic_flask'
  | 'boomerang_blades'
  | 'meteor_core'
  | 'shadow_daggers'
  | 'frost_nova'
  | 'spirit_turret'
  | 'gravity_well'
  | 'wind_blades'
  | 'arcane_laser'
  | 'sun_lance'
  | 'seismic_ring'
  | 'starfall_rain'
  | 'tesla_coil'
  | 'ice_spear'
  | 'ember_nova';

export type EvolutionId =
  | 'inferno_storm'
  | 'thunderstorm'
  | 'frozen_reaper'
  | 'plague_vortex'
  | 'tempest_gale'
  | 'prism_beam';

export type EnemyType =
  | 'swarmer'
  | 'brute'
  | 'charger'
  | 'spitter'
  | 'exploder'
  | 'assassin'
  | 'summoner'
  | 'shielded'
  | 'flyer'
  | 'splitter'
  | 'buffer'
  | 'elite'
  | 'miniboss';

export type BossId =
  | 'elder_bramble'
  | 'cinder_colossus'
  | 'glacial_leviathan'
  | 'void_overlord';

export type MapId =
  | 'forgotten_forest'
  | 'volcanic_wasteland'
  | 'frozen_abyss'
  | 'corrupted_void';

export type CharacterId =
  | 'wanderer'
  | 'berserker'
  | 'arcanist'
  | 'engineer'
  | 'frostwarden'
  | 'pyromancer';

export type GameModeId = 'classic' | 'endless' | 'boss_rush' | 'challenge' | 'daily';

export type DifficultyId = 'normal' | 'hard' | 'nightmare';

export type RunLengthId = 'short' | 'standard' | 'long';

export type MutatorId =
  | 'swarm_tide'
  | 'glass_cannon'
  | 'artifact_storm'
  | 'blood_moon'
  | 'overclock'
  | 'greed_tax';

export interface MutatorDef {
  id: MutatorId;
  name: string;
  description: string;
  coinBonus: number; // e.g. 0.25 = +25% coins
  color: string;
}

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type UpgradeCategory = 'offensive' | 'defensive' | 'utility' | 'special' | 'weapon' | 'evolution';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'levelup' | 'shrine' | 'gameover' | 'victory';

export type SynergyFamily = 'strike' | 'storm' | 'flame' | 'frost' | 'arcane' | 'shadow' | 'tech';

export interface ActiveSynergyState {
  id: SynergyFamily;
  label: string;
  count: number;
  target: number;
  active: boolean;
  bonus: string;
  color: string;
}

export interface TutorialHudState {
  step: number; // 1..5
  totalSteps: number;
  title: string;
  description: string;
  progress: number;
  target: number;
  actionKey?: string;
}

export type ArtifactId =
  | 'magnet_core'
  | 'elixir_potion'
  | 'xp_tome'
  | 'chrono_hourglass'
  | 'solar_bomb'
  | 'golden_clover'
  | 'wisdom_crown'
  | 'duplicator_prism'
  | 'zephyr_boots'
  | 'lodestone_ring';

export interface ArtifactDef {
  id: ArtifactId;
  name: string;
  shortLabel: string;
  description: string;
  color: string;
  colorHex: number;
  duration?: number; // timed buff seconds; undefined = instant
  dropWeight: number;
}

export interface ActiveArtifactBuff {
  id: ArtifactId;
  label: string;
  color: string;
  remaining: number;
  duration: number;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  description: string;
  color: string;
  accentHex: number;
  baseDamage: number;
  baseCooldown: number;
  baseRange: number;
  baseCount: number;
  baseArea: number;
  tag: string;
  unlockCost?: number;
  exclusiveTo?: CharacterId[];
}

export interface EvolutionDef {
  id: EvolutionId;
  name: string;
  baseWeapon: WeaponId;
  requirementLabel: string;
  description: string;
  color: string;
  accentHex: number;
  check: (weapons: ActiveWeaponState[], stats: PlayerStats) => boolean;
}

export interface ActiveWeaponState {
  id: WeaponId;
  level: number;
  evolved?: EvolutionId;
  cooldown: number;
  maxCooldown: number;
  damageMult: number;
  areaMult: number;
  extraCount: number;
  speedMult: number;
  totalDamage: number;
}

export interface PlayerStats {
  maxHp: number;
  hp: number;
  shield: number;
  maxShield: number;
  shieldRegenTimer: number;
  armor: number; // flat damage reduction % (0..0.65)
  hpRegen: number; // per second
  moveSpeed: number;
  damageMult: number;
  attackSpeedMult: number; // higher = faster cooldown
  critChance: number;
  critDamage: number;
  extraProjectiles: number;
  areaMult: number;
  rangeMult: number;
  dashCooldown: number;
  jumpForce?: number;
  maxJumps?: number;
  pickupRadius: number;
  xpMult: number;
  luck: number;
  goldMult: number;
  lifeSteal: number; // chance/ratio on hit
  explosiveKills: number; // 0 = off, >0 = radius/damage scale
  chainReaction: number; // extra bounces/arcs
  curse: number; // difficulty/xp tradeoff
}

export interface UpgradeChoice {
  id: string;
  title: string;
  description: string;
  category: UpgradeCategory;
  rarity: Rarity;
  weaponId?: WeaponId;
  evolutionId?: EvolutionId;
  isNewWeapon?: boolean;
  levelAfter?: number;
  statSummary: string;
  accentColor: string;
  applyKey: string;
  artKey?: string;
  synergyHint?: string;
  synergyActive?: boolean;
  evolutionHint?: string;
  isExclusive?: boolean;
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  role: string;
  description: string;
  passiveLabel: string;
  startingWeapon: WeaponId;
  color: string;
  bodyHex: number;
  cloakHex: number;
  accentHex: number;
  unlockCost: number;
  unlockHint?: string;
  stats: {
    maxHp: number;
    damageMult: number;
    moveSpeed: number;
    attackSpeedMult: number;
    critChance: number;
    armor: number;
    pickupRadius: number;
    xpMult: number;
    dashCooldown: number;
    areaMult: number;
    jumpForce?: number;
    maxJumps?: number;
  };
}

export interface MapDef {
  id: MapId;
  name: string;
  description: string;
  bossId: BossId;
  accent: string;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  groundBase: string;
  groundAlt: string;
  accentHex: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  slowFactor?: number;
  hasLavaHazards?: boolean;
  unlockCost: number;
}

export interface EnemyArchetypeDef {
  type: EnemyType;
  name: string;
  description: string;
  baseHp: number;
  speed: number;
  damage: number;
  radius: number;
  xp: number;
  gold: number;
  colorHex: number;
  accentHex: number;
}

export interface BossDef {
  id: BossId;
  name: string;
  title: string;
  mapId: MapId;
  baseHp: number;
  speed: number;
  damage: number;
  radius: number;
  xp: number;
  gold: number;
  colorHex: number;
  accentHex: number;
  description: string;
}

export interface PermUpgradeDef {
  id: string;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  perLevelLabel: string;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  rewardCoins: number;
  target: number;
  statKey:
    | 'totalKills'
    | 'bestTime'
    | 'bossesDefeated'
    | 'bestLevel'
    | 'evolutionsCount'
    | 'totalRuns'
    | 'noHitBoss'
    | 'wonClassic'
    | 'chestsOpened'
    | 'shrinesUsed';
}

export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
  screenShake: number; // 0..1
  graphicsQuality: GraphicsQuality;
  mobileControls: 'auto' | 'on' | 'off';
  cameraAngleOffset: number; // degrees
  showDamageNumbers: boolean;
}

export interface GameStatsSave {
  totalPlaytime: number;
  totalKills: number;
  bestTime: number;
  bestLevel: number;
  bossesDefeated: number;
  totalRuns: number;
  highestDamage: number;
  evolutionsCount: number;
  noHitBoss: number;
  wonClassic: number;
  chestsOpened: number;
  shrinesUsed: number;
  weaponKills: Record<string, number>;
  favoriteWeapon: string;
}

export interface SaveData {
  version: number;
  coins: number;
  unlockedCharacters: CharacterId[];
  unlockedMaps: MapId[];
  unlockedModes: GameModeId[];
  permUpgrades: Record<string, number>;
  achievements: string[];
  discoveredEnemies: string[];
  discoveredBosses: string[];
  discoveredWeapons: string[];
  discoveredEvolutions: string[];
  selectedCharacter: CharacterId;
  selectedMap: MapId;
  selectedMode: GameModeId;
  selectedDifficulty: DifficultyId;
  selectedRunLength: RunLengthId;
  selectedMutators?: MutatorId[];
  dailyCompletedDate: string | null;
  tutorialCompleted?: boolean;
  settings: GameSettings;
  stats: GameStatsSave;
}

export interface DamageNumberEvent {
  id: number;
  text: string;
  x: number; // screen px
  y: number;
  crit: boolean;
  heal?: boolean;
  color?: string;
}

export interface ShrineChoice {
  id: string;
  name: string;
  description: string;
  statLabel: string;
  color: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  applyKind:
    | 'damage'
    | 'attack_speed'
    | 'move_speed'
    | 'max_hp'
    | 'crit_chance'
    | 'crit_dmg'
    | 'area'
    | 'pickup'
    | 'gold'
    | 'xp'
    | 'armor'
    | 'shield'
    | 'jump';
  value: number;
}

export interface WorldLabelEvent {
  id: string;
  kind: 'chest' | 'shrine' | 'portal';
  x: number;
  y: number;
  text: string;
  subtext?: string;
  affordable?: boolean;
  progress?: number; // 0..1 for shrine charge
  color: string;
}

export interface IndicatorEvent {
  id: string;
  kind: 'chest' | 'shrine' | 'boss' | 'artifact' | 'portal';
  angle: number; // radians on screen
  dist: number;
  color: string;
}

export interface MinimapData {
  mapId: MapId;
  accent: string;
  playerX: number;
  playerZ: number;
  playerRotY: number;
  enemies: Array<{ x: number; z: number; kind: 'normal' | 'elite' | 'boss' }>;
  chests: Array<{ x: number; z: number }>;
  shrines: Array<{ x: number; z: number }>;
  artifacts: Array<{ x: number; z: number; color: string }>;
  portal?: { x: number; z: number } | null;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  xp: number;
  xpToNext: number;
  level: number;
  stage: number;
  nextChestCost: number;
  finalSwarm: {
    active: boolean;
    tier: number;
    elapsed: number;
    nextMapName: string;
  } | null;
  timer: number;
  targetTime: number | null;
  kills: number;
  coinsEarned: number;
  dashReadyRatio: number; // 0..1
  weapons: Array<{
    id: WeaponId;
    name: string;
    color: string;
    level: number;
    evolved?: EvolutionId;
    cooldownRatio: number; // 0 ready, 1 cooling
  }>;
  boss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    phase: number;
  } | null;
  banner: {
    id: number;
    title: string;
    subtitle: string;
    accent: string;
  } | null;
  activeBuff: {
    label: string;
    remaining: number;
  } | null;
  levelUpChoices: UpgradeChoice[];
  levelUpQueue: number;
  shrineChoices: ShrineChoice[];
  rerollsLeft: number;
  banishesLeft: number;
  activeSynergies: ActiveSynergyState[];
  activeArtifacts: ActiveArtifactBuff[];
  overdriveCharge: number; // 0..1
  overdriveActive: number; // seconds left when surging
  tutorial: TutorialHudState | null;
  damageNumbers: DamageNumberEvent[];
  worldLabels: WorldLabelEvent[];
  indicators: IndicatorEvent[];
  muted: boolean;
  enemyCount: number;
  killStreak: number;
  flash: {
    id: number;
    color: string;
  } | null;
  minimap: MinimapData | null;
  runSummary: RunSummary | null;
}

export interface RunSummary {
  victory: boolean;
  mode: GameModeId;
  mapId: MapId;
  characterId: CharacterId;
  time: number;
  kills: number;
  level: number;
  bossesDefeated: number;
  coinsEarned: number;
  bonusCoins: number;
  highestHit: number;
  isNewBestTime: boolean;
  isNewBestLevel: boolean;
  newAchievements: string[];
  evolvedWeapons: string[];
  topWeapons: Array<{ name: string; damage: number }>;
  chestsOpened: number;
  totalXpCollected: number;
  rewardedDoubleAvailable: boolean;
}

export const PLAY_RADIUS = 112;
export const ARENA_OUTER_RADIUS = 235;

/**
 * Smooth irregular island/basin boundary shared by 3D world generation,
 * player/enemy collision clamping, spawn logic, and the top-right minimap.
 */
export function getArenaRadiusAtAngle(angle: number, mapId: MapId): number {
  const seed =
    mapId === 'volcanic_wasteland'
      ? 1.7
      : mapId === 'frozen_abyss'
      ? 3.1
      : mapId === 'corrupted_void'
      ? 4.9
      : 0.4;
  return (
    PLAY_RADIUS +
    Math.sin(angle * 3 + seed) * 10.5 +
    Math.cos(angle * 5 - seed * 1.3) * 6.4 +
    Math.sin(angle * 7 + seed * 0.7) * 3.1
  );
}

/**
 * Deterministic 3D terrain elevation (hills, valleys, terraced ridges, and slopes)
 * shared across ground mesh displacement, props, actors, drops, VFX, and camera follow.
 * Keeps a calm flat sanctuary around spawn (r < 9.5) for crisp menu framing.
 */
export function getTerrainHeightAt(x: number, z: number, mapId: MapId): number {
  const r = Math.hypot(x, z);
  const centerBlend = Math.max(0, Math.min(1, (r - 9.5) / 14));
  const smoothCenter = centerBlend * centerBlend * (3 - 2 * centerBlend);

  const seed =
    mapId === 'volcanic_wasteland'
      ? 2.1
      : mapId === 'frozen_abyss'
      ? 4.3
      : mapId === 'corrupted_void'
      ? 6.7
      : 0.8;

  // Multi-octave rolling hills & diagonal ridges
  let h =
    Math.sin(x * 0.036 + seed) * Math.cos(z * 0.033 - seed * 0.6) * 4.4 +
    Math.sin((x * 0.052 + z * 0.041) + seed * 1.4) * 2.15 +
    Math.cos((x * 0.085 - z * 0.072) + seed * 0.5) * 0.92;

  if (mapId === 'volcanic_wasteland') {
    // Terraced volcanic caldera stepping upward toward the jagged crater rim
    const terraced = h + Math.sin(h * 1.15) * 0.55;
    const craterRise = Math.max(0, (r - 68) * 0.085);
    h = terraced * 1.12 + craterRise;
  } else if (mapId === 'frozen_abyss') {
    // Sweeping glacier crests and shallow frozen valleys
    h = Math.abs(Math.sin(x * 0.031 + seed)) * 3.8 + Math.cos(z * 0.048 - seed) * 2.4 - 1.2;
  } else if (mapId === 'corrupted_void') {
    // Undulating shattered stone plateaus with surreal stepped shelves
    const plateau = Math.sin(x * 0.04 + seed) * Math.sin(z * 0.04 - seed) * 4.8;
    h = Math.tanh(plateau * 0.55) * 4.2 + Math.cos(x * 0.075 + z * 0.068) * 1.1;
  } else {
    // Ashen Necropolis: rolling desert dunes + shallow sunken tombs
    h += Math.sin(x * 0.022 - z * 0.018 + 0.5) * 2.2;
  }

  // Gentle outer basin rise beyond the playable rim so the landscape hugs the horizon naturally
  const rim = getArenaRadiusAtAngle(Math.atan2(z, x), mapId);
  const outerLift = r > rim + 2 ? Math.min(28, Math.pow(r - (rim + 2), 1.32) * 0.16) : 0;

  return h * smoothCenter + outerLift;
}

export function getTerrainNormalAt(
  x: number,
  z: number,
  mapId: MapId
): { x: number; y: number; z: number } {
  const eps = 0.65;
  const hL = getTerrainHeightAt(x - eps, z, mapId);
  const hR = getTerrainHeightAt(x + eps, z, mapId);
  const hD = getTerrainHeightAt(x, z - eps, mapId);
  const hU = getTerrainHeightAt(x, z + eps, mapId);
  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const len = Math.max(0.0001, Math.hypot(nx, ny, nz));
  return { x: nx / len, y: ny / len, z: nz / len };
}
