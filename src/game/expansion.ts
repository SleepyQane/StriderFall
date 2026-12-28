// Landmarks with loot, elite mutations and timed world events
import * as THREE from 'three';
import { getTerrainHeightAt } from './types';

interface Cache { x: number; z: number; orb: THREE.Mesh; taken: boolean }
let caches: Cache[] = [];
let pools: Array<{ x: number; z: number }> = [];
let nextEvent = 75;
let lastTime = 0;

export function addLandmarks(group: THREE.Group, mapId: any): Array<{ x: number; z: number; r: number; camR: number }> {
  caches = [];
  pools = [];
  const obstacles: Array<{ x: number; z: number; r: number; camR: number }> = [];
  const stone = new THREE.MeshLambertMaterial({ color: 0x5d5a57 });
  const wood = new THREE.MeshLambertMaterial({ color: 0x8a7260 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffc857 });
  const box = new THREE.BoxGeometry(1, 1, 1);
  stone.userData.grim = wood.userData.grim = true; // skip the world dimming pass
  const put = (mat: THREE.Material, x: number, z: number, w: number, h: number, d: number, tilt = 0, up = 0) => {
    const m = new THREE.Mesh(box, mat);
    m.scale.set(w, h, d);
    m.position.set(x, getTerrainHeightAt(x, z, mapId) + h / 2 + up, z);
    m.rotation.set(0, Math.random() * Math.PI, tilt);
    group.add(m);
    if (up === 0) obstacles.push({ x, z, r: Math.max(w, d) * 0.4, camR: 0 });
  };
  for (let i = 0; i < 28; i++) {
    const a = i * 2.39996 + Math.random() * 0.5;
    const r = 30 + (i / 28) * 140 + Math.random() * 8;
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const kind = i % 4;
    for (let k = 0; k < 14; k++) {
      const t = (k / 14) * Math.PI * 2;
      if (kind === 0) {
        // graveyard: crooked headstones
        put(stone, cx + ((k % 5) - 2) * 2.2, cz + (Math.floor(k / 5) - 1) * 3, 0.8, 1 + Math.random() * 0.6, 0.25, (Math.random() - 0.5) * 0.4);
      } else if (kind === 1) {
        // ruin: broken ring of walls with gaps
        if (k % 4) put(stone, cx + Math.cos(t) * 8, cz + Math.sin(t) * 8, 2.6, 0.8 + Math.random() * 3.2, 0.8);
      } else if (kind === 3) {
        // abandoned huts: three shells with broken walls and a doorway
        if (k < 12 && k % 4 !== 3) {
          const hx = cx + [-7, 7, 0][Math.floor(k / 4)];
          const hz = cz + [0, 1, 8][Math.floor(k / 4)];
          const side = k % 4;
          put(side === 1 ? wood : stone, hx + [-2, 0, 2][side], hz + [0, -2, 0][side], 1.6, 1.4 + Math.random() * 1.8, 1.6);
        }
      } else {
        // dead grove: bare trunks and branches
        const x = cx + Math.cos(t) * (3 + Math.random() * 7);
        const z = cz + Math.sin(t) * (3 + Math.random() * 7);
        const h = 3 + Math.random() * 4;
        put(wood, x, z, 0.4, h, 0.4, (Math.random() - 0.5) * 0.2);
        put(wood, x, z, 2, 0.18, 0.18, 0.5, h * 0.7);
      }
    }
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), glow);
    orb.position.set(cx, getTerrainHeightAt(cx, cz, mapId) + 1.4, cz);
    group.add(orb);
    caches.push({ x: cx, z: cz, orb, taken: false });
  }
  // Hazard pools between the landmarks
  const toxic = new THREE.MeshBasicMaterial({ color: 0x5c8a1e, transparent: true, opacity: 0.75, depthWrite: false });
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996 + 1.2;
    const r = 28 + i * 8.5;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    // Vertices follow the terrain so the pool does not sink into slopes
    const geo = new THREE.CircleGeometry(3.5, 24, 0, Math.PI * 2);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      pos.setY(v, getTerrainHeightAt(x + pos.getX(v), z + pos.getZ(v), mapId) + 0.15);
    }
    const pool = new THREE.Mesh(geo, toxic);
    pool.position.set(x, 0, z);
    group.add(pool);
    pools.push({ x, z });
  }
  return obstacles;
}

export function makeElite(e: any): void {
  if (e.elite || e.bossId || e.type === 'miniboss' || e.type === 'exploder') return;
  e.elite = true;
  e.hp = e.maxHp = e.maxHp * 4;
  e.damage = Math.round(e.damage * 1.4);
  e.speed *= 1.12;
  e.radius *= 1.3;
  e.xp *= 5;
  e.gold *= 4;
  e.bundle.group.scale.multiplyScalar(1.35);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 6, 20), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.1;
  e.bundle.group.add(halo);
}

export function updateExpansion(g: any, dt: number): void {
  if (g.runTime < lastTime) nextEvent = 75;
  lastTime = g.runTime;

  for (const c of caches) {
    if (c.taken) continue;
    c.orb.rotation.y += dt * 2;
    if (Math.hypot(g.playerX - c.x, g.playerZ - c.z) < 2.2) {
      c.taken = true;
      c.orb.visible = false;
      g.stats.hp = Math.min(g.stats.maxHp, g.stats.hp + g.stats.maxHp * 0.3);
      g.gainXp(40 + g.runTime * 0.5);
      g.showBanner('Cache Found', 'Health restored · Bonus XP', '#fbbf24');
    }
  }

  if (g.playerY < 0.5 && pools.some((p) => Math.hypot(g.playerX - p.x, g.playerZ - p.z) < 3.3)) {
    g.damagePlayer(7);
  }

  if (g.runTime < nextEvent || g.finalSwarmActive) return;
  nextEvent = g.runTime + 60;
  const roll = Math.floor(Math.random() * 3);
  if (roll === 0) {
    g.showBanner('The Circle Closes', 'Break through the ring', '#ef4444');
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      g.spawnEnemy('swarmer', undefined, g.playerX + Math.cos(a) * 16, g.playerZ + Math.sin(a) * 16);
    }
  } else if (roll === 1) {
    g.showBanner('Elite Hunt', 'Marked horrors approach', '#f97316');
    for (const type of ['brute', 'assassin', 'spitter']) makeElite(g.spawnEnemy(type));
  } else {
    g.showBanner('Blood Rain', 'Keep moving', '#dc2626');
    for (let i = 0; i < 14; i++) {
      const x = g.playerX + (Math.random() - 0.5) * 24;
      const z = g.playerZ + (Math.random() - 0.5) * 24;
      g.spawnZone(x, z, 3, 1 + i * 0.25, 14, 'boss_slam');
    }
  }
}

// Weapon combos: owning both weapons of a pair changes what kills do
const COMBOS = [
  { pair: ['fire_wand', 'toxic_flask'], name: 'Plague Pyre', text: 'Kills explode', color: 0x84cc16 },
  { pair: ['frost_nova', 'ice_spear'], name: 'Shatterfrost', text: 'Kills freeze nearby foes', color: 0x7dd3fc },
  { pair: ['void_scythe', 'shadow_daggers'], name: 'Soul Harvest', text: 'Kills restore health', color: 0xa855f7 },
  { pair: ['thunder_hammer', 'lightning_chain'], name: 'Storm Verdict', text: 'Kills arc lightning', color: 0xfde047 },
];
let announced = new Set<string>();
let chaining = false;
let lastKillRun = 0;

export function onKill(g: any, dead: any): void {
  if (g.runTime < lastKillRun) announced = new Set();
  lastKillRun = g.runTime;
  if (chaining) return; // combo damage never triggers further combos
  chaining = true;
  const owned = new Set(g.activeWeapons.map((w: any) => w.id));
  for (const c of COMBOS) {
    if (!c.pair.every((id) => owned.has(id))) continue;
    if (!announced.has(c.name)) {
      announced.add(c.name);
      g.showBanner(`${c.name} Unlocked`, c.text, '#fbbf24');
    }
    if (c.name === 'Soul Harvest') {
      g.stats.hp = Math.min(g.stats.maxHp, g.stats.hp + 1);
      continue;
    }
    if (Math.random() > 0.35) continue;
    g.spawnSlashRing(dead.x, dead.z, c.color, 0.4, 3.5, 1.2, 0.3);
    let hits = 0;
    for (const o of [...g.enemies]) {
      if (o === dead || hits >= 5 || Math.hypot(o.x - dead.x, o.z - dead.z) > 4.5) continue;
      hits++;
      if (c.name === 'Shatterfrost') o.freezeTimer = Math.max(o.freezeTimer, 1.5);
      g.damageEnemy(o, c.name === 'Storm Verdict' ? 24 : 14, undefined, 2, dead.x, dead.z);
    }
  }
  chaining = false;
}
