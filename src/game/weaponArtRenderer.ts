import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CHARACTERS, MAPS } from './data';
import {
  buildBiomeArch,
  buildBiomeDetail,
  buildPlayerModel,
  buildRockCluster,
  buildTreeProp,
} from './models';
import { CharacterId, MapId } from './types';

const ART_CACHE = new Map<string, string>();
const W = 480;
const H = 264;

let studioRenderer: THREE.WebGLRenderer | null = null;
let studioEnvTex: THREE.Texture | null = null;
let disposeTimer: number | null = null;
let compCanvas: HTMLCanvasElement | null = null;

function ensureStudioRenderer(): { renderer: THREE.WebGLRenderer; env: THREE.Texture } | null {
  try {
    if (!studioRenderer) {
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      studioRenderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'default',
      });
      studioRenderer.setPixelRatio(1);
      studioRenderer.setSize(W, H, false);
      studioRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      studioRenderer.toneMappingExposure = 1.24;
      const pmrem = new THREE.PMREMGenerator(studioRenderer);
      studioEnvTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }
    if (disposeTimer !== null) {
      window.clearTimeout(disposeTimer);
    }
    disposeTimer = window.setTimeout(() => {
      disposeTimer = null;
      if (studioEnvTex) {
        studioEnvTex.dispose();
        studioEnvTex = null;
      }
      if (studioRenderer) {
        studioRenderer.dispose();
        studioRenderer.forceContextLoss?.();
        studioRenderer = null;
      }
    }, 2500);
    return { renderer: studioRenderer, env: studioEnvTex! };
  } catch {
    return null;
  }
}

function mat(
  color: number,
  rough = 0.35,
  metal = 0.55,
  emissive = 0x000000,
  emissiveIntensity = 0,
  transparent = false,
  opacity = 1
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: rough,
    metalness: metal,
    flatShading: true,
    emissive,
    emissiveIntensity,
    transparent,
    opacity,
    side: transparent ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function glow(color: number, intensity = 1.65): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.14,
    metalness: 0.08,
    flatShading: true,
  });
}

interface ArtTheme {
  bg1: string;
  bg2: string;
  rimHex: number;
  haloColor: string;
  sparks: string;
}

const DEFAULT_THEME: ArtTheme = {
  bg1: '#2a3342',
  bg2: '#090d14',
  rimHex: 0x38bdf8,
  haloColor: 'rgba(56,189,248,0.42)',
  sparks: '#7dd3fc',
};

function getTheme(key: string): ArtTheme {
  switch (key) {
    case 'thunder_hammer':
      return { bg1: '#593b0a', bg2: '#110b03', rimHex: 0xfbbf24, haloColor: 'rgba(251,191,36,0.52)', sparks: '#fde047' };
    case 'evo_thunderstorm':
      return { bg1: '#4c3807', bg2: '#0d1020', rimHex: 0x38bdf8, haloColor: 'rgba(250,204,21,0.55)', sparks: '#7dd3fc' };
    case 'arcane_orb':
      return { bg1: '#0e3c68', bg2: '#060c1a', rimHex: 0x38bdf8, haloColor: 'rgba(56,189,248,0.52)', sparks: '#bae6fd' };
    case 'void_scythe':
      return { bg1: '#3b1163', bg2: '#0b0414', rimHex: 0xc084fc, haloColor: 'rgba(192,132,252,0.5)', sparks: '#e9d5ff' };
    case 'evo_frozen_reaper':
      return { bg1: '#0f3f5f', bg2: '#08051a', rimHex: 0x67e8f9, haloColor: 'rgba(103,232,249,0.55)', sparks: '#e0f2fe' };
    case 'fire_wand':
      return { bg1: '#6e2108', bg2: '#160602', rimHex: 0xfb923c, haloColor: 'rgba(249,115,22,0.55)', sparks: '#fde047' };
    case 'evo_inferno_storm':
      return { bg1: '#7f1d1d', bg2: '#140504', rimHex: 0xfbbf24, haloColor: 'rgba(251,146,60,0.62)', sparks: '#fef08a' };
    case 'lightning_chain':
      return { bg1: '#153a5e', bg2: '#070b18', rimHex: 0x60a5fa, haloColor: 'rgba(96,165,250,0.54)', sparks: '#fef08a' };
    case 'toxic_flask':
      return { bg1: '#0e4726', bg2: '#04120a', rimHex: 0x4ade80, haloColor: 'rgba(74,222,128,0.52)', sparks: '#bbf7d0' };
    case 'evo_plague_vortex':
      return { bg1: '#1a4714', bg2: '#06110a', rimHex: 0xa3e635, haloColor: 'rgba(163,230,53,0.55)', sparks: '#d9f99d' };
    case 'boomerang_blades':
      return { bg1: '#57360e', bg2: '#130b04', rimHex: 0xf59e0b, haloColor: 'rgba(245,158,11,0.48)', sparks: '#fde68a' };
    case 'meteor_core':
      return { bg1: '#631d0c', bg2: '#140705', rimHex: 0xf97316, haloColor: 'rgba(239,68,68,0.54)', sparks: '#fdba74' };
    case 'shadow_daggers':
      return { bg1: '#311a4f', bg2: '#080510', rimHex: 0xe879f9, haloColor: 'rgba(217,70,239,0.46)', sparks: '#f5d0fe' };
    case 'frost_nova':
      return { bg1: '#0c435c', bg2: '#04101a', rimHex: 0x67e8f9, haloColor: 'rgba(103,232,249,0.54)', sparks: '#e0f2fe' };
    case 'spirit_turret':
      return { bg1: '#0d4440', bg2: '#051212', rimHex: 0x2dd4bf, haloColor: 'rgba(45,212,191,0.5)', sparks: '#99f6e4' };
    case 'gravity_well':
      return { bg1: '#2e165c', bg2: '#080314', rimHex: 0xa78bfa, haloColor: 'rgba(167,139,250,0.56)', sparks: '#ddd6fe' };
    case 'wind_blades':
      return { bg1: '#0b4540', bg2: '#041313', rimHex: 0x5eead4, haloColor: 'rgba(94,234,212,0.52)', sparks: '#ccfbf1' };
    case 'evo_tempest_gale':
      return { bg1: '#0d4a48', bg2: '#06151c', rimHex: 0x34d399, haloColor: 'rgba(52,211,153,0.58)', sparks: '#a7f3d0' };
    case 'arcane_laser':
      return { bg1: '#421663', bg2: '#0b0416', rimHex: 0xc084fc, haloColor: 'rgba(192,132,252,0.56)', sparks: '#f0abfc' };
    case 'evo_prism_beam':
      return { bg1: '#4a1752', bg2: '#0a081f', rimHex: 0x38bdf8, haloColor: 'rgba(244,114,182,0.55)', sparks: '#fde047' };
    case 'sun_lance':
      return { bg1: '#664308', bg2: '#140c02', rimHex: 0xfacc15, haloColor: 'rgba(250,204,21,0.58)', sparks: '#fef08a' };
    case 'seismic_ring':
      return { bg1: '#592e0a', bg2: '#140903', rimHex: 0xd97706, haloColor: 'rgba(217,119,6,0.55)', sparks: '#fdba74' };
    case 'starfall_rain':
      return { bg1: '#1e1b5c', bg2: '#060518', rimHex: 0x818cf8, haloColor: 'rgba(129,140,248,0.56)', sparks: '#e0e7ff' };
    case 'tesla_coil':
      return { bg1: '#0c3b5c', bg2: '#040e18', rimHex: 0x38bdf8, haloColor: 'rgba(56,189,248,0.58)', sparks: '#bae6fd' };
    case 'ice_spear':
      return { bg1: '#0c435f', bg2: '#04101a', rimHex: 0x67e8f9, haloColor: 'rgba(103,232,249,0.56)', sparks: '#e0f2fe' };
    case 'ember_nova':
      return { bg1: '#6e2308', bg2: '#170602', rimHex: 0xfb923c, haloColor: 'rgba(251,146,60,0.58)', sparks: '#fde047' };
    case 'stat_dmg':
    case 'stat_glass':
      return { bg1: '#5c1818', bg2: '#130506', rimHex: 0xf87171, haloColor: 'rgba(248,113,113,0.48)', sparks: '#fecaca' };
    case 'stat_haste':
    case 'stat_speed':
      return { bg1: '#0e3c4c', bg2: '#041016', rimHex: 0x38bdf8, haloColor: 'rgba(56,189,248,0.46)', sparks: '#bae6fd' };
    case 'stat_crit':
    case 'stat_luck':
      return { bg1: '#543c0c', bg2: '#140e04', rimHex: 0xfbbf24, haloColor: 'rgba(251,191,36,0.5)', sparks: '#fef08a' };
    case 'stat_hp':
    case 'stat_regen':
    case 'stat_lifesteal':
      return { bg1: '#52152a', bg2: '#12050a', rimHex: 0xf43f5e, haloColor: 'rgba(244,63,94,0.48)', sparks: '#fda4af' };
    case 'stat_armor':
    case 'stat_shield':
      return { bg1: '#153a52', bg2: '#050d14', rimHex: 0x67e8f9, haloColor: 'rgba(103,232,249,0.46)', sparks: '#cffafe' };
    case 'stat_xp':
    case 'stat_area':
    case 'stat_proj':
      return { bg1: '#23285c', bg2: '#070817', rimHex: 0x818cf8, haloColor: 'rgba(129,140,248,0.5)', sparks: '#c7d2fe' };
    case 'stat_explode':
      return { bg1: '#61250c', bg2: '#140704', rimHex: 0xfb923c, haloColor: 'rgba(251,146,60,0.52)', sparks: '#fde047' };
    case 'stat_curse':
      return { bg1: '#3b114c', bg2: '#0c0310', rimHex: 0xe879f9, haloColor: 'rgba(232,121,249,0.48)', sparks: '#f5d0fe' };
    case 'biome_forgotten_forest':
      return { bg1: '#4c9449', bg2: '#1b3d1e', rimHex: 0x6cc46d, haloColor: 'rgba(108,196,109,0.42)', sparks: '#d9f99d' };
    case 'biome_volcanic_wasteland':
      return { bg1: '#d9a45f', bg2: '#5c3b1e', rimHex: 0xe8a64e, haloColor: 'rgba(232,166,78,0.46)', sparks: '#fef08a' };
    case 'biome_frozen_abyss':
      return { bg1: '#3b526e', bg2: '#182433', rimHex: 0x8ec0e4, haloColor: 'rgba(142,192,228,0.46)', sparks: '#e0f2fe' };
    case 'biome_corrupted_void':
      return { bg1: '#3b526e', bg2: '#182433', rimHex: 0x8ec0e4, haloColor: 'rgba(142,192,228,0.46)', sparks: '#e0f2fe' };
    case 'mode_classic':
      return { bg1: '#593b0b', bg2: '#120b03', rimHex: 0xfbbf24, haloColor: 'rgba(251,191,36,0.52)', sparks: '#fde047' };
    case 'mode_endless':
      return { bg1: '#0e3f5c', bg2: '#040d18', rimHex: 0x38bdf8, haloColor: 'rgba(56,189,248,0.54)', sparks: '#bae6fd' };
    case 'mode_boss_rush':
      return { bg1: '#691420', bg2: '#140407', rimHex: 0xf43f5e, haloColor: 'rgba(244,63,94,0.54)', sparks: '#fda4af' };
    case 'mode_challenge':
      return { bg1: '#47155e', bg2: '#0e0414', rimHex: 0xe879f9, haloColor: 'rgba(232,121,249,0.52)', sparks: '#f5d0fe' };
    case 'mode_daily':
      return { bg1: '#0d4a44', bg2: '#051412', rimHex: 0x2dd4bf, haloColor: 'rgba(45,212,191,0.54)', sparks: '#fef08a' };
    default:
      if (key.startsWith('char_')) {
        const ch = CHARACTERS[key.slice(5) as CharacterId];
        if (ch) {
          return {
            bg1: `#${ch.cloakHex.toString(16).padStart(6, '0')}99`,
            bg2: '#090d14',
            rimHex: ch.accentHex,
            haloColor: `${ch.color}66`,
            sparks: ch.color,
          };
        }
      }
      return DEFAULT_THEME;
  }
}

function addFloatingSparks(group: THREE.Group, color: number, count: number, radius = 2.0): void {
  const geo = new THREE.OctahedronGeometry(0.11, 0);
  const m = glow(color, 1.8);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.37;
    const r = radius * (0.68 + ((i * 37) % 10) * 0.05);
    const s = new THREE.Mesh(geo, m);
    s.position.set(Math.cos(a) * r, Math.sin(a * 1.7) * 0.9, Math.sin(a) * 0.65);
    s.scale.setScalar(0.6 + (i % 3) * 0.38);
    group.add(s);
  }
}

function buildWeapon3D(key: string): { group: THREE.Group; camPos?: [number, number, number]; lookAt?: [number, number, number] } {
  const g = new THREE.Group();
  const steel = mat(0xdbeafe, 0.22, 0.85);
  const darkIron = mat(0x283140, 0.42, 0.72);
  const gold = mat(0xfbbf24, 0.22, 0.88, 0xd97706, 0.2);
  const wood = mat(0x6e4220, 0.82, 0.05);

  if (key.startsWith('char_')) {
    const id = key.slice(5) as CharacterId;
    const ch = CHARACTERS[id] || CHARACTERS.wanderer;
    const rig = buildPlayerModel(ch);
    rig.group.rotation.y = 0.46;
    rig.body.position.y = 0;
    // Slight hero pedestal
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.25, 0.2, 8),
      mat(0x1b2430, 0.55, 0.4, ch.accentHex, 0.14)
    );
    ped.position.y = -0.1;
    g.add(ped);
    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.08, 0.035, 6, 20),
      glow(ch.accentHex, 1.4)
    );
    pedRing.rotation.x = Math.PI * 0.5;
    pedRing.position.y = 0.02;
    g.add(pedRing);
    g.add(rig.group);
    return { group: g, camPos: [0.45, 2.55, 5.85], lookAt: [0.05, 1.38, 0] };
  }

  if (key.startsWith('biome_')) {
    const mapId = key.slice(6) as MapId;
    const mapDef = MAPS[mapId] || MAPS.forgotten_forest;
    // Mini circular floating diorama island
    const slabColor =
      mapId === 'forgotten_forest'
        ? 0x3b7d3c
        : mapId === 'volcanic_wasteland'
        ? 0x382522
        : mapId === 'corrupted_void'
        ? 0x26153f
        : 0x8dbdd9;
    const baseColor =
      mapId === 'forgotten_forest'
        ? 0x5c4631
        : mapId === 'volcanic_wasteland'
        ? 0x1c1412
        : mapId === 'corrupted_void'
        ? 0x140b24
        : 0x456982;
    const topSlab = new THREE.Mesh(
      new THREE.CylinderGeometry(3.85, 3.65, 0.45, 10),
      mat(slabColor, 0.88, 0.05)
    );
    topSlab.position.y = -0.22;
    g.add(topSlab);
    const underSlab = new THREE.Mesh(
      new THREE.ConeGeometry(3.6, 2.1, 9),
      mat(baseColor, 0.92, 0.08)
    );
    underSlab.rotation.x = Math.PI;
    underSlab.position.y = -1.48;
    g.add(underSlab);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(3.85, 0.06, 6, 24),
      glow(mapDef.accentHex, 1.45)
    );
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = -0.01;
    g.add(rim);

    // Biome signature arch in the back
    const arch = buildBiomeArch(mapId);
    arch.scale.setScalar(0.32);
    arch.position.set(0, 0, -1.75);
    g.add(arch);

    // Hero trees / volcanic spires / glaciers / void obelisks
    const t1 = buildTreeProp(mapId, 0.62, 0);
    t1.position.set(-1.95, 0, -0.55);
    t1.rotation.y = 0.5;
    g.add(t1);
    const t2 = buildTreeProp(mapId, 0.52, 1);
    t2.position.set(1.85, 0, -0.65);
    t2.rotation.y = -0.6;
    g.add(t2);
    const t3 = buildTreeProp(mapId, 0.44, 2);
    t3.position.set(-0.95, 0, -1.3);
    t3.rotation.y = 1.1;
    g.add(t3);

    // Rock clusters & glowing biome details in the foreground
    const r1 = buildRockCluster(mapId, 0.72);
    r1.position.set(1.35, 0, 1.15);
    r1.rotation.y = -0.45;
    g.add(r1);
    const r2 = buildRockCluster(mapId, 0.58);
    r2.position.set(-1.6, 0, 1.35);
    r2.rotation.y = 0.85;
    g.add(r2);

    const d1 = buildBiomeDetail(mapId, 0);
    d1.position.set(-0.35, 0, 1.55);
    d1.scale.setScalar(0.95);
    g.add(d1);
    const d2 = buildBiomeDetail(mapId, 1);
    d2.position.set(0.7, 0, 0.2);
    d2.scale.setScalar(0.85);
    g.add(d2);

    if (mapId === 'volcanic_wasteland') {
      const lavaPool = new THREE.Mesh(
        new THREE.CircleGeometry(1.15, 14),
        glow(0xff5a1f, 1.75)
      );
      lavaPool.rotation.x = -Math.PI * 0.5;
      lavaPool.position.set(-0.2, 0.03, 0.4);
      g.add(lavaPool);
    }

    addFloatingSparks(g, mapDef.accentHex, 8, 2.9);
    g.rotation.y = 0.22;
    return { group: g, camPos: [0, 3.85, 7.6], lookAt: [0, 1.05, -0.2] };
  }

  if (key.startsWith('mode_')) {
    if (key === 'mode_classic') {
      // Heroic gold-trimmed shield + crossed blade
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 0.72, 0.3, 6), mat(0x283548, 0.38, 0.75));
      shield.rotation.x = Math.PI * 0.5;
      g.add(shield);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.12, 5, 6), gold);
      rim.position.z = 0.14;
      g.add(rim);
      const swordL = new THREE.Mesh(new THREE.ConeGeometry(0.24, 2.8, 4), steel);
      swordL.scale.set(1, 1, 0.32);
      swordL.rotation.z = -0.68;
      swordL.position.z = -0.18;
      g.add(swordL);
      const swordR = swordL.clone();
      swordR.rotation.z = 0.68;
      g.add(swordR);
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glow(0xfbbf24, 1.9));
      crest.position.z = 0.3;
      g.add(crest);
      addFloatingSparks(g, 0xfde047, 10, 2.0);
    } else if (key === 'mode_endless') {
      // Twin interlocked infinity rings + cyan core
      const loopL = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.16, 8, 24), glow(0x38bdf8, 1.75));
      loopL.position.x = -0.78;
      loopL.rotation.y = 0.25;
      g.add(loopL);
      const loopR = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.16, 8, 24), glow(0x818cf8, 1.75));
      loopR.position.x = 0.78;
      loopR.rotation.y = -0.25;
      g.add(loopR);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), glow(0xe0f2fe, 2.1));
      g.add(star);
      addFloatingSparks(g, 0x7dd3fc, 12, 2.1);
    } else if (key === 'mode_boss_rush') {
      // Horned crimson boss crown
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.0, 0.56, 8), darkIron);
      band.position.y = -0.3;
      g.add(band);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.28, i === 0 ? 1.25 : 0.95, 5), gold);
        spike.position.set(Math.cos(a) * 0.95, 0.38, Math.sin(a) * 0.95);
        g.add(spike);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), glow(0xf43f5e, 2.0));
      gem.position.y = 0.25;
      g.add(gem);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.06, 5, 20), glow(0xf43f5e, 1.6));
      ring.rotation.x = Math.PI * 0.38;
      g.add(ring);
      g.rotation.set(0.32, -0.3, 0);
      addFloatingSparks(g, 0xfda4af, 10, 2.0);
    } else if (key === 'mode_challenge') {
      // Fractured glass-cannon prism + lightning ring
      const prism = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.05, 0),
        mat(0xe879f9, 0.14, 0.25, 0xd946ef, 0.8, true, 0.72)
      );
      prism.scale.set(0.95, 1.25, 0.95);
      g.add(prism);
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 0), glow(0xfde047, 2.0));
      g.add(core);
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.85, 0.12), glow(0xf0abfc, 1.85));
        blade.rotation.z = (i - 1) * 0.85;
        blade.position.z = -0.25;
        g.add(blade);
      }
      addFloatingSparks(g, 0xf5d0fe, 10, 2.1);
    } else {
      // Radiant Daily Sun / Compass Star
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 1), glow(0xfbbf24, 1.85));
      g.add(core);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const ray = new THREE.Mesh(
          new THREE.ConeGeometry(0.2, i % 2 === 0 ? 1.15 : 0.75, 4),
          glow(i % 2 === 0 ? 0x2dd4bf : 0xfde047, 1.85)
        );
        ray.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0);
        ray.rotation.z = a - Math.PI * 0.5;
        g.add(ray);
      }
      const orbit = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.055, 6, 24), glow(0x5eead4, 1.65));
      orbit.rotation.x = 0.52;
      g.add(orbit);
      addFloatingSparks(g, 0xfef08a, 10, 2.1);
    }
    return { group: g, camPos: [0, 0.25, 4.95], lookAt: [0, 0, 0] };
  }

  switch (key) {
    case 'thunder_hammer':
    case 'evo_thunderstorm': {
      const isEvo = key === 'evo_thunderstorm';
      g.rotation.set(0.18, -0.55, -0.62);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.9, 8), darkIron);
      handle.position.y = -0.3;
      g.add(handle);
      for (let i = 0; i < 4; i++) {
        const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 5, 8), gold);
        wrap.rotation.x = Math.PI * 0.5;
        wrap.position.y = -1.25 + i * 0.26;
        g.add(wrap);
      }
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), gold);
      pommel.position.y = -1.75;
      g.add(pommel);
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.96, 1.05), steel);
      head.position.y = 0.95;
      g.add(head);
      const bevelL = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.18, 6), gold);
      bevelL.rotation.z = Math.PI * 0.5;
      bevelL.position.set(-0.96, 0.95, 0);
      g.add(bevelL);
      const bevelR = bevelL.clone();
      bevelR.position.x = 0.96;
      g.add(bevelR);
      const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), glow(isEvo ? 0x38bdf8 : 0xfde047, 1.8));
      rune.position.set(0, 0.95, 0.45);
      g.add(rune);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.05, 6, 20), glow(isEvo ? 0x38bdf8 : 0xfbbf24, 1.7));
      ring.position.y = 0.95;
      ring.rotation.x = Math.PI * 0.42;
      g.add(ring);
      if (isEvo) {
        const r2 = ring.clone();
        r2.rotation.y = Math.PI * 0.5;
        r2.scale.setScalar(1.25);
        g.add(r2);
      }
      addFloatingSparks(g, isEvo ? 0x7dd3fc : 0xfde047, isEvo ? 12 : 8, 1.9);
      break;
    }

    case 'arcane_orb': {
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.86, 1), glow(0x38bdf8, 1.55));
      g.add(core);
      const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), glow(0xe0f2fe, 2.0));
      g.add(inner);
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(1.25 + i * 0.25, 0.055, 6, 24), i === 1 ? gold : glow(0x7dd3fc, 1.5));
        r.rotation.set(0.6 + i * 0.85, i * 0.9, 0.3);
        g.add(r);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const sat = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), glow(0x60a5fa, 1.8));
        sat.position.set(Math.cos(a) * 1.55, Math.sin(a * 2) * 0.35, Math.sin(a) * 1.1);
        g.add(sat);
      }
      addFloatingSparks(g, 0xbae6fd, 10, 2.1);
      break;
    }

    case 'void_scythe':
    case 'evo_frozen_reaper': {
      const isEvo = key === 'evo_frozen_reaper';
      g.rotation.set(0.1, 0.35, 0.4);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 3.2, 8), darkIron);
      shaft.position.set(0.3, -0.15, 0);
      g.add(shaft);
      const bladeColor = isEvo ? 0x67e8f9 : 0xc084fc;
      const blade = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.14, 5, 16, Math.PI * 0.95),
        mat(bladeColor, 0.18, 0.78, bladeColor, 0.8)
      );
      blade.position.set(-0.42, 0.92, 0);
      blade.rotation.z = 0.25;
      blade.scale.set(1.2, 0.85, 0.38);
      g.add(blade);
      const edge = new THREE.Mesh(
        new THREE.TorusGeometry(1.24, 0.045, 4, 16, Math.PI * 0.92),
        glow(isEvo ? 0xe0f2fe : 0xf0abfc, 1.9)
      );
      edge.position.copy(blade.position);
      edge.rotation.copy(blade.rotation);
      edge.scale.copy(blade.scale);
      g.add(edge);
      const collar = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), gold);
      collar.position.set(0.3, 1.28, 0);
      g.add(collar);
      addFloatingSparks(g, isEvo ? 0xa5f3fc : 0xd8b4fe, 10, 2.0);
      break;
    }

    case 'fire_wand':
    case 'evo_inferno_storm': {
      const isEvo = key === 'evo_inferno_storm';
      g.rotation.set(0.12, -0.45, -0.58);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 2.9, 7), wood);
      shaft.position.y = -0.35;
      g.add(shaft);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 5, 8), gold);
      band.position.y = 0.55;
      band.rotation.x = Math.PI * 0.5;
      g.add(band);
      const cage = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 5, 8), gold);
      cage.position.y = 1.05;
      g.add(cage);
      const ember = new THREE.Mesh(new THREE.OctahedronGeometry(isEvo ? 0.65 : 0.48, 0), glow(0xfbbf24, 2.0));
      ember.position.y = 1.05;
      g.add(ember);
      for (let i = 0; i < (isEvo ? 8 : 5); i++) {
        const a = (i / (isEvo ? 8 : 5)) * Math.PI * 2;
        const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 5), glow(i % 2 === 0 ? 0xf97316 : 0xef4444, 1.7));
        tongue.position.set(Math.cos(a) * 0.52, 1.2 + (i % 2) * 0.2, Math.sin(a) * 0.42);
        tongue.rotation.z = -Math.cos(a) * 0.55;
        g.add(tongue);
      }
      addFloatingSparks(g, 0xfde047, isEvo ? 14 : 9, 2.0);
      break;
    }

    case 'lightning_chain': {
      const boltMat = glow(0x7dd3fc, 2.0);
      const pts: Array<[number, number, number, number, number]> = [
        [-1.3, 1.15, 0, -0.5, -0.2],
        [-0.35, 0.35, 0.15, 0.95, 0.3],
        [0.45, -0.35, -0.1, -0.8, -0.2],
        [1.2, -1.05, 0, 0.65, 0.1],
      ];
      pts.forEach(([x, y, z, rz, ry], idx) => {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15 - idx * 0.08, 0.2), idx % 2 === 0 ? boltMat : glow(0xfef08a, 1.9));
        seg.position.set(x * 0.85, y * 0.85, z);
        seg.rotation.set(0.1, ry, rz);
        g.add(seg);
      });
      const orb1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glow(0x38bdf8, 1.7));
      orb1.position.set(-1.35, 0.8, 0);
      g.add(orb1);
      const orb2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), glow(0xfde047, 1.7));
      orb2.position.set(1.3, -0.75, 0);
      g.add(orb2);
      addFloatingSparks(g, 0xfef08a, 10, 2.0);
      break;
    }

    case 'toxic_flask':
    case 'evo_plague_vortex': {
      const isEvo = key === 'evo_plague_vortex';
      g.rotation.set(0.1, -0.35, -0.18);
      const bulb = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.02, 1),
        mat(0xdcfce7, 0.12, 0.15, 0x22c55e, 0.12, true, 0.42)
      );
      bulb.position.y = -0.28;
      g.add(bulb);
      const liquid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 0.85, 0.92, 8),
        glow(isEvo ? 0xa3e635 : 0x4ade80, 1.55)
      );
      liquid.position.y = -0.5;
      g.add(liquid);
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.4, 0.72, 8),
        mat(0xdcfce7, 0.15, 0.1, 0x22c55e, 0.1, true, 0.52)
      );
      neck.position.y = 0.72;
      g.add(neck);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 6, 12), steel);
      lip.rotation.x = Math.PI * 0.5;
      lip.position.y = 1.08;
      g.add(lip);
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.36, 7), wood);
      cork.position.y = 1.24;
      g.add(cork);
      if (isEvo) {
        const vortex = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.1, 6, 20), glow(0xa3e635, 1.7));
        vortex.rotation.x = Math.PI * 0.38;
        vortex.position.y = -0.2;
        g.add(vortex);
      }
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.16 + (i % 2) * 0.08, 8, 8), glow(0x86efac, 1.7));
        b.position.set(Math.sin(i * 1.4) * 0.95, 0.85 + i * 0.18, Math.cos(i * 1.2) * 0.45);
        g.add(b);
      }
      break;
    }

    case 'boomerang_blades': {
      for (let k = 0; k < 2; k++) {
        const arc = new THREE.Group();
        arc.position.set(k === 0 ? -0.35 : 0.35, k === 0 ? 0.18 : -0.2, k === 0 ? 0.2 : -0.2);
        arc.rotation.set(0.35 + k * 0.25, k * 0.6, k === 0 ? -0.35 : 2.3);
        const blade = new THREE.Mesh(
          new THREE.TorusGeometry(1.1, 0.15, 5, 14, Math.PI * 1.15),
          k === 0 ? gold : steel
        );
        arc.add(blade);
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(1.22, 0.04, 4, 14, Math.PI * 1.05),
          glow(0xfde047, 1.7)
        );
        arc.add(rim);
        g.add(arc);
      }
      addFloatingSparks(g, 0xfbbf24, 9, 1.9);
      break;
    }

    case 'meteor_core': {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), mat(0x3a241f, 0.92, 0.1, 0x9a3412, 0.3));
      g.add(rock);
      const lava = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 0), glow(0xf97316, 1.8));
      lava.rotation.set(0.5, 0.7, 0.2);
      g.add(lava);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const flare = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 5), glow(i % 2 === 0 ? 0xfbbf24 : 0xef4444, 1.7));
        flare.position.set(Math.cos(a) * 0.95, Math.sin(a) * 0.95, -0.35);
        flare.rotation.z = a - Math.PI * 0.5;
        g.add(flare);
      }
      const trail = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 6), glow(0xf97316, 1.35));
      trail.position.set(-1.1, 0.9, -0.8);
      trail.rotation.z = 0.88;
      trail.material.transparent = true;
      trail.material.opacity = 0.45;
      g.add(trail);
      addFloatingSparks(g, 0xfde047, 10, 2.2);
      break;
    }

    case 'shadow_daggers': {
      for (let i = 0; i < 3; i++) {
        const d = new THREE.Group();
        d.position.set((i - 1) * 0.92, (i === 1 ? 0.28 : -0.18), i === 1 ? 0.35 : -0.2);
        d.rotation.set(0.18, (i - 1) * 0.3, (i - 1) * -0.42 - 0.15);
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.65, 4), steel);
        blade.scale.set(1, 1, 0.32);
        blade.position.y = 0.55;
        d.add(blade);
        const edge = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.5, 4), glow(0xe879f9, 1.7));
        edge.position.set(0, 0.5, 0.05);
        d.add(edge);
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.16), darkIron);
        guard.position.y = -0.28;
        d.add(guard);
        const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.6, 6), darkIron);
        hilt.position.y = -0.62;
        d.add(hilt);
        g.add(d);
      }
      addFloatingSparks(g, 0xe879f9, 9, 2.0);
      break;
    }

    case 'frost_nova': {
      const center = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), glow(0xe0f2fe, 1.8));
      g.add(center);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const arm = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.65, 4), glow(i % 2 === 0 ? 0x67e8f9 : 0x38bdf8, 1.5));
        arm.position.set(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0);
        arm.rotation.z = a - Math.PI * 0.5;
        g.add(arm);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.06, 5, 12), glow(0xa5f3fc, 1.4));
      ring.rotation.x = 0.45;
      g.add(ring);
      addFloatingSparks(g, 0xe0f2fe, 12, 2.1);
      break;
    }

    case 'spirit_turret': {
      g.rotation.set(0.18, -0.58, 0);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 0.42, 6), darkIron);
      base.position.y = -0.95;
      g.add(base);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 1.15, 6), steel);
      pillar.position.y = -0.25;
      g.add(pillar);
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 1.0), steel);
      body.position.y = 0.48;
      g.add(body);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 1.35, 8), darkIron);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.48, 0.85);
      g.add(barrel);
      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 8), glow(0x2dd4bf, 1.9));
      muzzle.rotation.x = Math.PI * 0.5;
      muzzle.position.set(0, 0.48, 1.5);
      g.add(muzzle);
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), glow(0x5eead4, 1.8));
      crystal.position.y = 1.18;
      g.add(crystal);
      addFloatingSparks(g, 0x99f6e4, 8, 1.9);
      break;
    }

    case 'gravity_well': {
      const hole = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 2), mat(0x05020d, 0.1, 0.9));
      g.add(hole);
      const eventHorizon = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 6, 28), glow(0xc084fc, 2.0));
      eventHorizon.rotation.x = Math.PI * 0.36;
      g.add(eventHorizon);
      const disk = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.12, 5, 28), glow(0x7c3aed, 1.5));
      disk.rotation.x = Math.PI * 0.36;
      disk.rotation.y = 0.15;
      g.add(disk);
      const disk2 = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.045, 5, 24), glow(0x38bdf8, 1.6));
      disk2.rotation.x = -Math.PI * 0.3;
      g.add(disk2);
      addFloatingSparks(g, 0xd8b4fe, 12, 2.15);
      break;
    }

    case 'wind_blades':
    case 'evo_tempest_gale': {
      const isEvo = key === 'evo_tempest_gale';
      const count = isEvo ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const w = new THREE.Mesh(
          new THREE.TorusGeometry(1.0 + i * 0.24, 0.12 - i * 0.015, 4, 16, Math.PI * 1.15),
          glow(i % 2 === 0 ? 0x5eead4 : isEvo ? 0x34d399 : 0xe0f2fe, 1.75)
        );
        w.rotation.set(0.55 + i * 0.35, -0.4 + i * 0.55, i * 0.8);
        w.scale.set(1.2, 0.78, 1);
        g.add(w);
      }
      const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glow(0xecfeff, 1.9));
      g.add(eye);
      addFloatingSparks(g, 0x99f6e4, 12, 2.1);
      break;
    }

    case 'arcane_laser':
    case 'evo_prism_beam': {
      const isEvo = key === 'evo_prism_beam';
      g.rotation.set(0.15, -0.4, 0.25);
      const emitter = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), mat(0x2d1b4e, 0.25, 0.72, 0xc084fc, 0.4));
      emitter.position.set(-1.1, 0, 0);
      g.add(emitter);
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.08, 5, 8), gold);
      frame.position.set(-1.1, 0, 0);
      frame.rotation.y = Math.PI * 0.5;
      g.add(frame);
      if (isEvo) {
        const colors = [0xf472b6, 0x38bdf8, 0xfde047];
        colors.forEach((c, idx) => {
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 3.2, 6), glow(c, 1.95));
          beam.rotation.z = Math.PI * 0.5 + (idx - 1) * 0.16;
          beam.position.set(0.55, (idx - 1) * 0.3, 0);
          g.add(beam);
        });
      } else {
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 3.2, 8), glow(0xc084fc, 2.0));
        beam.rotation.z = Math.PI * 0.5;
        beam.position.set(0.55, 0, 0);
        g.add(beam);
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.25, 8), glow(0xffffff, 2.2));
        core.rotation.z = Math.PI * 0.5;
        core.position.set(0.55, 0, 0);
        g.add(core);
      }
      addFloatingSparks(g, isEvo ? 0xfde047 : 0xf0abfc, 11, 2.1);
      break;
    }

    case 'sun_lance': {
      g.rotation.set(0.18, -0.35, -0.62);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), gold);
      shaft.position.y = -0.3;
      g.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.35, 4), glow(0xfef08a, 1.95));
      tip.scale.set(1, 1, 0.42);
      tip.position.y = 1.65;
      g.add(tip);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 6, 20), glow(0xfacc15, 1.85));
      halo.position.y = 0.95;
      halo.rotation.x = Math.PI * 0.5;
      g.add(halo);
      const collar = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glow(0xf97316, 1.8));
      collar.position.y = 0.95;
      g.add(collar);
      addFloatingSparks(g, 0xfef08a, 12, 2.1);
      break;
    }

    case 'seismic_ring': {
      g.rotation.set(0.55, 0.35, 0);
      const core = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.65, 0),
        mat(0x44403c, 0.72, 0.32, 0xd97706, 0.35)
      );
      core.position.y = 0.2;
      g.add(core);
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.95 + i * 0.42, 0.075 - i * 0.012, 5, 18),
          glow(i === 0 ? 0xfbbf24 : i === 1 ? 0xd97706 : 0xb45309, 1.7 - i * 0.25)
        );
        ring.rotation.x = Math.PI * 0.5;
        ring.position.y = -0.25 + i * 0.08;
        g.add(ring);
      }
      addFloatingSparks(g, 0xfdba74, 10, 2.1);
      break;
    }

    case 'starfall_rain': {
      const positions: Array<[number, number, number, number]> = [
        [-0.95, 0.65, 0.2, 0.42],
        [0.05, 0.1, 0.3, 0.58],
        [1.0, 0.85, -0.2, 0.36],
        [-0.35, -0.7, -0.1, 0.32],
      ];
      positions.forEach(([px, py, pz, s], idx) => {
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(s, 0),
          glow(idx % 2 === 0 ? 0x818cf8 : 0xe0e7ff, 1.9)
        );
        star.position.set(px, py, pz);
        g.add(star);
        const trail = new THREE.Mesh(
          new THREE.ConeGeometry(s * 0.62, 1.45, 5),
          mat(0x6366f1, 0.2, 0.1, 0x818cf8, 0.9, true, 0.6)
        );
        trail.position.set(px - 0.3, py + 0.62, pz);
        trail.rotation.z = 0.45;
        g.add(trail);
      });
      addFloatingSparks(g, 0xc7d2fe, 12, 2.15);
      break;
    }

    case 'tesla_coil': {
      g.rotation.set(0.18, -0.35, 0);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.78, 0.45, 6), darkIron);
      base.position.y = -0.95;
      g.add(base);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 1.85, 6), steel);
      pillar.position.y = 0.1;
      g.add(pillar);
      for (let i = 0; i < 3; i++) {
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.42 + i * 0.08, 0.065, 6, 16),
          glow(0x38bdf8, 1.85)
        );
        coil.rotation.x = Math.PI * 0.5;
        coil.position.y = -0.35 + i * 0.42;
        g.add(coil);
      }
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), glow(0xbae6fd, 2.1));
      cap.position.y = 1.18;
      g.add(cap);
      addFloatingSparks(g, 0x7dd3fc, 12, 2.1);
      break;
    }

    case 'ice_spear': {
      g.rotation.set(0.16, -0.38, -0.6);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 2.95, 5), mat(0x0ea5e9, 0.18, 0.55));
      shaft.position.y = -0.35;
      g.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.65, 5), glow(0x67e8f9, 1.9));
      tip.position.y = 1.55;
      g.add(tip);
      const guard = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), glow(0xe0f2fe, 1.85));
      guard.scale.set(1.8, 0.5, 0.65);
      guard.position.y = 0.68;
      g.add(guard);
      addFloatingSparks(g, 0xe0f2fe, 12, 2.1);
      break;
    }

    case 'ember_nova': {
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), glow(0xfde047, 2.0));
      g.add(core);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.05, 5, 20), glow(0xf97316, 1.7));
      ring.rotation.x = 0.95;
      g.add(ring);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const ember = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.24, 0),
          glow(i % 2 === 0 ? 0xfb923c : 0xfacc15, 1.95)
        );
        ember.position.set(Math.cos(a) * 1.25, Math.sin(a) * 0.55, Math.sin(a) * 0.95);
        g.add(ember);
      }
      addFloatingSparks(g, 0xfdba74, 12, 2.15);
      break;
    }

    default: {
      // Polished 3D stat/special emblem relics
      const theme = getTheme(key);
      const gemColor = theme.rimHex;
      if (key === 'stat_dmg' || key === 'stat_glass') {
        g.rotation.set(0.18, -0.3, -0.45);
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.38, 2.3, 4), steel);
        blade.scale.set(1, 1, 0.36);
        blade.position.y = 0.65;
        g.add(blade);
        const core = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.7, 0.22), glow(gemColor, 1.8));
        core.position.y = 0.45;
        g.add(core);
        const guard = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 0.26), gold);
        guard.position.y = -0.5;
        g.add(guard);
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.85, 6), darkIron);
        grip.position.y = -0.95;
        g.add(grip);
      } else if (key === 'stat_armor' || key === 'stat_shield') {
        const shield = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.62, 0.28, 6), steel);
        shield.rotation.x = Math.PI * 0.5;
        g.add(shield);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.1, 5, 6), gold);
        rim.position.z = 0.12;
        g.add(rim);
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), glow(gemColor, 1.8));
        core.position.z = 0.26;
        g.add(core);
      } else if (key === 'stat_hp' || key === 'stat_regen' || key === 'stat_lifesteal') {
        const s1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 1), glow(gemColor, 1.55));
        s1.position.set(-0.42, 0.25, 0);
        g.add(s1);
        const s2 = s1.clone();
        s2.position.set(0.42, 0.25, 0);
        g.add(s2);
        const bot = new THREE.Mesh(new THREE.ConeGeometry(0.98, 1.35, 6), glow(gemColor, 1.5));
        bot.rotation.z = Math.PI;
        bot.position.y = -0.45;
        g.add(bot);
      } else if (key === 'stat_speed' || key === 'stat_haste') {
        for (let i = 0; i < 3; i++) {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(1.5 - i * 0.28, 0.26, 0.16), glow(gemColor, 1.65));
          wing.position.set(i * 0.12, 0.45 - i * 0.45, 0);
          wing.rotation.z = 0.28;
          g.add(wing);
        }
      } else {
        const relic = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glow(gemColor, 1.65));
        g.add(relic);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.06, 6, 18), gold);
        halo.rotation.set(0.6, 0.4, 0);
        g.add(halo);
      }
      addFloatingSparks(g, gemColor, 8, 1.9);
      break;
    }
  }

  return { group: g };
}

function renderBiomeCardArt(mapId: MapId): string | null {
  if (!compCanvas) {
    compCanvas = document.createElement('canvas');
    compCanvas.width = W;
    compCanvas.height = H;
  }
  const ctx = compCanvas.getContext('2d');
  if (!ctx) return null;

  const isForest = mapId === 'forgotten_forest';
  const isVolc = mapId === 'volcanic_wasteland';
  const isVoid = mapId === 'corrupted_void';

  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  if (isForest) {
    sky.addColorStop(0, '#133a2c');
    sky.addColorStop(0.55, '#2b6f50');
    sky.addColorStop(1, '#79c27a');
  } else if (isVolc) {
    sky.addColorStop(0, '#1c0909');
    sky.addColorStop(0.55, '#7c2212');
    sky.addColorStop(1, '#f97316');
  } else if (isVoid) {
    sky.addColorStop(0, '#0d041d');
    sky.addColorStop(0.55, '#3b156e');
    sky.addColorStop(1, '#9333ea');
  } else {
    sky.addColorStop(0, '#0a2038');
    sky.addColorStop(0.55, '#1d5d86');
    sky.addColorStop(1, '#93d8f5');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Radiant celestial glow (sun / magma moon / aurora orb / void rift)
  const sunX = isVolc ? W * 0.62 : isVoid ? W * 0.5 : W * 0.72;
  const sunY = isVoid ? H * 0.36 : H * 0.32;
  const glowGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 125);
  glowGrad.addColorStop(0, isForest ? 'rgba(254,240,138,0.85)' : isVolc ? 'rgba(253,186,116,0.85)' : isVoid ? 'rgba(216,180,254,0.9)' : 'rgba(224,242,254,0.9)');
  glowGrad.addColorStop(0.4, isForest ? 'rgba(134,239,172,0.28)' : isVolc ? 'rgba(249,115,22,0.38)' : isVoid ? 'rgba(192,132,252,0.35)' : 'rgba(56,189,248,0.32)');
  glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, W, H);

  if (isVoid) {
    // Glowing rift ring
    ctx.strokeStyle = 'rgba(232,121,249,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(sunX, sunY, 54, 19, -0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(34,211,238,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sunX, sunY, 72, 26, 0.16, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = isForest ? '#fef9c3' : isVolc ? '#fed7aa' : '#e0f2fe';
    ctx.beginPath();
    ctx.arc(sunX, sunY, isVolc ? 26 : 22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far mountain ridge
  const drawRidge = (yBase: number, peaks: number[], color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    const step = W / (peaks.length - 1);
    peaks.forEach((p, i) => ctx.lineTo(i * step, yBase - p));
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  };
  drawRidge(H * 0.72, [28, 62, 34, 82, 48, 92, 40, 68, 30], isForest ? '#1e4d3a' : isVolc ? '#2d1312' : isVoid ? '#1d0d36' : '#1f4e70');
  drawRidge(H * 0.8, [40, 22, 54, 30, 44, 24, 58, 28, 38], isForest ? '#265c3f' : isVolc ? '#3c1814' : isVoid ? '#2a124a' : '#317296');

  // Ground foreground plane
  const ground = ctx.createLinearGradient(0, H * 0.68, 0, H);
  if (isForest) {
    ground.addColorStop(0, '#3a8440');
    ground.addColorStop(1, '#1e4727');
  } else if (isVolc) {
    ground.addColorStop(0, '#442620');
    ground.addColorStop(1, '#1a0d0a');
  } else if (isVoid) {
    ground.addColorStop(0, '#341957');
    ground.addColorStop(1, '#120721');
  } else {
    ground.addColorStop(0, '#9bd0e8');
    ground.addColorStop(1, '#3b7396');
  }
  ctx.fillStyle = ground;
  ctx.fillRect(0, H * 0.7, W, H * 0.3);

  // Center landmark arch
  const archX = W * 0.5;
  const archY = H * 0.72;
  ctx.fillStyle = isForest ? '#5e6b5c' : isVolc ? '#261a18' : isVoid ? '#23133b' : '#7aa7c2';
  ctx.fillRect(archX - 38, archY - 66, 14, 72);
  ctx.fillRect(archX + 24, archY - 66, 14, 72);
  ctx.fillRect(archX - 46, archY - 76, 92, 16);
  ctx.fillStyle = isForest ? '#4ade80' : isVolc ? '#ff5a1f' : isVoid ? '#c084fc' : '#67e8f9';
  ctx.beginPath();
  ctx.moveTo(archX, archY - 94);
  ctx.lineTo(archX + 10, archY - 82);
  ctx.lineTo(archX, archY - 70);
  ctx.lineTo(archX - 10, archY - 82);
  ctx.closePath();
  ctx.fill();

  // Lava river / icy cracks / glowing path
  if (isVolc) {
    ctx.fillStyle = '#ff6b1a';
    ctx.beginPath();
    ctx.moveTo(archX - 16, archY + 6);
    ctx.quadraticCurveTo(archX + 35, H * 0.85, archX - 55, H);
    ctx.lineTo(archX + 15, H);
    ctx.quadraticCurveTo(archX + 75, H * 0.85, archX + 16, archY + 6);
    ctx.closePath();
    ctx.fill();
  }

  // Stylized low-poly trees / spires / glaciers / obelisks
  const drawProp = (x: number, y: number, scale: number) => {
    if (isForest) {
      ctx.fillStyle = '#5c3b20';
      ctx.fillRect(x - 6 * scale, y - 34 * scale, 12 * scale, 36 * scale);
      ctx.fillStyle = '#2d8a42';
      ctx.beginPath();
      ctx.moveTo(x, y - 106 * scale);
      ctx.lineTo(x + 34 * scale, y - 42 * scale);
      ctx.lineTo(x - 34 * scale, y - 42 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#48b858';
      ctx.beginPath();
      ctx.moveTo(x, y - 122 * scale);
      ctx.lineTo(x + 26 * scale, y - 66 * scale);
      ctx.lineTo(x - 26 * scale, y - 66 * scale);
      ctx.closePath();
      ctx.fill();
    } else if (isVolc) {
      ctx.fillStyle = '#241816';
      ctx.beginPath();
      ctx.moveTo(x, y - 108 * scale);
      ctx.lineTo(x + 26 * scale, y + 2);
      ctx.lineTo(x - 28 * scale, y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(x + 4 * scale, y - 82 * scale);
      ctx.lineTo(x + 12 * scale, y - 22 * scale);
      ctx.lineTo(x - 2 * scale, y - 22 * scale);
      ctx.closePath();
      ctx.fill();
    } else if (isVoid) {
      ctx.fillStyle = '#1d0d36';
      ctx.beginPath();
      ctx.moveTo(x, y - 110 * scale);
      ctx.lineTo(x + 18 * scale, y - 68 * scale);
      ctx.lineTo(x + 14 * scale, y + 2);
      ctx.lineTo(x - 14 * scale, y + 2);
      ctx.lineTo(x - 18 * scale, y - 68 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.moveTo(x, y - 78 * scale);
      ctx.lineTo(x + 7 * scale, y - 62 * scale);
      ctx.lineTo(x, y - 46 * scale);
      ctx.lineTo(x - 7 * scale, y - 62 * scale);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#4f8db5';
      ctx.beginPath();
      ctx.moveTo(x, y - 112 * scale);
      ctx.lineTo(x + 30 * scale, y + 2);
      ctx.lineTo(x - 30 * scale, y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(x, y - 112 * scale);
      ctx.lineTo(x + 18 * scale, y - 52 * scale);
      ctx.lineTo(x - 2 * scale, y - 46 * scale);
      ctx.closePath();
      ctx.fill();
    }
  };

  drawProp(68, H * 0.85, 1.02);
  drawProp(136, H * 0.78, 0.72);
  drawProp(408, H * 0.84, 1.05);
  drawProp(346, H * 0.77, 0.68);

  // Foreground rocks & glowing mushrooms / crystals
  const drawRock = (x: number, y: number, r: number) => {
    ctx.fillStyle = isForest ? '#5c665b' : isVolc ? '#2a1d1b' : isVoid ? '#291742' : '#7cb0cc';
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x - r * 0.5, y - r * 0.72);
    ctx.lineTo(x + r * 0.4, y - r * 0.62);
    ctx.lineTo(x + r, y);
    ctx.closePath();
    ctx.fill();
  };
  drawRock(118, H * 0.94, 24);
  drawRock(362, H * 0.93, 28);

  // Glowing details / sparkles
  const sparkColor = isForest ? '#fef08a' : isVolc ? '#fde047' : isVoid ? '#f0abfc' : '#e0f2fe';
  ctx.fillStyle = sparkColor;
  for (let i = 0; i < 16; i++) {
    const sx = ((i * 73 + 29) % (W - 40)) + 20;
    const sy = ((i * 53 + 17) % (H * 0.75)) + 16;
    ctx.globalAlpha = 0.4 + (i % 3) * 0.2;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.5 + (i % 3) * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Soft edge vignette
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.28, W * 0.5, H * 0.5, W * 0.64);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  return compCanvas.toDataURL('image/png');
}

export function render3DArtwork(key: string): string | null {
  const cached = ART_CACHE.get(key);
  if (cached) return cached;

  // Render biome preview cards via crisp zero-glitch Canvas 2D stylized landscape renderer
  if (key.startsWith('biome_')) {
    const mapId = key.slice(6) as MapId;
    const url = renderBiomeCardArt(MAPS[mapId] ? mapId : 'forgotten_forest');
    if (url) ART_CACHE.set(key, url);
    return url;
  }

  const ctxObj = ensureStudioRenderer();
  if (!ctxObj) return null;

  const { renderer, env } = ctxObj;
  const theme = getTheme(key);

  const scene = new THREE.Scene();
  scene.environment = env;

  const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 40);
  const { group, camPos, lookAt } = buildWeapon3D(key);
  scene.add(group);

  const [cx, cy, cz] = camPos || [0, 0.2, 5.1];
  const [lx, ly, lz] = lookAt || [0, 0, 0];
  camera.position.set(cx, cy, cz);
  camera.lookAt(lx, ly, lz);

  const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x0f172a, 1.15);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff7e6, 2.5);
  keyLight.position.set(4, 6, 5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(theme.rimHex, 2.2);
  rimLight.position.set(-4, 2, -3);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.1);
  fillLight.position.set(3, -2, 3);
  scene.add(fillLight);

  renderer.clear();
  renderer.render(scene, camera);

  // Composite atmospheric radial backdrop + glow halo + crisp 3D render + sparkles
  if (!compCanvas) {
    compCanvas = document.createElement('canvas');
    compCanvas.width = W;
    compCanvas.height = H;
  }
  const ctx = compCanvas.getContext('2d');
  if (!ctx) return null;

  const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.48, 12, W * 0.5, H * 0.5, W * 0.65);
  bgGrad.addColorStop(0, theme.bg1);
  bgGrad.addColorStop(1, theme.bg2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Volumetric center bloom halo
  const halo = ctx.createRadialGradient(W * 0.5, H * 0.5, 4, W * 0.5, H * 0.5, W * 0.34);
  halo.addColorStop(0, theme.haloColor);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  // Subtle floor horizon sheen for characters
  if (key.startsWith('char_')) {
    const floor = ctx.createRadialGradient(W * 0.5, H * 0.86, 6, W * 0.5, H * 0.86, W * 0.36);
    floor.addColorStop(0, theme.haloColor);
    floor.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = floor;
    ctx.fillRect(0, H * 0.65, W, H * 0.35);
  }

  // Draw the rendered 3D model cleanly on top
  ctx.drawImage(renderer.domElement, 0, 0, W, H);

  // Subtle edge vignette for crisp card contrast
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.28, W * 0.5, H * 0.5, W * 0.62);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  const dataUrl = compCanvas.toDataURL('image/png');
  ART_CACHE.set(key, dataUrl);

  // Free per-render geometries and materials so GPU stays spotless
  scene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.geometry.dispose();
      if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
      else m.material.dispose();
    }
  });

  return dataUrl;
}
