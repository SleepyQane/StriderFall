import * as THREE from 'three';
import { ENEMY_ARCHETYPES } from './data';
import { applyFresnelRim } from './graphics';
import type { EnemyMeshBundle } from './models';
import type { EnemyType } from './types';

export type EnemyRole =
  | 'Swarm'
  | 'Bruiser'
  | 'Ranged'
  | 'Volatile'
  | 'Stealth'
  | 'Flying'
  | 'Support'
  | 'Champion';

export const ENEMY_ROLE_ORDER: EnemyRole[] = [
  'Swarm',
  'Bruiser',
  'Ranged',
  'Volatile',
  'Stealth',
  'Flying',
  'Support',
  'Champion',
];

export const ENEMY_ROLES: Record<EnemyType, EnemyRole> = {
  swarmer: 'Swarm',
  brute: 'Bruiser',
  charger: 'Bruiser',
  spitter: 'Ranged',
  exploder: 'Volatile',
  stalker: 'Stealth',
  lurker: 'Stealth',
  howler: 'Ranged',
  juggernaut: 'Bruiser',
  weaver: 'Flying',
  assassin: 'Stealth',
  summoner: 'Support',
  shielded: 'Bruiser',
  flyer: 'Flying',
  splitter: 'Volatile',
  buffer: 'Support',
  elite: 'Champion',
  miniboss: 'Champion',
};

export const ENEMY_ROLE_COLORS: Record<EnemyRole, string> = {
  Swarm: '#a3e635',
  Bruiser: '#f97316',
  Ranged: '#2dd4bf',
  Volatile: '#facc15',
  Stealth: '#e879f9',
  Flying: '#38bdf8',
  Support: '#c084fc',
  Champion: '#fb7185',
};

// Shared geometry cache so Stage 3 hordes reuse GPU buffers instead of reallocating per spawn.
const geoCache = new Map<string, THREE.BufferGeometry>();

function sharedGeo<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  let g = geoCache.get(key) as T | undefined;
  if (!g) {
    g = create();
    g.userData.shared = true;
    geoCache.set(key, g);
  }
  return g;
}

const gBox = (w: number, h: number, d: number) =>
  sharedGeo(`b_${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d));
const gCyl = (rt: number, rb: number, h: number, seg = 6) =>
  sharedGeo(`c_${rt}_${rb}_${h}_${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
const gCone = (r: number, h: number, seg = 6) =>
  sharedGeo(`k_${r}_${h}_${seg}`, () => new THREE.ConeGeometry(r, h, seg));
const gSph = (r: number, w = 7, h = 6) =>
  sharedGeo(`s_${r}_${w}_${h}`, () => new THREE.SphereGeometry(r, w, h));
const gOct = (r: number, d = 0) =>
  sharedGeo(`o_${r}_${d}`, () => new THREE.OctahedronGeometry(r, d));
const gDod = (r: number, d = 0) =>
  sharedGeo(`d_${r}_${d}`, () => new THREE.DodecahedronGeometry(r, d));
const gTorus = (r: number, t: number, rs = 6, ts = 12, arc = Math.PI * 2) =>
  sharedGeo(`t_${r}_${t}_${rs}_${ts}_${arc.toFixed(2)}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc));
const gRing = (ri: number, ro: number, seg = 20) =>
  sharedGeo(`r_${ri}_${ro}_${seg}`, () => new THREE.RingGeometry(ri, ro, seg));

interface SharedMats {
  dark: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  bone: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  obsidian: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  chitin: THREE.MeshStandardMaterial;
  flesh: THREE.MeshStandardMaterial;
  linen: THREE.MeshStandardMaterial;
  crimson: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  accents: Map<EnemyType, THREE.MeshStandardMaterial>;
  auras: Map<string, THREE.MeshBasicMaterial>;
}

let sharedMats: SharedMats | null = null;

function makeSharedStd(
  color: number,
  roughness: number,
  metalness: number,
  emissive = 0x000000,
  emissiveIntensity = 0,
  doubleSide = false
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
    emissive,
    emissiveIntensity,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
  m.userData.shared = true;
  return m;
}

function getSharedMats(): SharedMats {
  if (sharedMats) return sharedMats;
  sharedMats = {
    dark: makeSharedStd(0x161920, 0.72, 0.35),
    iron: makeSharedStd(0x64748b, 0.36, 0.8),
    bone: makeSharedStd(0xd8ccb6, 0.88, 0.04),
    bronze: makeSharedStd(0xb8863d, 0.38, 0.78),
    obsidian: makeSharedStd(0x1c1524, 0.28, 0.55),
    leather: makeSharedStd(0x4a3222, 0.86, 0.06),
    chitin: makeSharedStd(0x281f24, 0.44, 0.32),
    flesh: makeSharedStd(0x8c5555, 0.78, 0.05),
    linen: makeSharedStd(0x9ca3af, 0.92, 0.02, 0, 0, true),
    crimson: makeSharedStd(0x8f1d28, 0.52, 0.28),
    gold: makeSharedStd(0xe0b24a, 0.3, 0.85, 0x6b4a0c, 0.22),
    accents: new Map(),
    auras: new Map(),
  };
  return sharedMats;
}

function getAccentMat(type: EnemyType): THREE.MeshStandardMaterial {
  const pool = getSharedMats();
  let m = pool.accents.get(type);
  if (!m) {
    const def = ENEMY_ARCHETYPES[type];
    m = makeSharedStd(def.accentHex, 0.22, 0.3, def.accentHex, 0.95);
    pool.accents.set(type, m);
  }
  return m;
}

function getAuraMat(hex: number, opacity: number): THREE.MeshBasicMaterial {
  const pool = getSharedMats();
  const key = `${hex}_${opacity.toFixed(2)}`;
  let m = pool.auras.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    m.userData.shared = true;
    pool.auras.set(key, m);
  }
  return m;
}

export function disposeEnemySharedResources(): void {
  for (const g of geoCache.values()) {
    g.dispose();
  }
  geoCache.clear();
  if (sharedMats) {
    const { accents, auras, ...rest } = sharedMats;
    for (const m of Object.values(rest)) m.dispose();
    for (const m of accents.values()) m.dispose();
    for (const m of auras.values()) m.dispose();
    sharedMats = null;
  }
}

function mkMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = castShadow;
  return m;
}

function addArticulatedLeg(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  side: number,
  yaw: number,
  len1: number,
  len2: number,
  thick: number,
  mat: THREE.Material,
  jointMat: THREE.Material
): void {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.rotation.y = yaw;
  const upper = mkMesh(gBox(len1, thick, thick), mat, side * len1 * 0.48, len1 * 0.16, 0, 0, 0, side * 0.34);
  const joint = mkMesh(gOct(thick * 0.72), jointMat, side * len1 * 0.92, len1 * 0.3, 0, 0, 0, 0, false);
  const lower = mkMesh(
    gCone(thick * 0.56, len2, 4),
    mat,
    side * (len1 * 0.92 + len2 * 0.24),
    len1 * 0.3 - len2 * 0.46,
    0,
    0,
    0,
    Math.PI + side * 0.42
  );
  pivot.add(upper, joint, lower);
  parent.add(pivot);
}

function addGroundAura(group: THREE.Group, ri: number, ro: number, hex: number, opacity: number): THREE.Mesh {
  const ring = mkMesh(gRing(ri, ro, 24), getAuraMat(hex, opacity), 0, 0.05, 0, -Math.PI * 0.5, 0, 0, false);
  group.add(ring);
  return ring;
}

export function buildDistinctEnemyModel(type: EnemyType): EnemyMeshBundle {
  const def = ENEMY_ARCHETYPES[type];
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const mats = getSharedMats();
  const isMetal = type === 'shielded' || type === 'miniboss' || type === 'elite';
  const isStone = type === 'flyer';
  const mainMat = new THREE.MeshStandardMaterial({
    color: def.colorHex,
    roughness: isMetal ? 0.38 : isStone ? 0.88 : 0.76,
    metalness: isMetal ? 0.65 : isStone ? 0.08 : 0.1,
    flatShading: true,
  });
  applyFresnelRim(mainMat, def.colorHex, 0.26, 3.0);

  const accentMat = getAccentMat(type);
  const spinParts: NonNullable<EnemyMeshBundle['spinParts']> = [];
  const flapParts: NonNullable<EnemyMeshBundle['flapParts']> = [];
  const bobParts: NonNullable<EnemyMeshBundle['bobParts']> = [];

  switch (type) {
    case 'swarmer': {
      // Crypt Ghoul: hunched pale-bruised undead crawler leaning forward with dragging claw arms
      const torso = mkMesh(gBox(0.56, 0.66, 0.38), mainMat, 0, 0.74, 0.08, 0.52);
      const pelvis = mkMesh(gBox(0.44, 0.24, 0.3), mats.dark, 0, 0.44, -0.08);
      const head = mkMesh(gDod(0.24), mainMat, 0, 1.06, 0.36, 0.18);
      const jaw = mkMesh(gBox(0.26, 0.12, 0.22), mats.bone, 0, 0.88, 0.44, 0.32);
      body.add(torso, pelvis, head, jaw);
      for (const s of [-0.09, 0.09]) {
        body.add(mkMesh(gSph(0.05, 5, 4), accentMat, s, 1.09, 0.55, 0, 0, 0, false));
      }
      // Exposed jagged spine ridge
      for (let i = 0; i < 4; i++) {
        body.add(mkMesh(gCone(0.06, 0.22, 4), mats.bone, 0, 0.96 - i * 0.12, 0.02 - i * 0.12, -0.78));
      }
      // Dragging clawed arms reaching forward
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.34, 0.9, 0.14);
        arm.add(mkMesh(gBox(0.14, 0.56, 0.14), mainMat, 0, -0.22, 0.14, -0.68, 0, s * 0.12));
        arm.add(mkMesh(gBox(0.12, 0.54, 0.12), mats.flesh, 0, -0.44, 0.44, -1.02));
        for (const c of [-0.05, 0, 0.05]) {
          arm.add(mkMesh(gCone(0.03, 0.24, 4), mats.bone, c, -0.58, 0.7, Math.PI * 0.68));
        }
        flapParts.push({ obj: arm, axis: 'x', base: 0, amp: 0.24, speed: 7.5, phase: s > 0 ? 0 : Math.PI });
        body.add(arm);
        // Bent stalk legs
        body.add(mkMesh(gBox(0.15, 0.36, 0.16), mainMat, s * 0.18, 0.32, -0.06, -0.28));
        body.add(mkMesh(gBox(0.12, 0.3, 0.13), mats.bone, s * 0.18, 0.13, -0.14, 0.2));
      }
      break;
    }

    case 'brute': {
      // Minotaur Thrall: broad horned bull-headed beast with nose ring, hooves, and cleaver
      const chest = mkMesh(gBox(1.26, 0.96, 0.78), mainMat, 0, 1.48, 0.04, 0.12);
      const belly = mkMesh(gCyl(0.54, 0.48, 0.56, 7), mats.leather, 0, 0.92, -0.02);
      const buckle = mkMesh(gBox(0.32, 0.22, 0.12), mats.bronze, 0, 0.86, 0.44);
      const mane = mkMesh(gBox(1.42, 0.36, 0.88), mats.dark, 0, 1.88, -0.04);
      body.add(chest, belly, buckle, mane);

      // Bull head & snout
      const head = mkMesh(gBox(0.54, 0.5, 0.58), mainMat, 0, 2.08, 0.36, 0.14);
      const snout = mkMesh(gBox(0.36, 0.28, 0.34), mats.dark, 0, 1.94, 0.68);
      const noseRing = mkMesh(gTorus(0.12, 0.03, 5, 10), mats.bronze, 0, 1.86, 0.86, 0.45);
      body.add(head, snout, noseRing);
      for (const s of [-1, 1]) {
        body.add(mkMesh(gSph(0.06, 5, 4), accentMat, s * 0.18, 2.16, 0.62, 0, 0, 0, false));
        // Sweeping horizontal bull horns
        body.add(mkMesh(gCone(0.13, 0.52, 6), mats.bone, s * 0.42, 2.22, 0.32, 0.12, 0, -s * 1.18));
        body.add(mkMesh(gCone(0.09, 0.44, 5), mats.bone, s * 0.72, 2.4, 0.46, 0.58, 0, -s * 0.48));
        // Heavy hoofed legs
        body.add(mkMesh(gBox(0.34, 0.66, 0.36), mainMat, s * 0.36, 0.48, 0));
        body.add(mkMesh(gCyl(0.18, 0.22, 0.24, 6), mats.dark, s * 0.36, 0.12, 0.04));
        // Muscular shoulders & forearms
        const shoulder = mkMesh(gDod(0.3), mats.bronze, s * 0.82, 1.72, 0);
        const arm = mkMesh(gBox(0.3, 0.82, 0.32), mainMat, s * 0.88, 1.24, 0.12, -0.35);
        body.add(shoulder, arm);
      }
      // Strapped heavy cleaver on right side
      const cleaver = new THREE.Group();
      cleaver.position.set(-0.92, 1.0, 0.38);
      cleaver.add(mkMesh(gCyl(0.06, 0.07, 1.15, 6), mats.leather, 0, 0.3, 0.15, 0.42));
      cleaver.add(mkMesh(gBox(0.1, 0.92, 0.42), mats.iron, 0, 0.88, 0.48, 0.42));
      cleaver.add(mkMesh(gBox(0.12, 0.86, 0.08), mats.bronze, 0, 0.86, 0.68, 0.42));
      flapParts.push({ obj: cleaver, axis: 'x', base: 0, amp: 0.18, speed: 3.4, phase: 0 });
      body.add(cleaver);
      break;
    }

    case 'charger': {
      // Hellhound: lean quadruped ember-hound with snapping fiery jaw and spiked whip tail
      const rib = mkMesh(gBox(0.56, 0.52, 0.92), mainMat, 0, 0.68, 0.22, -0.06);
      const waist = mkMesh(gBox(0.42, 0.38, 0.62), mats.dark, 0, 0.62, -0.36);
      const head = mkMesh(gBox(0.42, 0.38, 0.48), mainMat, 0, 0.92, 0.78, 0.08);
      const upperJaw = mkMesh(gBox(0.28, 0.16, 0.44), mainMat, 0, 0.89, 1.14);
      const lowerJaw = mkMesh(gBox(0.24, 0.1, 0.38), mats.dark, 0, 0.72, 1.08, 0.42);
      const emberThroat = mkMesh(gSph(0.13, 6, 5), accentMat, 0, 0.8, 0.96, 0, 0, 0, false);
      body.add(rib, waist, head, upperJaw, lowerJaw, emberThroat);
      // Dorsal flame crest spines
      for (let i = 0; i < 4; i++) {
        body.add(mkMesh(gCone(0.08, 0.34 - i * 0.04, 4), accentMat, 0, 1.0 - i * 0.05, 0.42 - i * 0.26, -0.58, 0, 0, false));
      }
      // Pointed ears & ember eyes
      for (const s of [-1, 1]) {
        body.add(mkMesh(gCone(0.09, 0.3, 4), mainMat, s * 0.18, 1.18, 0.66, -0.32, 0, -s * 0.24));
        body.add(mkMesh(gSph(0.06, 5, 4), accentMat, s * 0.16, 0.98, 0.96, 0, 0, 0, false));
        // Front splayed legs
        const fLeg = new THREE.Group();
        fLeg.position.set(s * 0.28, 0.56, 0.48);
        fLeg.add(mkMesh(gBox(0.14, 0.58, 0.16), mainMat, 0, -0.28, 0.04, 0.16));
        fLeg.add(mkMesh(gBox(0.16, 0.1, 0.22), accentMat, 0, -0.52, 0.1, 0, 0, 0, false));
        flapParts.push({ obj: fLeg, axis: 'x', base: 0, amp: 0.42, speed: 9.5, phase: s > 0 ? 0 : Math.PI });
        body.add(fLeg);
        // Back legs
        const bLeg = new THREE.Group();
        bLeg.position.set(s * 0.24, 0.54, -0.52);
        bLeg.add(mkMesh(gBox(0.15, 0.56, 0.18), mainMat, 0, -0.27, -0.04, -0.18));
        bLeg.add(mkMesh(gBox(0.15, 0.1, 0.2), accentMat, 0, -0.5, 0.02, 0, 0, 0, false));
        flapParts.push({ obj: bLeg, axis: 'x', base: 0, amp: 0.42, speed: 9.5, phase: s > 0 ? Math.PI : 0 });
        body.add(bLeg);
      }
      // Spiked whip tail curving upward
      const tail = mkMesh(gCone(0.08, 0.78, 5), mats.dark, 0, 0.92, -0.82, -0.96);
      const tailTip = mkMesh(gOct(0.11), accentMat, 0, 1.18, -1.12, 0, 0, 0, false);
      body.add(tail, tailTip);
      break;
    }

    case 'spitter': {
      // Gorgon Spawn: coiled serpent tail, flared cobra hood torso, writhing glowing snake-hair
      const coilBase = mkMesh(gTorus(0.46, 0.18, 6, 14), mainMat, 0, 0.18, 0, Math.PI * 0.5);
      const coilMid = mkMesh(gTorus(0.32, 0.14, 6, 12), mats.chitin, 0, 0.42, -0.04, Math.PI * 0.5);
      const tailTip = mkMesh(gCone(0.12, 0.52, 5), mainMat, 0.36, 0.26, -0.44, -0.5, 0, -0.9);
      const stem = mkMesh(gCyl(0.24, 0.34, 0.76, 7), mainMat, 0, 0.84, 0.06, 0.12);
      const hood = mkMesh(gBox(1.02, 0.68, 0.14), mainMat, 0, 1.38, -0.08, -0.14);
      const hoodTrim = mkMesh(gBox(1.12, 0.16, 0.16), accentMat, 0, 1.56, -0.04, -0.14, 0, 0, false);
      const chestScale = mkMesh(gOct(0.22), accentMat, 0, 1.16, 0.24, 0, 0, 0, false);
      const head = mkMesh(gDod(0.28), mats.bone, 0, 1.5, 0.22);
      body.add(coilBase, coilMid, tailTip, stem, hood, hoodTrim, chestScale, head);
      // Fangs & glowing basilisk eyes
      for (const s of [-1, 1]) {
        body.add(mkMesh(gSph(0.06, 5, 4), accentMat, s * 0.11, 1.54, 0.44, 0, 0, 0, false));
        body.add(mkMesh(gCone(0.035, 0.18, 4), mats.bone, s * 0.08, 1.32, 0.42, Math.PI + 0.16));
      }
      // 5 writhing snake-hair tendrils fanning around crown
      for (let i = 0; i < 5; i++) {
        const ang = (i - 2) * 0.52;
        const snake = new THREE.Group();
        snake.position.set(Math.sin(ang) * 0.26, 1.72, 0.14 - Math.abs(ang) * 0.08);
        snake.rotation.set(-0.22, 0, -ang * 0.78);
        snake.add(mkMesh(gCyl(0.04, 0.06, 0.52, 5), mainMat, 0, 0.24, 0));
        snake.add(mkMesh(gOct(0.09), accentMat, 0, 0.52, 0.06, 0, 0, 0, false));
        flapParts.push({ obj: snake, axis: 'z', base: -ang * 0.78, amp: 0.28, speed: 5.5, phase: i * 1.1 });
        body.add(snake);
      }
      break;
    }

    case 'exploder': {
      // Cursed Scarab: domed gilded beetle carapace with pulsing split solar-ash sac & 6 chitin legs
      const belly = mkMesh(gSph(0.58, 8, 6), mats.chitin, 0, 0.54, 0);
      belly.scale.set(1.05, 0.68, 1.24);
      body.add(belly);
      // Glowing solar-ash sac bursting through split elytra wing shells
      const sac = mkMesh(gSph(0.46, 8, 6), accentMat, 0, 0.78, -0.06, 0, 0, 0, false);
      sac.scale.set(0.95, 0.85, 1.05);
      bobParts.push({ obj: sac, baseY: 0.78, amp: 0.07, speed: 12, phase: 0 });
      body.add(sac);
      for (const s of [-1, 1]) {
        const wingShell = mkMesh(gBox(0.36, 0.34, 1.02), mainMat, s * 0.42, 0.76, -0.06, -0.08, s * 0.16, -s * 0.48);
        const trim = mkMesh(gBox(0.08, 0.36, 1.0), mats.gold, s * 0.58, 0.76, -0.06, -0.08, s * 0.16, -s * 0.48);
        body.add(wingShell, trim);
        // Curved golden mandibles
        body.add(mkMesh(gCone(0.08, 0.42, 5), mats.gold, s * 0.22, 0.46, 0.78, Math.PI * 0.48, -s * 0.44));
        // 6 splayed chitin legs
        addArticulatedLeg(body, s * 0.46, 0.46, 0.32, s, s * 0.38, 0.36, 0.42, 0.08, mats.chitin, mats.gold);
        addArticulatedLeg(body, s * 0.52, 0.46, -0.04, s, 0, 0.42, 0.44, 0.08, mats.chitin, mats.gold);
        addArticulatedLeg(body, s * 0.44, 0.46, -0.4, s, -s * 0.42, 0.38, 0.42, 0.08, mats.chitin, mats.gold);
      }
      const head = mkMesh(gBox(0.44, 0.28, 0.34), mats.gold, 0, 0.5, 0.62);
      const horn = mkMesh(gCone(0.08, 0.36, 4), mats.gold, 0, 0.72, 0.72, 0.52);
      body.add(head, horn);
      const ring = addGroundAura(group, 0.72, 0.94, def.accentHex, 0.48);
      spinParts.push({ obj: ring, axis: 'z', speed: 2.2 });
      break;
    }

    case 'stalker': {
      // Pale Stalker: tall razor-thin hooded wraith with elongated skull mask and mantis claws
      const shroud = mkMesh(gCone(0.42, 1.92, 6), mats.obsidian, 0, 1.06, -0.04);
      const mantle = mkMesh(gBox(0.68, 0.48, 0.34), mats.obsidian, 0, 1.88, -0.02);
      const hood = mkMesh(gCone(0.32, 0.68, 6), mats.dark, 0, 2.38, -0.02, -0.22);
      const mask = mkMesh(gBox(0.24, 0.52, 0.2), mainMat, 0, 2.16, 0.22, 0.14);
      const neck = mkMesh(gCyl(0.08, 0.12, 0.32, 5), mainMat, 0, 1.98, 0.12, 0.35);
      body.add(shroud, mantle, hood, mask, neck);
      // Glowing crimson slit eyes
      for (const s of [-0.065, 0.065]) {
        body.add(mkMesh(gBox(0.055, 0.04, 0.04), accentMat, s, 2.22, 0.34, 0, 0, 0, false));
      }
      // Ultra-long curved mantis claw arms
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.36, 1.9, 0.04);
        arm.add(mkMesh(gBox(0.09, 0.95, 0.09), mainMat, s * 0.14, -0.34, 0.18, -0.5, 0, s * 0.28));
        arm.add(mkMesh(gCone(0.07, 1.18, 4), mats.bone, s * 0.24, -0.68, 0.68, Math.PI * 0.58, -s * 0.15));
        flapParts.push({ obj: arm, axis: 'x', base: 0, amp: 0.2, speed: 4.4, phase: s > 0 ? 0 : Math.PI });
        body.add(arm);
        // Trailing tattered side ribbons
        body.add(mkMesh(gBox(0.14, 1.05, 0.06), mats.obsidian, s * 0.34, 1.08, -0.22, -0.18, 0, s * 0.24));
      }
      break;
    }

    case 'lurker': {
      // Grave Crawler: ultra-low wide flat centipede-arachnid with toxic lime dorsal sacs & 8 legs
      for (let i = 0; i < 4; i++) {
        const z = 0.48 - i * 0.36;
        const w = 0.66 - Math.abs(i - 1.5) * 0.1;
        const seg = mkMesh(gBox(w, 0.26, 0.32), mainMat, 0, 0.3, z);
        const rib = mkMesh(gBox(w + 0.12, 0.1, 0.12), mats.chitin, 0, 0.44, z);
        body.add(seg, rib);
        if (i === 1 || i === 2) {
          for (const s of [-0.18, 0.18]) {
            const sac = mkMesh(gSph(0.11, 6, 5), accentMat, s, 0.49, z, 0, 0, 0, false);
            bobParts.push({ obj: sac, baseY: 0.49, amp: 0.03, speed: 7, phase: i + s });
            body.add(sac);
          }
        }
        // 8 wide splayed legs (2 per segment)
        for (const s of [-1, 1]) {
          addArticulatedLeg(body, s * (w * 0.5), 0.32, z, s, (1.5 - i) * s * 0.16, 0.46, 0.42, 0.07, mats.chitin, accentMat);
        }
      }
      // Low bone-mandible head
      const head = mkMesh(gBox(0.42, 0.22, 0.28), mats.chitin, 0, 0.28, 0.76);
      body.add(head);
      for (const s of [-1, 1]) {
        body.add(mkMesh(gCone(0.06, 0.4, 4), mats.bone, s * 0.18, 0.26, 1.0, Math.PI * 0.5, -s * 0.38));
        body.add(mkMesh(gSph(0.05, 5, 4), accentMat, s * 0.12, 0.38, 0.88, 0, 0, 0, false));
      }
      break;
    }

    case 'howler': {
      // Hollow Howler: gaunt ribcage specter arching backward with huge gaping megaphone scream-jaw
      const shroud = mkMesh(gCone(0.4, 1.15, 6), mainMat, 0, 0.62, -0.1, -0.16);
      const spine = mkMesh(gCyl(0.09, 0.12, 0.85, 5), mats.bone, 0, 1.24, -0.22, -0.34);
      body.add(shroud, spine);
      // Exposed curved ribcage arcs
      for (let i = 0; i < 3; i++) {
        const rib = mkMesh(gTorus(0.28 - i * 0.03, 0.045, 4, 10, Math.PI * 1.45), mats.bone, 0, 1.38 - i * 0.16, -0.04 - i * 0.06, Math.PI * 0.5 + 0.3, 0, Math.PI * 0.78);
        body.add(rib);
      }
      // Flared spiked bone collar framing howling head
      for (let i = 0; i < 5; i++) {
        const ang = (i - 2) * 0.5;
        body.add(mkMesh(gCone(0.07, 0.56, 4), mats.bone, Math.sin(ang) * 0.42, 1.84 + Math.cos(ang) * 0.12, -0.16, -0.5, 0, -ang * 0.9));
      }
      // Oversized megaphone scream head & glowing coral throat
      const cranium = mkMesh(gCyl(0.32, 0.18, 0.44, 7), mainMat, 0, 1.88, 0.18, 0.88);
      const throat = mkMesh(gSph(0.2, 6, 5), accentMat, 0, 1.86, 0.32, 0, 0, 0, false);
      const upperLip = mkMesh(gBox(0.34, 0.08, 0.24), mats.bone, 0, 2.08, 0.42, 0.38);
      const lowerJaw = mkMesh(gBox(0.28, 0.12, 0.28), mats.bone, 0, 1.62, 0.42, 0.96);
      body.add(cranium, throat, upperLip, lowerJaw);
      // Thin clawing arms thrown back
      for (const s of [-1, 1]) {
        const arm = mkMesh(gBox(0.1, 0.68, 0.1), mainMat, s * 0.4, 1.34, 0.14, -0.92, 0, s * 0.35);
        body.add(arm);
      }
      break;
    }

    case 'juggernaut': {
      // Flesh Colossus: towering stitched abomination with furnace-gut cage, club fist, and meat-hook
      const gut = mkMesh(gBox(1.56, 1.24, 1.06), mainMat, 0, 1.48, 0.02);
      const hunch = mkMesh(gDod(0.76), mainMat, 0, 2.2, -0.12);
      hunch.scale.set(1.22, 0.72, 0.95);
      const tinyHead = mkMesh(gBox(0.46, 0.42, 0.46), mats.flesh, 0, 2.48, 0.32);
      const furnaceCore = mkMesh(gSph(0.42, 7, 6), accentMat, 0, 1.38, 0.46, 0, 0, 0, false);
      body.add(gut, hunch, tinyHead, furnaceCore);
      // Vertical iron furnace-gut cage bars
      for (const bx of [-0.28, -0.1, 0.1, 0.28]) {
        body.add(mkMesh(gCyl(0.04, 0.04, 0.88, 5), mats.iron, bx, 1.38, 0.58));
      }
      // Surgical iron staples across upper chest
      for (const sx of [-0.4, -0.15, 0.15, 0.4]) {
        body.add(mkMesh(gBox(0.18, 0.06, 0.08), mats.iron, sx, 1.98, 0.56, 0, 0, 0.18));
      }
      // Glowing eyes
      for (const s of [-0.11, 0.11]) {
        body.add(mkMesh(gSph(0.06, 5, 4), accentMat, s, 2.52, 0.54, 0, 0, 0, false));
      }
      // Heavy pillar legs
      for (const s of [-1, 1]) {
        body.add(mkMesh(gCyl(0.32, 0.38, 0.92, 6), mainMat, s * 0.46, 0.46, 0));
        body.add(mkMesh(gBox(0.48, 0.2, 0.58), mats.dark, s * 0.46, 0.1, 0.08));
      }
      // Massive right club-fist
      const rightArm = new THREE.Group();
      rightArm.position.set(-1.04, 2.02, 0.04);
      rightArm.add(mkMesh(gBox(0.42, 0.88, 0.42), mainMat, 0, -0.38, 0.08, -0.22));
      rightArm.add(mkMesh(gDod(0.42), mats.flesh, -0.04, -0.92, 0.22));
      rightArm.add(mkMesh(gTorus(0.3, 0.06, 4, 8), mats.iron, -0.04, -0.78, 0.22, Math.PI * 0.5));
      flapParts.push({ obj: rightArm, axis: 'x', base: 0, amp: 0.16, speed: 2.8, phase: 0 });
      body.add(rightArm);
      // Left arm with hanging curved meat-hook
      const leftArm = new THREE.Group();
      leftArm.position.set(1.02, 2.02, 0.04);
      leftArm.add(mkMesh(gBox(0.36, 0.84, 0.36), mainMat, 0, -0.36, 0.08, -0.28));
      leftArm.add(mkMesh(gCyl(0.05, 0.05, 0.56, 5), mats.iron, 0, -0.84, 0.24));
      leftArm.add(mkMesh(gTorus(0.24, 0.06, 5, 10, Math.PI * 1.25), mats.iron, 0, -1.16, 0.36, 0, Math.PI * 0.5, -0.6));
      flapParts.push({ obj: leftArm, axis: 'x', base: 0, amp: 0.16, speed: 2.8, phase: Math.PI });
      body.add(leftArm);
      // Dorsal spikes
      for (const s of [-0.36, 0, 0.36]) {
        body.add(mkMesh(gCone(0.11, 0.52, 4), mats.bone, s, 2.52, -0.45, -0.65));
      }
      break;
    }

    case 'weaver': {
      // Night Weaver: hovering 8-legged widow spider-orb with glowing violet hourglass abdomen
      const ceph = mkMesh(gSph(0.36, 7, 6), mainMat, 0, 0.52, 0.32);
      const abdomen = mkMesh(gSph(0.62, 8, 7), mainMat, 0, 0.72, -0.52, 0.28);
      abdomen.scale.set(0.95, 0.9, 1.18);
      // Glowing violet hourglass mark on back
      const hgTop = mkMesh(gCone(0.18, 0.28, 4), accentMat, 0, 1.2, -0.44, -0.35, 0, Math.PI, false);
      const hgBot = mkMesh(gCone(0.18, 0.28, 4), accentMat, 0, 1.12, -0.68, -0.35, 0, 0, false);
      const spinneret = mkMesh(gOct(0.16), accentMat, 0, 0.58, -1.2, 0, 0, 0, false);
      body.add(ceph, abdomen, hgTop, hgBot, spinneret);
      // 4 glowing violet eyes cluster
      for (const ex of [-0.14, -0.05, 0.05, 0.14]) {
        const ey = Math.abs(ex) < 0.08 ? 0.58 : 0.52;
        body.add(mkMesh(gSph(Math.abs(ex) < 0.08 ? 0.065 : 0.045, 5, 4), accentMat, ex, ey, 0.65, 0, 0, 0, false));
      }
      // 8 wide arched spider legs radiating like a floating crown
      for (const s of [-1, 1]) {
        const legConfigs = [
          { z: 0.44, yaw: s * 0.65, l1: 0.68, l2: 0.76 },
          { z: 0.22, yaw: s * 0.22, l1: 0.78, l2: 0.86 },
          { z: 0.0, yaw: -s * 0.2, l1: 0.78, l2: 0.88 },
          { z: -0.24, yaw: -s * 0.62, l1: 0.7, l2: 0.78 },
        ];
        legConfigs.forEach((lc, idx) => {
          const legPivot = new THREE.Group();
          legPivot.position.set(s * 0.28, 0.52, lc.z);
          legPivot.rotation.y = lc.yaw;
          legPivot.add(mkMesh(gBox(lc.l1, 0.06, 0.06), mats.obsidian, s * lc.l1 * 0.48, lc.l1 * 0.28, 0, 0, 0, s * 0.55));
          legPivot.add(mkMesh(gCone(0.04, lc.l2, 4), accentMat, s * (lc.l1 * 0.88 + 0.16), -0.08, 0, 0, 0, Math.PI + s * 0.25, false));
          flapParts.push({ obj: legPivot, axis: 'z', base: 0, amp: 0.16, speed: 5.5, phase: idx * 0.8 + (s > 0 ? 0 : Math.PI) });
          body.add(legPivot);
        });
      }
      break;
    }

    case 'assassin': {
      // Nosferatu Shade: darting bat-cloaked vampire rogue with twin curved crimson sabres
      const torso = mkMesh(gBox(0.56, 0.82, 0.36), mainMat, 0, 1.02, 0.08, 0.34);
      const waist = mkMesh(gBox(0.42, 0.28, 0.3), mats.dark, 0, 0.58, -0.02);
      const head = mkMesh(gDod(0.24), mats.obsidian, 0, 1.56, 0.22);
      const collar = mkMesh(gBox(0.76, 0.44, 0.16), mats.crimson, 0, 1.56, -0.06, -0.32);
      body.add(torso, waist, head, collar);
      for (const s of [-1, 1]) {
        // Pointed swept bat ears
        body.add(mkMesh(gCone(0.07, 0.34, 4), mainMat, s * 0.18, 1.82, 0.16, -0.36, 0, -s * 0.32));
        // Crimson slit eyes
        body.add(mkMesh(gBox(0.09, 0.035, 0.04), accentMat, s * 0.09, 1.58, 0.42, 0, 0, 0, false));
        // Swept jagged bat-wing cape fins
        const wing = new THREE.Group();
        wing.position.set(s * 0.26, 1.24, -0.14);
        wing.add(mkMesh(gBox(0.72, 0.78, 0.07), mats.obsidian, s * 0.36, -0.16, -0.26, 0.14, -s * 0.52, -s * 0.28));
        wing.add(mkMesh(gCone(0.24, 0.65, 4), mats.crimson, s * 0.64, -0.42, -0.44, 0.2, -s * 0.52, -s * 0.92));
        flapParts.push({ obj: wing, axis: 'z', base: 0, amp: 0.18, speed: 6.5, phase: s > 0 ? 0 : Math.PI });
        body.add(wing);
        // Legs leaning in sprint
        body.add(mkMesh(gBox(0.16, 0.52, 0.18), mats.dark, s * 0.16, 0.26, s > 0 ? 0.1 : -0.14, s > 0 ? -0.35 : 0.35));
        // Twin curved crimson sabres swept outward
        const sabre = new THREE.Group();
        sabre.position.set(s * 0.42, 0.98, 0.18);
        sabre.add(mkMesh(gBox(0.06, 0.22, 0.06), mats.gold, 0, 0, 0, 0.45));
        sabre.add(mkMesh(gBox(0.045, 0.98, 0.12), accentMat, s * 0.14, 0.12, -0.38, -1.25, -s * 0.28, -s * 0.18, false));
        body.add(sabre);
      }
      break;
    }

    case 'summoner': {
      // Lich Acolyte: floating crowned skeletal necromancer with spinning bone halo & orbiting shards
      const robe = mkMesh(gCone(0.56, 1.48, 7), mainMat, 0, 0.92, 0);
      const sash = mkMesh(gBox(0.26, 0.98, 0.56), mats.obsidian, 0, 0.88, 0.04);
      const shoulders = mkMesh(gBox(0.94, 0.3, 0.46), mats.dark, 0, 1.56, 0);
      const skull = mkMesh(gDod(0.26), mats.bone, 0, 1.9, 0.08);
      const jaw = mkMesh(gBox(0.22, 0.14, 0.18), mats.bone, 0, 1.72, 0.18);
      body.add(robe, sash, shoulders, skull, jaw);
      for (const s of [-0.09, 0.09]) {
        body.add(mkMesh(gSph(0.055, 5, 4), accentMat, s, 1.93, 0.3, 0, 0, 0, false));
      }
      // Tall notched bone crown
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        body.add(mkMesh(gCone(0.055, i % 2 === 0 ? 0.36 : 0.22, 4), mats.gold, Math.sin(ang) * 0.18, 2.22, Math.cos(ang) * 0.18 + 0.06));
      }
      // Giant spinning spiked bone halo behind head/shoulders
      const halo = new THREE.Group();
      halo.position.set(0, 1.92, -0.34);
      halo.add(mkMesh(gTorus(0.68, 0.055, 5, 16), mats.bone, 0, 0, 0));
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        halo.add(mkMesh(gCone(0.07, 0.34, 4), accentMat, Math.cos(ang) * 0.82, Math.sin(ang) * 0.82, 0, 0, 0, ang - Math.PI * 0.5, false));
      }
      spinParts.push({ obj: halo, axis: 'z', speed: 1.15 });
      body.add(halo);
      // Orbiting rune shards around waist
      const orbit = new THREE.Group();
      orbit.position.set(0, 1.04, 0);
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        orbit.add(mkMesh(gOct(0.15), accentMat, Math.cos(ang) * 0.92, 0, Math.sin(ang) * 0.92, 0, 0, 0, false));
      }
      spinParts.push({ obj: orbit, axis: 'y', speed: 2.0 });
      body.add(orbit);
      // Floating necromancer staff on right
      const staff = mkMesh(gCyl(0.04, 0.05, 1.95, 5), mats.dark, -0.68, 1.24, 0.2, 0.08);
      const staffOrb = mkMesh(gOct(0.18), accentMat, -0.68, 2.26, 0.28, 0, 0, 0, false);
      body.add(staff, staffOrb);
      break;
    }

    case 'shielded': {
      // Bronze Hoplite: broad Greek automaton with crested Corinthian helm, huge tower shield, and spear
      const torso = mkMesh(gBox(0.92, 0.88, 0.62), mainMat, 0, 1.18, 0);
      const cuirass = mkMesh(gBox(0.96, 0.56, 0.68), mats.bronze, 0, 1.28, 0.04);
      const skirt = mkMesh(gCyl(0.46, 0.52, 0.34, 8), mats.leather, 0, 0.64, 0);
      const helm = mkMesh(gCyl(0.28, 0.32, 0.44, 8), mats.bronze, 0, 1.84, 0.04);
      const visor = mkMesh(gBox(0.44, 0.09, 0.14), accentMat, 0, 1.82, 0.3, 0, 0, 0, false);
      // Towering swept crimson-bronze horsehair crest
      const crestBase = mkMesh(gBox(0.12, 0.16, 0.62), mats.bronze, 0, 2.12, -0.02);
      const crestPlume = mkMesh(gBox(0.1, 0.42, 0.78), mats.crimson, 0, 2.34, -0.08, -0.18);
      body.add(torso, cuirass, skirt, helm, visor, crestBase, crestPlume);
      // Greaved legs
      for (const s of [-0.26, 0.26]) {
        body.add(mkMesh(gBox(0.24, 0.56, 0.28), mats.bronze, s, 0.28, 0));
      }
      // Massive curved bronze tower shield across front-left
      const shield = new THREE.Group();
      shield.position.set(0.32, 1.12, 0.54);
      shield.rotation.y = 0.24;
      shield.add(mkMesh(gBox(1.06, 1.48, 0.14), mats.bronze, 0, 0, 0));
      shield.add(mkMesh(gBox(1.14, 0.12, 0.18), mats.gold, 0, 0.66, 0.02));
      shield.add(mkMesh(gBox(1.14, 0.12, 0.18), mats.gold, 0, -0.66, 0.02));
      shield.add(mkMesh(gBox(0.14, 0.88, 0.18), accentMat, 0, 0, 0.05, 0, 0, 0, false));
      body.add(shield);
      // Long leveled bronze spear on right
      const spear = mkMesh(gCyl(0.04, 0.05, 2.35, 5), mats.leather, -0.66, 1.18, 0.45, Math.PI * 0.5);
      const spearTip = mkMesh(gCone(0.11, 0.48, 4), mats.gold, -0.66, 1.18, 1.72, Math.PI * 0.5);
      body.add(spear, spearTip);
      break;
    }

    case 'flyer': {
      // Stone Gargoyle: winged cathedral stone demon with flapping bat-wings, horns, and spade tail
      const chest = mkMesh(gBox(0.68, 0.62, 0.62), mainMat, 0, 0.62, 0.08, 0.45);
      const head = mkMesh(gDod(0.28), mainMat, 0, 1.0, 0.44);
      const snout = mkMesh(gBox(0.24, 0.18, 0.26), mainMat, 0, 0.92, 0.68);
      body.add(chest, head, snout);
      for (const s of [-1, 1]) {
        body.add(mkMesh(gSph(0.055, 5, 4), accentMat, s * 0.11, 1.06, 0.66, 0, 0, 0, false));
        // Curved devil horns
        body.add(mkMesh(gCone(0.08, 0.44, 5), mats.dark, s * 0.22, 1.24, 0.3, -0.65, 0, -s * 0.42));
        // Crouched clawed gargoyle feet
        body.add(mkMesh(gBox(0.16, 0.38, 0.16), mainMat, s * 0.22, 0.26, -0.14, 0.52));
        body.add(mkMesh(gCone(0.07, 0.2, 4), mats.dark, s * 0.22, 0.08, -0.02, Math.PI * 0.55));
        // Wide flapping jagged stone bat-wings
        const wing = new THREE.Group();
        wing.position.set(s * 0.32, 0.78, 0.02);
        wing.add(mkMesh(gBox(1.18, 0.08, 0.62), mainMat, s * 0.6, 0.12, -0.08, 0.12, 0, s * 0.26));
        wing.add(mkMesh(gBox(0.76, 0.06, 0.54), mainMat, s * 1.24, 0.24, -0.22, 0.18, -s * 0.26, -s * 0.16));
        wing.add(mkMesh(gCone(0.06, 0.34, 4), accentMat, s * 0.88, 0.38, 0.18, 0, 0, -s * 0.45, false));
        flapParts.push({ obj: wing, axis: 'z', base: 0, amp: 0.58, speed: 9.2, phase: s > 0 ? 0 : Math.PI });
        body.add(wing);
      }
      // Forked spade tail
      const tail = mkMesh(gCyl(0.04, 0.08, 0.92, 5), mainMat, 0, 0.4, -0.58, 1.22);
      const spade = mkMesh(gCone(0.16, 0.32, 4), mats.dark, 0, 0.22, -1.04, -Math.PI * 0.5);
      body.add(tail, spade);
      break;
    }

    case 'splitter': {
      // Charybdis Husk: bloated 4-legged abyssal brood-pod bursting with glowing green larva sacs
      const pod = mkMesh(gSph(0.68, 8, 6), mainMat, 0, 0.68, 0);
      pod.scale.set(1.15, 0.82, 1.18);
      body.add(pod);
      // Cracked bone-rib cage arching over top like open jaws
      for (const rz of [-0.34, 0, 0.34]) {
        const rib = mkMesh(gTorus(0.66, 0.08, 5, 10, Math.PI * 1.2), mats.bone, 0, 0.72, rz, 0, 0, -Math.PI * 0.1);
        body.add(rib);
      }
      // 3 oversized bobbing glowing larva sacs bulging out from cracked seams
      const sacPos: Array<[number, number, number, number]> = [
        [0, 1.14, 0.12, 0.3],
        [-0.36, 0.98, -0.22, 0.24],
        [0.36, 0.98, -0.18, 0.25],
      ];
      sacPos.forEach(([x, y, z, r], i) => {
        const sac = mkMesh(gSph(r, 7, 6), accentMat, x, y, z, 0, 0, 0, false);
        bobParts.push({ obj: sac, baseY: y, amp: 0.07, speed: 6 + i, phase: i * 1.7 });
        body.add(sac);
      });
      // Wide toothed maw slit at front
      body.add(mkMesh(gBox(0.58, 0.18, 0.18), mats.dark, 0, 0.54, 0.74));
      for (const tx of [-0.2, -0.07, 0.07, 0.2]) {
        body.add(mkMesh(gCone(0.04, 0.14, 4), mats.bone, tx, 0.62, 0.82, Math.PI));
      }
      // 4 stubby crab-like brace legs
      for (const s of [-1, 1]) {
        addArticulatedLeg(body, s * 0.6, 0.46, 0.34, s, s * 0.35, 0.38, 0.42, 0.12, mainMat, mats.bone);
        addArticulatedLeg(body, s * 0.6, 0.46, -0.34, s, -s * 0.35, 0.38, 0.42, 0.12, mainMat, mats.bone);
      }
      break;
    }

    case 'buffer': {
      // Banshee Herald: floating veiled matron with crescent mourning headdress, twin sonic rings, and lantern crown
      const skirt = mkMesh(gCone(0.58, 1.44, 8), mainMat, 0, 0.84, 0);
      const torso = mkMesh(gBox(0.56, 0.52, 0.36), mats.dark, 0, 1.48, 0);
      const head = mkMesh(gSph(0.24, 7, 6), mats.linen, 0, 1.9, 0.04);
      // Tall crescent mourning headdress framing veiled face
      const crest = mkMesh(gTorus(0.46, 0.09, 5, 12, Math.PI), mats.gold, 0, 2.02, -0.08, 0, 0, 0);
      const veil = mkMesh(gBox(0.36, 0.44, 0.06), mats.linen, 0, 1.84, 0.26, 0.08);
      body.add(skirt, torso, head, crest, veil);
      // Glowing floating brass lantern crown held aloft overhead
      const lantern = new THREE.Group();
      lantern.position.set(0, 2.66, 0);
      lantern.add(mkMesh(gOct(0.2), accentMat, 0, 0, 0, 0, 0, 0, false));
      lantern.add(mkMesh(gCyl(0.18, 0.14, 0.08, 6), mats.gold, 0, 0.22, 0));
      lantern.add(mkMesh(gCyl(0.14, 0.18, 0.08, 6), mats.gold, 0, -0.22, 0));
      bobParts.push({ obj: lantern, baseY: 2.66, amp: 0.1, speed: 3.5, phase: 0 });
      body.add(lantern);
      // Twin counter-spinning golden sonic rings around mid-torso
      const ringA = mkMesh(gTorus(0.96, 0.045, 5, 22), mats.gold, 0, 1.24, 0, Math.PI * 0.42);
      const ringB = mkMesh(gTorus(0.76, 0.045, 5, 20), accentMat, 0, 1.32, 0, -Math.PI * 0.36, 0, 0, false);
      spinParts.push({ obj: ringA, axis: 'y', speed: 1.55 });
      spinParts.push({ obj: ringB, axis: 'y', speed: -2.05 });
      body.add(ringA, ringB);
      // Swept spectral sleeve arms
      for (const s of [-1, 1]) {
        body.add(mkMesh(gBox(0.24, 0.72, 0.16), mainMat, s * 0.48, 1.44, 0.04, 0, 0, -s * 0.42));
      }
      addGroundAura(group, 1.05, 1.22, def.accentHex, 0.34);
      break;
    }

    case 'elite': {
      // Dullahan Knight: headless armored champion holding floating flaming crowned skull + massive greatsword
      const cuirass = mkMesh(gBox(1.16, 1.12, 0.74), mainMat, 0, 1.52, 0);
      const waist = mkMesh(gCyl(0.48, 0.56, 0.44, 8), mats.dark, 0, 0.88, 0);
      const neckStump = mkMesh(gCyl(0.2, 0.24, 0.22, 7), mats.dark, 0, 2.12, 0);
      const neckFlame = mkMesh(gCone(0.18, 0.38, 6), accentMat, 0, 2.34, 0, 0, 0, 0, false);
      body.add(cuirass, waist, neckStump, neckFlame);
      // Armored legs & tattered crimson cape
      const cape = mkMesh(gBox(1.06, 1.64, 0.1), mats.crimson, 0, 1.16, -0.44, 0.16);
      body.add(cape);
      for (const s of [-1, 1]) {
        body.add(mkMesh(gBox(0.32, 0.82, 0.36), mats.iron, s * 0.34, 0.41, 0));
        // Broad horned steel pauldrons
        body.add(mkMesh(gDod(0.42), mainMat, s * 0.78, 1.94, 0));
        body.add(mkMesh(gCone(0.14, 0.56, 5), mats.gold, s * 0.96, 2.32, 0, 0, 0, -s * 0.52));
        body.add(mkMesh(gBox(0.28, 0.82, 0.3), mats.iron, s * 0.82, 1.32, 0.14, -0.35));
      }
      // Floating flaming crowned skull bobbing beside left shoulder
      const headGroup = new THREE.Group();
      headGroup.position.set(0.96, 1.56, 0.52);
      headGroup.add(mkMesh(gDod(0.28), mats.bone, 0, 0, 0));
      headGroup.add(mkMesh(gCone(0.22, 0.48, 5), accentMat, 0, 0.34, -0.04, 0, 0, 0, false));
      for (const ex of [-0.09, 0.09]) {
        headGroup.add(mkMesh(gSph(0.055, 5, 4), accentMat, ex, 0.04, 0.24, 0, 0, 0, false));
      }
      bobParts.push({ obj: headGroup, baseY: 1.56, amp: 0.14, speed: 4.5, phase: 0 });
      body.add(headGroup);
      // Massive notched greatsword raised diagonally across right side
      const sword = new THREE.Group();
      sword.position.set(-0.92, 1.18, 0.36);
      sword.rotation.set(0.32, 0, 0.16);
      sword.add(mkMesh(gBox(0.46, 0.12, 0.16), mats.gold, 0, 0.22, 0));
      sword.add(mkMesh(gBox(0.18, 2.15, 0.09), mats.iron, 0, 1.32, 0));
      sword.add(mkMesh(gBox(0.06, 2.02, 0.11), accentMat, 0, 1.32, 0.02, 0, 0, 0, false));
      body.add(sword);
      // Spinning golden champion crown halo overhead
      const crown = mkMesh(gTorus(0.76, 0.06, 5, 16), mats.gold, 0, 2.66, 0, Math.PI * 0.5);
      spinParts.push({ obj: crown, axis: 'z', speed: 1.8 });
      body.add(crown);
      addGroundAura(group, 1.0, 1.24, def.accentHex, 0.52);
      break;
    }

    case 'miniboss': {
      // Talos Sentinel: colossal bronze Greek forge-automaton with furnace torso, steam-braziers & piston fists
      const torso = mkMesh(gCyl(1.06, 0.88, 1.58, 8), mats.bronze, 0, 2.08, 0);
      const waist = mkMesh(gCyl(0.72, 0.88, 0.56, 8), mainMat, 0, 1.18, 0);
      const furnaceCore = mkMesh(gOct(0.56), accentMat, 0, 2.06, 0.56, 0, 0, 0, false);
      spinParts.push({ obj: furnaceCore, axis: 'y', speed: 2.6 });
      body.add(torso, waist, furnaceCore);
      // Vertical furnace grate bars framing glowing magma chest
      for (const gx of [-0.42, -0.14, 0.14, 0.42]) {
        body.add(mkMesh(gBox(0.09, 1.08, 0.12), mats.dark, gx, 2.06, 0.94));
      }
      // Crested archaic sentinel helm
      const helm = mkMesh(gCyl(0.42, 0.48, 0.68, 8), mats.bronze, 0, 3.22, 0.06);
      const visor = mkMesh(gBox(0.68, 0.13, 0.18), accentMat, 0, 3.22, 0.44, 0, 0, 0, false);
      const crest = mkMesh(gBox(0.18, 0.56, 0.96), mats.gold, 0, 3.68, -0.08, -0.14);
      body.add(helm, visor, crest);
      // Riveted waist skirt plates
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        body.add(mkMesh(gBox(0.46, 0.58, 0.12), mats.bronze, Math.sin(ang) * 0.82, 0.96, Math.cos(ang) * 0.82, 0.14, ang));
      }
      for (const s of [-1, 1]) {
        // Twin shoulder steam-brazier smokestacks with glowing coals
        const stack = mkMesh(gCyl(0.24, 0.3, 0.88, 7), mats.dark, s * 1.18, 3.04, -0.12);
        const coal = mkMesh(gOct(0.26), accentMat, s * 1.18, 3.58, -0.12, 0, 0, 0, false);
        body.add(stack, coal);
        // Massive tree-trunk armored legs
        body.add(mkMesh(gCyl(0.4, 0.48, 1.04, 7), mats.bronze, s * 0.56, 0.52, 0));
        body.add(mkMesh(gBox(0.66, 0.24, 0.78), mats.dark, s * 0.56, 0.12, 0.12));
        // Enormous piston crusher fists hanging past knees
        const arm = new THREE.Group();
        arm.position.set(s * 1.38, 2.38, 0.08);
        arm.add(mkMesh(gDod(0.48), mats.bronze, 0, 0.12, 0));
        arm.add(mkMesh(gCyl(0.28, 0.32, 0.96, 6), mainMat, 0, -0.62, 0.08, -0.18));
        arm.add(mkMesh(gBox(0.76, 0.78, 0.76), mats.bronze, 0, -1.24, 0.22));
        arm.add(mkMesh(gBox(0.82, 0.18, 0.82), accentMat, 0, -1.48, 0.22, 0, 0, 0, false));
        flapParts.push({ obj: arm, axis: 'x', base: 0, amp: 0.14, speed: 2.2, phase: s > 0 ? 0 : Math.PI });
        body.add(arm);
      }
      const aura = addGroundAura(group, 1.48, 1.78, def.accentHex, 0.58);
      spinParts.push({ obj: aura, axis: 'z', speed: 0.9 });
      break;
    }
  }

  return {
    group,
    body,
    mainMat,
    accentMat,
    baseColor: def.colorHex,
    baseEmissive: 0x000000,
    spinParts: spinParts.length > 0 ? spinParts : undefined,
    flapParts: flapParts.length > 0 ? flapParts : undefined,
    bobParts: bobParts.length > 0 ? bobParts : undefined,
  };
}
