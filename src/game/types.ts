export type WeaponId =
  | 'thunder_hammer'
  | 'arcane_orb'
  | 'void_scythe'
  | 'bone_lash'
  | 'blood_leech'
  | 'hex_burst'
  | 'reaping_cross'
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
  | 'prism_beam'
  | 'grave_tempest'
  | 'bone_cathedral'
  | 'blood_harvest'
  | 'starfall_cataclysm'
  | 'abyssal_singularity'
  | 'phantom_barrage';

export type EnemyType =
  | 'stalker'
  | 'lurker'
  | 'howler'
  | 'juggernaut'
  | 'weaver'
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
  | 'void_overlord'
  | 'pale_mother'
  | 'hollow_hunter';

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
  | 'pyromancer'
  | 'plague_doctor'
  | 'grim_reaper'
  | 'anubis';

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
  rewardShards: number;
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
  enemyKills?: Record<string, number>;
  bossKills?: Record<string, number>;
  favoriteWeapon: string;
}

export interface SaveData {
  version: number;
  /** Legacy balance, migrated to shards on load. */
  coins: number;
  shards: number;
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
  shardsEarned: number;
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

export const PLAY_RADIUS = 200;
export const ARENA_OUTER_RADIUS = 260;

/**
 * Smooth irregular natural boundary shared by 3D world generation,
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
    Math.sin(angle * 3 + seed) * 7.5 +
    Math.cos(angle * 5 - seed * 1.3) * 4.5 +
    Math.sin(angle * 2 + seed * 0.7) * 3.0
  );
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface TerrainPlateauDef {
  cx: number;
  cz: number;
  rTop: number;
  rSlope: number;
  height: number;
  rampAngle: number; // angle from plateau center facing outward toward the ramp base
  rampLength: number;
  rampWidth: number;
}

export interface TerrainHillDef {
  cx: number;
  cz: number;
  radius: number;
  height: number;
}

export function getMapPlateaus(mapId: MapId): TerrainPlateauDef[] {
  if (mapId === 'forgotten_forest') {
    return [
      { cx: -42, cz: -38, rTop: 12, rSlope: 19, height: 3.8, rampAngle: Math.PI * 0.25, rampLength: 16, rampWidth: 8.5 },
      { cx: 48, cz: 34, rTop: 11, rSlope: 18, height: 3.4, rampAngle: -Math.PI * 0.78, rampLength: 15, rampWidth: 8.0 },
    ];
  }
  if (mapId === 'volcanic_wasteland') {
    // Desert sandstone mesas with wide runnable ramps
    return [
      { cx: -46, cz: -28, rTop: 13.5, rSlope: 21, height: 4.4, rampAngle: 0.42, rampLength: 18, rampWidth: 9.5 },
      { cx: 44, cz: -40, rTop: 11, rSlope: 18, height: 3.6, rampAngle: Math.PI * 0.72, rampLength: 16, rampWidth: 8.5 },
      { cx: 18, cz: 50, rTop: 10.5, rSlope: 17, height: 3.2, rampAngle: -Math.PI * 0.56, rampLength: 15, rampWidth: 8.0 },
    ];
  }
  // Graveyard (frozen_abyss) & legacy fallback: raised terraced crypt mounds with broad ramps
  return [
    { cx: 0, cz: -46, rTop: 13, rSlope: 20, height: 3.2, rampAngle: Math.PI * 0.5, rampLength: 16, rampWidth: 9.5 },
    { cx: -46, cz: 30, rTop: 10.5, rSlope: 17, height: 2.8, rampAngle: -0.45, rampLength: 14, rampWidth: 8.0 },
  ];
}

export function getMapHills(mapId: MapId): TerrainHillDef[] {
  // Broad, overlapping landforms create readable ridgelines and valleys without
  // narrow spikes that would snag the player, enemies, or boss pathing.
  if (mapId === 'forgotten_forest') {
    return [
      { cx: 44, cz: -38, radius: 34, height: 6.2 },
      { cx: -46, cz: 42, radius: 36, height: 5.8 },
      { cx: 6, cz: -58, radius: 30, height: 4.8 },
      { cx: 92, cz: 54, radius: 32, height: 5.1 },
      { cx: -104, cz: -72, radius: 34, height: 5.4 },
    ];
  }
  if (mapId === 'volcanic_wasteland') {
    return [
      { cx: -42, cz: 42, radius: 36, height: 5.8 },
      { cx: 56, cz: 18, radius: 32, height: 5.2 },
      { cx: -102, cz: -62, radius: 34, height: 5.6 },
      { cx: 112, cz: -78, radius: 38, height: 6.0 },
      { cx: 8, cz: 116, radius: 30, height: 4.6 },
    ];
  }
  return [
    { cx: 46, cz: -14, radius: 34, height: 5.2 },
    { cx: 36, cz: 46, radius: 36, height: 5.0 },
    { cx: -92, cz: -64, radius: 34, height: 5.4 },
    { cx: 108, cz: 78, radius: 38, height: 5.8 },
    { cx: -112, cz: 88, radius: 32, height: 4.8 },
  ];
}

function evalPlateauHeight(x: number, z: number, p: TerrainPlateauDef): number {
  const dx = x - p.cx;
  const dz = z - p.cz;
  const d = Math.hypot(dx, dz);
  if (d >= p.rSlope + p.rampLength) return 0;

  let hBase = 0;
  if (d <= p.rTop) {
    hBase = p.height;
  } else if (d < p.rSlope) {
    hBase = p.height * (1 - smoothstep(p.rTop, p.rSlope, d));
  }

  // Smooth runnable ramp projecting outward from the plateau edge
  const dirX = Math.cos(p.rampAngle);
  const dirZ = Math.sin(p.rampAngle);
  const along = dx * dirX + dz * dirZ;
  const perp = Math.abs(-dx * dirZ + dz * dirX);
  let hRamp = 0;
  if (along >= p.rTop - 2 && along <= p.rTop + p.rampLength && perp <= p.rampWidth * 0.72) {
    const tAlong = smoothstep(p.rTop - 1, p.rTop + p.rampLength, along);
    const tSide = 1 - smoothstep(p.rampWidth * 0.36, p.rampWidth * 0.72, perp);
    hRamp = p.height * (1 - tAlong) * tSide;
  }
  return Math.max(hBase, hRamp);
}

/**
 * 0..1 blend indicating how close a point is to a dirt/stone path radiating
 * naturally through the arena between groves and up onto plateaus.
 */
export function getTerrainPathFactor(x: number, z: number, mapId: MapId): number {
  const r = Math.hypot(x, z);
  const seed = mapId === 'volcanic_wasteland' ? 1.5 : mapId === 'frozen_abyss' ? 3.2 : 0.3;
  // Soft central clearing path disk
  let p = (1 - smoothstep(6.0, 12.0, r)) * 0.72;

  // 3 gently winding dirt trails crossing the map
  const angles =
    mapId === 'frozen_abyss'
      ? [Math.PI * 0.5, -Math.PI * 0.5, 0, Math.PI]
      : [0.32 + seed, 2.38 + seed, 4.45 + seed];
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i];
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const along = x * ca + z * sa;
    if (along < -2 || along > PLAY_RADIUS + 8) continue;
    const wiggle = Math.sin(along * 0.065 + i * 1.9 + seed) * 5.2;
    const perp = Math.abs(-x * sa + z * ca - wiggle);
    const width = mapId === 'frozen_abyss' ? 3.4 : 4.2;
    const trail = (1 - smoothstep(width * 0.45, width, perp)) * (1 - smoothstep(PLAY_RADIUS - 14, PLAY_RADIUS + 4, along));
    if (trail > p) p = trail;
  }

  // Paint readable packed paths along every runnable plateau ramp so jump routes stand out
  const plateaus = getMapPlateaus(mapId);
  for (let i = 0; i < plateaus.length; i++) {
    const pl = plateaus[i];
    const dx = x - pl.cx;
    const dz = z - pl.cz;
    const dirX = Math.cos(pl.rampAngle);
    const dirZ = Math.sin(pl.rampAngle);
    const along = dx * dirX + dz * dirZ;
    const perp = Math.abs(-dx * dirZ + dz * dirX);
    if (along >= pl.rTop - 4 && along <= pl.rTop + pl.rampLength + 4 && perp <= pl.rampWidth * 0.62) {
      const tEnd = 1 - smoothstep(pl.rTop + pl.rampLength - 1, pl.rTop + pl.rampLength + 4, along);
      const tStart = smoothstep(pl.rTop - 4, pl.rTop, along);
      const tSide = 1 - smoothstep(pl.rampWidth * 0.28, pl.rampWidth * 0.62, perp);
      const rampPath = tStart * tEnd * tSide * 0.85;
      if (rampPath > p) p = rampPath;
    }
  }
  return Math.max(0, Math.min(1, p));
}

/**
 * Deterministic 3D terrain elevation shared identically across the ground mesh,
 * props, player movement, enemies, pickups, chests, shrines, and camera checks.
 * A level spawn clearing opening into rolling hills, broad ridges, flat-topped plateaus + ramps,
 * and a flat horizon outside the rim (no bowl/dome curve!).
 */
// Raised rock platforms sit on top of the natural terrain
export const platforms: Array<{ x: number; z: number; r: number; h: number }> = [];
export function platformAt(x: number, z: number) {
  return platforms.find((p) => Math.abs(x - p.x) < p.r && Math.abs(z - p.z) < p.r && Math.hypot(x - p.x, z - p.z) < p.r);
}
export function getTerrainHeightAt(x: number, z: number, mapId: MapId): number {
  return baseTerrainHeightAt(x, z, mapId) + (platformAt(x, z)?.h ?? 0);
}

function baseTerrainHeightAt(x: number, z: number, mapId: MapId): number {
  const r = Math.hypot(x, z);
  const spawnFlat = smoothstep(10.0, 20.0, r);

  // Broad, low-frequency terrain undulation. The spawn clearing stays level,
  // while the outer arena has visible rises, dips, saddles, and dune shoulders.
  let h = 0;
  if (mapId === 'volcanic_wasteland') {
    const dune =
      Math.sin(x * 0.024 + z * 0.018 + 0.6) * 1.65 +
      Math.cos(x * 0.041 - z * 0.034 + 1.2) * 0.72 +
      Math.sin((x + z) * 0.013 - 0.8) * 0.9;
    h = dune * spawnFlat;
  } else if (mapId === 'forgotten_forest') {
    const roll =
      Math.sin(x * 0.021 + 0.4) * Math.cos(z * 0.019 - 0.3) * 1.25 +
      Math.sin((x - z) * 0.031) * 0.62 +
      Math.cos((x + z) * 0.014) * 0.7;
    h = roll * spawnFlat;
  } else {
    const roll =
      Math.sin(x * 0.022 + 1.1) * Math.cos(z * 0.018 + 0.5) * 1.05 +
      Math.sin((x + z) * 0.029) * 0.48 +
      Math.cos((x - z) * 0.012) * 0.72;
    h = roll * spawnFlat;
  }

  // Add distinct large hills
  const hills = getMapHills(mapId);
  for (let i = 0; i < hills.length; i++) {
    const hl = hills[i];
    const d = Math.hypot(x - hl.cx, z - hl.cz);
    if (d < hl.radius) {
      const t = 1 - smoothstep(0, hl.radius, d);
      h += hl.height * Math.pow(t, 1.35);
    }
  }

  // Add flat-topped plateaus with wide runnable ramps
  const plateaus = getMapPlateaus(mapId);
  let pMax = 0;
  for (let i = 0; i < plateaus.length; i++) {
    const ph = evalPlateauHeight(x, z, plateaus[i]);
    if (ph > pMax) pMax = ph;
  }
  // Smoothly blend plateau/ramp height over base floor
  h = Math.max(h, h * 0.25 + pMax);

  // Fade gently back to flat level well past the playable edge (no dome/bowl!)
  const rim = getArenaRadiusAtAngle(Math.atan2(z, x), mapId);
  const outerFlat = 1 - smoothstep(rim + 22, rim + 68, r);
  return h * outerFlat;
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
