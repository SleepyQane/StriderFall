import { buildRampart, clearScenery, buildScenery, craggyRock, updateScenery } from './scenery';
// Reasons to cross the map: charge circles (stand to earn a buff) and a travelling merchant
import * as THREE from 'three';
import { getArenaRadiusAtAngle, getTerrainHeightAt, platforms } from './types';
let rocks: THREE.Mesh[] = [];
let relics: Array<{ x: number; z: number; mesh: THREE.Mesh }> = [];

interface Spot { x: number; z: number; kind: 'charge' | 'merchant'; progress: number; done: boolean; ring: THREE.Mesh; fill: THREE.Mesh }
let spots: Spot[] = [];
let builtFor: THREE.Scene | null = null;
let lastStageTime = 0;
let openedFor: object | null = null;
const PRICE = 150;

function disc(inner: number, outer: number, color: number, opacity: number): THREE.Mesh {
  const geo = new THREE.RingGeometry(inner, outer, 32);
  geo.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

export function clearField(): void {
  hideShop();
  sold = new Set();
  for (const sp of spots) {
    for (const m of [sp.ring, sp.fill]) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
  spots = [];
  for (const m of rocks) {
    m.removeFromParent();
    m.traverse((o: any) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }
  rocks = [];
  for (const c of relics) {
    c.mesh.removeFromParent();
    c.mesh.geometry.dispose();
    (c.mesh.material as THREE.Material).dispose();
  }
  relics = [];
  platforms.length = 0;
  clearScenery();
}

function build(g: any): void {
  clearField();
  builtFor = g.scene;
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39996 + Math.random() * 0.4;
    const d = 18 + i * 9;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const r = 4 + Math.random() * 2;
    const h = 1.6;
    const base = getTerrainHeightAt(x, z, g.currentMapId);
    const rock = craggyRock(r, h, g.currentMapId);
    rock.position.set(x, base + h - (h + 2) / 2, z);
    g.scene.add(rock);
    rocks.push(rock);
    platforms.push({ x, z, r: r * 0.95, h });
    // A relic on top: the reason to jump up here
    const relic = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    relic.position.set(x, base + h + 1.2, z);
    g.scene.add(relic);
    relics.push({ x, z, mesh: relic });
  }
  buildScenery(g.scene, g.currentMapId);
  buildRampart(g.currentMapId, (a) => getArenaRadiusAtAngle(a, g.currentMapId));
  for (let i = 0; i < 7; i++) {
    const kind = i === 6 ? 'merchant' : 'charge';
    const a = Math.random() * Math.PI * 2;
    const r = kind === 'merchant' ? 45 : 22 + i * 17;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const color = kind === 'merchant' ? 0xfbbf24 : 0x38bdf8;
    const ring = disc(3, 3.4, color, 0.9);
    const fill = disc(0, 3, color, 0.3);
    const y = getTerrainHeightAt(x, z, g.currentMapId) + 0.3;
    ring.position.set(x, y, z);
    fill.position.set(x, y, z);
    fill.scale.setScalar(0.01);
    g.scene.add(ring, fill);
    spots.push({ x, z, kind, progress: 0, done: false, ring, fill });
  }
  hideShop();
  const trader = spots.find((s) => s.kind === 'merchant')!;
  const keeper = buildKeeper();
  keeper.position.set(trader.x, getTerrainHeightAt(trader.x, trader.z, g.currentMapId), trader.z);
  g.scene.add(keeper);
  rocks.push(keeper as unknown as THREE.Mesh);
}

function reward(g: any, s: Spot): boolean {
  if (s.kind === 'merchant') {
    if (g.coinsEarned < PRICE) return false;
    g.coinsEarned -= PRICE;
    g.stats.damageMult *= 1.15;
    g.stats.hp = g.stats.maxHp;
    g.showBanner('Merchant Pact', `Paid ${PRICE}g · +15% damage, fully healed`, '#fbbf24');
    return true;
  }
  const roll = Math.floor(Math.random() * 3);
  if (roll === 0) g.stats.damageMult *= 1.08;
  else if (roll === 1) g.stats.moveSpeed *= 1.06;
  else {
    g.stats.maxHp += 15;
    g.stats.hp = Math.min(g.stats.maxHp, g.stats.hp + 40);
  }
  g.showBanner('Circle Charged', ['+8% damage', '+6% move speed', '+15 max health'][roll], '#38bdf8');
  return true;
}

export function updateField(g: any, dt: number): void {
  const stageTime: number = g.stageTime ?? g.runTime;
  if (builtFor !== g.scene || !spots.length || stageTime < lastStageTime) build(g);
  lastStageTime = stageTime;
  if (g.runTime < 1 && openedFor !== g.stats) {
    openedFor = g.stats;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.spawnEnemy('swarmer', undefined, g.playerX + Math.cos(a) * 13, g.playerZ + Math.sin(a) * 13);
    }
  }
  updateScenery(g.runTime);
  for (const c of relics) {
    if (!c.mesh.visible) continue;
    c.mesh.rotation.y += dt * 2;
    // Only counts when actually standing on top, not mid-air or from below
    if (!g.isGrounded || Math.hypot(g.playerX - c.x, g.playerZ - c.z) > 1.8) continue;
    c.mesh.visible = false;
    g.coinsEarned += 40;
    g.gainXp(30 + stageTime * 0.3);
    g.spawnBurst(c.x, c.mesh.position.y, c.z, 0xffd166, 24, 9);
    g.showBanner('Summit Relic', '+40 gold · bonus XP', '#ffd166');
  }
  for (const s of spots) {
    if (s.done) continue;
    if (s.kind === 'merchant') {
      if (Math.hypot(g.playerX - s.x, g.playerZ - s.z) < 4.5) showShop(g);
      else hideShop();
      continue;
    }
    const inside = Math.hypot(g.playerX - s.x, g.playerZ - s.z) < 3.2;
    const need = 4;
    s.progress = Math.max(0, s.progress + (inside ? dt : -dt));
    s.fill.scale.setScalar(Math.max(0.01, Math.min(1, s.progress / need)));
    if (s.progress < need) continue;
    if (reward(g, s)) {
      s.done = true;
      s.ring.visible = s.fill.visible = false;
    } else {
      s.progress = 0;
      g.showBanner('Merchant', `Bring ${PRICE} gold`, '#fbbf24');
    }
  }
}

// Elite and boss deaths get a proper send-off
export function celebrateKill(g: any, dead: any): void {
  if (!dead.bossId && !dead.elite) return;
  const big = !!dead.bossId;
  const color = big ? 0xffd166 : 0xff3b30;
  for (let i = 0; i < (big ? 4 : 2); i++) {
    g.spawnSlashRing(dead.x, dead.z, i % 2 ? 0xffffff : color, 0.3, (big ? 6 : 3) + i * 3, 1.2, 0.35 + i * 0.15);
  }
  for (let i = 0; i < (big ? 6 : 1); i++) {
    g.spawnBurst(dead.x, 1 + i * 0.7, dead.z, color, big ? 26 : 16, 8 + i * 2);
  }
  g.shakeIntensity = Math.max(g.shakeIntensity, big ? 0.6 : 0.18);
  if (big) g.showBanner('Boss Slain', 'The ground trembles', '#ffd166');
}

// The merchant: a hooded trader under a torn canopy
function buildKeeper(): THREE.Group {
  const k = new THREE.Group();
  k.name = 'keeper';
  const add = (geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, glow = false) => {
    const m = new THREE.Mesh(geo, glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color, flatShading: true }));
    m.position.set(x, y, z);
    k.add(m);
    return m;
  };
  add(new THREE.ConeGeometry(0.9, 2.2, 8), 0x3b1f4a, 0, 1.1, 0);
  add(new THREE.SphereGeometry(0.42, 8, 6), 0x15101c, 0, 2.3, 0);
  add(new THREE.ConeGeometry(0.62, 0.9, 8), 0x5b2a6e, 0, 2.75, 0);
  for (const x of [-0.14, 0.14]) add(new THREE.SphereGeometry(0.06, 6, 6), 0xffd166, x, 2.32, 0.4, true);
  add(new THREE.BoxGeometry(2.6, 0.8, 0.8), 0x4a3426, 0, 0.4, 1.3);
  ([[-0.8, 0x4ade80], [0, 0xef4444], [0.8, 0x38bdf8]] as const).forEach(([x, c]) => add(new THREE.OctahedronGeometry(0.22), c, x, 1.05, 1.3, true));
  for (const x of [-1.7, 1.7]) add(new THREE.CylinderGeometry(0.08, 0.1, 3.8, 5), 0x2b1d16, x, 1.9, 0);
  add(new THREE.ConeGeometry(1.7, 0.7, 4), 0x7a1f2b, 0, 4.1, -0.6).rotation.y = Math.PI / 4;
  add(new THREE.SphereGeometry(0.2, 8, 6), 0xffb347, 1.7, 3, 0.3, true);
  return k;
}

const priceOf = (g: any, base: number) => Math.round(base * (1 + 0.6 * (Math.max(1, g.stage) - 1)));
const OFFERS = [
  { name: 'Blood Tonic', text: 'Restore all health', price: 80, buy: (g: any) => { g.stats.hp = g.stats.maxHp; } },
  { name: 'Whetstone', text: '+12% damage', price: 150, buy: (g: any) => { g.stats.damageMult *= 1.12; } },
  { name: 'Swift Charm', text: '+8% move speed', price: 120, buy: (g: any) => { g.stats.moveSpeed *= 1.08; } },
];
let panel: HTMLDivElement | null = null;
let keys: ((e: KeyboardEvent) => void) | null = null;
let sold = new Set<number>();

function hideShop(): void {
  panel?.remove();
  panel = null;
  if (keys) window.removeEventListener('keydown', keys);
  keys = null;
}

function showShop(g: any): void {
  if (panel) return;
  const root = document.createElement('div');
  panel = root;
  root.style.cssText = 'position:fixed;left:50%;bottom:56px;transform:translateX(-50%);z-index:50;display:flex;gap:8px;padding:10px;background:#1b1114;border:2px solid #a8844a;color:#f4ead8;font:13px Georgia,serif;max-width:96vw';
  const buy = (i: number) => {
    const o = OFFERS[i];
    if (sold.has(i) || g.phase !== 'playing' || g.coinsEarned < priceOf(g, o.price)) return;
    g.coinsEarned -= priceOf(g, o.price);
    o.buy(g);
    sold.add(i);
    g.showBanner(o.name, o.text, '#fbbf24');
    draw();
  };
  const draw = () => {
    root.innerHTML = '';
    OFFERS.forEach((o, i) => {
      const b = document.createElement('button');
      b.style.cssText = 'padding:8px 12px;min-width:112px;background:#3a1f24;border:1px solid #a8844a;color:inherit;cursor:pointer';
      b.textContent = sold.has(i) ? `${o.name}: sold` : `[${i + 1}] ${o.name} · ${o.text} · ${priceOf(g, o.price)}g`;
      b.onpointerdown = () => buy(i);
      root.appendChild(b);
    });
  };
  draw();
  document.body.appendChild(root);
  keys = (e) => {
    const i = ['1', '2', '3'].indexOf(e.key);
    if (i >= 0) buy(i);
  };
  window.addEventListener('keydown', keys);
  // Close on death, pause, level-up or leaving the game screen
  const watch = () => {
    if (panel !== root) return;
    if (g.phase !== 'playing' || g.disposed) hideShop();
    else requestAnimationFrame(watch);
  };
  watch();
}

let refill = 0;
// Keep the fight with the player: stragglers hurry, and hopeless ones are redeployed ahead
export function keepPressure(g: any, dt: number): void {
  const speed = Math.hypot(g.playerVx, g.playerVz);
  const heading = speed > 2 ? Math.atan2(g.playerVz, g.playerVx) : Math.random() * Math.PI * 2;
  // Never let the arena go quiet: top up to a floor that rises with stage time
  const stageTime: number = g.stageTime ?? g.runTime;
  const floor = Math.min(40, 6 + Math.floor(stageTime / 9));
  refill -= dt;
  if (refill <= 0 && g.enemies.length < floor) {
    refill = 0.45;
    let a = heading + (Math.random() - 0.5) * 2.2;
    // Against the wall, bring them in from the arena side instead
    if (Math.hypot(g.playerX + Math.cos(a) * 19, g.playerZ + Math.sin(a) * 19) > getArenaRadiusAtAngle(a, g.currentMapId) - 8) {
      a = Math.atan2(-g.playerZ, -g.playerX) + (Math.random() - 0.5) * 1.6;
    }
    const x = g.playerX + Math.cos(a) * 19;
    const z = g.playerZ + Math.sin(a) * 19;
    if (Math.hypot(x, z) < getArenaRadiusAtAngle(Math.atan2(z, x), g.currentMapId) - 3) g.spawnEnemy('swarmer', undefined, x, z);
  }
  for (const e of g.enemies) {
    if (e.bossId) continue;
    const dx = g.playerX - e.x;
    const dz = g.playerZ - e.z;
    const d = Math.hypot(dx, dz);
    if (d > 30) {
      const a = heading + (Math.random() - 0.5) * 1.8;
      const x = g.playerX + Math.cos(a) * 20;
      const z = g.playerZ + Math.sin(a) * 20;
      // never redeploy through the arena wall
      if (Math.hypot(x, z) < getArenaRadiusAtAngle(Math.atan2(z, x), g.currentMapId) - 3) {
        e.x = x;
        e.z = z;
      }
    } else if (d > 12 && speed > 2 && e.freezeTimer <= 0) {
      // Cut across toward where the player is heading
      const tx = g.playerX + g.playerVx - e.x;
      const tz = g.playerZ + g.playerVz - e.z;
      const td = Math.hypot(tx, tz) || 1;
      e.x += (tx / td) * e.speed * 0.45 * dt;
      e.z += (tz / td) * e.speed * 0.45 * dt;
    }
  }
}

// Bone shards burst from every kill; one instanced mesh, so it stays cheap in big fights
const MAX = 240;
let shards: THREE.InstancedMesh | null = null;
const bits = Array.from({ length: MAX }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0 }));
let next = 0;
let shardsDirty = true;
const dummy = new THREE.Object3D();

export function shatter(g: any, dead: any): void {
  const y = getTerrainHeightAt(dead.x, dead.z, g.currentMapId) + 0.8;
  const away = Math.atan2(dead.z - g.playerZ, dead.x - g.playerX);
  for (let i = 0; i < 6; i++) {
    const b = bits[next++ % MAX];
    const a = away + (Math.random() - 0.5) * 1.8;
    const s = 4 + Math.random() * 7;
    b.p.set(dead.x, y, dead.z);
    b.v.set(Math.cos(a) * s, 3 + Math.random() * 7, Math.sin(a) * s);
    b.life = 0.7;
  }
}

export function updateShards(g: any, dt: number): void {
  if (!shards || shards.parent !== g.scene) {
    shards ??= new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.24), new THREE.MeshBasicMaterial({ color: 0xeae0c8 }), MAX);
    shards.frustumCulled = false;
    g.scene.add(shards);
  }
  const busy = bits.some((b) => b.life > 0);
  if (!busy && !shardsDirty) return;
  shardsDirty = busy;
  for (let i = 0; i < MAX; i++) {
    const b = bits[i];
    b.life = Math.max(0, b.life - dt);
    b.v.y -= 26 * dt;
    b.p.addScaledVector(b.v, dt);
    dummy.position.copy(b.p);
    dummy.rotation.set(b.life * 14, b.life * 9, 0);
    dummy.scale.setScalar(b.life > 0 ? Math.min(1, b.life * 3) : 0);
    dummy.updateMatrix();
    shards.setMatrixAt(i, dummy.matrix);
  }
  shards.instanceMatrix.needsUpdate = true;
}
