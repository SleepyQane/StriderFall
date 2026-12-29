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
  | 'corrupted_void'
  | 'crystal_caverns'
  | 'ashen_highlands';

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
      { cx: -48, cz: -42, rTop: 16, rSlope: 28, height: 8.2, rampAngle: Math.PI * 0.25, rampLength: 27, rampWidth: 14 },
      { cx: 52, cz: 42, rTop: 15, rSlope: 27, height: 7.4, rampAngle: -Math.PI * 0.78, rampLength: 26, rampWidth: 13 },
    ];
  }
  if (mapId === 'volcanic_wasteland') {
    return [
      { cx: -54, cz: -34, rTop: 18, rSlope: 31, height: 9.2, rampAngle: 0.42, rampLength: 30, rampWidth: 15 },
      { cx: 54, cz: -46, rTop: 16, rSlope: 29, height: 8.0, rampAngle: Math.PI * 0.72, rampLength: 28, rampWidth: 14 },
      { cx: 22, cz: 62, rTop: 15, rSlope: 27, height: 7.2, rampAngle: -Math.PI * 0.56, rampLength: 26, rampWidth: 13 },
    ];
  }
  if (mapId === 'crystal_caverns') {
    return [
      { cx: -58, cz: -38, rTop: 18, rSlope: 32, height: 10.5, rampAngle: 0.55, rampLength: 32, rampWidth: 16 },
      { cx: 56, cz: 46, rTop: 16, rSlope: 30, height: 9.2, rampAngle: -2.35, rampLength: 30, rampWidth: 15 },
      { cx: 8, cz: -112, rTop: 15, rSlope: 28, height: 8.4, rampAngle: 1.7, rampLength: 28, rampWidth: 14 },
    ];
  }
  if (mapId === 'ashen_highlands') {
    return [
      { cx: -60, cz: 46, rTop: 19, rSlope: 34, height: 10.8, rampAngle: -0.35, rampLength: 34, rampWidth: 17 },
      { cx: 62, cz: -48, rTop: 17, rSlope: 31, height: 9.6, rampAngle: 2.8, rampLength: 32, rampWidth: 16 },
      { cx: 12, cz: 112, rTop: 15, rSlope: 28, height: 8.5, rampAngle: -1.5, rampLength: 28, rampWidth: 14 },
    ];
  }
  // Frozen and legacy void maps: raised crypt terraces with wide ramps.
  return [
    { cx: 0, cz: -52, rTop: 16, rSlope: 28, height: 7.8, rampAngle: Math.PI * 0.5, rampLength: 26, rampWidth: 14 },
    { cx: -52, cz: 34, rTop: 14, rSlope: 25, height: 7.0, rampAngle: -0.45, rampLength: 24, rampWidth: 13 },
  ];
}

export function getMapHills(mapId: MapId): TerrainHillDef[] {
  // Large overlapping landforms form recognizable ridges, shoulders and broad valleys.
  if (mapId === 'forgotten_forest') {
    return [
      { cx: 44, cz: -38, radius: 48, height: 13.5 },
      { cx: -54, cz: 48, radius: 52, height: 12.8 },
      { cx: 8, cz: -78, radius: 42, height: 10.5 },
      { cx: 104, cz: 66, radius: 46, height: 11.2 },
      { cx: -112, cz: -82, radius: 44, height: 11.8 },
    ];
  }
  if (mapId === 'volcanic_wasteland') {
    return [
      { cx: -48, cz: 48, radius: 52, height: 13.0 },
      { cx: 62, cz: 22, radius: 48, height: 12.2 },
      { cx: -112, cz: -68, radius: 48, height: 12.5 },
      { cx: 122, cz: -88, radius: 52, height: 13.8 },
      { cx: 12, cz: 132, radius: 42, height: 10.8 },
    ];
  }
  if (mapId === 'crystal_caverns') {
    return [
      { cx: 48, cz: -52, radius: 54, height: 16.5 },
      { cx: -62, cz: 48, radius: 56, height: 15.2 },
      { cx: 4, cz: 118, radius: 48, height: 13.8 },
      { cx: -126, cz: -76, radius: 46, height: 14.2 },
      { cx: 126, cz: 92, radius: 48, height: 15.0 },
    ];
  }
  if (mapId === 'ashen_highlands') {
    return [
      { cx: -54, cz: -48, radius: 58, height: 16.8 },
      { cx: 66, cz: 42, radius: 54, height: 15.5 },
      { cx: -128, cz: 82, radius: 48, height: 14.5 },
      { cx: 126, cz: -94, radius: 52, height: 16.0 },
      { cx: 8, cz: 136, radius: 44, height: 12.8 },
    ];
  }
  return [
    { cx: 48, cz: -18, radius: 48, height: 12.5 },
    { cx: 42, cz: 56, radius: 50, height: 12.0 },
    { cx: -102, cz: -72, radius: 46, height: 12.8 },
    { cx: 118, cz: 86, radius: 52, height: 13.2 },
    { cx: -122, cz: 98, radius: 44, height: 11.5 },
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
  const seed = mapId === 'volcanic_wasteland' ? 1.5 : mapId === 'frozen_abyss' ? 3.2 : mapId === 'crystal_caverns' ? 4.65 : mapId === 'ashen_highlands' ? 5.35 : mapId === 'corrupted_void' ? 2.25 : 0.3;
  // Soft central clearing path disk
  let p = (1 - smoothstep(6.0, 12.0, r)) * 0.72;

  // 3 gently winding dirt trails crossing the map
  const angles =
    mapId === 'frozen_abyss'
      ? [Math.PI * 0.5, -Math.PI * 0.5, 0, Math.PI]
      : mapId === 'crystal_caverns'
      ? [0.72, 2.65, 4.85, 5.75]
      : mapId === 'ashen_highlands'
      ? [0.18, 2.1, 3.95, 5.45]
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
  } else if (mapId === 'crystal_caverns') {
    const ridge =
      Math.sin(x * 0.018 + z * 0.012) * 1.55 +
      Math.cos(x * 0.014 - z * 0.021) * 1.05 +
      Math.sin((x + z) * 0.026) * 0.55;
    h = ridge * spawnFlat;
  } else if (mapId === 'ashen_highlands') {
    const ridge =
      Math.sin(x * 0.016 + z * 0.013 + 0.8) * 1.9 +
      Math.cos(x * 0.022 - z * 0.017) * 1.1 +
      Math.sin((x - z) * 0.027) * 0.6;
    h = ridge * spawnFlat;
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

  // Carve wide natural valleys between major ridges; these are shallow enough to traverse.
  if (mapId === 'crystal_caverns') {
    const valley = Math.exp(-Math.pow((x + 28) / 24, 2) - Math.pow((z - 6) / 68, 2));
    h -= 3.8 * valley * spawnFlat;
  } else if (mapId === 'ashen_highlands') {
    const caldera = Math.exp(-Math.pow((x - 34) / 30, 2) - Math.pow((z + 18) / 62, 2));
    h -= 4.2 * caldera * spawnFlat;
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
