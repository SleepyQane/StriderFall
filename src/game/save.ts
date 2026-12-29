import { CHARACTERS, getModeUnlockStatus, MAPS } from './data';
import { CharacterId, GameModeId, MapId, SaveData } from './types';

const ALL_MODES: GameModeId[] = ['classic', 'endless', 'boss_rush', 'challenge', 'daily'];

const SAVE_KEY = 'striderfall_save_v1';
const SAVE_VERSION = 1;

export function createDefaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    coins: 0,
    shards: 0,
    unlockedCharacters: ['wanderer', 'berserker', 'arcanist', 'engineer'],
    unlockedMaps: ['forgotten_forest', 'volcanic_wasteland', 'frozen_abyss', 'corrupted_void'],
    unlockedModes: ['classic', 'daily'],
    permUpgrades: {},
    achievements: [],
    discoveredEnemies: [],
    discoveredBosses: [],
    discoveredWeapons: ['sun_lance', 'thunder_hammer', 'arcane_orb', 'spirit_turret'],
    discoveredEvolutions: [],
    selectedCharacter: 'wanderer',
    selectedMap: 'forgotten_forest',
    selectedMode: 'classic',
    selectedDifficulty: 'normal',
    selectedRunLength: 'standard',
    selectedMutators: [],
    dailyCompletedDate: null,
    tutorialCompleted: false,
    settings: {
      musicVolume: 0.55,
      sfxVolume: 0.8,
      screenShake: 0.75,
      graphicsQuality: 'medium',
      mobileControls: 'auto',
      cameraAngleOffset: 0,
      showDamageNumbers: true,
    },
    stats: {
      totalPlaytime: 0,
      totalKills: 0,
      bestTime: 0,
      bestLevel: 1,
      bossesDefeated: 0,
      totalRuns: 0,
      highestDamage: 0,
      evolutionsCount: 0,
      noHitBoss: 0,
      wonClassic: 0,
      chestsOpened: 0,
      shrinesUsed: 0,
      weaponKills: {},
      enemyKills: {},
      bossKills: {},
      favoriteWeapon: 'Solar Spear',
    },
  };
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object') return createDefaultSave();
    const base = createDefaultSave();
    const mergedStats = {
      ...base.stats,
      ...(parsed.stats ?? {}),
      weaponKills: {
        ...(parsed.stats?.weaponKills ?? {}),
      },
      enemyKills: {
        ...(parsed.stats?.enemyKills ?? {}),
      },
      bossKills: {
        ...(parsed.stats?.bossKills ?? {}),
      },
    };
    const unlockedModes = ALL_MODES.filter(
      (modeId) => getModeUnlockStatus(modeId, mergedStats).unlocked
    );
    const rawMode = parsed.selectedMode;
    const selectedMode: GameModeId =
      rawMode && unlockedModes.includes(rawMode) ? rawMode : 'classic';
    const unlockedMaps: MapId[] =
      Array.isArray(parsed.unlockedMaps) && parsed.unlockedMaps.length > 0
        ? Array.from(new Set([
            ...base.unlockedMaps,
            ...parsed.unlockedMaps.filter((id): id is MapId => Boolean(MAPS[id as MapId])),
          ]))
        : base.unlockedMaps;
    const rawMap = parsed.selectedMap as MapId | undefined;
    const selectedMap: MapId =
      rawMap && MAPS[rawMap] && unlockedMaps.includes(rawMap) ? rawMap : 'forgotten_forest';

    const rawChar = parsed.selectedCharacter as CharacterId | undefined;
    const selectedCharacter: CharacterId =
      rawChar && CHARACTERS[rawChar] ? rawChar : 'wanderer';

    return {
      ...base,
      ...parsed,
      // Convert the old permanent-progression balance once at a conservative 10:1 rate.
      coins: 0,
      shards: Math.max(0, Math.floor(Number(parsed.shards ?? ((parsed as Partial<SaveData> & { coins?: number }).coins ?? 0) / 10))),
      version: SAVE_VERSION,
      selectedCharacter,
      selectedMap,
      selectedMode,
      settings: {
        ...base.settings,
        ...(parsed.settings ?? {}),
      },
      stats: mergedStats,
      permUpgrades: { ...(parsed.permUpgrades ?? {}) },
      unlockedCharacters:
        Array.isArray(parsed.unlockedCharacters) && parsed.unlockedCharacters.length > 0
          ? Array.from(
              new Set([
                ...base.unlockedCharacters,
                ...parsed.unlockedCharacters.filter((id): id is CharacterId => Boolean(CHARACTERS[id as CharacterId])),
              ])
            )
          : base.unlockedCharacters,
      unlockedMaps,
      unlockedModes,
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      discoveredEnemies: Array.isArray(parsed.discoveredEnemies) ? parsed.discoveredEnemies : [],
      discoveredBosses: Array.isArray(parsed.discoveredBosses) ? parsed.discoveredBosses : [],
      discoveredWeapons: Array.isArray(parsed.discoveredWeapons)
        ? Array.from(new Set([...base.discoveredWeapons, ...parsed.discoveredWeapons]))
        : base.discoveredWeapons,
      discoveredEvolutions: Array.isArray(parsed.discoveredEvolutions)
        ? parsed.discoveredEvolutions
        : [],
      selectedMutators: Array.isArray(parsed.selectedMutators) ? parsed.selectedMutators : [],
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(data: SaveData): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota or private browsing mode: fail silently without crashing gameplay.
  }
}

export function resetSave(): SaveData {
  const fresh = createDefaultSave();
  persistSave(fresh);
  return fresh;
}
