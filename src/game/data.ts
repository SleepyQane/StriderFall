import { SIGNATURES } from './passives';
import { applyArsenal } from './arsenal';
import {
  AchievementDef,
  ActiveSynergyState,
  ActiveWeaponState,
  ArtifactDef,
  ArtifactId,
  BossDef,
  BossId,
  CharacterDef,
  CharacterId,
  DifficultyId,
  EnemyArchetypeDef,
  EnemyType,
  EvolutionDef,
  EvolutionId,
  GameModeId,
  MapDef,
  MapId,
  MutatorDef,
  MutatorId,
  PermUpgradeDef,
  PlayerStats,
  Rarity,
  RunLengthId,
  SynergyFamily,
  UpgradeChoice,
  WeaponDef,
  WeaponId,
} from './types';

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  thunder_hammer: {
    id: 'thunder_hammer',
    name: 'Thunder Hammer',
    description: 'Heavy shockwave slam that knocks enemies back in an area.',
    color: '#fbbf24',
    accentHex: 0xfbbf24,
    baseDamage: 42,
    baseCooldown: 1.55,
    baseRange: 5.5,
    baseCount: 1,
    baseArea: 4.8,
    tag: 'Melee',
    exclusiveTo: ['berserker'],
  },
  arcane_orb: {
    id: 'arcane_orb',
    name: 'Arcane Orb',
    description: 'Orbiting crystal spheres that carve through approaching foes.',
    color: '#38bdf8',
    accentHex: 0x38bdf8,
    baseDamage: 20,
    baseCooldown: 0.35,
    baseRange: 4.2,
    baseCount: 2,
    baseArea: 1.0,
    tag: 'Orbit',
  },
  void_scythe: {
    id: 'void_scythe',
    name: 'Void Scythe',
    description: 'Wide crescent cleave sweeping a broad arc ahead of you.',
    color: '#c084fc',
    accentHex: 0xc084fc,
    baseDamage: 34,
    baseCooldown: 1.05,
    baseRange: 6.5,
    baseCount: 1,
    baseArea: 1.0,
    tag: 'Cleave',
  },
  bone_lash: {
    id: 'bone_lash',
    name: 'Bone Lash',
    description: 'Cracks a long line through everything ahead.',
    color: '#e7e0cf',
    accentHex: 0xe7e0cf,
    baseDamage: 22,
    baseCooldown: 1.3,
    baseRange: 9,
    baseCount: 1,
    baseArea: 1,
    tag: 'Line',
  },
  blood_leech: {
    id: 'blood_leech',
    name: 'Blood Leech',
    description: 'Drains the nearest foes and heals you.',
    color: '#dc2626',
    accentHex: 0xdc2626,
    baseDamage: 18,
    baseCooldown: 1.6,
    baseRange: 10,
    baseCount: 1,
    baseArea: 1,
    tag: 'Lifesteal',
  },
  hex_burst: {
    id: 'hex_burst',
    name: 'Hex Burst',
    description: 'Curses the toughest foe, which erupts.',
    color: '#c026d3',
    accentHex: 0xc026d3,
    baseDamage: 34,
    baseCooldown: 2.2,
    baseRange: 18,
    baseCount: 1,
    baseArea: 1,
    tag: 'Burst',
  },
  reaping_cross: {
    id: 'reaping_cross',
    name: 'Reaping Cross',
    description: 'Cuts in four directions at once.',
    color: '#94a3b8',
    accentHex: 0x94a3b8,
    baseDamage: 20,
    baseCooldown: 1.5,
    baseRange: 8,
    baseCount: 1,
    baseArea: 1,
    tag: 'Cross',
  },
  fire_wand: {
    id: 'fire_wand',
    name: 'Fire Wand',
    description: 'Launches homing fireballs that ignite distant targets.',
    color: '#f97316',
    accentHex: 0xf97316,
    baseDamage: 26,
    baseCooldown: 0.9,
    baseRange: 20,
    baseCount: 1,
    baseArea: 1.2,
    tag: 'Homing',
  },
  lightning_chain: {
    id: 'lightning_chain',
    name: 'Lightning Chain',
    description: 'Strikes the nearest foe and arcs violently across nearby enemies.',
    color: '#60a5fa',
    accentHex: 0x60a5fa,
    baseDamage: 28,
    baseCooldown: 1.25,
    baseRange: 17,
    baseCount: 4,
    baseArea: 1.0,
    tag: 'Chain',
  },
  toxic_flask: {
    id: 'toxic_flask',
    name: 'Toxic Flask',
    description: 'Lobs acid flasks that leave bubbling poison pools on impact.',
    color: '#4ade80',
    accentHex: 0x4ade80,
    baseDamage: 18,
    baseCooldown: 1.85,
    baseRange: 15,
    baseCount: 1,
    baseArea: 4.0,
    tag: 'Zone',
  },
  boomerang_blades: {
    id: 'boomerang_blades',
    name: 'Boomerang Blades',
    description: 'Throws piercing spinning blades that curve back to your hand.',
    color: '#e2e8f0',
    accentHex: 0xe2e8f0,
    baseDamage: 28,
    baseCooldown: 1.25,
    baseRange: 14,
    baseCount: 1,
    baseArea: 1.2,
    tag: 'Pierce',
  },
  meteor_core: {
    id: 'meteor_core',
    name: 'Meteor Core',
    description: 'Drops burning meteors onto enemy clusters with impact rings.',
    color: '#fb7185',
    accentHex: 0xfb7185,
    baseDamage: 78,
    baseCooldown: 2.65,
    baseRange: 20,
    baseCount: 1,
    baseArea: 4.5,
    tag: 'Artillery',
  },
  shadow_daggers: {
    id: 'shadow_daggers',
    name: 'Shadow Daggers',
    description: 'Fires rapid fanning daggers toward the closest threats.',
    color: '#94a3b8',
    accentHex: 0x94a3b8,
    baseDamage: 14,
    baseCooldown: 0.55,
    baseRange: 16,
    baseCount: 3,
    baseArea: 1.0,
    tag: 'Rapid',
  },
  frost_nova: {
    id: 'frost_nova',
    name: 'Frost Nova',
    description: 'Emits a crystalline shockwave that damages and freezes enemies.',
    color: '#67e8f9',
    accentHex: 0x67e8f9,
    baseDamage: 28,
    baseCooldown: 2.4,
    baseRange: 7.5,
    baseCount: 1,
    baseArea: 7.5,
    tag: 'Control',
    exclusiveTo: ['grim_reaper'],
  },
  spirit_turret: {
    id: 'spirit_turret',
    name: 'Spirit Turret',
    description: 'Deploys an autonomous crystal turret that bolts nearby foes.',
    color: '#2dd4bf',
    accentHex: 0x2dd4bf,
    baseDamage: 24,
    baseCooldown: 4.2,
    baseRange: 16,
    baseCount: 1,
    baseArea: 1.0,
    tag: 'Summon',
    exclusiveTo: ['engineer'],
  },
  gravity_well: {
    id: 'gravity_well',
    name: 'Gravity Well',
    description: 'Spawns a swirling vortex that pulls enemies in before exploding.',
    color: '#a78bfa',
    accentHex: 0xa78bfa,
    baseDamage: 48,
    baseCooldown: 3.8,
    baseRange: 15,
    baseCount: 1,
    baseArea: 6.2,
    tag: 'Vortex',
  },
  wind_blades: {
    id: 'wind_blades',
    name: 'Wind Blades',
    description: 'Fires swift piercing crescent gusts that slice cleanly through lines.',
    color: '#5eead4',
    accentHex: 0x5eead4,
    baseDamage: 22,
    baseCooldown: 0.78,
    baseRange: 21,
    baseCount: 2,
    baseArea: 1.15,
    tag: 'Piercing',
  },
  arcane_laser: {
    id: 'arcane_laser',
    name: 'Arcane Laser',
    description: 'Channels a scorching magical beam piercing straight through crowds.',
    color: '#e879f9',
    accentHex: 0xe879f9,
    baseDamage: 38,
    baseCooldown: 1.65,
    baseRange: 22,
    baseCount: 1,
    baseArea: 1.1,
    tag: 'Beam',
    exclusiveTo: ['arcanist'],
  },
  sun_lance: {
    id: 'sun_lance',
    name: 'Solar Spear',
    description: 'Fires a blazing golden bolt that pierces cleanly through enemy lines.',
    color: '#facc15',
    accentHex: 0xfacc15,
    baseDamage: 42,
    baseCooldown: 1.12,
    baseRange: 23,
    baseCount: 1,
    baseArea: 1.15,
    tag: 'Pierce',
    exclusiveTo: ['wanderer'],
  },
  seismic_ring: {
    id: 'seismic_ring',
    name: 'Earthquake Slam',
    description: 'Triggers an expanding tectonic shockwave that knocks back nearby brutes.',
    color: '#d97706',
    accentHex: 0xd97706,
    baseDamage: 46,
    baseCooldown: 2.05,
    baseRange: 8.5,
    baseCount: 1,
    baseArea: 7.2,
    tag: 'Shockwave',
    exclusiveTo: ['berserker'],
  },
  starfall_rain: {
    id: 'starfall_rain',
    name: 'Starfall Barrage',
    description: 'Calls down cascading arcane star-comets onto random enemies nearby.',
    color: '#818cf8',
    accentHex: 0x818cf8,
    baseDamage: 32,
    baseCooldown: 1.9,
    baseRange: 20,
    baseCount: 3,
    baseArea: 2.6,
    tag: 'Barrage',
    exclusiveTo: ['arcanist'],
  },
  tesla_coil: {
    id: 'tesla_coil',
    name: 'Tesla Pylon',
    description: 'Plants a crackling coil pylon that pulses shock lightning rings around it.',
    color: '#38bdf8',
    accentHex: 0x38bdf8,
    baseDamage: 24,
    baseCooldown: 4.5,
    baseRange: 11,
    baseCount: 1,
    baseArea: 5.5,
    tag: 'Pylon',
    exclusiveTo: ['engineer'],
  },
  ice_spear: {
    id: 'ice_spear',
    name: 'Glacial Javelin',
    description: 'Fires piercing crystal spears that freeze every enemy caught in their path.',
    color: '#38bdf8',
    accentHex: 0x38bdf8,
    baseDamage: 34,
    baseCooldown: 1.28,
    baseRange: 22,
    baseCount: 1,
    baseArea: 1.05,
    tag: 'Freeze',
    exclusiveTo: ['grim_reaper'],
  },
  ember_nova: {
    id: 'ember_nova',
    name: 'Cinder Ring',
    description: 'Erupts a spiraling burst of magma embers radiating out around you.',
    color: '#fb923c',
    accentHex: 0xfb923c,
    baseDamage: 20,
    baseCooldown: 1.48,
    baseRange: 15,
    baseCount: 6,
    baseArea: 1.1,
    tag: 'Radial',
    exclusiveTo: ['pyromancer'],
  },
};

/**
 * Piecewise exponential XP curve inspired by Brotato (snappy quadratic early game)
 * and Vampire Survivors (steep exponential scaling mid/late game).
 */
export function getXpForNextLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  if (lv <= 9) {
    return Math.round(28 + Math.pow(lv + 2, 2) * 3.8);
  }
  if (lv <= 19) {
    return Math.round(520 * Math.pow(1.22, lv - 9));
  }
  return Math.round(4630 * Math.pow(1.3, lv - 19));
}

export const WEAPON_LIST: WeaponDef[] = Object.values(WEAPONS);

export const EVOLUTIONS: Record<EvolutionId, EvolutionDef> = {
  inferno_storm: {
    id: 'inferno_storm',
    name: 'Inferno Storm',
    baseWeapon: 'fire_wand',
    requirementLabel: 'Fire Wand Lv.4 + +2 Projectiles',
    description: 'Unleashes a torrent of oversized piercing fireballs that erupt on impact.',
    color: '#ff6b2c',
    accentHex: 0xff6b2c,
    check: (weapons, stats) => {
      const w = weapons.find((x) => x.id === 'fire_wand');
      return Boolean(w && !w.evolved && w.level >= 4 && stats.extraProjectiles >= 2);
    },
  },
  thunderstorm: {
    id: 'thunderstorm',
    name: 'Thunderstorm',
    baseWeapon: 'lightning_chain',
    requirementLabel: 'Lightning Chain Lv.4 + 135% Attack Speed',
    description: 'Calls down twin tempest arcs hitting twice as many foes rapidly.',
    color: '#7dd3fc',
    accentHex: 0x7dd3fc,
    check: (weapons, stats) => {
      const w = weapons.find((x) => x.id === 'lightning_chain');
      return Boolean(w && !w.evolved && w.level >= 4 && stats.attackSpeedMult >= 1.35);
    },
  },
  frozen_reaper: {
    id: 'frozen_reaper',
    name: 'Frozen Reaper',
    baseWeapon: 'void_scythe',
    requirementLabel: 'Void Scythe Lv.4 + Frost Nova / Ice Spear / 125% Area',
    description: 'Twin glacial scythe waves shatter frozen enemies in a full ring.',
    color: '#a5f3fc',
    accentHex: 0xa5f3fc,
    check: (weapons, stats) => {
      const w = weapons.find((x) => x.id === 'void_scythe');
      const f = weapons.find((x) => x.id === 'frost_nova' || x.id === 'ice_spear');
      return Boolean(w && !w.evolved && w.level >= 4 && (f || stats.areaMult >= 1.25));
    },
  },
  plague_vortex: {
    id: 'plague_vortex',
    name: 'Plague Vortex',
    baseWeapon: 'toxic_flask',
    requirementLabel: 'Toxic Flask Lv.4 + Gravity Well',
    description: 'Hurls corrosive gravity pools that drag enemies into lethal acid.',
    color: '#86efac',
    accentHex: 0x86efac,
    check: (weapons) => {
      const w = weapons.find((x) => x.id === 'toxic_flask');
      const g = weapons.find((x) => x.id === 'gravity_well');
      return Boolean(w && !w.evolved && w.level >= 4 && g);
    },
  },
  tempest_gale: {
    id: 'tempest_gale',
    name: 'Tempest Gale',
    baseWeapon: 'wind_blades',
    requirementLabel: 'Wind Blades Lv.4 + +20% Move Speed',
    description: 'Unleashes a roaring ring of razor wind crescents around your stride.',
    color: '#34d399',
    accentHex: 0x34d399,
    check: (weapons, stats) => {
      const w = weapons.find((x) => x.id === 'wind_blades');
      return Boolean(w && !w.evolved && w.level >= 4 && stats.moveSpeed >= 11.4);
    },
  },
  prism_beam: {
    id: 'prism_beam',
    name: 'Prism Beam',
    baseWeapon: 'arcane_laser',
    requirementLabel: 'Arcane Laser Lv.4 + 125% Area',
    description: 'Splits into twin blazing prism rays that carve through bosses and hordes.',
    color: '#f0abfc',
    accentHex: 0xf0abfc,
    check: (weapons, stats) => {
      const w = weapons.find((x) => x.id === 'arcane_laser');
      return Boolean(w && !w.evolved && w.level >= 4 && stats.areaMult >= 1.25);
    },
  },
  grave_tempest: {
    id: 'grave_tempest', name: 'Grave Tempest', baseWeapon: 'reaping_cross',
    requirementLabel: 'Grave Cross Lv.4 + 25% Crit Chance',
    description: 'A storm of eight spectral blades tears through every direction around you.',
    color: '#e2e8f0', accentHex: 0xe2e8f0,
    check: (weapons, stats) => { const w = weapons.find((x) => x.id === 'reaping_cross'); return Boolean(w && !w.evolved && w.level >= 4 && stats.critChance >= 0.25); },
  },
  bone_cathedral: {
    id: 'bone_cathedral', name: 'Bone Cathedral', baseWeapon: 'bone_lash',
    requirementLabel: 'Spine Whip Lv.4 + 125% Area',
    description: 'A colossal vertebral lash tears a wider path through packed enemies.',
    color: '#e7e0cf', accentHex: 0xe7e0cf,
    check: (weapons, stats) => { const w = weapons.find((x) => x.id === 'bone_lash'); return Boolean(w && !w.evolved && w.level >= 4 && stats.areaMult >= 1.25); },
  },
  blood_harvest: {
    id: 'blood_harvest', name: 'Blood Harvest', baseWeapon: 'blood_leech',
    requirementLabel: 'Blood Chalice Lv.4 + 3% Life Steal',
    description: 'A crimson harvest drains entire clusters and restores a portion of your vitality.',
    color: '#fb7185', accentHex: 0xfb7185,
    check: (weapons, stats) => { const w = weapons.find((x) => x.id === 'blood_leech'); return Boolean(w && !w.evolved && w.level >= 4 && stats.lifeSteal >= 0.03); },
  },
  starfall_cataclysm: {
    id: 'starfall_cataclysm', name: 'Starfall Cataclysm', baseWeapon: 'meteor_core',
    requirementLabel: 'Falling Star Lv.4 + 130% Area',
    description: 'A cascade of colossal meteors detonates across enemy formations.',
    color: '#fb923c', accentHex: 0xfb923c,
    check: (weapons, stats) => { const w = weapons.find((x) => x.id === 'meteor_core'); return Boolean(w && !w.evolved && w.level >= 4 && stats.areaMult >= 1.3); },
  },
  abyssal_singularity: {
    id: 'abyssal_singularity', name: 'Abyssal Singularity', baseWeapon: 'gravity_well',
    requirementLabel: 'Abyss Eye Lv.4 + Electric Cage',
    description: 'A collapsing void pulls nearby enemies into a crushing implosion.',
    color: '#c084fc', accentHex: 0xc084fc,
    check: (weapons) => { const w = weapons.find((x) => x.id === 'gravity_well'); const t = weapons.find((x) => x.id === 'tesla_coil'); return Boolean(w && !w.evolved && w.level >= 4 && t); },
  },
  phantom_barrage: {
    id: 'phantom_barrage', name: 'Phantom Barrage', baseWeapon: 'shadow_daggers',
    requirementLabel: 'Ritual Daggers Lv.4 + 35% Crit Chance',
    description: 'A relentless chain of spectral daggers ricochets through the horde.',
    color: '#a78bfa', accentHex: 0xa78bfa,
    check: (weapons, stats) => { const w = weapons.find((x) => x.id === 'shadow_daggers'); return Boolean(w && !w.evolved && w.level >= 4 && stats.critChance >= 0.35); },
  },
};

export const EVOLUTION_LIST: EvolutionDef[] = Object.values(EVOLUTIONS);

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  wanderer: {
    id: 'wanderer',
    name: 'Van Helsing',
    role: 'Night-Hunter',
    description: 'Gothic slayer clad in a weathered trenchcoat, firing blessed bolts from a hunter crossbow.',
    passiveLabel: '+15% XP gain · +20% collect radius · swift stride',
    startingWeapon: 'sun_lance',
    color: '#e6c27a',
    bodyHex: 0x5c4f44,
    cloakHex: 0x7c2e2e,
    accentHex: 0xf0cf7e,
    unlockCost: 0,
    stats: {
      maxHp: 118,
      damageMult: 1.02,
      moveSpeed: 10.3,
      attackSpeedMult: 1.06,
      critChance: 0.1,
      armor: 0.06,
      pickupRadius: 6.4,
      xpMult: 1.15,
      dashCooldown: 1.15,
      areaMult: 1.0,
      jumpForce: 15.8,
      maxJumps: 1,
    },
  },
  berserker: {
    id: 'berserker',
    name: 'Thor Odinson',
    role: 'Storm-God',
    description: 'Norse thunderer bearing Mjölnir, leaping into swarms to shatter bone and stone.',
    passiveLabel: '+28% damage · heavy slam landing · high crit',
    startingWeapon: 'thunder_hammer',
    color: '#f2bd57',
    bodyHex: 0x5f748f,
    cloakHex: 0xb52b2b,
    accentHex: 0x7dd3fc,
    unlockCost: 0,
    stats: {
      maxHp: 104,
      damageMult: 1.28,
      moveSpeed: 10.4,
      attackSpeedMult: 1.08,
      critChance: 0.2,
      armor: 0.08,
      pickupRadius: 5.5,
      xpMult: 1.0,
      dashCooldown: 1.1,
      areaMult: 1.14,
      jumpForce: 16.6,
      maxJumps: 1,
    },
  },
  arcanist: {
    id: 'arcanist',
    name: 'Morgan le Fay',
    role: 'Astral Witch',
    description: 'Arthurian sorceress crowned in obsidian gold, commanding eclipse orbs and curses.',
    passiveLabel: '+26% area size · +20% XP gain · wide pull aura',
    startingWeapon: 'arcane_orb',
    color: '#d4abff',
    bodyHex: 0x4b3878,
    cloakHex: 0x6e3ca6,
    accentHex: 0xf0c97a,
    unlockCost: 0,
    stats: {
      maxHp: 98,
      damageMult: 1.06,
      moveSpeed: 9.9,
      attackSpeedMult: 1.08,
      critChance: 0.1,
      armor: 0.05,
      pickupRadius: 7.4,
      xpMult: 1.2,
      dashCooldown: 1.25,
      areaMult: 1.26,
      jumpForce: 15.6,
      maxJumps: 1,
    },
  },
  engineer: {
    id: 'engineer',
    name: 'Victor Frankenstein',
    role: 'Arc-Alchemist',
    description: 'Gilded-brass galvanic scholar with a Tesla backpack and clockwork arc turrets.',
    passiveLabel: '+18% attack speed · +14% armor · galvanic reach',
    startingWeapon: 'spirit_turret',
    color: '#6ee7d8',
    bodyHex: 0x526570,
    cloakHex: 0x227874,
    accentHex: 0xf2c25e,
    unlockCost: 0,
    stats: {
      maxHp: 124,
      damageMult: 0.98,
      moveSpeed: 9.9,
      attackSpeedMult: 1.18,
      critChance: 0.08,
      armor: 0.14,
      pickupRadius: 6.2,
      xpMult: 1.06,
      dashCooldown: 1.2,
      areaMult: 1.06,
      jumpForce: 15.2,
      maxJumps: 1,
    },
  },
  pyromancer: {
    id: 'pyromancer',
    name: 'Count Dracula',
    role: 'Lord of Blood',
    description: 'Immortal nocturnal sovereign wrapped in obsidian velvet, unleashing crimson cinder volleys.',
    passiveLabel: '+1 projectile from level 1 · relentless crit bursts',
    startingWeapon: 'fire_wand',
    color: '#ff6f6b',
    bodyHex: 0x2a1f28,
    cloakHex: 0x73141e,
    accentHex: 0xd4a64a,
    unlockCost: 50,
    unlockHint: '50 Soul Shards',
    stats: {
      maxHp: 94,
      damageMult: 1.2,
      moveSpeed: 10.4,
      attackSpeedMult: 1.12,
      critChance: 0.16,
      armor: 0.04,
      pickupRadius: 6.0,
      xpMult: 1.14,
      dashCooldown: 1.05,
      areaMult: 1.16,
      jumpForce: 16.4,
      maxJumps: 1,
    },
  },
  plague_doctor: {
    id: 'plague_doctor',
    name: 'Dr. Giovanni',
    role: 'Plague Physician',
    description: 'Beaked 17th-century physician swinging an herb-stuffed brass censer and hurling toxic flasks.',
    passiveLabel: '+22% area · +12% armor · swift flask throws',
    startingWeapon: 'toxic_flask',
    color: '#7ef08f',
    bodyHex: 0x2c2824,
    cloakHex: 0x254236,
    accentHex: 0xc29246,
    unlockCost: 25,
    unlockHint: '25 Soul Shards',
    stats: {
      maxHp: 116,
      damageMult: 1.04,
      moveSpeed: 10.2,
      attackSpeedMult: 1.16,
      critChance: 0.1,
      armor: 0.12,
      pickupRadius: 6.5,
      xpMult: 1.12,
      dashCooldown: 1.1,
      areaMult: 1.22,
      jumpForce: 15.6,
      maxJumps: 1,
    },
  },
  grim_reaper: {
    id: 'grim_reaper',
    name: 'Charon the Reaper',
    role: 'Stygian Ferryman',
    description: 'Skeletal boatman of the Styx bearing a crescent war scythe and soulfire lantern.',
    passiveLabel: 'Starts with 2 jumps · +20% frost area · wide chill',
    startingWeapon: 'frost_nova',
    color: '#7dd3fc',
    bodyHex: 0x262d38,
    cloakHex: 0x1b2430,
    accentHex: 0x67e8f9,
    unlockCost: 35,
    unlockHint: '35 Soul Shards',
    stats: {
      maxHp: 110,
      damageMult: 1.08,
      moveSpeed: 11.0,
      attackSpeedMult: 1.1,
      critChance: 0.12,
      armor: 0.1,
      pickupRadius: 6.8,
      xpMult: 1.12,
      dashCooldown: 0.96,
      areaMult: 1.2,
      jumpForce: 17.0,
      maxJumps: 2,
    },
  },
  anubis: {
    id: 'anubis',
    name: 'Anubis of Duat',
    role: 'Jackal Arbiter',
    description: 'Jackal-headed guardian of the underworld wielding a golden khopesh and spectral lash.',
    passiveLabel: '+24% damage · +18% crit · tall swift stride',
    startingWeapon: 'bone_lash',
    color: '#facc15',
    bodyHex: 0x1f222c,
    cloakHex: 0x23426e,
    accentHex: 0xe6b94c,
    unlockCost: 45,
    unlockHint: '45 Soul Shards',
    stats: {
      maxHp: 108,
      damageMult: 1.24,
      moveSpeed: 10.8,
      attackSpeedMult: 1.14,
      critChance: 0.18,
      armor: 0.08,
      pickupRadius: 7.0,
      xpMult: 1.1,
      dashCooldown: 1.02,
      areaMult: 1.12,
      jumpForce: 16.4,
      maxJumps: 1,
    },
  },
};

export const CHARACTER_LIST: CharacterDef[] = Object.values(CHARACTERS);

export const MAPS: Record<MapId, MapDef> = {
  forgotten_forest: {
    id: 'forgotten_forest',
    name: 'Whispering Woods',
    description: 'Patchy emerald hills, mossy castle towers, ruin arches, camp torches, and pine groves.',
    bossId: 'elder_bramble',
    accent: '#5ad16c',
    skyColor: 0x141c24,
    fogColor: 0x2b3a38,
    fogDensity: 0.0072,
    groundBase: '#4c7a38',
    groundAlt: '#3b622c',
    accentHex: 0x5ad16c,
    sunColor: 0xfff3cb,
    sunIntensity: 2.35,
    hemiSky: 0x76cae0,
    hemiGround: 0x3b4d2b,
    hemiIntensity: 1.12,
    unlockCost: 0,
  },
  volcanic_wasteland: {
    id: 'volcanic_wasteland',
    name: 'Sunbleached Dunes',
    description: 'Pixel-rippled golden dunes, sandstone watchtowers, ruin arches, cacti, and blazing braziers.',
    bossId: 'cinder_colossus',
    accent: '#f2b144',
    skyColor: 0x2a1210,
    fogColor: 0x5a2e22,
    fogDensity: 0.0072,
    groundBase: '#dab573',
    groundAlt: '#be9151',
    accentHex: 0xf2b144,
    sunColor: 0xffe8b0,
    sunIntensity: 2.55,
    hemiSky: 0xadd8f2,
    hemiGround: 0x8b6a3c,
    hemiIntensity: 1.15,
    hasLavaHazards: false,
    unlockCost: 0,
  },
  frozen_abyss: {
    id: 'frozen_abyss',
    name: 'Hollow Graveyard',
    description: 'Moonlit soil, gothic belltower, 4 crimson crypt beacons, iron fences, headstones, and crypts.',
    bossId: 'glacial_leviathan',
    accent: '#7ab8eb',
    skyColor: 0x1c314a,
    fogColor: 0x2f4663,
    fogDensity: 0.0046,
    groundBase: '#464d47',
    groundAlt: '#353a34',
    accentHex: 0x7ab8eb,
    sunColor: 0xd9e8ff,
    sunIntensity: 2.0,
    hemiSky: 0x6c8db8,
    hemiGround: 0x262b26,
    hemiIntensity: 1.0,
    unlockCost: 0,
  },
  corrupted_void: {
    id: 'corrupted_void',
    name: 'Hollow Graveyard',
    description: 'Moonlit soil, gothic belltower, 4 crimson crypt beacons, iron fences, headstones, and crypts.',
    bossId: 'void_overlord',
    accent: '#7ab8eb',
    skyColor: 0x1c314a,
    fogColor: 0x2f4663,
    fogDensity: 0.0046,
    groundBase: '#464d47',
    groundAlt: '#353a34',
    accentHex: 0x7ab8eb,
    sunColor: 0xd9e8ff,
    sunIntensity: 2.0,
    hemiSky: 0x6c8db8,
    hemiGround: 0x262b26,
    hemiIntensity: 1.0,
    unlockCost: 0,
  },
  crystal_caverns: {
    id: 'crystal_caverns',
    name: 'The Shattered Deep',
    description: 'A vast underground crystal basin with towering mineral ridges, blue-lit ravines and frozen shelves.',
    bossId: 'glacial_leviathan',
    accent: '#67d8ef',
    skyColor: 0x101b35,
    fogColor: 0x263d59,
    fogDensity: 0.0058,
    groundBase: '#34465d',
    groundAlt: '#25364e',
    accentHex: 0x67d8ef,
    sunColor: 0x9be7ff,
    sunIntensity: 1.65,
    hemiSky: 0x75a9d4,
    hemiGround: 0x17263b,
    hemiIntensity: 1.05,
    unlockCost: 100,
  },
  ashen_highlands: {
    id: 'ashen_highlands',
    name: 'Ashen Crown',
    description: 'A scorched volcanic highland of basalt ridges, a sunken caldera and ember-lit cliffs.',
    bossId: 'cinder_colossus',
    accent: '#f07845',
    skyColor: 0x24110f,
    fogColor: 0x573025,
    fogDensity: 0.0062,
    groundBase: '#554039',
    groundAlt: '#302522',
    accentHex: 0xf07845,
    sunColor: 0xffb27c,
    sunIntensity: 2.15,
    hemiSky: 0x9b6b5b,
    hemiGround: 0x241b19,
    hemiIntensity: 1.05,
    hasLavaHazards: true,
    unlockCost: 160,
  },
};

export const MAP_LIST: MapDef[] = [
  MAPS.forgotten_forest,
  MAPS.volcanic_wasteland,
  MAPS.frozen_abyss,
  MAPS.crystal_caverns,
  MAPS.ashen_highlands,
];

export const ENEMY_ARCHETYPES: Record<EnemyType, EnemyArchetypeDef> = {
  swarmer: {
    type: 'swarmer',
    name: 'Crypt Ghoul',
    description: 'Sunken grave-crawler surging in relentless skeletal packs.',
    baseHp: 22,
    speed: 4.5,
    damage: 7,
    radius: 0.55,
    xp: 6,
    gold: 1,
    colorHex: 0x5c4654,
    accentHex: 0xd6a98e,
  },
  brute: {
    type: 'brute',
    name: 'Minotaur Thrall',
    description: 'Horned bronze-bound brute with crushing hooves and broad cleaver horns.',
    baseHp: 112,
    speed: 2.75,
    damage: 16,
    radius: 1.05,
    xp: 20,
    gold: 4,
    colorHex: 0x4a3832,
    accentHex: 0xd9963a,
  },
  charger: {
    type: 'charger',
    name: 'Hellhound',
    description: 'Lean ember-eyed beast that crouches and lunges across slopes.',
    baseHp: 46,
    speed: 4.1,
    damage: 14,
    radius: 0.72,
    xp: 12,
    gold: 2,
    colorHex: 0x7c1d1d,
    accentHex: 0xfb923c,
  },
  spitter: {
    type: 'spitter',
    name: 'Gorgon Spawn',
    description: 'Serpentine idol that spits pressurized basilisk venom from range.',
    baseHp: 42,
    speed: 3.1,
    damage: 10,
    radius: 0.68,
    xp: 14,
    gold: 2,
    colorHex: 0x1e4d3a,
    accentHex: 0x7be0a0,
  },
  exploder: {
    type: 'exploder',
    name: 'Cursed Scarab',
    description: 'Volatile gilded tomb-beetle swollen with unstable solar ash.',
    baseHp: 34,
    speed: 4.9,
    damage: 24,
    radius: 0.7,
    xp: 13,
    gold: 3,
    colorHex: 0x9a3412,
    accentHex: 0xfde047,
  },
  stalker: {
    type: 'stalker',
    name: 'Pale Stalker',
    description: 'Blinks behind its prey.',
    baseHp: 34,
    speed: 4.6,
    damage: 14,
    radius: 0.55,
    xp: 16,
    gold: 3,
    colorHex: 0xd9d4cc,
    accentHex: 0xff2a2a,
  },
  lurker: {
    type: 'lurker',
    name: 'Grave Crawler',
    description: 'Creeps low, then pounces.',
    baseHp: 48,
    speed: 2.4,
    damage: 16,
    radius: 0.65,
    xp: 14,
    gold: 3,
    colorHex: 0x3f4a2f,
    accentHex: 0xbef264,
  },
  howler: {
    type: 'howler',
    name: 'Hollow Howler',
    description: 'Screams a fan of bile.',
    baseHp: 42,
    speed: 3.2,
    damage: 10,
    radius: 0.6,
    xp: 15,
    gold: 3,
    colorHex: 0x4a1f2e,
    accentHex: 0xfb7185,
  },
  juggernaut: {
    type: 'juggernaut',
    name: 'Flesh Colossus',
    description: 'Slow, armored, shatters the ground.',
    baseHp: 190,
    speed: 2.1,
    damage: 24,
    radius: 1.25,
    xp: 40,
    gold: 9,
    colorHex: 0x5b2a2a,
    accentHex: 0xf97316,
  },
  weaver: {
    type: 'weaver',
    name: 'Night Weaver',
    description: 'Circles you and spits from range.',
    baseHp: 36,
    speed: 4.8,
    damage: 11,
    radius: 0.55,
    xp: 15,
    gold: 3,
    colorHex: 0x1e1b2e,
    accentHex: 0xa855f7,
  },
  assassin: {
    type: 'assassin',
    name: 'Nosferatu Shade',
    description: 'Cloaked blood-stalker darting silently along your flanks.',
    baseHp: 38,
    speed: 6.1,
    damage: 13,
    radius: 0.58,
    xp: 15,
    gold: 3,
    colorHex: 0x241d36,
    accentHex: 0xd15b6b,
  },
  summoner: {
    type: 'summoner',
    name: 'Lich Acolyte',
    description: 'Floating horned censer-priest raising fresh crypt ghouls.',
    baseHp: 78,
    speed: 2.35,
    damage: 9,
    radius: 0.8,
    xp: 24,
    gold: 5,
    colorHex: 0x3b1f54,
    accentHex: 0xd8a6ff,
  },
  shielded: {
    type: 'shielded',
    name: 'Bronze Hoplite',
    description: 'Cursed automaton raising a tower shield that halves frontal blows.',
    baseHp: 96,
    speed: 3.0,
    damage: 14,
    radius: 0.86,
    xp: 19,
    gold: 4,
    colorHex: 0x39414a,
    accentHex: 0xd4a34a,
  },
  flyer: {
    type: 'flyer',
    name: 'Stone Gargoyle',
    description: 'Winged cathedral terror gliding effortlessly over terrain ridges.',
    baseHp: 30,
    speed: 5.8,
    damage: 11,
    radius: 0.56,
    xp: 12,
    gold: 2,
    colorHex: 0x3b484f,
    accentHex: 0x86e0d4,
  },
  splitter: {
    type: 'splitter',
    name: 'Charybdis Husk',
    description: 'Abyssal carapace that ruptures into two Crypt Ghouls on death.',
    baseHp: 64,
    speed: 3.5,
    damage: 13,
    radius: 0.82,
    xp: 16,
    gold: 3,
    colorHex: 0x3d4d25,
    accentHex: 0xb7df6a,
  },
  buffer: {
    type: 'buffer',
    name: 'Banshee Herald',
    description: 'Veiled lantern-bearer whose wail accelerates nearby monsters.',
    baseHp: 82,
    speed: 2.95,
    damage: 10,
    radius: 0.78,
    xp: 22,
    gold: 5,
    colorHex: 0x6b4214,
    accentHex: 0xfde047,
  },
  elite: {
    type: 'elite',
    name: 'Dullahan Knight',
    description: 'Crowned headless champion dropping rich relic chests.',
    baseHp: 280,
    speed: 3.9,
    damage: 20,
    radius: 1.2,
    xp: 65,
    gold: 18,
    colorHex: 0x5c181e,
    accentHex: 0xfbbf24,
  },
  miniboss: {
    type: 'miniboss',
    name: 'Talos Sentinel',
    description: 'Colossal bronze-forged colossus slamming tectonic rings across hills.',
    baseHp: 760,
    speed: 3.25,
    damage: 26,
    radius: 1.7,
    xp: 160,
    gold: 45,
    colorHex: 0x2a2520,
    accentHex: 0xe86452,
  },
};

export const ENEMY_LIST: EnemyArchetypeDef[] = Object.values(ENEMY_ARCHETYPES);

export const BOSSES: Record<BossId, BossDef> = {
  elder_bramble: {
    id: 'elder_bramble',
    name: 'The Wendigo Prime',
    title: 'Stag-Crowned Hunger of the Necropolis',
    mapId: 'forgotten_forest',
    baseHp: 2450,
    speed: 3.25,
    damage: 28,
    radius: 2.35,
    xp: 440,
    gold: 125,
    colorHex: 0x3b352d,
    accentHex: 0x7be0a0,
    description: 'Towering antlered horror unleashing bone shockwaves and howling crypt packs.',
  },
  cinder_colossus: {
    id: 'cinder_colossus',
    name: 'Typhon',
    title: 'Father of Monsters',
    mapId: 'volcanic_wasteland',
    baseHp: 3150,
    speed: 3.35,
    damage: 34,
    radius: 2.55,
    xp: 530,
    gold: 155,
    colorHex: 0x2a1815,
    accentHex: 0xff6229,
    description: 'Volcanic titan crowned in jagged horns and molten wings raining meteor rings.',
  },
  glacial_leviathan: {
    id: 'glacial_leviathan',
    name: 'Ymir',
    title: 'First Frost-Giant of the Reach',
    mapId: 'frozen_abyss',
    baseHp: 2950,
    speed: 3.5,
    damage: 31,
    radius: 2.45,
    xp: 510,
    gold: 150,
    colorHex: 0x22465e,
    accentHex: 0x8be2ff,
    description: 'Ancient crowned ice-colossus hurling glacial arcs and shattering waves.',
  },
  pale_mother: {
    id: 'pale_mother',
    name: 'The Pale Mother',
    title: 'Brood Queen of the Barrows',
    mapId: 'forgotten_forest',
    baseHp: 3000,
    speed: 2.6,
    damage: 28,
    radius: 2.6,
    xp: 560,
    gold: 165,
    colorHex: 0xbfb8a8,
    accentHex: 0xbef264,
    description: 'Bloated matriarch that births Grave Crawlers and rings the ground with rot.',
  },
  hollow_hunter: {
    id: 'hollow_hunter',
    name: 'The Hollow Hunter',
    title: 'It Waits Behind You',
    mapId: 'corrupted_void',
    baseHp: 2600,
    speed: 4.4,
    damage: 30,
    radius: 2.0,
    xp: 560,
    gold: 165,
    colorHex: 0x3a0d12,
    accentHex: 0xff2a2a,
    description: 'Gaunt stalker that vanishes, reappears behind its prey and strikes.',
  },
  void_overlord: {
    id: 'void_overlord',
    name: 'Anubis',
    title: 'Outer Gatekeeper of Carcosa',
    mapId: 'corrupted_void',
    baseHp: 3400,
    speed: 3.65,
    damage: 33,
    radius: 2.55,
    xp: 580,
    gold: 170,
    colorHex: 0x1b1429,
    accentHex: 0xe3b859,
    description: 'Jackal-headed god of thresholds ringed in spinning solar disks and void spirals.',
  },
};

export const BOSS_LIST: BossDef[] = Object.values(BOSSES);

export const PERM_UPGRADES: PermUpgradeDef[] = [
  {
    id: 'maxHp',
    name: 'Vitality',
    description: 'Increase starting maximum health.',
    maxLevel: 8,
    baseCost: 4,
    costStep: 2,
    perLevelLabel: '+12 HP',
  },
  {
    id: 'damage',
    name: 'Might',
    description: 'Increase all weapon damage.',
    maxLevel: 8,
    baseCost: 5,
    costStep: 3,
    perLevelLabel: '+6% DMG',
  },
  {
    id: 'moveSpeed',
    name: 'Swiftness',
    description: 'Increase movement speed and jump momentum.',
    maxLevel: 6,
    baseCost: 4,
    costStep: 3,
    perLevelLabel: '+6% SPD',
  },
  {
    id: 'xpGain',
    name: 'Wisdom',
    description: 'Gain more XP from every gem.',
    maxLevel: 6,
    baseCost: 5,
    costStep: 3,
    perLevelLabel: '+7% XP',
  },
  {
    id: 'armor',
    name: 'Ironhide',
    description: 'Reduce incoming damage.',
    maxLevel: 6,
    baseCost: 50,
    costStep: 45,
    perLevelLabel: '+3% Armor',
  },
  {
    id: 'luck',
    name: 'Fortune',
    description: 'Higher chance of rare, epic & legendary cards.',
    maxLevel: 6,
    baseCost: 6,
    costStep: 3,
    perLevelLabel: '+8% Luck',
  },
  {
    id: 'gold',
    name: 'Greed',
    description: 'Earn more coins from defeated enemies and runs.',
    maxLevel: 6,
    baseCost: 55,
    costStep: 45,
    perLevelLabel: '+10% Coins',
  },
  {
    id: 'pickup',
    name: 'Magnetism',
    description: 'Wider XP gem & relic collection radius.',
    maxLevel: 6,
    baseCost: 35,
    costStep: 30,
    perLevelLabel: '+18% Radius',
  },
  { id: 'critChance', name: 'Precision', description: 'Permanently improve your chance to land critical strikes.', maxLevel: 6, baseCost: 8, costStep: 6, perLevelLabel: '+2.5% Crit' },
  { id: 'attackSpeed', name: 'Quickening', description: 'Permanently shorten the cooldown of every weapon.', maxLevel: 6, baseCost: 10, costStep: 7, perLevelLabel: '+3.5% Haste' },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_blood',
    name: 'First Hundred',
    description: 'Defeat 100 enemies across all runs.',
    rewardShards: 5,
    target: 100,
    statKey: 'totalKills',
  },
  {
    id: 'slayer_1000',
    name: 'Horde Breaker',
    description: 'Defeat 1,000 enemies across all runs.',
    rewardShards: 12,
    target: 1000,
    statKey: 'totalKills',
  },
  {
    id: 'survive_5',
    name: 'Still Standing',
    description: 'Survive for 5 minutes in a single run.',
    rewardShards: 6,
    target: 300,
    statKey: 'bestTime',
  },
  {
    id: 'survive_10',
    name: 'Endurance Runner',
    description: 'Survive for 10 minutes in a single run.',
    rewardShards: 14,
    target: 600,
    statKey: 'bestTime',
  },
  {
    id: 'level_15',
    name: 'Power Surge',
    description: 'Reach level 15 in a single run.',
    rewardShards: 7,
    target: 15,
    statKey: 'bestLevel',
  },
  {
    id: 'level_25',
    name: 'Ascended',
    description: 'Reach level 25 in a single run.',
    rewardShards: 16,
    target: 25,
    statKey: 'bestLevel',
  },
  {
    id: 'first_boss',
    name: 'Giant Slayer',
    description: 'Defeat your first arena boss.',
    rewardShards: 8,
    target: 1,
    statKey: 'bossesDefeated',
  },
  {
    id: 'boss_hunter',
    name: 'Sovereign Fall',
    description: 'Defeat 5 bosses across all runs.',
    rewardShards: 20,
    target: 5,
    statKey: 'bossesDefeated',
  },
  {
    id: 'evolve_one',
    name: 'Synergy Found',
    description: 'Evolve a weapon during a run.',
    rewardShards: 10,
    target: 1,
    statKey: 'evolutionsCount',
  },
  {
    id: 'no_hit_boss',
    name: 'Untouched',
    description: 'Defeat a boss without taking damage during its fight.',
    rewardShards: 18,
    target: 1,
    statKey: 'noHitBoss',
  },
  {
    id: 'treasure_seeker',
    name: 'Treasure Seeker',
    description: 'Open 5 treasure chests.',
    rewardShards: 7,
    target: 5,
    statKey: 'chestsOpened',
  },
  {
    id: 'classic_winner',
    name: 'Arena Champion',
    description: 'Complete a Classic Survival run.',
    rewardShards: 15,
    target: 1,
    statKey: 'wonClassic',
  },
  { id: 'slayer_5000', name: 'Graveyard Reclaimer', description: 'Defeat 5,000 enemies across all runs.', rewardShards: 24, target: 5000, statKey: 'totalKills' },
  { id: 'survive_15', name: 'Unbroken', description: 'Survive for 15 minutes in a single run.', rewardShards: 22, target: 900, statKey: 'bestTime' },
  { id: 'level_35', name: 'Beyond Mortal', description: 'Reach level 35 in a single run.', rewardShards: 22, target: 35, statKey: 'bestLevel' },
  { id: 'boss_hunter_15', name: 'Extinction Event', description: 'Defeat 15 bosses across all runs.', rewardShards: 30, target: 15, statKey: 'bossesDefeated' },
  { id: 'evolution_10', name: 'Master of Evolution', description: 'Evolve 10 weapons across all runs.', rewardShards: 28, target: 10, statKey: 'evolutionsCount' },
  { id: 'veteran_25', name: 'Seasoned Survivor', description: 'Complete 25 runs.', rewardShards: 18, target: 25, statKey: 'totalRuns' },
  { id: 'relic_25', name: 'Relic Hunter', description: 'Open 25 treasure chests.', rewardShards: 18, target: 25, statKey: 'chestsOpened' },
];

export const MODE_INFO: Record<
  GameModeId,
  { name: string; description: string; targetSeconds: number | null }
> = {
  classic: {
    name: 'Classic Survival',
    description: 'Survive escalating waves and defeat the biome boss to win.',
    targetSeconds: 600,
  },
  endless: {
    name: 'Endless Mode',
    description: 'No finish line. Survive as long as possible with recurring bosses.',
    targetSeconds: null,
  },
  boss_rush: {
    name: 'Boss Rush',
    description: 'Rapid XP start and consecutive boss battles back to back.',
    targetSeconds: null,
  },
  challenge: {
    name: 'Challenge Mode',
    description: 'Glass Cannon: +40% damage dealt, +35% enemy speed, 70% max HP.',
    targetSeconds: 360,
  },
  daily: {
    name: 'Daily Challenge',
    description: 'Rotating seeded modifier set with a +150 bonus coin bounty.',
    targetSeconds: 360,
  },
};

export interface ModeQuestDef {
  questTitle: string;
  questDescription: string;
  statKey?: 'totalRuns' | 'bossesDefeated' | 'bestLevel' | 'wonClassic';
  target: number;
}

export const MODE_QUESTS: Record<GameModeId, ModeQuestDef> = {
  classic: {
    questTitle: 'Always Available',
    questDescription: 'Survive and defeat the biome boss.',
    target: 0,
  },
  daily: {
    questTitle: 'Always Available',
    questDescription: 'Fresh rotating challenge every day.',
    target: 0,
  },
  endless: {
    questTitle: 'First Venture',
    questDescription: 'Complete 1 game in any mode.',
    statKey: 'totalRuns',
    target: 1,
  },
  boss_rush: {
    questTitle: 'Boss Slayer',
    questDescription: 'Defeat 1 biome boss.',
    statKey: 'bossesDefeated',
    target: 1,
  },
  challenge: {
    questTitle: 'Rising Power',
    questDescription: 'Reach Level 10 in a single run.',
    statKey: 'bestLevel',
    target: 10,
  },
};

export function getModeUnlockStatus(
  modeId: GameModeId,
  stats: { totalRuns: number; bossesDefeated: number; bestLevel: number; wonClassic: number }
): { unlocked: boolean; progress: number; target: number; quest: ModeQuestDef } {
  const quest = MODE_QUESTS[modeId];
  if (!quest.statKey || quest.target <= 0) {
    return { unlocked: true, progress: 1, target: 1, quest };
  }
  const raw = Math.floor(stats[quest.statKey] || 0);
  return {
    unlocked: raw >= quest.target,
    progress: Math.min(quest.target, raw),
    target: quest.target,
    quest,
  };
}

export const RUN_LENGTH_SECONDS: Record<RunLengthId, { label: string; seconds: number }> = {
  short: { label: '5 min', seconds: 300 },
  standard: { label: '10 min', seconds: 600 },
  long: { label: '15 min', seconds: 900 },
};

export const DIFFICULTY_MULT: Record<
  DifficultyId,
  { label: string; hp: number; dmg: number; spawn: number; coins: number }
> = {
  normal: { label: 'Normal', hp: 1.0, dmg: 1.0, spawn: 1.0, coins: 1.0 },
  hard: { label: 'Hard', hp: 1.45, dmg: 1.3, spawn: 1.06, coins: 1.2 },
  nightmare: { label: 'Nightmare', hp: 1.9, dmg: 1.65, spawn: 1.16, coins: 1.45 },
};

export const RARITY_CONFIG: Record<
  Rarity,
  { label: string; mult: number; color: string; border: string; bg: string }
> = {
  common: {
    label: 'Common',
    mult: 1.0,
    color: '#cbd5e1',
    border: 'rgba(148,163,184,0.38)',
    bg: 'rgba(30,41,59,0.92)',
  },
  uncommon: {
    label: 'Uncommon',
    mult: 1.28,
    color: '#4ade80',
    border: 'rgba(74,222,128,0.48)',
    bg: 'rgba(20,42,34,0.93)',
  },
  rare: {
    label: 'Rare',
    mult: 1.62,
    color: '#38bdf8',
    border: 'rgba(56,189,248,0.55)',
    bg: 'rgba(18,36,54,0.94)',
  },
  epic: {
    label: 'Epic',
    mult: 2.0,
    color: '#c084fc',
    border: 'rgba(192,132,252,0.62)',
    bg: 'rgba(38,23,58,0.94)',
  },
  legendary: {
    label: 'Legendary',
    mult: 2.55,
    color: '#fbbf24',
    border: 'rgba(251,191,36,0.78)',
    bg: 'rgba(54,36,16,0.95)',
  },
};

export function getDailyChallengeInfo(): {
  dateKey: string;
  title: string;
  modifierLabel: string;
  mapId: MapId;
  characterId: CharacterId;
} {
  const now = new Date();
  const dateKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(
    now.getUTCDate()
  ).padStart(2, '0')}`;
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const mapIds: MapId[] = [
    'forgotten_forest',
    'volcanic_wasteland',
    'frozen_abyss',
    'corrupted_void',
  ];
  const charIds: CharacterId[] = ['wanderer', 'berserker', 'arcanist', 'engineer'];
  const mods = [
    { title: 'Iron Tempest', label: '+25% enemy speed · +30% XP gain' },
    { title: 'Crimson Harvest', label: '+35% spawn rate · +30% crit damage' },
    { title: 'Relic Rush', label: 'Double chests · tougher elites' },
    { title: 'Solar Reckoning', label: 'Fast start · +35% weapon area' },
  ];
  const mod = mods[hash % mods.length];
  return {
    dateKey,
    title: mod.title,
    modifierLabel: mod.label,
    mapId: mapIds[(hash >> 3) % mapIds.length],
    characterId: charIds[(hash >> 5) % charIds.length],
  };
}

export function getPermUpgradeCost(def: PermUpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}

function rollRarity(luck: number, level = 1): Rarity {
  const levelBias = Math.min(10, Math.max(0, level - 5) * 0.35);
  const r = Math.random() * 100 - Math.min(28, (luck - 1) * 28) - levelBias;
  if (r < 3.5) return 'legendary';
  if (r < 12) return 'epic';
  if (r < 28) return 'rare';
  if (r < 58) return 'uncommon';
  return 'common';
}

let choiceUid = 1;

export const ARTIFACTS: Record<ArtifactId, ArtifactDef> = {
  magnet_core: {
    id: 'magnet_core',
    name: 'Magnet Core',
    shortLabel: 'Magnet',
    description: 'Pulls every XP gem and coin across the entire arena straight to you.',
    color: '#38bdf8',
    colorHex: 0x38bdf8,
    dropWeight: 22,
  },
  elixir_potion: {
    id: 'elixir_potion',
    name: 'Elixir Potion',
    shortLabel: 'Potion',
    description: 'Restores 38 HP immediately, or converts overflow into regenerating shield.',
    color: '#4ade80',
    colorHex: 0x4ade80,
    dropWeight: 22,
  },
  xp_tome: {
    id: 'xp_tome',
    name: 'XP Tome',
    shortLabel: '+XP',
    description: 'Instant massive XP surge scaled to your current level.',
    color: '#a78bfa',
    colorHex: 0xa78bfa,
    dropWeight: 18,
  },
  chrono_hourglass: {
    id: 'chrono_hourglass',
    name: 'Chrono Hourglass',
    shortLabel: 'Freeze',
    description: 'Freezes every enemy in the arena for 4.5s and boosts shatter damage.',
    color: '#67e8f9',
    colorHex: 0x67e8f9,
    dropWeight: 14,
  },
  solar_bomb: {
    id: 'solar_bomb',
    name: 'Solar Nova',
    shortLabel: 'Blast',
    description: 'Triggers a blazing shockwave that blasts nearby swarms away.',
    color: '#f97316',
    colorHex: 0xf97316,
    dropWeight: 14,
  },
  golden_clover: {
    id: 'golden_clover',
    name: 'Golden Clover',
    shortLabel: 'Luck +25%',
    description: 'Grants +25% Luck & +35% Coins for 20s and bursts bonus gold.',
    color: '#facc15',
    colorHex: 0xfacc15,
    duration: 20,
    dropWeight: 15,
  },
  wisdom_crown: {
    id: 'wisdom_crown',
    name: 'Wisdom Crown',
    shortLabel: 'XP +45%',
    description: 'Boosts all XP gained by +45% for 14s to sharpen your build.',
    color: '#fbbf24',
    colorHex: 0xfbbf24,
    duration: 14,
    dropWeight: 16,
  },
  duplicator_prism: {
    id: 'duplicator_prism',
    name: 'Duplicator Prism',
    shortLabel: '+1 Proj',
    description: 'Fires +1 extra projectile across every weapon for 11s!',
    color: '#e879f9',
    colorHex: 0xe879f9,
    duration: 11,
    dropWeight: 10,
  },
  zephyr_boots: {
    id: 'zephyr_boots',
    name: 'Gale Greaves',
    shortLabel: 'Speed +38%',
    description: 'Hermes-touched boots granting +38% Move Speed & +25% Jump Height for 14s.',
    color: '#5eead4',
    colorHex: 0x5eead4,
    duration: 14,
    dropWeight: 16,
  },
  lodestone_ring: {
    id: 'lodestone_ring',
    name: 'Abyssal Lodestone',
    shortLabel: 'Radius +130%',
    description: 'Expands your collection aura by +130% for 18s to sweep up XP across hills.',
    color: '#60a5fa',
    colorHex: 0x60a5fa,
    duration: 18,
    dropWeight: 16,
  },
};

export const ARTIFACT_LIST: ArtifactDef[] = Object.values(ARTIFACTS);

export function pickRandomArtifact(): ArtifactId {
  const total = ARTIFACT_LIST.reduce((acc, a) => acc + a.dropWeight, 0);
  let roll = Math.random() * total;
  for (const a of ARTIFACT_LIST) {
    roll -= a.dropWeight;
    if (roll <= 0) return a.id;
  }
  return 'magnet_core';
}

export const SYNERGY_DEFS: Record<
  SynergyFamily,
  { id: SynergyFamily; label: string; color: string; bonus: string; target: number }
> = {
  strike: {
    id: 'strike',
    label: 'Strike',
    color: '#fbbf24',
    bonus: '+18% DMG & Knockback',
    target: 2,
  },
  storm: {
    id: 'storm',
    label: 'Storm',
    color: '#60a5fa',
    bonus: '+16% Attack Speed',
    target: 2,
  },
  flame: {
    id: 'flame',
    label: 'Flame',
    color: '#f97316',
    bonus: '+20% Area & Blast',
    target: 2,
  },
  frost: {
    id: 'frost',
    label: 'Frost',
    color: '#67e8f9',
    bonus: '+20% Shatter DMG',
    target: 2,
  },
  arcane: {
    id: 'arcane',
    label: 'Arcane',
    color: '#c084fc',
    bonus: '+18% Range & +12% XP',
    target: 2,
  },
  shadow: {
    id: 'shadow',
    label: 'Shadow',
    color: '#fb7185',
    bonus: '+12% Crit & +25% Crit DMG',
    target: 2,
  },
  tech: {
    id: 'tech',
    label: 'Tech',
    color: '#2dd4bf',
    bonus: '+10% Armor & +18% Area',
    target: 2,
  },
};

export const WEAPON_FAMILIES: Record<WeaponId, SynergyFamily[]> = {
  bone_lash: ['strike'],
  reaping_cross: ['strike'],
  blood_leech: ['arcane'],
  hex_burst: ['arcane'],
  thunder_hammer: ['strike'],
  void_scythe: ['strike', 'frost'],
  boomerang_blades: ['strike'],
  lightning_chain: ['storm'],
  wind_blades: ['storm'],
  fire_wand: ['flame'],
  meteor_core: ['flame'],
  frost_nova: ['frost'],
  arcane_orb: ['arcane'],
  arcane_laser: ['arcane'],
  gravity_well: ['arcane', 'tech'],
  shadow_daggers: ['shadow'],
  toxic_flask: ['shadow'],
  spirit_turret: ['tech'],
  sun_lance: ['strike', 'flame'],
  seismic_ring: ['strike'],
  starfall_rain: ['arcane', 'storm'],
  tesla_coil: ['tech', 'storm'],
  ice_spear: ['frost', 'strike'],
  ember_nova: ['flame'],
};

export function computeActiveSynergies(weapons: ActiveWeaponState[]): ActiveSynergyState[] {
  const counts: Record<SynergyFamily, number> = {
    strike: 0,
    storm: 0,
    flame: 0,
    frost: 0,
    arcane: 0,
    shadow: 0,
    tech: 0,
  };
  for (const w of weapons) {
    const fams = WEAPON_FAMILIES[w.id] ?? [];
    for (const f of fams) counts[f] += 1;
  }
  return (Object.keys(SYNERGY_DEFS) as SynergyFamily[])
    .filter((id) => counts[id] > 0)
    .map((id) => {
      const def = SYNERGY_DEFS[id];
      return {
        id,
        label: def.label,
        count: counts[id],
        target: def.target,
        active: counts[id] >= def.target,
        bonus: def.bonus,
        color: def.color,
      };
    })
    .sort((a, b) => Number(b.active) - Number(a.active) || b.count - a.count);
}

function getWeaponEvolutionHint(weaponId: WeaponId, weapons: ActiveWeaponState[]): string | undefined {
  const w = weapons.find((x) => x.id === weaponId);
  if (w?.evolved) return undefined;
  const evo = EVOLUTION_LIST.find((e) => e.baseWeapon === weaponId);
  if (!evo) return undefined;
  return `★ ${evo.name}: ${evo.requirementLabel}`;
}

function getStatEvolutionHint(statKey: string, weapons: ActiveWeaponState[]): string | undefined {
  const ownedIds = new Set(weapons.filter((w) => !w.evolved).map((w) => w.id));
  if (statKey === 'proj' && ownedIds.has('fire_wand')) {
    return '★ Unlocks Inferno Storm (Fire Wand Lv.4)';
  }
  if (statKey === 'haste' && ownedIds.has('lightning_chain')) {
    return '★ Unlocks Thunderstorm (Lightning Chain Lv.4)';
  }
  if (statKey === 'crit' && ownedIds.has('wind_blades')) {
    return '★ Builds toward Tempest Gale (Wind Blades)';
  }
  if (statKey === 'crit' && ownedIds.has('reaping_cross')) {
    return '★ Builds toward Grave Tempest (Grave Cross)';
  }
  if (statKey === 'crit' && ownedIds.has('shadow_daggers')) {
    return '★ Builds toward Phantom Barrage (Ritual Daggers)';
  }
  if (statKey === 'area' && ownedIds.has('arcane_laser')) {
    return '★ Builds toward Prism Beam (Soul Lantern)';
  }
  if (statKey === 'area' && ownedIds.has('bone_lash')) {
    return '★ Builds toward Bone Cathedral (Spine Whip)';
  }
  if (statKey === 'area' && ownedIds.has('meteor_core')) {
    return '★ Builds toward Starfall Cataclysm (Falling Star)';
  }
  if (statKey === 'lifesteal' && ownedIds.has('blood_leech')) {
    return '★ Builds toward Blood Harvest (Blood Chalice)';
  }
  return undefined;
}

export function generateUpgradeChoices(
  weapons: ActiveWeaponState[],
  stats: PlayerStats,
  level: number,
  banishedKeys?: Set<string>,
  characterId?: CharacterId
): UpgradeChoice[] {
  const candidates: UpgradeChoice[] = [];
  const isBanished = (k: string) => Boolean(banishedKeys && banishedKeys.has(k));

  // 1. Check evolutions FIRST (always high priority & super exciting!)
  for (const evo of EVOLUTION_LIST) {
    if (evo.check(weapons, stats)) {
      candidates.push({
        id: `evo_${evo.id}_${choiceUid++}`,
        title: evo.name,
        description: evo.description,
        category: 'evolution',
        rarity: 'legendary',
        weaponId: evo.baseWeapon,
        evolutionId: evo.id,
        statSummary: `Evolves ${WEAPONS[evo.baseWeapon].name}`,
        accentColor: evo.color,
        applyKey: `evo:${evo.id}`,
      });
    }
  }

  // 2. Existing weapons level-up
  const famCounts: Record<SynergyFamily, number> = {
    strike: 0,
    storm: 0,
    flame: 0,
    frost: 0,
    arcane: 0,
    shadow: 0,
    tech: 0,
  };
  for (const w of weapons) {
    for (const f of WEAPON_FAMILIES[w.id] ?? []) famCounts[f] += 1;
  }

  const upgradeable = weapons.filter((w) => !w.evolved && w.level < 6 && !isBanished(`weapon:${w.id}`));
  for (const w of upgradeable) {
    const def = WEAPONS[w.id];
    const rarity = rollRarity(stats.luck, level);
    const mult = RARITY_CONFIG[rarity].mult;
    const bonusDmg = Math.round(10 * mult);
    const bonusSpd = Math.round(5 * mult);
    const grantsProj = w.level % 2 === 1;
    const fam = WEAPON_FAMILIES[w.id]?.[0];
    const famDef = fam ? SYNERGY_DEFS[fam] : undefined;
    const curCount = fam ? famCounts[fam] : 0;
    candidates.push({
      id: `wup_${w.id}_${choiceUid++}`,
      title: def.name,
      description: grantsProj
        ? `${def.description} Gains +1 strike/orb and stronger impact.`
        : `Sharpen damage, area, and attack cadence.`,
      category: 'weapon',
      rarity,
      weaponId: w.id,
      levelAfter: w.level + 1,
      statSummary: `+${bonusDmg}% DMG · +${bonusSpd}% Haste${grantsProj ? ' · +1 Count' : ''}`,
      accentColor: def.color,
      applyKey: `wup:${w.id}:${mult}`,
      synergyHint: famDef
        ? curCount >= famDef.target
          ? `${famDef.label} Active (${famDef.bonus})`
          : `${famDef.label} Set ${curCount}/${famDef.target}`
        : undefined,
      synergyActive: Boolean(famDef && curCount >= famDef.target),
      evolutionHint: getWeaponEvolutionHint(w.id, weapons),
      isExclusive: Boolean(def.exclusiveTo?.length),
    });
  }

  // 3. New weapons (up to 6 carried weapons, filtered by character exclusivity)
  if (weapons.length < 6) {
    const owned = new Set(weapons.map((w) => w.id));
    const available = WEAPON_LIST.filter(
      (w) =>
        !owned.has(w.id) &&
        !isBanished(`weapon:${w.id}`) &&
        (!w.exclusiveTo || (characterId ? w.exclusiveTo.includes(characterId) : true))
    );
    for (const def of available) {
      const fams = WEAPON_FAMILIES[def.id] ?? [];
      const bestFam = fams.find((f) => famCounts[f] === 1) ?? fams[0];
      const famDef = bestFam ? SYNERGY_DEFS[bestFam] : undefined;
      const nextCount = bestFam ? famCounts[bestFam] + 1 : 1;
      const completesSet = Boolean(famDef && nextCount >= famDef.target && famCounts[bestFam] < famDef.target);
      candidates.push({
        id: `wnew_${def.id}_${choiceUid++}`,
        title: def.name,
        description: def.description,
        category: 'weapon',
        rarity: level <= 3 ? 'uncommon' : rollRarity(stats.luck, level),
        weaponId: def.id,
        isNewWeapon: true,
        levelAfter: 1,
        statSummary: `New weapon · ${def.tag}`,
        accentColor: def.color,
        applyKey: `wnew:${def.id}`,
        synergyHint: famDef
          ? completesSet
            ? `Unlocks ${famDef.label}! ${famDef.bonus}`
            : `${famDef.label} Set ${nextCount}/${famDef.target}`
          : undefined,
        synergyActive: completesSet,
        evolutionHint: getWeaponEvolutionHint(def.id, weapons),
        isExclusive: Boolean(def.exclusiveTo?.length),
      });
    }
  }

  // 4. Stat & Special Upgrades
  const statTemplates: Array<{
    key: string;
    title: string;
    description: string;
    category: UpgradeChoice['category'];
    accent: string;
    summary: (m: number) => string;
  }> = [
    {
      key: 'dmg',
      title: 'Titan Edge',
      description: 'Boost damage across every active weapon.',
      category: 'offensive',
      accent: '#f97316',
      summary: (m) => `+${Math.round(12 * m)}% Weapon Damage`,
    },
    {
      key: 'haste',
      title: 'Quickened Pulse',
      description: 'Reduce cooldowns so weapons fire faster.',
      category: 'offensive',
      accent: '#facc15',
      summary: (m) => `+${Math.round(10 * m)}% Attack Speed`,
    },
    {
      key: 'crit',
      title: 'Keen Sight',
      description: 'Land sharper crits. Past 100% Crit, hits roll Super Overcrits.',
      category: 'offensive',
      accent: '#fb7185',
      summary: (m) => `+${Math.round(7 * m)}% Crit · +${Math.round(14 * m)}% Crit DMG`,
    },
    {
      key: 'proj',
      title: 'Echo Array',
      description: 'Fire extra projectiles, orbs, and strikes (+6% cooldown trade-off).',
      category: 'special',
      accent: '#38bdf8',
      summary: () => `+1 Projectile · +6% Cooldown`,
    },
    {
      key: 'area',
      title: 'Amplified Reach',
      description: 'Widen explosions, cleaves, rings, and pools.',
      category: 'offensive',
      accent: '#a78bfa',
      summary: (m) => `+${Math.round(14 * m)}% Area & Range`,
    },
    {
      key: 'hp',
      title: 'Heartwood',
      description: 'Raise maximum health and immediately restore HP.',
      category: 'defensive',
      accent: '#4ade80',
      summary: (m) => `+${Math.round(24 * m)} Max HP & Heal`,
    },
    {
      key: 'armor',
      title: 'Basalt Ward',
      description: 'Harden defenses to shrug off enemy blows.',
      category: 'defensive',
      accent: '#94a3b8',
      summary: (m) => `+${Math.round(6 * m)}% Damage Reduction`,
    },
    {
      key: 'regen',
      title: 'Mending Aura',
      description: 'Continuously regenerate health over time.',
      category: 'defensive',
      accent: '#34d399',
      summary: (m) => `+${(1.2 * m).toFixed(1)} HP/s Regen`,
    },
    {
      key: 'shield',
      title: 'Aegis Pulse',
      description: 'Gain a regenerating barrier that absorbs hits.',
      category: 'defensive',
      accent: '#67e8f9',
      summary: (m) => `+${Math.round(25 * m)} Regenerating Shield`,
    },
    {
      key: 'speed',
      title: 'Hermes Stride',
      description: 'Sprint faster across slopes and shorten jump recovery.',
      category: 'utility',
      accent: '#2dd4bf',
      summary: (m) => `+${Math.round(10 * m)}% Speed · -${Math.round(8 * m)}% Jump CD`,
    },
    {
      key: 'magnet',
      title: 'Lodestone Aura',
      description: 'Massively expand your gem collection radius and stride pace.',
      category: 'utility',
      accent: '#38bdf8',
      summary: (m) => `+${Math.round(42 * m)}% Radius · +${Math.round(6 * m)}% Speed`,
    },
    {
      key: 'leap',
      title: 'Skybound Stride',
      description: 'Gain an extra mid-air jump, higher leaps, and heavier slam waves.',
      category: 'utility',
      accent: '#7dd3fc',
      summary: (m) => `+1 Air Jump · +${Math.round(12 * m)}% Leap Height`,
    },
    {
      key: 'xp',
      title: 'Scholar Sigil',
      description: 'Collect XP from further away and level up quicker.',
      category: 'utility',
      accent: '#60a5fa',
      summary: (m) => `+${Math.round(14 * m)}% XP · +${Math.round(24 * m)}% Pickup`,
    },
    {
      key: 'luck',
      title: 'Gilded Charm',
      description: 'More gold drops and better upgrade rarities.',
      category: 'utility',
      accent: '#fbbf24',
      summary: (m) => `+${Math.round(12 * m)}% Luck · +${Math.round(16 * m)}% Coins`,
    },
    {
      key: 'lifesteal',
      title: 'Sanguine Boon',
      description: 'Recover a fraction of damage dealt as health.',
      category: 'special',
      accent: '#ef4444',
      summary: (m) => `+${(0.6 * m).toFixed(1)}% Life Steal`,
    },
    {
      key: 'explode',
      title: 'Volatile Echo',
      description: 'Defeated enemies erupt, damaging nearby foes.',
      category: 'special',
      accent: '#fb923c',
      summary: (m) => `Explosive Kills (Rank +${m >= 1.6 ? 2 : 1})`,
    },
    {
      key: 'glass',
      title: 'Reckless Pact',
      description: 'Huge power spike at the cost of 15 max health.',
      category: 'special',
      accent: '#f43f5e',
      summary: () => `+30% DMG · -15 Max HP`,
    },
    {
      key: 'curse',
      title: 'Omen Bell',
      description: 'Stronger hordes arrive, but XP & coins surge.',
      category: 'utility',
      accent: '#e879f9',
      summary: () => `+28% XP & Coins · +15% Enemy HP`,
    },
  ];

  // Pick a balanced diverse pool excluding banished stat upgrades
  const shuffledStats = statTemplates
    .filter((t) => !isBanished(`stat:${t.key}`))
    .sort(() => Math.random() - 0.5);
  for (const t of shuffledStats.slice(0, 6)) {
    const rarity = t.key === 'proj' ? 'epic' : t.key === 'glass' ? 'rare' : rollRarity(stats.luck, level);
    const mult = RARITY_CONFIG[rarity].mult;
    candidates.push({
      id: `stat_${t.key}_${choiceUid++}`,
      title: t.title,
      description: t.description,
      category: t.category,
      rarity,
      statSummary: t.summary(mult),
      accentColor: t.accent,
      applyKey: `stat:${t.key}:${mult}`,
      evolutionHint: getStatEvolutionHint(t.key, weapons),
    });
  }

  // Always guarantee evolutions at slot 0 if ready
  const evos = candidates.filter((c) => c.category === 'evolution');
  const weaponsNew = candidates.filter((c) => c.isNewWeapon);
  const weaponsUp = candidates.filter((c) => c.category === 'weapon' && !c.isNewWeapon);
  const statsPool = candidates.filter((c) => c.category !== 'weapon' && c.category !== 'evolution');

  const pick = (arr: UpgradeChoice[]) => arr[Math.floor(Math.random() * arr.length)];
  const result: UpgradeChoice[] = [];
  const usedTitles = new Set<string>();

  const pushUnique = (item: UpgradeChoice | undefined) => {
    if (!item || usedTitles.has(item.title) || result.length >= 3) return;
    usedTitles.add(item.title);
    result.push(item);
  };

  if (evos.length > 0) pushUnique(evos[0]);
  if (weaponsNew.length > 0 && (level <= 4 || Math.random() < 0.65)) {
    pushUnique(pick(weaponsNew));
  }
  if (weaponsUp.length > 0 && Math.random() < 0.72) {
    pushUnique(pick(weaponsUp));
  }
  while (result.length < 3) {
    const pool = [...statsPool, ...weaponsUp, ...weaponsNew].filter((c) => !usedTitles.has(c.title));
    if (pool.length === 0) break;
    pushUnique(pick(pool));
  }

  return result;
}

export const MUTATORS: Record<MutatorId, MutatorDef> = {
  swarm_tide: {
    id: 'swarm_tide',
    name: 'Swarm Tide',
    description: '+45% faster enemy spawns, but +20% XP gained from kills.',
    coinBonus: 0.2,
    color: '#84cc16',
  },
  glass_cannon: {
    id: 'glass_cannon',
    name: 'Glass Protocol',
    description: '+35% weapon damage & +12% crit, but you take +35% more damage.',
    coinBonus: 0.25,
    color: '#f43f5e',
  },
  artifact_storm: {
    id: 'artifact_storm',
    name: 'Relic Storm',
    description: 'Field Artifacts spawn twice as often, enemies gain +20% HP.',
    coinBonus: 0.15,
    color: '#38bdf8',
  },
  blood_moon: {
    id: 'blood_moon',
    name: 'Blood Moon',
    description: 'Elites & bosses arrive 25% sooner with richer gold drops.',
    coinBonus: 0.3,
    color: '#ef4444',
  },
  overclock: {
    id: 'overclock',
    name: 'Overclocked',
    description: 'Enemies move 22% faster; you gain +18% move speed & attack speed.',
    coinBonus: 0.22,
    color: '#f59e0b',
  },
  greed_tax: {
    id: 'greed_tax',
    name: 'Gilded Hazard',
    description: 'Enemies deal +25% damage, but +30% Luck & +40% Coin multiplier.',
    coinBonus: 0.4,
    color: '#fbbf24',
  },
};

export const MUTATOR_LIST: MutatorDef[] = Object.values(MUTATORS);

export function getMutatorCoinBonus(ids?: MutatorId[]): number {
  if (!ids || ids.length === 0) return 0;
  let total = 0;
  const seen = new Set<MutatorId>();
  for (const id of ids) {
    if (seen.has(id) || !MUTATORS[id]) continue;
    seen.add(id);
    total += MUTATORS[id].coinBonus;
  }
  return total;
}

applyArsenal(WEAPONS, EVOLUTIONS, [CHARACTERS]);

for (const [id, text] of Object.entries(SIGNATURES)) {
  const hero = (CHARACTERS as Record<string, { passiveLabel: string }>)[id];
  if (hero) hero.passiveLabel = `${text} · ${hero.passiveLabel}`;
}
