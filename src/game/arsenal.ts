// The full arsenal. Internal ids are reused slots; everything the player sees and feels is defined here.
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { getTerrainHeightAt } from './types';

export const SHAPES: Record<string, string> = {
  axe: 'M30 8h5v48h-5zM35 10c16 0 22 12 18 26-5-8-10-9-18-8zM30 14l-14 6 14 8z',
  ring: 'M32 8a24 24 0 1 0 .1 0zm0 10a14 14 0 1 1-.1 0zM32 26l6 6-6 6-6-6z',
  scythe: 'M38 10h5L27 58h-5zM42 10C26 4 10 12 6 30c10-11 22-13 33-9z',
  whip: 'M10 52l8-8 4 4-8 8zM22 42l7-7 4 4-7 7zM33 31l6-6 4 4-6 6zM43 21l5-5 4 4-5 5zM52 12l4-6 2 8z',
  chalice: 'M16 10h32c0 16-7 22-13 24v14h10v7H19v-7h10V34c-6-2-13-8-13-24z',
  doll: 'M32 6a10 10 0 1 1-.1 0zM20 28h24l8 8-6 5-4-4v9l6 14h-9l-7-12-7 12h-9l6-14v-9l-4 4-6-5zM44 8l12-4-9 10z',
  cross: 'M26 6h12v16h18v12H38v24H26V34H8V22h18z',
  skull: 'M32 6c28 0 28 34 14 38v12H18V44C4 40 4 6 32 6zM20 24a6 7 0 1 0 .1 0zm24 0a6 7 0 1 0 .1 0zM32 36l-4 8h8z',
  bolt: 'M38 4L12 36h15l-5 24 30-36H36z',
  flask: 'M24 6h16v6h-3v12l15 26c2 4-1 8-6 8H18c-5 0-8-4-6-8l15-26V12h-3z',
  cleaver: 'M8 10h40v28H8zM40 16a3 3 0 1 0 .1 0zM48 30l10 24-7 3-10-23z',
  meteor: 'M42 22a17 17 0 1 1-.1 0zM6 8l26 14-8 8zM20 4l20 14-8 3zM4 24l20 8-4 8z',
  dagger: 'M32 4l8 34H24zM18 38h28v6H18zM28 44h8v12l-4 6-4-6z',
  bell: 'M32 6c14 0 18 14 18 30l6 10H8l6-10c0-16 4-30 18-30zM32 50a6 6 0 1 0 .1 0z',
  crow: 'M6 20c14-4 22 4 26 10 4-12 14-20 28-18-10 6-10 14-16 24-4 8-10 12-16 12L14 58l8-14C12 40 10 30 6 20z',
  eye: 'M4 32C18 8 46 8 60 32 46 56 18 56 4 32zM32 20a12 12 0 1 0 .1 0zm0 5c3 4 3 10 0 14-3-4-3-10 0-14z',
  fan: 'M32 56L4 26C18 6 46 6 60 26zM32 50L18 20l5-2zM32 50l14-30-5-2z',
  lantern: 'M24 6h16v8H24zM18 16h28l4 32H14zM16 50h32v8H16zM32 24c10 10 6 20 0 20s-10-10 0-20z',
  spear: 'M50 4l10 0 0 10-14 12-8-8zM38 22l4 4L12 60l-8-4z',
  tomb: 'M16 56V24c0-24 32-24 32 0v32zM29 20h6v8h8v6h-8v14h-6V34h-8v-6h8zM8 56h48v6H8z',
  nail: 'M10 8h16v5H10zM16 13h4v30l-2 8-2-8zM38 16h16v5H38zM44 21h4v30l-2 8-2-8z',
  cage: 'M10 10h44v6H10zM10 48h44v6H10zM14 16h4v32h-4zM30 16h4v32h-4zM46 16h4v32h-4z',
  fang: 'M16 6h32c0 26-6 42-16 54C36 40 30 24 16 6z',
  heart: 'M32 56C6 38 6 12 20 10c7-1 11 4 12 9 1-5 5-10 12-9 14 2 14 28-12 46z',
  boot: 'M18 6h18v30l18 8c6 3 6 12 0 14H16V40l2-6z',
  shield: 'M32 4l24 8v18c0 16-12 26-24 30C20 56 8 46 8 30V12z',
  clock: 'M16 6h32v6c0 10-8 14-12 20 4 6 12 10 12 20v6H16v-6c0-10 8-14 12-20-4-6-12-10-12-20z',
  magnet: 'M10 8h14v24c0 12 16 12 16 0V8h14v26c0 30-44 30-44 0z',
  gem: 'M18 8h28l14 18-28 32L4 26z',
  star: 'M32 4l8 19 21 2-16 14 5 21-18-11-18 11 5-21L3 25l21-2z',
  flame: 'M34 4c2 16 20 18 18 36-1 13-10 20-20 20S12 52 12 40c0-10 6-16 12-22 0 10 4 12 8 14 4-10 4-18 2-28z',
};

export type Pattern = 'cone' | 'beam' | 'spokes' | 'nova' | 'chain' | 'sky' | 'bomb' | 'drain';
// id: [name, description, pattern, shape, damage, cooldown, range, color]
export const ARSENAL: Record<string, [string, string, Pattern, string, number, number, number, string]> = {
  thunder_hammer: ['Executioner Axe', 'A huge cleave. Finishes foes under 20% health.', 'cone', 'axe', 46, 1.5, 5.5, '#e5484d'],
  arcane_orb: ['Black Halo', 'A ring of void erupts around you.', 'nova', 'ring', 22, 1.4, 5.5, '#8b5cf6'],
  void_scythe: ["Reaper's Scythe", 'Sweeps a wide arc and drinks life.', 'cone', 'scythe', 30, 1.3, 6, '#22d3ee'],
  bone_lash: ['Spine Whip', 'Lashes a long line of vertebrae.', 'beam', 'whip', 26, 1.2, 10, '#e7e0cf'],
  blood_leech: ['Blood Chalice', 'Drains the closest foes to heal you.', 'drain', 'chalice', 18, 1.6, 10, '#dc2626'],
  hex_burst: ['Voodoo Doll', 'Curses the toughest foe until it bursts.', 'bomb', 'doll', 38, 2.2, 18, '#d946ef'],
  reaping_cross: ['Grave Cross', 'Holy iron cuts four ways.', 'spokes', 'cross', 22, 1.5, 8, '#cbd5e1'],
  fire_wand: ['Hellfire Skull', 'Hurls a skull that explodes.', 'bomb', 'skull', 28, 1.1, 18, '#fb923c'],
  lightning_chain: ['Storm Rod', 'Lightning jumps between foes.', 'chain', 'bolt', 20, 1.2, 14, '#fde047'],
  toxic_flask: ['Plague Censer', 'Gas bursts in a choking cloud.', 'bomb', 'flask', 24, 1.6, 14, '#84cc16'],
  boomerang_blades: ['Butcher Cleavers', 'Cleavers fly out in opposite lines.', 'spokes', 'cleaver', 24, 1.3, 9, '#94a3b8'],
  meteor_core: ['Falling Star', 'Meteors crush random foes.', 'sky', 'meteor', 40, 2.4, 18, '#f97316'],
  shadow_daggers: ['Ritual Daggers', 'Fast stabs that jump between prey.', 'chain', 'dagger', 14, 0.6, 10, '#a78bfa'],
  frost_nova: ['Winter Bell', 'Tolls a freezing shockwave.', 'nova', 'bell', 18, 2.6, 7, '#7dd3fc'],
  spirit_turret: ['Crow Familiar', 'Crows dive on random foes.', 'sky', 'crow', 17, 0.9, 16, '#64748b'],
  gravity_well: ['Abyss Eye', 'Drags foes into a crushing point.', 'bomb', 'eye', 30, 2.8, 16, '#c026d3'],
  wind_blades: ['Banshee Fan', 'A scream that shoves everything back.', 'cone', 'fan', 17, 0.9, 7, '#99f6e4'],
  arcane_laser: ['Soul Lantern', 'A beam of trapped spirits.', 'beam', 'lantern', 32, 1.8, 18, '#5eead4'],
  sun_lance: ['Impaler Spear', 'Skewers a narrow, very long line.', 'beam', 'spear', 36, 1.9, 16, '#fbbf24'],
  seismic_ring: ['Tombstone Slam', 'The ground breaks around you.', 'nova', 'tomb', 34, 2.5, 8, '#a8a29e'],
  starfall_rain: ['Nail Storm', 'Coffin nails rain from above.', 'sky', 'nail', 15, 0.8, 15, '#d4d4d8'],
  tesla_coil: ['Electric Cage', 'Shocks ripple between nearby foes.', 'chain', 'cage', 24, 1.8, 9, '#38bdf8'],
  ice_spear: ['Frozen Fang', 'A freezing lance through the line.', 'beam', 'fang', 24, 1.4, 13, '#bae6fd'],
  ember_nova: ['Funeral Pyre', 'A wave of ash and flame.', 'nova', 'flame', 27, 2.0, 6.5, '#ef4444'],
};

// Damage per second on one target. Styles that hit more enemies get less.
const BUDGET: Record<Pattern, number> = { cone: 20, beam: 19, spokes: 17, nova: 14, chain: 15, sky: 17, bomb: 17, drain: 13 };

export function applyArsenal(weapons: any, evolutions: any, others: any[] = []): void {
  const renames: Array<[string, string]> = Object.entries(ARSENAL)
    .filter(([id]) => weapons[id])
    .map(([id, entry]) => [weapons[id].name, entry[0]] as [string, string])
    .sort((a, b) => b[0].length - a[0].length);
  const rewrite = (o: any) => {
    for (const k of Object.keys(o ?? {})) {
      if (typeof o[k] === 'string' && /label|description|passive|title/i.test(k)) {
        for (const [from, to] of renames) o[k] = o[k].split(from).join(to);
      } else if (o[k] && typeof o[k] === 'object') rewrite(o[k]);
    }
  };
  rewrite(evolutions);
  others.forEach(rewrite);
  for (const [id, [name, description, pattern, , , cd, range, color]] of Object.entries(ARSENAL)) {
    if (!weapons[id]) continue;
    Object.assign(weapons[id], { name, description, color, accentHex: parseInt(color.slice(1), 16), baseDamage: Math.round(BUDGET[pattern] * cd), baseCooldown: cd, baseRange: range, baseCount: 1, baseArea: 1, tag: pattern.toUpperCase() });
  }
  for (const ev of Object.values<any>(evolutions)) {
    const base = ARSENAL[ev.weaponId ?? ev.baseWeapon ?? ev.weapon];
    if (!base) continue;
    Object.assign(ev, { name: 'Cursed ' + base[0], description: base[1] + ' Stronger, with an extra hit.' });
    ARSENAL[ev.id] = base;
  }
}

// The in-game weapon is the icon outline, extruded into 3D and pooled for zero GC / zero per-effect rAF
const geos = new Map<string, THREE.BufferGeometry>();
let fallbackGeo: THREE.BufferGeometry | null = null;
function weaponGeo(shape: string): THREE.BufferGeometry {
  let geo = geos.get(shape);
  if (!geo) {
    const d = SHAPES[shape];
    if (d) {
      const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`);
      const shapes = data.paths[0] ? data.paths[0].toShapes() : [];
      if (shapes.length > 0) {
        geo = new THREE.ExtrudeGeometry(shapes, { depth: 2.5, bevelEnabled: false });
        geo.center();
        geo.scale(1 / 30, -1 / 30, 1 / 30);
        geos.set(shape, geo);
      }
    }
    if (!geo) {
      if (!fallbackGeo) fallbackGeo = new THREE.BoxGeometry(0.8, 0.8, 0.25);
      geo = fallbackGeo;
    }
  }
  return geo;
}

interface PooledEffect {
  mesh: THREE.Mesh;
  mats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];
  owner: any;
  elapsed: number;
  duration: number;
  pose: (m: THREE.Mesh, t: number) => void;
  active: boolean;
}

const MAX_ARSENAL_EFFECTS = 48;
const activeEffects: PooledEffect[] = [];
const freeEffects: PooledEffect[] = [];

function createEffectEntry(shape: string): PooledEffect {
  const mats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial] = [
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    new THREE.MeshBasicMaterial({ color: 0x444444, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
  ];
  const mesh = new THREE.Mesh(weaponGeo(shape), mats);
  mesh.userData.shared = true;
  mesh.userData.isArsenalEffect = true;
  mesh.frustumCulled = false;
  return { mesh, mats, owner: null, elapsed: 0, duration: 0.3, pose: () => {}, active: false };
}

function detachEffect(entry: PooledEffect): void {
  entry.active = false;
  entry.owner = null;
  entry.mesh.visible = false;
  entry.mesh.parent?.remove(entry.mesh);
}

function animate(g: any, shape: string, color: number, size: number, ms: number, pose: (m: THREE.Mesh, t: number) => void): void {
  if (!g || g.disposed) return;
  const host: THREE.Object3D | undefined = g.vfxGroup ?? g.scene;
  if (!host) return;
  let entry: PooledEffect;
  if (activeEffects.length >= MAX_ARSENAL_EFFECTS) {
    // Reuse the oldest active effect cleanly to keep frame time capped
    entry = activeEffects.shift()!;
    detachEffect(entry);
  } else {
    entry = freeEffects.pop() ?? createEffectEntry(shape);
  }
  entry.owner = g;
  entry.mesh.geometry = weaponGeo(shape);
  entry.mesh.scale.setScalar(size);
  entry.mesh.visible = true;
  entry.mats[0].color.setHex(color);
  entry.mats[1].color.setHex(color).multiplyScalar(0.3);
  entry.mats[0].opacity = 0.92;
  entry.mats[1].opacity = 0.92;
  entry.elapsed = 0;
  entry.duration = Math.max(0.05, ms / 1000);
  entry.pose = pose;
  entry.active = true;
  try {
    entry.pose(entry.mesh, 0);
  } catch {
    detachEffect(entry);
    freeEffects.push(entry);
    return;
  }
  if (!Number.isFinite(entry.mesh.position.x) || !Number.isFinite(entry.mesh.position.y) || !Number.isFinite(entry.mesh.position.z)) {
    detachEffect(entry);
    freeEffects.push(entry);
    return;
  }
  if (entry.mesh.parent !== host) host.add(entry.mesh);
  activeEffects.push(entry);
}

/** Steps all active arsenal weapon effects from the main game loop so they pause with the game. */
export function updateArsenalEffects(dt: number, owner?: any): void {
  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  for (let i = activeEffects.length - 1; i >= 0; i--) {
    const e = activeEffects[i];
    if (owner && e.owner && e.owner !== owner) continue;
    if (!e.owner || e.owner.disposed || !e.mesh.parent || !Number.isFinite(e.elapsed) || !Number.isFinite(e.duration) || e.duration <= 0) {
      detachEffect(e);
      activeEffects.splice(i, 1);
      freeEffects.push(e);
      continue;
    }
    e.elapsed += safeDt;
    const t = Math.min(1, e.elapsed / e.duration);
    let expired = t >= 1;
    try {
      e.pose(e.mesh, t);
    } catch {
      expired = true;
    }
    if (!Number.isFinite(e.mesh.position.x) || !Number.isFinite(e.mesh.position.y) || !Number.isFinite(e.mesh.position.z)) {
      expired = true;
    }
    const alpha = Math.max(0, 1 - t) * 0.92;
    e.mats[0].opacity = alpha;
    e.mats[1].opacity = alpha;
    if (expired) {
      detachEffect(e);
      activeEffects.splice(i, 1);
      freeEffects.push(e);
    }
  }
}

function sweepContainer(container: THREE.Object3D | undefined): void {
  if (!container) return;
  for (let i = container.children.length - 1; i >= 0; i--) {
    const child = container.children[i];
    if (child.userData?.isArsenalEffect) {
      child.visible = false;
      container.remove(child);
    }
  }
}

/** Clears active pooled effects on stage change or restart. */
export function clearArsenalEffects(owner?: any): void {
  for (let i = activeEffects.length - 1; i >= 0; i--) {
    const e = activeEffects[i];
    if (owner && e.owner && e.owner !== owner) continue;
    detachEffect(e);
    activeEffects.splice(i, 1);
    freeEffects.push(e);
  }
  if (owner) {
    sweepContainer(owner.vfxGroup);
    sweepContainer(owner.scene);
  }
}

/** Disposes cached arsenal geometries and pooled materials when the engine shuts down. */
export function disposeArsenalEffects(owner?: any): void {
  clearArsenalEffects(owner);
  if (owner && activeEffects.length > 0) return;
  for (const e of freeEffects) {
    detachEffect(e);
    e.mats[0].dispose();
    e.mats[1].dispose();
  }
  freeEffects.length = 0;
  for (const geo of geos.values()) geo.dispose();
  geos.clear();
  fallbackGeo?.dispose();
  fallbackGeo = null;
}

const ground = (g: any, x: number, z: number) => {
  const h = getTerrainHeightAt(x, z, g.currentMapId);
  return Number.isFinite(h) ? h : 0;
};

// Spinning throw from one point to another
function throwAt(g: any, shape: string, color: number, x1: number, z1: number, x2: number, z2: number): void {
  animate(g, shape, color, 0.7, 300, (m, t) => {
    const x = x1 + (x2 - x1) * t;
    const z = z1 + (z2 - z1) * t;
    m.position.set(x, ground(g, x, z) + 1.1 + Math.sin(t * Math.PI), z);
    m.rotation.set(-Math.PI / 2, 0, t * 12);
  });
}

export function fireArsenal(g: any, w: any, dmg: number, count: number, area: number, range: number): boolean {
  const def = ARSENAL[w.id];
  if (!def) return false;
  const pattern = def[2];
  const color = parseInt(def[7].slice(1), 16);
  const px: number = g.playerX;
  const pz: number = g.playerZ;
  const hits = count + (w.evolved ? 1 : 0) + (w.evolved === 'phantom_barrage' ? 2 : 0);
  const dist = (o: any) => Math.hypot(o.x - px, o.z - pz);
  const near: any[] = g.enemies.filter((o: any) => o.hp > 0 && dist(o) < range).sort((a: any, b: any) => dist(a) - dist(b));
  if (!near.length) return true;
  g.triggerAttackAnim(0.25);
  const hit = (o: any, mult = 1, kb = 3, sx = px, sz = pz) => {
    if (!o || o.hp <= 0) return;
    if (w.id === 'frost_nova' || w.id === 'ice_spear' || w.evolved === 'frozen_reaper') o.freezeTimer = Math.max(o.freezeTimer, w.evolved === 'frozen_reaper' ? 1.45 : 0.8);
    if (w.id === 'thunder_hammer' && !o.bossId && o.hp < o.maxHp * 0.2) mult = 20;
    g.damageEnemy(o, (dmg / (1 + 0.08 * Math.max(0, g.activeWeapons.length - 1))) * mult * (w.evolved ? 1.35 : 1), w.id, kb, sx, sz);
  };
  const blast = (x: number, z: number, r: number, pull = false) => {
    g.spawnSlashRing(x, z, color, 0.3, r, 1.2, 0.35);
    g.spawnBurst(x, 1, z, color, 10, 7);
    for (const o of [...g.enemies]) {
      if (!o || o.hp <= 0) continue;
      if (Math.hypot(o.x - x, o.z - z) > r + o.radius) continue;
      if (pull && !o.bossId) {
        const pullStrength = w.evolved === 'abyssal_singularity' ? 0.88 : 0.6;
        o.x += (x - o.x) * pullStrength;
        o.z += (z - o.z) * pullStrength;
      }
      hit(o, 1, pull ? 0 : 4, x, z);
    }
  };
  const aim = Math.atan2(near[0].z - pz, near[0].x - px);

  if (pattern === 'nova') {
    // Giant weapon rises over the hero and rocks, like a tolling bell
    animate(g, def[3], color, 1.6, 450, (m, k) => {
      m.position.set(g.playerX, ground(g, g.playerX, g.playerZ) + 2.8 + k, g.playerZ);
      m.rotation.set(0, 0, Math.sin(k * Math.PI * 3) * 0.6);
    });
    blast(px, pz, range * area);
  } else if (pattern === 'bomb') {
    const targets = w.id === 'hex_burst' ? [...near].sort((a, b) => b.hp - a.hp) : near;
    for (const t of targets.slice(0, hits)) {
      throwAt(g, def[3], color, px, pz, t.x, t.z);
      const radiusMult = w.evolved === 'inferno_storm' ? 1.28 : w.evolved === 'plague_vortex' ? 1.18 : w.evolved === 'abyssal_singularity' ? 1.35 : 1;
      blast(t.x, t.z, 3.2 * area * radiusMult, w.id === 'gravity_well' || w.evolved === 'plague_vortex' || w.evolved === 'abyssal_singularity');
    }
  } else if (pattern === 'sky') {
    const skyStrikes = hits + 1 + (w.evolved === 'starfall_cataclysm' ? 3 : 0);
    for (let i = 0; i < skyStrikes; i++) {
      const t = near[Math.floor(Math.random() * near.length)];
      if (!t) continue;
      const tx = t.x;
      const tz = t.z;
      animate(g, def[3], color, w.id === 'meteor_core' ? 1.2 : 0.75, 300, (m, k) => {
        m.position.set(tx, ground(g, tx, tz) + 0.8 + 8 * (1 - Math.min(1, k * 1.6)), tz);
        m.rotation.set(0, k * 6, Math.PI);
      });
      blast(tx, tz, (w.id === 'meteor_core' ? 3 : 1.4) * area * (w.evolved === 'starfall_cataclysm' ? 1.45 : 1));
    }
  } else if (pattern === 'chain') {
    let x = px;
    let z = pz;
    const chainTargets = 2 + hits + (w.evolved === 'thunderstorm' || w.evolved === 'phantom_barrage' ? 3 : 0);
    for (const t of near.slice(0, chainTargets)) {
      throwAt(g, def[3], color, x, z, t.x, t.z);
      x = t.x;
      z = t.z;
      hit(t);
    }
  } else if (pattern === 'drain') {
    for (const t of near.slice(0, 1 + hits)) {
      throwAt(g, def[3], color, t.x, t.z, px, pz);
      hit(t, 1, 0);
    }
    const drained = Math.min(1 + hits, near.length);
    const heal = 1 + Math.floor(w.level / 2) + (w.evolved === 'blood_harvest' ? drained * 2 : 0);
    g.stats.hp = Math.min(g.stats.maxHp, g.stats.hp + heal);
  } else {
    // cone, beam and spokes are all directional sweeps
    const arms = pattern === 'spokes' ? (w.id === 'reaping_cross' ? (w.evolved === 'grave_tempest' ? 8 : 4) : 2) : hits;
    const gap = pattern === 'spokes' ? (Math.PI * 2) / arms : 0.5;
    const done = new Set<any>();
    for (let i = 0; i < arms; i++) {
      const a = aim + (pattern === 'spokes' ? i : i - (arms - 1) / 2) * gap;
      if (pattern === 'cone') {
        // Swing: the weapon travels across the whole arc
        animate(g, def[3], color, 1.5, 300, (m, k) => {
          const at = a - 0.95 + 1.9 * k;
          const r = Math.min(range * 0.6, 4);
          const x = g.playerX + Math.cos(at) * r;
          const z = g.playerZ + Math.sin(at) * r;
          m.position.set(x, ground(g, x, z) + 1.2, z);
          m.rotation.set(-Math.PI / 2, 0, -at - Math.PI / 2);
        });
      } else if (pattern === 'spokes') {
        throwAt(g, def[3], color, px, pz, px + Math.cos(a) * range, pz + Math.sin(a) * range);
      } else {
        // Thrust: the weapon shoots straight out, point first (sleek upright orientation so it never sits flat like a slab)
        animate(g, def[3], color, 0.82, 230, (m, k) => {
          const x = px + Math.cos(a) * range * k;
          const z = pz + Math.sin(a) * range * k;
          m.position.set(x, ground(g, x, z) + 1.35, z);
          m.rotation.set(0, -a + Math.PI / 2, -Math.PI / 2);
        });
      }
      for (const o of [...near]) {
        if (!o || o.hp <= 0 || done.has(o)) continue;
        const off = Math.atan2(o.z - pz, o.x - px) - a;
        const angle = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
        const beamWidth = w.evolved === 'bone_cathedral' || w.evolved === 'prism_beam' ? 2.05 : 1.2;
        const inside = pattern === 'cone' ? angle < 0.95 : angle < 1.57 && Math.sin(angle) * dist(o) < beamWidth * area + o.radius;
        if (!inside) continue;
        done.add(o);
        hit(o, 1, w.id === 'wind_blades' ? (w.evolved === 'tempest_gale' ? 13 : 9) : 3);
        if (w.id === 'void_scythe') g.stats.hp = Math.min(g.stats.maxHp, g.stats.hp + 0.5);
      }
    }
  }
  return true;
}

// Passives and artifacts: pick a symbol from what the item is about
export function itemIcon(id: string): [string, string] {
  const rules: Array<[RegExp, string, string]> = [
    [/vital|heart|health|hp|regen|blood/i, 'heart', '#e5484d'],
    [/swift|speed|boot|stride|jump/i, 'boot', '#4ade80'],
    [/armor|iron|shield|ward|aegis/i, 'shield', '#94a3b8'],
    [/haste|cool|pulse|quick|time|clock/i, 'clock', '#fde047'],
    [/magnet|pickup|collect/i, 'magnet', '#38bdf8'],
    [/crit|eye|sight/i, 'eye', '#f97316'],
    [/might|power|damage|rage/i, 'axe', '#ef4444'],
    [/area|radius|size/i, 'ring', '#a78bfa'],
    [/multi|projectile|quiver|extra/i, 'nail', '#d4d4d8'],
  ];
  const rule = rules.find(([re]) => re.test(id));
  if (rule) return [rule[1], rule[2]];
  const hash = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return [['gem', 'star', 'skull', 'chalice', 'doll', 'lantern', 'crow', 'tomb'][hash % 8], ['#c98a2e', '#8b5cf6', '#22d3ee', '#d946ef', '#84cc16'][(hash >> 3) % 5]];
}
