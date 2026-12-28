// Landmarks with loot, elite mutations and timed world events
import * as THREE from 'three';
import { getTerrainHeightAt } from './types';

interface Cache { x: number; z: number; y: number; rotY: number; taken: boolean }
let caches: Cache[] = [];
let cacheInst: THREE.InstancedMesh | null = null;
let pools: Array<{ x: number; z: number }> = [];
let nextEvent = 75;
let lastStageTime = 0;

let sharedHaloGeo: THREE.TorusGeometry | null = null;
let sharedHaloMat: THREE.MeshBasicMaterial | null = null;

const _tmpMat = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();

export function resetExpansionForStage(resetCombos = false): void {
  nextEvent = 75;
  lastStageTime = 0;
  if (resetCombos) {
    announced = new Set();
    chaining = false;
  }
}

export function disposeExpansion(): void {
  caches = [];
  pools = [];
  cacheInst = null;
  sharedHaloGeo?.dispose();
  sharedHaloGeo = null;
  sharedHaloMat?.dispose();
  sharedHaloMat = null;
}

export function addLandmarks(group: THREE.Group, mapId: any): Array<{ x: number; z: number; r: number; camR: number }> {
  caches = [];
  pools = [];
  cacheInst = null;
  const obstacles: Array<{ x: number; z: number; r: number; camR: number }> = [];

  const stoneMatrices: THREE.Matrix4[] = [];
  const woodMatrices: THREE.Matrix4[] = [];

  const pushBox = (
    target: THREE.Matrix4[],
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    up = 0
  ) => {
    const gy = getTerrainHeightAt(x, z, mapId);
    _tmpPos.set(x, gy + h * 0.5 + up, z);
    _tmpEuler.set(0, Math.random() * Math.PI, tilt);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.set(w, h, d);
    const m = new THREE.Matrix4().compose(_tmpPos, _tmpQuat, _tmpScale);
    target.push(m);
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
        pushBox(stoneMatrices, cx + ((k % 5) - 2) * 2.2, cz + (Math.floor(k / 5) - 1) * 3, 0.8, 1 + Math.random() * 0.6, 0.25, (Math.random() - 0.5) * 0.4);
      } else if (kind === 1) {
        // ruin: broken ring of walls with gaps
        if (k % 4) pushBox(stoneMatrices, cx + Math.cos(t) * 8, cz + Math.sin(t) * 8, 2.6, 0.8 + Math.random() * 3.2, 0.8);
      } else if (kind === 3) {
        // abandoned huts: three shells with broken walls and a doorway
        if (k < 12 && k % 4 !== 3) {
          const hx = cx + [-7, 7, 0][Math.floor(k / 4)];
          const hz = cz + [0, 1, 8][Math.floor(k / 4)];
          const side = k % 4;
          pushBox(side === 1 ? woodMatrices : stoneMatrices, hx + [-2, 0, 2][side], hz + [0, -2, 0][side], 1.6, 1.4 + Math.random() * 1.8, 1.6);
        }
      } else {
        // dead grove: bare trunks and branches
        const x = cx + Math.cos(t) * (3 + Math.random() * 7);
        const z = cz + Math.sin(t) * (3 + Math.random() * 7);
        const h = 3 + Math.random() * 4;
        pushBox(woodMatrices, x, z, 0.4, h, 0.4, (Math.random() - 0.5) * 0.2);
        pushBox(woodMatrices, x, z, 2, 0.18, 0.18, 0.5, h * 0.7);
      }
    }
    caches.push({ x: cx, z: cz, y: getTerrainHeightAt(cx, cz, mapId) + 1.4, rotY: Math.random() * Math.PI * 2, taken: false });
  }

  // Batch all stone and wood blocks into just 2 InstancedMesh draw calls
  if (stoneMatrices.length > 0) {
    // Weathered slab: rounded shoulders, chipped edges, slight taper
    const stoneGeo = new THREE.BoxGeometry(1, 1, 1, 6, 6, 1);
    const sp = stoneGeo.attributes.position;
    for (let v = 0; v < sp.count; v++) {
      const x = sp.getX(v);
      const y = sp.getY(v);
      const z = sp.getZ(v);
      const chip = Math.sin(x * 17 + y * 11) * 0.035;
      const arch = y > 0.2 ? (y - 0.2) * Math.pow(Math.abs(x) * 2, 3) : 0;
      sp.setXYZ(v, x * (1.08 - (y + 0.5) * 0.18) + chip, y - arch + chip, z * (1 - (y + 0.5) * 0.2));
    }
    stoneGeo.computeVertexNormals();
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x5d5a57 });
    stoneMat.userData.grim = true;
    const stoneInst = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneMatrices.length);
    for (let i = 0; i < stoneMatrices.length; i++) stoneInst.setMatrixAt(i, stoneMatrices[i]);
    stoneInst.instanceMatrix.needsUpdate = true;
    stoneInst.computeBoundingSphere();
    group.add(stoneInst);
  }
  if (woodMatrices.length > 0) {
    const woodGeo = new THREE.BoxGeometry(1, 1, 1);
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x8a7260 });
    woodMat.userData.grim = true;
    const woodInst = new THREE.InstancedMesh(woodGeo, woodMat, woodMatrices.length);
    for (let i = 0; i < woodMatrices.length; i++) woodInst.setMatrixAt(i, woodMatrices[i]);
    woodInst.instanceMatrix.needsUpdate = true;
    woodInst.computeBoundingSphere();
    group.add(woodInst);
  }

  // Batch all cache orbs into 1 InstancedMesh draw call
  if (caches.length > 0) {
    const orbGeo = new THREE.OctahedronGeometry(0.7);
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
    orbMat.userData.grim = true;
    cacheInst = new THREE.InstancedMesh(orbGeo, orbMat, caches.length);
    for (let i = 0; i < caches.length; i++) {
      const c = caches[i];
      _tmpPos.set(c.x, c.y, c.z);
      _tmpEuler.set(0, c.rotY, 0);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(1, 1, 1);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      cacheInst.setMatrixAt(i, _tmpMat);
    }
    cacheInst.instanceMatrix.needsUpdate = true;
    cacheInst.computeBoundingSphere();
    group.add(cacheInst);
  }

  // Merge all hazard pools into 1 single draw call
  const toxicPos: number[] = [];
  const toxicIdx: number[] = [];
  let vertexOffset = 0;
  const segs = 20;
  const rad = 3.5;
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996 + 1.2;
    const r = 28 + i * 8.5;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    toxicPos.push(x, getTerrainHeightAt(x, z, mapId) + 0.15, z);
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const vx = x + Math.cos(ang) * rad;
      const vz = z + Math.sin(ang) * rad;
      toxicPos.push(vx, getTerrainHeightAt(vx, vz, mapId) + 0.15, vz);
    }
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs;
      toxicIdx.push(vertexOffset, vertexOffset + 1 + next, vertexOffset + 1 + s);
    }
    vertexOffset += segs + 1;
    pools.push({ x, z });
  }
  const poolGeo = new THREE.BufferGeometry();
  poolGeo.setAttribute('position', new THREE.Float32BufferAttribute(toxicPos, 3));
  poolGeo.setIndex(toxicIdx);
  poolGeo.computeVertexNormals();
  const toxicMat = new THREE.MeshBasicMaterial({ color: 0x5c8a1e, transparent: true, opacity: 0.75, depthWrite: false });
  toxicMat.userData.grim = true;
  const poolMesh = new THREE.Mesh(poolGeo, toxicMat);
  group.add(poolMesh);

  return obstacles;
}

export function makeElite(e: any): void {
  if (!e || e.elite || e.bossId || e.type === 'miniboss' || e.type === 'exploder') return;
  e.elite = true;
  e.hp = e.maxHp = e.maxHp * 4;
  e.damage = Math.round(e.damage * 1.4);
  e.speed *= 1.12;
  e.radius *= 1.3;
  e.xp *= 5;
  e.gold *= 4;
  e.bundle.group.scale.multiplyScalar(1.35);
  if (!sharedHaloGeo) sharedHaloGeo = new THREE.TorusGeometry(0.75, 0.07, 6, 20);
  if (!sharedHaloMat) sharedHaloMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const halo = new THREE.Mesh(sharedHaloGeo, sharedHaloMat);
  halo.userData.shared = true;
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.1;
  e.bundle.group.add(halo);
}

export function updateExpansion(g: any, dt: number): void {
  const stageTime: number = typeof g.stageTime === 'number' ? g.stageTime : g.runTime;
  if (stageTime < lastStageTime) nextEvent = 75;
  lastStageTime = stageTime;

  let dirtyCaches = false;
  for (let i = 0; i < caches.length; i++) {
    const c = caches[i];
    if (c.taken) continue;
    c.rotY += dt * 2;
    if (Math.hypot(g.playerX - c.x, g.playerZ - c.z) < 2.2) {
      c.taken = true;
      _tmpPos.set(c.x, c.y, c.z);
      _tmpScale.set(0, 0, 0);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      cacheInst?.setMatrixAt(i, _tmpMat);
      dirtyCaches = true;
      g.stats.hp = Math.min(g.stats.maxHp, g.stats.hp + g.stats.maxHp * 0.3);
      g.gainXp(40 + stageTime * 0.5);
      g.showBanner('Cache Found', 'Health restored · Bonus XP', '#fbbf24');
    } else if (cacheInst) {
      _tmpPos.set(c.x, c.y, c.z);
      _tmpEuler.set(0, c.rotY, 0);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(1, 1, 1);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      cacheInst.setMatrixAt(i, _tmpMat);
      dirtyCaches = true;
    }
  }
  if (dirtyCaches && cacheInst) cacheInst.instanceMatrix.needsUpdate = true;

  if (g.playerY < 0.5 && pools.some((p) => Math.hypot(g.playerX - p.x, g.playerZ - p.z) < 3.3)) {
    g.damagePlayer(7);
  }

  if (stageTime < nextEvent || g.finalSwarmActive) return;
  nextEvent = stageTime + 60;
  const roll = Math.floor(Math.random() * 3);
  if (roll === 0) {
    g.showBanner('The Circle Closes', 'Break through the ring', '#ef4444');
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      g.spawnEnemy('swarmer', undefined, g.playerX + Math.cos(a) * 16, g.playerZ + Math.sin(a) * 16);
    }
  } else if (roll === 1) {
    g.showBanner('Elite Hunt', 'Marked horrors approach', '#f97316');
    for (const type of ['brute', 'assassin', 'spitter']) {
      const spawned = g.spawnEnemy(type);
      if (spawned) makeElite(spawned);
    }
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

export function onKill(g: any, dead: any): void {
  if (chaining) return; // combo damage never triggers further combos
  chaining = true;
  try {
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
        if (!o || o === dead || o.hp <= 0 || hits >= 5 || Math.hypot(o.x - dead.x, o.z - dead.z) > 4.5) continue;
        hits++;
        if (c.name === 'Shatterfrost') o.freezeTimer = Math.max(o.freezeTimer, 1.5);
        g.damageEnemy(o, c.name === 'Storm Verdict' ? 24 : 14, undefined, 2, dead.x, dead.z);
      }
    }
  } finally {
    chaining = false;
  }
}
