import { buildScenery, craggyRock, updateScenery } from './scenery';
// Reasons to cross the map: charge circles (stand to earn a buff) and a travelling merchant
import * as THREE from 'three';
import { getTerrainHeightAt, platforms } from './types';
let rocks: THREE.Mesh[] = [];
let relics: Array<{ x: number; z: number; mesh: THREE.Mesh }> = [];

interface Spot { x: number; z: number; kind: 'charge' | 'merchant'; progress: number; done: boolean; ring: THREE.Mesh; fill: THREE.Mesh }
let spots: Spot[] = [];
let builtFor: THREE.Scene | null = null;
let lastStageTime = 0;
const PRICE = 150;

function disc(inner: number, outer: number, color: number, opacity: number): THREE.Mesh {
  const geo = new THREE.RingGeometry(inner, outer, 32);
  geo.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

function build(g: any): void {
  for (const s of spots) {
    for (const m of [s.ring, s.fill]) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
  spots = [];
  builtFor = g.scene;
  for (const m of rocks) {
    m.removeFromParent();
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  }
  rocks = [];
  for (const c of relics) {
    c.mesh.removeFromParent();
    c.mesh.geometry.dispose();
    (c.mesh.material as THREE.Material).dispose();
  }
  relics = [];
  platforms.length = 0;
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
    const inside = Math.hypot(g.playerX - s.x, g.playerZ - s.z) < 3.2;
    const need = s.kind === 'merchant' ? 2 : 4;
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
