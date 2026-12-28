import * as THREE from 'three';
import { applyFresnelRim } from './graphics';

export interface HeroBones {
  hips: THREE.Object3D | null;
  spine: THREE.Object3D | null;
  chest: THREE.Object3D | null;
  head: THREE.Object3D | null;
  upperArmL: THREE.Object3D | null;
  upperArmR: THREE.Object3D | null;
  handL: THREE.Object3D | null;
  handR: THREE.Object3D | null;
  upperLegL: THREE.Object3D | null;
  upperLegR: THREE.Object3D | null;
}

export interface HeroSilhouetteController {
  /** All per-instance materials created for attachments (disposed on cleanup). */
  materials: THREE.Material[];
  /** Primary materials that should participate in hit-flash feedback. */
  flashMaterials: THREE.MeshStandardMaterial[];
  /** Root-level custom scale applied to the loaded GLB model. */
  modelScale: THREE.Vector3;
  /** Call BEFORE mixer.update(dt) to undo additive spine hunch from the previous frame. */
  beforeMixerUpdate: () => void;
  /** Call AFTER mixer.update(dt) to enforce custom body proportions, hunch, and ground offset. */
  applyProportions: () => void;
  /** Secondary motion for capes, floating grimoires, Tesla coils, censer, wisps, ankh, chalice. */
  updateSecondary: (elapsed: number, speed: number, attacking: boolean) => void;
  /** Cleanup all added attachment groups and dispose per-instance materials. */
  dispose: () => void;
}

const geoCache = new Map<string, THREE.BufferGeometry>();

function cachedGeo(key: string, create: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let geo = geoCache.get(key);
  if (!geo) {
    geo = create();
    geo.userData.shared = true;
    geoCache.set(key, geo);
  }
  return geo;
}

function makeMat(
  out: THREE.Material[],
  flashOut: THREE.MeshStandardMaterial[] | null,
  params: THREE.MeshStandardMaterialParameters,
  rimHex?: number,
  rimStrength = 0.24,
  rimPower = 2.9
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial(params);
  if (rimHex !== undefined) {
    applyFresnelRim(mat, rimHex, rimStrength, rimPower);
  }
  out.push(mat);
  if (flashOut) flashOut.push(mat);
  return mat;
}

function shadowMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  cast = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = false;
  m.frustumCulled = false;
  return m;
}

/**
 * Matches BOTH raw Blender names ("handslot.r") and GLTFLoader-sanitized names ("handslotr").
 * This prevents weapons/offhands/pauldrons from silently falling back to the model origin.
 */
function findBone(root: THREE.Object3D, name: string): THREE.Object3D | null {
  const sanitized = THREE.PropertyBinding.sanitizeNodeName(name);
  let found: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (found) return;
    if (o.name === name || o.name === sanitized || o.name.replace(/\./g, '') === sanitized) {
      found = o;
    }
  });
  if (!found) {
    root.traverse((o) => {
      if (found) return;
      const sk = o as THREE.SkinnedMesh;
      if (sk.isSkinnedMesh && sk.skeleton) {
        const bone = sk.skeleton.bones.find(
          (b) => b.name === name || b.name === sanitized || b.name.replace(/\./g, '') === sanitized
        );
        if (bone) found = bone;
      }
    });
  }
  if (!found) {
    console.warn(`[heroSilhouettes] Bone not found: ${name} (sanitized: ${sanitized})`);
  }
  return found;
}

export function extractHeroBones(model: THREE.Object3D): HeroBones {
  return {
    hips: findBone(model, 'hips'),
    spine: findBone(model, 'spine'),
    chest: findBone(model, 'chest'),
    head: findBone(model, 'head'),
    upperArmL: findBone(model, 'upperarm.l'),
    upperArmR: findBone(model, 'upperarm.r'),
    handL: findBone(model, 'handslot.l'),
    handR: findBone(model, 'handslot.r'),
    upperLegL: findBone(model, 'upperleg.l'),
    upperLegR: findBone(model, 'upperleg.r'),
  };
}

interface ProportionSpec {
  modelScale: [number, number, number];
  chestScale?: [number, number, number];
  headScale?: [number, number, number];
  armScale?: [number, number, number];
  legScale?: [number, number, number];
  /** Forward spine pitch in radians (positive hunches forward). */
  spineHunchX?: number;
  /** Offset in local units after compensating for legScaleY. */
  extraGroundOffset?: number;
}

const _hunchQuat = new THREE.Quaternion();
const _hunchEuler = new THREE.Euler();

function makeExtrudedGeo(
  key: string,
  points: Array<[number, number]>,
  depth = 0.055
): THREE.BufferGeometry {
  return cachedGeo(key, () => {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i][0], points[i][1]);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.35,
      bevelSize: depth * 0.25,
      bevelSegments: 1,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  });
}

function makeTubeGeo(
  key: string,
  pts: Array<[number, number, number]>,
  radius: number,
  tubularSegments = 14,
  radialSegments = 7
): THREE.BufferGeometry {
  return cachedGeo(key, () => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  });
}

// --- 1. Abraham Van Helsing (wanderer) — REDONE ---
// Gothic witch-hunter: wide low-pulled pilgrim hat, scarf-covered shadowed face w/ glowing eyes & monocle,
// armored leather shoulder mantle, flared 3D duster coat, stake quiver, raised horizontal arbalest, censer.
function buildVanHelsing(
  bones: HeroBones,
  attach: (bone: THREE.Object3D | null, obj: THREE.Object3D) => void,
  mats: THREE.Material[],
  flashMats: THREE.MeshStandardMaterial[]
): { spec: ProportionSpec; update: (t: number, speed: number, attacking: boolean) => void } {
  const coatMat = makeMat(mats, flashMats, { color: 0x26211e, roughness: 0.9, metalness: 0.05 }, 0xb89660, 0.22, 3.0);
  const leatherMat = makeMat(mats, flashMats, { color: 0x4f3523, roughness: 0.8, metalness: 0.08 }, 0xc2955d, 0.18, 3.2);
  const scarfMat = makeMat(mats, flashMats, { color: 0x3b181b, roughness: 0.94, metalness: 0.02 }, 0x8f3434, 0.2, 3.2);
  const silverMat = makeMat(mats, null, { color: 0xaab4bf, roughness: 0.28, metalness: 0.86 });
  const brassMat = makeMat(mats, null, { color: 0xb08642, roughness: 0.34, metalness: 0.8 });
  const woodMat = makeMat(mats, null, { color: 0x452b19, roughness: 0.9, metalness: 0.03 });
  const eyeMat = makeMat(mats, null, { color: 0xfde68a, emissive: 0xd99b26, emissiveIntensity: 1.25, roughness: 0.2 });

  // Head: wrapped dark hunter scarf concealing mouth/chin + shadowed upper cowl + glowing eyes + brass monocle
  const headRig = new THREE.Group();
  const faceMask = shadowMesh(cachedGeo('vh2_mask', () => new THREE.CylinderGeometry(0.39, 0.37, 0.34, 12)), scarfMat);
  faceMask.position.set(0, -0.02, 0.05);
  headRig.add(faceMask);
  // Shadow visor strip hiding cartoon eyes/brows cleanly
  const visor = shadowMesh(cachedGeo('vh2_visor', () => new THREE.BoxGeometry(0.68, 0.20, 0.18)), coatMat);
  visor.position.set(0, 0.22, 0.36);
  headRig.add(visor);
  for (const side of [-1, 1]) {
    const eye = shadowMesh(cachedGeo('vh2_eye', () => new THREE.BoxGeometry(0.11, 0.055, 0.04)), eyeMat, false);
    eye.position.set(side * 0.16, 0.22, 0.46);
    headRig.add(eye);
  }
  const monocle = shadowMesh(cachedGeo('vh2_mono', () => new THREE.TorusGeometry(0.105, 0.022, 6, 12)), brassMat);
  monocle.position.set(0.16, 0.22, 0.47);
  headRig.add(monocle);

  // Iconic broad low-pulled Pilgrim / Witch-Hunter Hat
  const hat = new THREE.Group();
  hat.position.set(0, 0.36, 0.02);
  hat.rotation.x = 0.08;
  const brim = shadowMesh(cachedGeo('vh2_brim', () => new THREE.CylinderGeometry(0.92, 0.96, 0.065, 16)), coatMat);
  brim.scale.set(1.04, 1, 1.0);
  hat.add(brim);
  const crown = shadowMesh(cachedGeo('vh2_crown', () => new THREE.CylinderGeometry(0.30, 0.46, 0.62, 12)), coatMat);
  crown.position.y = 0.32;
  hat.add(crown);
  const band = shadowMesh(cachedGeo('vh2_band', () => new THREE.CylinderGeometry(0.455, 0.47, 0.11, 12)), leatherMat);
  band.position.y = 0.11;
  hat.add(band);
  const buckle = shadowMesh(cachedGeo('vh2_buckle', () => new THREE.BoxGeometry(0.20, 0.16, 0.08)), silverMat);
  buckle.position.set(0, 0.11, 0.46);
  hat.add(buckle);
  headRig.add(hat);
  attach(bones.head, headRig);

  // Layered armored leather shoulder mantle (pellegrina) + upturned scarf collar
  const mantle = shadowMesh(
    cachedGeo('vh2_mantle', () => new THREE.CylinderGeometry(0.40, 0.68, 0.38, 12, 1, false)),
    leatherMat
  );
  mantle.position.set(0, 0.18, 0);
  attach(bones.chest, mantle);

  const scarfFold = shadowMesh(cachedGeo('vh2_sfold', () => new THREE.TorusGeometry(0.38, 0.11, 7, 14)), scarfMat);
  scarfFold.rotation.x = Math.PI * 0.5;
  scarfFold.position.set(0, 0.34, 0.02);
  attach(bones.chest, scarfFold);

  // Trailing scarf ribbon fluttering behind back
  const scarfTailPivot = new THREE.Group();
  scarfTailPivot.position.set(-0.18, 0.30, -0.34);
  const scarfTail = shadowMesh(
    makeExtrudedGeo('vh2_stail', [[-0.10, 0], [0.10, 0], [0.22, -0.88], [-0.04, -0.78], [-0.16, -0.96]], 0.04),
    scarfMat
  );
  scarfTail.rotation.x = 0.25;
  scarfTailPivot.add(scarfTail);
  attach(bones.chest, scarfTailPivot);

  // Diagonal 3D hexagonal stake quiver + silver-tipped bolts on back
  const quiver = new THREE.Group();
  quiver.position.set(0.14, 0.16, -0.44);
  quiver.rotation.set(0.12, 0, -0.45);
  const qTube = shadowMesh(cachedGeo('vh2_quiver', () => new THREE.CylinderGeometry(0.14, 0.10, 0.80, 6)), leatherMat);
  quiver.add(qTube);
  for (let i = -1; i <= 1; i++) {
    const stake = shadowMesh(cachedGeo('vh2_stake', () => new THREE.ConeGeometry(0.045, 0.38, 6)), silverMat);
    stake.position.set(i * 0.065, 0.48, (i % 2) * 0.03);
    quiver.add(stake);
  }
  attach(bones.chest, quiver);

  // Sculpted 3D flared duster coat skirt (wraps fully around hips — NOT flat paper strips!)
  const coatSkirt = shadowMesh(
    cachedGeo('vh2_skirt', () => new THREE.CylinderGeometry(0.36, 0.62, 0.64, 12, 1, false)),
    coatMat
  );
  coatSkirt.position.set(0, -0.22, -0.02);
  attach(bones.hips, coatSkirt);
  const belt = shadowMesh(cachedGeo('vh2_belt', () => new THREE.CylinderGeometry(0.41, 0.41, 0.12, 12)), leatherMat);
  belt.position.set(0, 0.06, 0);
  attach(bones.hips, belt);

  // Heavy raised Cross-Stake Arbalest on handslot.r (projects FORWARD, well above ground!)
  const arbalest = new THREE.Group();
  arbalest.rotation.set(0, Math.PI * 0.5, 0);
  const stock = shadowMesh(cachedGeo('vh2_stock', () => new THREE.BoxGeometry(0.13, 0.15, 1.18)), woodMat);
  stock.position.set(0, 0.10, 0.38);
  arbalest.add(stock);
  const prod = shadowMesh(
    makeTubeGeo(
      'vh2_prod',
      [[-0.82, 0.10, 0.58], [-0.46, 0.10, 0.90], [0, 0.10, 0.96], [0.46, 0.10, 0.90], [0.82, 0.10, 0.58]],
      0.052,
      14,
      6
    ),
    silverMat
  );
  arbalest.add(prod);
  const bowString = shadowMesh(cachedGeo('vh2_string', () => new THREE.BoxGeometry(1.56, 0.022, 0.022)), eyeMat, false);
  bowString.position.set(0, 0.10, 0.58);
  arbalest.add(bowString);
  const boltShaft = shadowMesh(cachedGeo('vh2_bolt', () => new THREE.CylinderGeometry(0.028, 0.028, 1.05, 6)), silverMat);
  boltShaft.rotation.x = Math.PI * 0.5;
  boltShaft.position.set(0, 0.19, 0.62);
  arbalest.add(boltShaft);
  const boltTip = shadowMesh(cachedGeo('vh2_tip', () => new THREE.OctahedronGeometry(0.085, 0)), eyeMat, false);
  boltTip.scale.set(0.8, 0.8, 1.7);
  boltTip.position.set(0, 0.19, 1.18);
  arbalest.add(boltTip);
  attach(bones.handR, arbalest);

  // Hanging brass hunter lantern on handslot.l
  const lantern = new THREE.Group();
  lantern.position.set(0, 0.10, 0.08);
  const lCap = shadowMesh(cachedGeo('vh2_lcap', () => new THREE.ConeGeometry(0.14, 0.14, 6)), brassMat);
  lCap.position.y = 0.20;
  const lCore = shadowMesh(cachedGeo('vh2_lcore', () => new THREE.CylinderGeometry(0.095, 0.08, 0.22, 6)), eyeMat, false);
  const lBase = shadowMesh(cachedGeo('vh2_lbase', () => new THREE.CylinderGeometry(0.12, 0.09, 0.06, 6)), brassMat);
  lBase.position.y = -0.14;
  lantern.add(lCap, lCore, lBase);
  attach(bones.handL, lantern);

  return {
    spec: {
      modelScale: [0.96, 1.0, 0.96],
      chestScale: [0.98, 1.04, 0.94],
      headScale: [0.96, 0.98, 0.96],
      armScale: [0.94, 1.0, 0.94],
      legScale: [0.96, 1.06, 0.96],
      spineHunchX: 0.05,
    },
    update: (t, speed) => {
      scarfTailPivot.rotation.x = 0.18 + Math.min(speed / 11, 1) * 0.45 + Math.sin(t * 4.2) * 0.08;
      lantern.rotation.z = Math.sin(t * 3.1) * (0.08 + Math.min(speed / 16, 0.22));
    },
  };
}

// --- 2. Thor Odinson (berserker) — KEPT (user liked him!), now with REAL shoulder pauldrons & hand-mounted Mjolnir! ---
function buildThor(
  bones: HeroBones,
  attach: (bone: THREE.Object3D | null, obj: THREE.Object3D) => void,
  mats: THREE.Material[],
  flashMats: THREE.MeshStandardMaterial[]
): { spec: ProportionSpec; update: (t: number, speed: number, attacking: boolean) => void } {
  const steelMat = makeMat(mats, flashMats, { color: 0x8b9bad, roughness: 0.30, metalness: 0.84 }, 0x67bef5, 0.24, 2.8);
  const crimsonMat = makeMat(mats, flashMats, { color: 0x7d1a1a, roughness: 0.9, metalness: 0.04 }, 0xcc4444, 0.2, 3.0);
  const furMat = makeMat(mats, null, { color: 0xb8af98, roughness: 0.96, metalness: 0.0 });
  const beardMat = makeMat(mats, null, { color: 0xb05d1e, roughness: 0.92, metalness: 0.02 });
  const woodMat = makeMat(mats, null, { color: 0x4b321d, roughness: 0.88, metalness: 0.05 });
  const stormMat = makeMat(mats, null, {
    color: 0x99e2ff,
    emissive: 0x2ba4e0,
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.1,
  });

  const helm = new THREE.Group();
  helm.position.set(0, 0.40, 0);
  const dome = shadowMesh(cachedGeo('th_dome', () => new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)), steelMat);
  helm.add(dome);
  const rim = shadowMesh(cachedGeo('th_rim', () => new THREE.TorusGeometry(0.45, 0.07, 6, 14)), steelMat);
  rim.rotation.x = Math.PI * 0.5;
  helm.add(rim);
  const noseGuard = shadowMesh(cachedGeo('th_nose', () => new THREE.BoxGeometry(0.09, 0.34, 0.10)), steelMat);
  noseGuard.position.set(0, -0.10, 0.44);
  helm.add(noseGuard);
  const hornGeo = makeTubeGeo(
    'th_horn',
    [[0, 0, 0], [0.22, 0.08, -0.04], [0.42, 0.32, 0.04], [0.46, 0.62, 0.18]],
    0.095,
    10,
    7
  );
  const hornL = shadowMesh(hornGeo, furMat);
  hornL.position.set(0.36, 0.08, 0);
  const hornR = shadowMesh(hornGeo, furMat);
  hornR.scale.x = -1;
  hornR.position.set(-0.36, 0.08, 0);
  helm.add(hornL, hornR);
  const beard = new THREE.Group();
  beard.position.set(0, -0.34, 0.34);
  const beardMain = shadowMesh(cachedGeo('th_beard', () => new THREE.BoxGeometry(0.56, 0.46, 0.24)), beardMat);
  beard.add(beardMain);
  const braidL = shadowMesh(cachedGeo('th_braid', () => new THREE.ConeGeometry(0.11, 0.38, 6)), beardMat);
  braidL.rotation.x = Math.PI;
  braidL.position.set(0.18, -0.34, 0.03);
  const braidR = braidL.clone();
  braidR.position.x = -0.18;
  beard.add(braidL, braidR);
  helm.add(beard);
  attach(bones.head, helm);

  const buildPauldron = (side: number) => {
    const p = new THREE.Group();
    p.position.set(side * 0.06, 0.05, 0);
    const shell = shadowMesh(cachedGeo('th_pauldron', () => new THREE.SphereGeometry(0.32, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.6)), steelMat);
    shell.rotation.z = -side * 0.42;
    p.add(shell);
    for (let i = 0; i < 2; i++) {
      const spike = shadowMesh(cachedGeo('th_pspike', () => new THREE.ConeGeometry(0.075, 0.34, 5)), steelMat);
      spike.position.set(side * (0.12 + i * 0.12), 0.26 - i * 0.06, (i - 0.5) * 0.10);
      spike.rotation.z = -side * (0.55 + i * 0.35);
      p.add(spike);
    }
    return p;
  };
  attach(bones.upperArmL, buildPauldron(1));
  attach(bones.upperArmR, buildPauldron(-1));

  const mantle = shadowMesh(cachedGeo('th_mantle', () => new THREE.TorusGeometry(0.46, 0.15, 7, 14)), furMat);
  mantle.rotation.x = Math.PI * 0.5;
  mantle.scale.set(1.22, 0.88, 1.0);
  mantle.position.set(0, 0.24, -0.02);
  attach(bones.chest, mantle);

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.24, -0.32);
  const capeGeo = makeExtrudedGeo(
    'th_cape',
    [[-0.46, 0], [0.46, 0], [0.68, -1.25], [0.22, -1.16], [0, -1.32], [-0.22, -1.16], [-0.68, -1.25]],
    0.055
  );
  const cape = shadowMesh(capeGeo, crimsonMat);
  cape.rotation.x = 0.22;
  capePivot.add(cape);
  attach(bones.chest, capePivot);

  const hammer = new THREE.Group();
  hammer.rotation.set(0, Math.PI, 0);
  const shaft = shadowMesh(cachedGeo('th_shaft', () => new THREE.CylinderGeometry(0.065, 0.08, 1.05, 8)), woodMat);
  shaft.position.y = 0.44;
  hammer.add(shaft);
  const pommel = shadowMesh(cachedGeo('th_pommel', () => new THREE.DodecahedronGeometry(0.11, 0)), steelMat);
  pommel.position.y = -0.10;
  hammer.add(pommel);
  const head = shadowMesh(cachedGeo('th_head', () => new THREE.BoxGeometry(0.56, 0.50, 0.90)), steelMat);
  head.position.y = 0.96;
  hammer.add(head);
  const headBand = shadowMesh(cachedGeo('th_hband', () => new THREE.BoxGeometry(0.60, 0.54, 0.22)), stormMat, false);
  headBand.position.y = 0.96;
  hammer.add(headBand);
  const spark = shadowMesh(cachedGeo('th_spark', () => new THREE.OctahedronGeometry(0.13, 0)), stormMat, false);
  spark.position.set(0, 1.38, 0);
  hammer.add(spark);
  attach(bones.handR, hammer);

  return {
    spec: {
      modelScale: [1.14, 1.10, 1.10],
      chestScale: [1.30, 1.08, 1.20],
      headScale: [0.86, 0.86, 0.86],
      armScale: [1.24, 1.06, 1.24],
      legScale: [1.12, 1.06, 1.12],
    },
    update: (t, speed, attacking) => {
      capePivot.rotation.x = 0.16 + Math.min(speed / 12, 1) * 0.48 + Math.sin(t * 3.8) * 0.06;
      spark.rotation.y = t * 5.0;
      spark.scale.setScalar(attacking ? 1.5 : 0.72 + Math.sin(t * 7.5) * 0.16);
    },
  };
}

// --- 3. Morgan le Fay (arcanist) — REDONE ---
// Dark-fae Arthurian sorceress: twin sweeping sculpted obsidian horns (Maleficent/Morgana silhouette!),
// shadowed veil mask w/ glowing violet eyes, tiered ruffled bell-skirt, raven-feather fan, upright eclipse staff & grimoire.
function buildMorgan(
  bones: HeroBones,
  attach: (bone: THREE.Object3D | null, obj: THREE.Object3D) => void,
  mats: THREE.Material[],
  flashMats: THREE.MeshStandardMaterial[]
): { spec: ProportionSpec; update: (t: number, speed: number, attacking: boolean) => void } {
  const obsidianMat = makeMat(mats, flashMats, { color: 0x1c1524, roughness: 0.72, metalness: 0.25 }, 0x9b64e0, 0.26, 2.8);
  const robeMat = makeMat(mats, flashMats, { color: 0x331b4a, roughness: 0.9, metalness: 0.06 }, 0xa871e8, 0.24, 2.9);
  const goldMat = makeMat(mats, null, { color: 0xb88f3d, roughness: 0.30, metalness: 0.84 });
  const violetMat = makeMat(mats, null, {
    color: 0xd8a8ff,
    emissive: 0x9333ea,
    emissiveIntensity: 1.3,
    roughness: 0.16,
    metalness: 0.1,
  });

  // Sculpted obsidian horned crown + dark face veil (ZERO smiling boy face!)
  const headRig = new THREE.Group();
  const helmCap = shadowMesh(
    cachedGeo('mg2_cap', () => new THREE.SphereGeometry(0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    obsidianMat
  );
  helmCap.position.y = 0.28;
  headRig.add(helmCap);
  // Dark shadowed veil concealing mouth & lower face
  const veil = shadowMesh(cachedGeo('mg2_veil', () => new THREE.CylinderGeometry(0.39, 0.36, 0.34, 12)), obsidianMat);
  veil.position.set(0, -0.02, 0.06);
  headRig.add(veil);
  // Glowing violet eyes peeking beneath circlet
  const circlet = shadowMesh(cachedGeo('mg2_circ', () => new THREE.TorusGeometry(0.44, 0.042, 6, 14)), goldMat);
  circlet.rotation.x = Math.PI * 0.5;
  circlet.position.y = 0.24;
  headRig.add(circlet);
  for (const side of [-1, 1]) {
    const eye = shadowMesh(cachedGeo('mg2_eye', () => new THREE.BoxGeometry(0.11, 0.048, 0.04)), violetMat, false);
    eye.position.set(side * 0.15, 0.18, 0.42);
    eye.rotation.z = side * 0.22;
    headRig.add(eye);
  }
  // Dramatic twin sculpted sweeping obsidian horns (Maleficent/Morgana iconic silhouette!)
  const hornGeo = makeTubeGeo(
    'mg2_horn',
    [[0, 0, 0], [0.24, 0.26, -0.04], [0.46, 0.66, -0.10], [0.36, 1.06, -0.02], [0.16, 1.24, 0.10]],
    0.115,
    12,
    8
  );
  const hL = shadowMesh(hornGeo, obsidianMat);
  hL.position.set(0.26, 0.30, 0.0);
  const hR = shadowMesh(hornGeo, obsidianMat);
  hR.scale.x = -1;
  hR.position.set(-0.26, 0.30, 0.0);
  headRig.add(hL, hR);
  // Center jewel on forehead
  const gem = shadowMesh(cachedGeo('mg2_gem', () => new THREE.OctahedronGeometry(0.085, 0)), violetMat, false);
  gem.position.set(0, 0.34, 0.45);
  headRig.add(gem);
  attach(bones.head, headRig);

  // Sculpted shoulder mantle + 3 fanned 3D raven-obsidian spires behind back
  const capelet = shadowMesh(
    cachedGeo('mg2_capelet', () => new THREE.CylinderGeometry(0.38, 0.72, 0.30, 12, 1, false)),
    obsidianMat
  );
  capelet.position.set(0, 0.22, 0);
  attach(bones.chest, capelet);

  const spireFan = new THREE.Group();
  spireFan.position.set(0, 0.28, -0.34);
  for (let i = -1; i <= 1; i++) {
    const blade = shadowMesh(
      cachedGeo('mg2_spire', () => new THREE.ConeGeometry(0.16, 0.92, 4)),
      i === 0 ? goldMat : obsidianMat
    );
    blade.position.set(i * 0.44, 0.32 - Math.abs(i) * 0.08, -0.04);
    blade.rotation.z = -i * 0.62;
    blade.rotation.x = -0.18;
    blade.scale.set(1.0, 1.0, 0.45);
    spireFan.add(blade);
  }
  attach(bones.chest, spireFan);

  // Tiered 3D ruffled bell-skirt with gold trim rings
  const skirtGroup = new THREE.Group();
  const skirt1 = shadowMesh(cachedGeo('mg2_sk1', () => new THREE.CylinderGeometry(0.36, 0.68, 0.44, 14)), robeMat);
  skirt1.position.y = -0.14;
  const skirt2 = shadowMesh(cachedGeo('mg2_sk2', () => new THREE.CylinderGeometry(0.56, 0.90, 0.44, 14)), obsidianMat);
  skirt2.position.y = -0.44;
  const trimRing = shadowMesh(cachedGeo('mg2_strim', () => new THREE.TorusGeometry(0.88, 0.045, 6, 16)), goldMat);
  trimRing.rotation.x = Math.PI * 0.5;
  trimRing.position.y = -0.64;
  skirtGroup.add(skirt1, skirt2, trimRing);
  attach(bones.hips, skirtGroup);

  // Upright Gnarled Eclipse Staff on handslot.r (starts at grip y=0 — ZERO floor clipping!)
  const staff = new THREE.Group();
  staff.rotation.set(0, Math.PI, 0);
  const pole = shadowMesh(
    makeTubeGeo(
      'mg2_pole',
      [[0, -0.08, 0], [0.05, 0.45, 0.04], [-0.04, 1.05, -0.02], [0.02, 1.52, 0.02]],
      0.052,
      12,
      6
    ),
    obsidianMat
  );
  staff.add(pole);
  const claw = shadowMesh(cachedGeo('mg2_sring', () => new THREE.TorusGeometry(0.28, 0.055, 7, 14)), goldMat);
  claw.position.set(0, 1.78, 0.02);
  staff.add(claw);
  const orb = shadowMesh(cachedGeo('mg2_sorb', () => new THREE.OctahedronGeometry(0.16, 0)), violetMat, false);
  orb.position.set(0, 1.78, 0.02);
  staff.add(orb);
  attach(bones.handR, staff);

  // Orbiting Open Rune Grimoire near handslot.l
  const bookOrbit = new THREE.Group();
  bookOrbit.position.set(0.18, 0.28, 0.14);
  const coverL = shadowMesh(cachedGeo('mg2_cover', () => new THREE.BoxGeometry(0.24, 0.04, 0.34)), goldMat);
  coverL.position.x = -0.11;
  coverL.rotation.z = -0.35;
  const coverR = coverL.clone();
  coverR.position.x = 0.11;
  coverR.rotation.z = 0.35;
  const pageGlow = shadowMesh(cachedGeo('mg2_pglow', () => new THREE.BoxGeometry(0.32, 0.03, 0.26)), violetMat, false);
  pageGlow.position.y = 0.04;
  bookOrbit.add(coverL, coverR, pageGlow);
  attach(bones.handL, bookOrbit);

  return {
    spec: {
      modelScale: [0.86, 0.86, 0.86],
      chestScale: [0.82, 0.96, 0.84],
      headScale: [1.02, 1.02, 1.02],
      armScale: [0.86, 0.96, 0.86],
      legScale: [0.92, 0.96, 0.92],
    },
    update: (t, _speed, attacking) => {
      orb.rotation.y = t * 2.8;
      orb.rotation.x = t * 1.4;
      spireFan.rotation.z = Math.sin(t * 1.4) * 0.06;
      bookOrbit.position.y = 0.28 + Math.sin(t * 3.4) * 0.08;
      bookOrbit.rotation.y = t * (attacking ? 4.2 : 1.4);
    },
  };
}

// --- 4. Victor Frankenstein (engineer) — KEPT (user liked him!), now with REAL gauntlet & forked arc cannon! ---
function buildFrankenstein(
  bones: HeroBones,
  attach: (bone: THREE.Object3D | null, obj: THREE.Object3D) => void,
  mats: THREE.Material[],
  flashMats: THREE.MeshStandardMaterial[]
): { spec: ProportionSpec; update: (t: number, speed: number, attacking: boolean) => void } {
  const coatMat = makeMat(mats, flashMats, { color: 0x3b4d48, roughness: 0.88, metalness: 0.08 }, 0x3ad68a, 0.22, 3.0);
  const brassMat = makeMat(mats, flashMats, { color: 0xb5863c, roughness: 0.34, metalness: 0.80 }, 0xe0bd70, 0.2, 3.0);
  const ironMat = makeMat(mats, null, { color: 0x424a52, roughness: 0.42, metalness: 0.72 });
  const hairMat = makeMat(mats, null, { color: 0x1d2326, roughness: 0.94, metalness: 0.0 });
  const arcMat = makeMat(mats, null, {
    color: 0x86f5c6,
    emissive: 0x10b975,
    emissiveIntensity: 1.25,
    roughness: 0.16,
    metalness: 0.1,
  });

  const headGear = new THREE.Group();
  headGear.position.set(0, 0.24, 0);
  const goggleStrap = shadowMesh(cachedGeo('vf_strap', () => new THREE.TorusGeometry(0.41, 0.055, 6, 14)), ironMat);
  goggleStrap.rotation.x = Math.PI * 0.5;
  headGear.add(goggleStrap);
  for (const side of [-1, 1]) {
    const rim = shadowMesh(cachedGeo('vf_grim', () => new THREE.CylinderGeometry(0.16, 0.16, 0.14, 10)), brassMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.set(side * 0.19, 0.02, 0.42);
    const lens = shadowMesh(cachedGeo('vf_glens', () => new THREE.CircleGeometry(0.125, 10)), arcMat, false);
    lens.position.set(side * 0.19, 0.02, 0.50);
    const bolt = shadowMesh(cachedGeo('vf_bolt', () => new THREE.CylinderGeometry(0.06, 0.06, 0.34, 8)), brassMat);
    bolt.rotation.z = Math.PI * 0.5;
    bolt.position.set(side * 0.50, -0.10, 0.02);
    const boltCap = shadowMesh(cachedGeo('vf_bcap', () => new THREE.CylinderGeometry(0.10, 0.10, 0.08, 6)), ironMat);
    boltCap.rotation.z = Math.PI * 0.5;
    boltCap.position.set(side * 0.66, -0.10, 0.02);
    headGear.add(rim, lens, bolt, boltCap);
  }
  for (let i = -2; i <= 2; i++) {
    const spike = shadowMesh(cachedGeo('vf_hspike', () => new THREE.ConeGeometry(0.14, 0.52, 5)), hairMat);
    spike.position.set(i * 0.18, 0.34 - Math.abs(i) * 0.05, -0.06);
    spike.rotation.z = -i * 0.32;
    spike.rotation.x = -0.18;
    headGear.add(spike);
  }
  attach(bones.head, headGear);

  const pack = new THREE.Group();
  pack.position.set(0, 0.16, -0.44);
  const chassis = shadowMesh(cachedGeo('vf_chassis', () => new THREE.BoxGeometry(0.76, 0.72, 0.36)), ironMat);
  pack.add(chassis);
  const spinningRings: THREE.Object3D[] = [];
  const coilOrbs: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const pylon = new THREE.Group();
    pylon.position.set(side * 0.34, 0.30, 0);
    pylon.rotation.z = -side * 0.18;
    const rod = shadowMesh(cachedGeo('vf_rod', () => new THREE.CylinderGeometry(0.085, 0.11, 1.05, 8)), brassMat);
    rod.position.y = 0.52;
    pylon.add(rod);
    for (let r = 0; r < 2; r++) {
      const dish = shadowMesh(cachedGeo('vf_dish', () => new THREE.TorusGeometry(0.20 - r * 0.03, 0.04, 6, 12)), ironMat);
      dish.rotation.x = Math.PI * 0.5;
      dish.position.y = 0.42 + r * 0.32;
      pylon.add(dish);
      spinningRings.push(dish);
    }
    const orb = shadowMesh(cachedGeo('vf_orb', () => new THREE.OctahedronGeometry(0.15, 0)), arcMat, false);
    orb.position.y = 1.12;
    pylon.add(orb);
    coilOrbs.push(orb);
    pack.add(pylon);
  }
  attach(bones.chest, pack);

  const apron = shadowMesh(cachedGeo('vf_apron', () => new THREE.BoxGeometry(0.76, 0.62, 0.56)), coatMat);
  apron.position.set(0, 0.06, 0);
  attach(bones.chest, apron);
  const belt = shadowMesh(cachedGeo('vf_belt', () => new THREE.BoxGeometry(0.84, 0.14, 0.62)), brassMat);
  belt.position.set(0, -0.14, 0);
  attach(bones.chest, belt);

  const gauntlet = new THREE.Group();
  gauntlet.position.set(0, 0.06, 0);
  const cuff = shadowMesh(cachedGeo('vf_cuff', () => new THREE.CylinderGeometry(0.20, 0.16, 0.32, 8)), brassMat);
  gauntlet.add(cuff);
  for (let i = -1; i <= 1; i++) {
    const prong = shadowMesh(cachedGeo('vf_claw', () => new THREE.ConeGeometry(0.05, 0.24, 5)), ironMat);
    prong.position.set(i * 0.08, 0.25, 0.06);
    prong.rotation.x = 0.25;
    gauntlet.add(prong);
  }
  attach(bones.handL, gauntlet);

  const cannon = new THREE.Group();
  cannon.rotation.set(0, Math.PI * 0.5, 0);
  const bodyBox = shadowMesh(cachedGeo('vf_cbody', () => new THREE.BoxGeometry(0.28, 0.28, 0.72)), ironMat);
  bodyBox.position.set(0, 0.12, 0.28);
  cannon.add(bodyBox);
  const tank = shadowMesh(cachedGeo('vf_tank', () => new THREE.CylinderGeometry(0.11, 0.11, 0.42, 8)), arcMat, false);
  tank.rotation.x = Math.PI * 0.5;
  tank.position.set(0, 0.30, 0.20);
  cannon.add(tank);
  for (const side of [-1, 1]) {
    const fork = shadowMesh(cachedGeo('vf_fork', () => new THREE.BoxGeometry(0.075, 0.09, 0.52)), brassMat);
    fork.position.set(side * 0.14, 0.14, 0.78);
    cannon.add(fork);
  }
  const muzzleOrb = shadowMesh(cachedGeo('vf_muzzle', () => new THREE.OctahedronGeometry(0.11, 0)), arcMat, false);
  muzzleOrb.position.set(0, 0.14, 0.96);
  cannon.add(muzzleOrb);
  attach(bones.handR, cannon);

  return {
    spec: {
      modelScale: [1.02, 0.86, 1.04],
      chestScale: [1.22, 0.94, 1.28],
      headScale: [1.06, 1.02, 1.06],
      armScale: [1.14, 0.96, 1.14],
      legScale: [1.06, 0.92, 1.06],
      spineHunchX: 0.22,
    },
    update: (t, _speed, attacking) => {
      for (let i = 0; i < spinningRings.length; i++) {
        spinningRings[i].rotation.z = t * (i % 2 === 0 ? 3.2 : -3.2);
      }
      const pulse = attacking ? 1.45 : 0.88 + Math.sin(t * 7.2) * 0.16;
      for (const orb of coilOrbs) {
        orb.rotation.y = t * 4.5;
        orb.scale.setScalar(pulse);
      }
      muzzleOrb.rotation.x = t * 6.0;
      muzzleOrb.scale.setScalar(attacking ? 1.55 : 0.88 + Math.sin(t * 9.0) * 0.14);
    },
  };
}

// --- 5. Count Dracula (pyromancer) — COMPLETELY REDONE ---
// Stoker/Castlevania vampire lord: obsidian velvet, deep oxblood lining, pale aristocratic mask (NO tomato-red boy face!),
// sculpted widow's-peak hair, SOLID 3D wraparound high collar (no flat pink cutout!), jagged dark cape, upright ruby rapier-scepter & chalice.
function buildDracula(
  bones: HeroBones,
  attach: (bone: THREE.Object3D | null, obj: THREE.Object3D) => void,
  mats: THREE.Material[],
  flashMats: THREE.MeshStandardMaterial[]
): { spec: ProportionSpec; update: (t: number, speed: number, attacking: boolean) => void } {
  const velvetMat = makeMat(mats, flashMats, { color: 0x1a161f, roughness: 0.88, metalness: 0.08 }, 0x8a1c28, 0.24, 3.0);
  const oxbloodMat = makeMat(mats, flashMats, { color: 0x5c111b, roughness: 0.86, metalness: 0.06, side: THREE.DoubleSide }, 0xb02838, 0.2, 3.2);
  const paleMaskMat = makeMat(mats, null, { color: 0xc2c6cc, roughness: 0.78, metalness: 0.04 });
  const hairMat = makeMat(mats, null, { color: 0x121016, roughness: 0.86, metalness: 0.12 });
  const goldMat = makeMat(mats, null, { color: 0xb88f3d, roughness: 0.28, metalness: 0.85 });
  const bloodMat = makeMat(mats, null, {
    color: 0xff3d50,
    emissive: 0xb80e24,
    emissiveIntensity: 1.25,
    roughness: 0.15,
    metalness: 0.1,
  });

  // Stern pale aristocratic vampire visage covering the smiling Knight face + swept widow's-peak hair
  const headRig = new THREE.Group();
  const facePlate = shadowMesh(
    cachedGeo('dr2_mask', () => new THREE.SphereGeometry(0.41, 12, 10, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.26, Math.PI * 0.56)),
    paleMaskMat
  );
  facePlate.rotation.y = Math.PI * 0.5;
  facePlate.position.set(0, 0.16, 0.04);
  headRig.add(facePlate);
  // Stern sharp brows + narrow crimson eyes + subtle dark collar chin line
  for (const side of [-1, 1]) {
    const eye = shadowMesh(cachedGeo('dr2_eye', () => new THREE.BoxGeometry(0.11, 0.04, 0.04)), bloodMat, false);
    eye.position.set(side * 0.15, 0.20, 0.44);
    eye.rotation.z = side * 0.18;
    const brow = shadowMesh(cachedGeo('dr2_brow', () => new THREE.BoxGeometry(0.16, 0.04, 0.05)), hairMat);
    brow.position.set(side * 0.15, 0.26, 0.44);
    brow.rotation.z = -side * 0.22;
    headRig.add(eye, brow);
  }
  const mouth = shadowMesh(cachedGeo('dr2_mouth', () => new THREE.BoxGeometry(0.18, 0.025, 0.04)), hairMat);
  mouth.position.set(0, 0.04, 0.43);
  headRig.add(mouth);
  // Sculpted dark swept aristocratic vampire hair + widow's peak
  const hairCap = shadowMesh(
    cachedGeo('dr2_hair', () => new THREE.SphereGeometry(0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    hairMat
  );
  hairCap.scale.set(1.04, 0.96, 1.08);
  hairCap.position.set(0, 0.30, -0.04);
  headRig.add(hairCap);
  const peak = shadowMesh(cachedGeo('dr2_peak', () => new THREE.ConeGeometry(0.15, 0.24, 4)), hairMat);
  peak.rotation.x = Math.PI;
  peak.position.set(0, 0.38, 0.40);
  headRig.add(peak);
  for (const side of [-1, 1]) {
    const sweep = shadowMesh(cachedGeo('dr2_sweep', () => new THREE.ConeGeometry(0.20, 0.56, 6)), hairMat);
    sweep.position.set(side * 0.26, 0.48, -0.10);
    sweep.rotation.set(-0.68, 0, -side * 0.28);
    headRig.add(sweep);
  }
  attach(bones.head, headRig);

  // SOLID 3D wraparound flared high vampire collar (seated BEHIND neck — never clipping through the face!)
  const collar = shadowMesh(
    cachedGeo(
      'dr2_collar',
      () => new THREE.CylinderGeometry(0.76, 0.40, 0.72, 12, 1, true, Math.PI * 0.26, Math.PI * 1.48)
    ),
    oxbloodMat
  );
  collar.position.set(0, 0.48, -0.12);
  collar.rotation.x = -0.18;
  attach(bones.chest, collar);
  const collarEdge = shadowMesh(
    cachedGeo('dr2_cedge', () => new THREE.TorusGeometry(0.74, 0.036, 6, 14, Math.PI * 1.48)),
    goldMat
  );
  collarEdge.position.set(0, 0.82, -0.24);
  collarEdge.rotation.set(Math.PI * 0.5 - 0.18, 0, Math.PI * 0.76);
  attach(bones.chest, collarEdge);

  // Shoulder-draped dark velvet aristocrat mantle + sweeping jagged swallowtail cloak
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.22, -0.34);
  const capeGeo = makeExtrudedGeo(
    'dr2_cape',
    [
      [-0.48, 0], [0.48, 0], [0.88, -0.78], [0.62, -1.46],
      [0.34, -1.18], [0, -1.62], [-0.34, -1.18], [-0.62, -1.46], [-0.88, -0.78],
    ],
    0.055
  );
  const cape = shadowMesh(capeGeo, velvetMat);
  cape.rotation.x = 0.20;
  capePivot.add(cape);
  attach(bones.chest, capePivot);

  // Aristocratic long waistcoat tailcoat around hips
  const tailcoat = shadowMesh(
    cachedGeo('dr2_tailcoat', () => new THREE.CylinderGeometry(0.34, 0.56, 0.68, 10)),
    velvetMat
  );
  tailcoat.position.set(0, -0.24, -0.02);
  attach(bones.hips, tailcoat);

  // Upright Ornate Gold & Crimson Rapier-Scepter on handslot.r (ZERO shaft below hand!)
  const scepter = new THREE.Group();
  scepter.rotation.set(0, Math.PI, 0);
  const blade = shadowMesh(cachedGeo('dr2_rod', () => new THREE.CylinderGeometry(0.032, 0.05, 1.65, 8)), goldMat);
  blade.position.y = 0.86;
  scepter.add(blade);
  const cup = shadowMesh(cachedGeo('dr2_cup', () => new THREE.ConeGeometry(0.18, 0.24, 8)), goldMat);
  cup.position.y = 0.14;
  scepter.add(cup);
  const finial = shadowMesh(
    makeExtrudedGeo('dr2_finial', [[-0.06, 0], [0.06, 0], [0.30, 0.22], [0.18, 0.48], [0.10, 0.26], [0, 0.12], [-0.10, 0.26], [-0.18, 0.48], [-0.30, 0.22]], 0.045),
    goldMat
  );
  finial.position.y = 1.62;
  scepter.add(finial);
  const ruby = shadowMesh(cachedGeo('dr2_ruby', () => new THREE.OctahedronGeometry(0.15, 0)), bloodMat, false);
  ruby.position.y = 1.88;
  scepter.add(ruby);
  attach(bones.handR, scepter);

  // Floating Golden Blood Chalice hovering above handslot.l
  const chalice = new THREE.Group();
  chalice.position.set(0, 0.26, 0.10);
  const stem = shadowMesh(cachedGeo('dr2_cstem', () => new THREE.CylinderGeometry(0.035, 0.095, 0.24, 8)), goldMat);
  const bowl = shadowMesh(cachedGeo('dr2_cbowl', () => new THREE.ConeGeometry(0.18, 0.24, 8)), goldMat);
  bowl.rotation.x = Math.PI;
  bowl.position.y = 0.22;
  const orb = shadowMesh(cachedGeo('dr2_corb', () => new THREE.SphereGeometry(0.105, 8, 8)), bloodMat, false);
  orb.position.y = 0.36;
  chalice.add(stem, bowl, orb);
  attach(bones.handL, chalice);

  return {
    spec: {
      modelScale: [0.80, 1.16, 0.78],
      chestScale: [0.82, 1.14, 0.78],
      headScale: [0.88, 1.04, 0.88],
      armScale: [0.84, 1.08, 0.84],
      legScale: [0.84, 1.20, 0.84],
    },
    update: (t, speed, attacking) => {
      capePivot.rotation.x = 0.16 + Math.min(speed / 11, 1) * 0.44 + Math.sin(t * 2.9) * 0.07;
      ruby.rotation.y = t * 3.0;
      ruby.scale.setScalar(attacking ? 1.45 : 0.94 + Math.sin(t * 5.0) * 0.1);
      chalice.position.y = 0.26 + Math.sin(t * 3.5) * 0.07;
      chalice.rotation.y = t * 1.4;
    },
  };
}

// --- 6. Dr. Giovanni (plague_doctor, NEW 250g) ---
// Historical 17th-century Medico della Peste: iconic long curved avian beak mask stuffed with herbs,
// dark round brass eye goggles, flat wide leather hat, waxed ankle-length coat, shoulder capelet, hooked cane & toxin censer.
function buildPlagueDoctor(
  bones: HeroBones,
  attach: (bone: THREE.Object3D | null, obj: THREE.Object3D) => void,
  mats: THREE.Material[],
  flashMats: THREE.MeshStandardMaterial[]
): { spec: ProportionSpec; update: (t: number, speed: number, attacking: boolean) => void } {
  const coatMat = makeMat(mats, flashMats, { color: 0x1e2623, roughness: 0.88, metalness: 0.06 }, 0x4ade80, 0.22, 3.0);
  const beakMat = makeMat(mats, flashMats, { color: 0xc2b8a3, roughness: 0.82, metalness: 0.04 }, 0xa89f8c, 0.16, 3.2);
  const leatherMat = makeMat(mats, null, { color: 0x473321, roughness: 0.84, metalness: 0.06 });
  const brassMat = makeMat(mats, null, { color: 0xb08642, roughness: 0.34, metalness: 0.82 });
  const toxinMat = makeMat(mats, null, {
    color: 0x7ef5a6,
    emissive: 0x16a34a,
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.1,
  });

  // Iconic full-head hood + curved long avian plague beak + round dark brass eye lenses + wide flat leather hat
  const headRig = new THREE.Group();
  const cowl = shadowMesh(cachedGeo('pd_cowl', () => new THREE.SphereGeometry(0.44, 12, 10)), coatMat);
  cowl.position.set(0, 0.18, 0);
  headRig.add(cowl);
  // Long curved avian beak (bold forward silhouette!)
  const beak = shadowMesh(cachedGeo('pd_beak', () => new THREE.ConeGeometry(0.20, 0.78, 6)), beakMat);
  beak.rotation.x = Math.PI * 0.56;
  beak.scale.set(0.76, 1.0, 1.0);
  beak.position.set(0, 0.06, 0.62);
  headRig.add(beak);
  const beakBridge = shadowMesh(cachedGeo('pd_bridge', () => new THREE.BoxGeometry(0.06, 0.08, 0.66)), leatherMat);
  beakBridge.position.set(0, 0.17, 0.54);
  beakBridge.rotation.x = 0.16;
  headRig.add(beakBridge);
  for (const side of [-1, 1]) {
    const gRim = shadowMesh(cachedGeo('pd_grim', () => new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10)), brassMat);
    gRim.rotation.x = Math.PI * 0.5;
    gRim.position.set(side * 0.17, 0.24, 0.39);
    const lens = shadowMesh(cachedGeo('pd_lens', () => new THREE.CircleGeometry(0.105, 10)), toxinMat, false);
    lens.position.set(side * 0.17, 0.24, 0.46);
    headRig.add(gRim, lens);
  }
  // Low flat-crowned wide physician hat
  const brim = shadowMesh(cachedGeo('pd_brim', () => new THREE.CylinderGeometry(0.84, 0.88, 0.06, 16)), coatMat);
  brim.position.set(0, 0.46, 0);
  const crown = shadowMesh(cachedGeo('pd_crown', () => new THREE.CylinderGeometry(0.38, 0.44, 0.34, 12)), coatMat);
  crown.position.set(0, 0.64, 0);
  const band = shadowMesh(cachedGeo('pd_band', () => new THREE.CylinderGeometry(0.435, 0.45, 0.08, 12)), leatherMat);
  band.position.set(0, 0.52, 0);
  headRig.add(brim, crown, band);
  attach(bones.head, headRig);

  // Waxed leather shoulder capelet (pellegrina) + potion satchel on chest
  const capelet = shadowMesh(
    cachedGeo('pd_capelet', () => new THREE.CylinderGeometry(0.40, 0.70, 0.40, 12)),
    coatMat
  );
  capelet.position.set(0, 0.18, 0);
  attach(bones.chest, capelet);
  const satchel = shadowMesh(cachedGeo('pd_satchel', () => new THREE.BoxGeometry(0.30, 0.34, 0.20)), leatherMat);
  satchel.position.set(0.28, -0.02, -0.26);
  satchel.rotation.y = -0.35;
  attach(bones.chest, satchel);

  // Heavy ankle-length waxed coat bell
  const longCoat = shadowMesh(
    cachedGeo('pd_coat', () => new THREE.CylinderGeometry(0.36, 0.66, 0.78, 12)),
    coatMat
  );
  longCoat.position.set(0, -0.28, 0);
  attach(bones.hips, longCoat);

  // Hooked brass plague doctor cane on handslot.r (projects UPWARD from hand — never clips floor!)
  const cane = new THREE.Group();
  cane.rotation.set(0, Math.PI, 0);
  const shaft = shadowMesh(cachedGeo('pd_shaft', () => new THREE.CylinderGeometry(0.048, 0.056, 1.55, 8)), leatherMat);
  shaft.position.y = 0.78;
  cane.add(shaft);
  const crook = shadowMesh(
    makeTubeGeo('pd_crook', [[0, 1.52, 0], [0, 1.82, 0.16], [0, 1.78, 0.38], [0, 1.58, 0.40]], 0.048, 10, 6),
    brassMat
  );
  cane.add(crook);
  const bulb = shadowMesh(cachedGeo('pd_bulb', () => new THREE.OctahedronGeometry(0.13, 0)), toxinMat, false);
  bulb.position.set(0, 1.48, 0.38);
  cane.add(bulb);
  attach(bones.handR, cane);

  // Swinging perforated brass toxin censer on handslot.l
  const censerPivot = new THREE.Group();
  censerPivot.position.set(0, 0.10, 0.08);
  const chain = shadowMesh(cachedGeo('pd_chain', () => new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6)), brassMat);
  chain.position.y = 0.16;
  const ball = shadowMesh(cachedGeo('pd_ball', () => new THREE.DodecahedronGeometry(0.17, 0)), brassMat);
  ball.position.y = 0.36;
  const glow = shadowMesh(cachedGeo('pd_glow', () => new THREE.OctahedronGeometry(0.12, 0)), toxinMat, false);
  glow.position.y = 0.36;
  censerPivot.add(chain, ball, glow);
  attach(bones.handL, censerPivot);

  return {
    spec: {
      modelScale: [0.94, 0.98, 0.96],
      chestScale: [1.06, 1.0, 1.04],
      headScale: [1.04, 1.0, 1.04],
      armScale: [0.94, 1.0, 0.94],
      legScale: [0.94, 1.02, 0.94],
      spineHunchX: 0.12,
    },
    update: (t, speed, attacking) => {
      censerPivot.rotation.z = Math.sin(t * 3.8) * (0.14 + Math.min(speed / 12, 0.34));
      bulb.scale.setScalar(attacking ? 1.45 : 0.94 + Math.sin(t * 5.2) * 0.1);
    },
  };
}

// --- 7. Charon the Reaper (grim_reaper, NEW 350g, Skeleton_Mage.glb!) ---
// Real grinning skull + glowing pale-cyan eyes inside deep pointed executioner hood, iron chain yoke,
// tattered robe bell, orbiting soul wisps, colossal curved CRESCENT WAR SCYTHE, Stygian lantern cage.
function buildGrimReaper(
  bones: HeroBones,
  attach: (bone: THREE.Object3D | null, obj: THREE.Object3D) => void,
  mats: THREE.Material[],
  flashMats: THREE.MeshStandardMaterial[]
): { spec: ProportionSpec; update: (t: number, speed: number, attacking: boolean) => void } {
  const shroudMat = makeMat(mats, flashMats, { color: 0x161c26, roughness: 0.92, metalness: 0.04, side: THREE.DoubleSide }, 0x38bdf8, 0.24, 2.8);
  const ironMat = makeMat(mats, null, { color: 0x627080, roughness: 0.34, metalness: 0.84 });
  const woodMat = makeMat(mats, null, { color: 0x3a2e28, roughness: 0.9, metalness: 0.04 });
  const soulMat = makeMat(mats, null, {
    color: 0x99ecff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.35,
    roughness: 0.15,
    metalness: 0.08,
  });

  // Oversized deep pointed hooded shroud framing the REAL Skeleton_Mage skull & jaw!
  const hood = new THREE.Group();
  const cowl = shadowMesh(
    cachedGeo('gr_cowl', () => new THREE.CylinderGeometry(0.56, 0.66, 0.72, 10, 1, true, Math.PI * 0.22, Math.PI * 1.56)),
    shroudMat
  );
  cowl.position.set(0, 0.34, -0.06);
  hood.add(cowl);
  const peak = shadowMesh(cachedGeo('gr_peak', () => new THREE.ConeGeometry(0.58, 0.92, 8)), shroudMat);
  peak.position.set(0, 0.76, -0.26);
  peak.rotation.x = -0.68;
  hood.add(peak);
  attach(bones.head, hood);

  // Heavy iron chain shoulder yoke + floating Stygian soul wisps orbiting behind shoulders
  const yoke = shadowMesh(cachedGeo('gr_yoke', () => new THREE.TorusGeometry(0.48, 0.095, 6, 12)), ironMat);
  yoke.rotation.x = Math.PI * 0.5;
  yoke.position.set(0, 0.26, 0);
  attach(bones.chest, yoke);

  const wispsPivot = new THREE.Group();
  wispsPivot.position.set(0, 0.48, -0.18);
  const wisps: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const w = shadowMesh(cachedGeo('gr_wisp', () => new THREE.OctahedronGeometry(0.11, 0)), soulMat, false);
    wisps.push(w);
    wispsPivot.add(w);
  }
  attach(bones.chest, wispsPivot);

  // Tattered flared skeletal robe skirt
  const robe = shadowMesh(
    cachedGeo('gr_robe', () => new THREE.CylinderGeometry(0.36, 0.74, 0.84, 10)),
    shroudMat
  );
  robe.position.set(0, -0.28, 0);
  attach(bones.hips, robe);

  // Colossal curved Crescent War Scythe on handslot.r (towers high above shoulder — ZERO floor clipping!)
  const scythe = new THREE.Group();
  scythe.rotation.set(0, Math.PI, 0);
  const snath = shadowMesh(
    makeTubeGeo('gr_snath', [[0, -0.05, 0], [0.06, 0.65, 0.04], [-0.05, 1.38, -0.02], [0.0, 2.02, 0.02]], 0.052, 12, 6),
    woodMat
  );
  scythe.add(snath);
  const collar = shadowMesh(cachedGeo('gr_collar', () => new THREE.CylinderGeometry(0.085, 0.085, 0.22, 8)), ironMat);
  collar.position.set(0, 1.96, 0.02);
  scythe.add(collar);
  // Sweeping curved crescent blade
  const bladeGeo = makeExtrudedGeo(
    'gr_blade',
    [
      [0, 0.08], [0.52, 0.22], [1.06, 0.10], [1.46, -0.34],
      [1.14, -0.20], [0.76, -0.04], [0.28, -0.06], [0, -0.10],
    ],
    0.042
  );
  const blade = shadowMesh(bladeGeo, ironMat);
  blade.position.set(0, 1.98, 0.02);
  blade.rotation.y = -Math.PI * 0.5;
  scythe.add(blade);
  const edge = shadowMesh(cachedGeo('gr_edge', () => new THREE.OctahedronGeometry(0.11, 0)), soulMat, false);
  edge.position.set(0.02, 1.98, 0.24);
  scythe.add(edge);
  attach(bones.handR, scythe);

  // Iron Stygian Lantern Cage on handslot.l
  const cage = new THREE.Group();
  cage.position.set(0, 0.12, 0.12);
  const frame = shadowMesh(cachedGeo('gr_cframe', () => new THREE.CylinderGeometry(0.15, 0.12, 0.34, 6)), ironMat);
  const cap = shadowMesh(cachedGeo('gr_ccap', () => new THREE.ConeGeometry(0.19, 0.16, 6)), ironMat);
  cap.position.y = 0.24;
  const core = shadowMesh(cachedGeo('gr_ccore', () => new THREE.OctahedronGeometry(0.12, 0)), soulMat, false);
  cage.add(frame, cap, core);
  attach(bones.handL, cage);

  return {
    spec: {
      modelScale: [0.96, 1.08, 0.96],
      chestScale: [0.96, 1.04, 0.92],
      headScale: [1.02, 1.02, 1.02],
      armScale: [0.90, 1.04, 0.90],
      legScale: [0.88, 1.12, 0.88],
      spineHunchX: 0.10,
    },
    update: (t, _speed, attacking) => {
      for (let i = 0; i < wisps.length; i++) {
        const a = t * 1.9 + i * ((Math.PI * 2) / 3);
        wisps[i].position.set(Math.cos(a) * 0.68, Math.sin(t * 2.8 + i) * 0.18 + 0.12, Math.sin(a) * 0.36 - 0.14);
        wisps[i].rotation.y = t * 4.0 + i;
      }
      cage.rotation.z = Math.sin(t * 3.0) * 0.12;
      edge.scale.setScalar(attacking ? 1.45 : 0.92 + Math.sin(t * 4.5) * 0.12);
    },
  };
}

// --- 8. Anubis of Duat (anubis, NEW 450g, Skeleton_Warrior.glb!) ---
// Egyptian Jackal god of the underworld: razor-tall upright pointed jackal ears + elongated obsidian snout + glowing gold eyes,
// wide gold & lapis Usekh pectoral collar, stiff geometric Shendyt kilt, golden Khopesh sickle-blade, floating golden Ankh.
function buildAnubis(
  bones: HeroBones,
  attach: (bone: THREE.Object3D | null, obj: THREE.Object3D) => void,
  mats: THREE.Material[],
  flashMats: THREE.MeshStandardMaterial[]
): { spec: ProportionSpec; update: (t: number, speed: number, attacking: boolean) => void } {
  const obsidianMat = makeMat(mats, flashMats, { color: 0x181922, roughness: 0.72, metalness: 0.28 }, 0xd4a437, 0.24, 2.8);
  const goldMat = makeMat(mats, flashMats, { color: 0xc99c38, roughness: 0.28, metalness: 0.86 }, 0xf5cf6e, 0.22, 2.8);
  const lapisMat = makeMat(mats, flashMats, { color: 0x1b3f7a, roughness: 0.62, metalness: 0.35 });
  const linenMat = makeMat(mats, null, { color: 0xc8bfa5, roughness: 0.92, metalness: 0.02 });
  const solarMat = makeMat(mats, null, {
    color: 0xffdf70,
    emissive: 0xd99b1e,
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.15,
  });

  // Monumental sculpted matte-obsidian Jackal Head covering Skeleton_Warrior's skull cleanly!
  const jackal = new THREE.Group();
  const cranium = shadowMesh(cachedGeo('an_cran', () => new THREE.BoxGeometry(0.62, 0.54, 0.68)), obsidianMat);
  cranium.position.set(0, 0.24, 0.04);
  jackal.add(cranium);
  // Elongated angled jackal snout
  const snout = shadowMesh(cachedGeo('an_snout', () => new THREE.BoxGeometry(0.32, 0.24, 0.74)), obsidianMat);
  snout.position.set(0, 0.14, 0.58);
  snout.rotation.x = 0.08;
  jackal.add(snout);
  const muzzle = shadowMesh(cachedGeo('an_muzzle', () => new THREE.BoxGeometry(0.24, 0.16, 0.22)), goldMat);
  muzzle.position.set(0, 0.16, 0.92);
  jackal.add(muzzle);
  // TWO iconic razor-tall straight upright pointed Jackal Ears rising boldly above head!
  for (const side of [-1, 1]) {
    const ear = shadowMesh(cachedGeo('an_ear', () => new THREE.ConeGeometry(0.15, 0.96, 4)), obsidianMat);
    ear.position.set(side * 0.22, 0.90, -0.06);
    ear.rotation.z = -side * 0.06;
    ear.scale.set(0.75, 1.0, 0.45);
    const inner = shadowMesh(cachedGeo('an_einner', () => new THREE.ConeGeometry(0.08, 0.74, 4)), goldMat);
    inner.position.set(side * 0.22, 0.84, 0.0);
    inner.rotation.z = -side * 0.06;
    inner.scale.set(0.7, 1.0, 0.22);
    // Glowing amber slit eyes
    const eye = shadowMesh(cachedGeo('an_eye', () => new THREE.BoxGeometry(0.14, 0.055, 0.05)), solarMat, false);
    eye.position.set(side * 0.20, 0.26, 0.39);
    eye.rotation.z = side * 0.2;
    jackal.add(ear, inner, eye);
  }
  // Nemes side headcloth flaps framing neck/shoulders
  for (const side of [-1, 1]) {
    const flap = shadowMesh(
      makeExtrudedGeo('an_flap', [[0, 0], [0.28, -0.08], [0.36, -0.78], [0.06, -0.72]], 0.06),
      lapisMat
    );
    flap.position.set(side * 0.26, 0.26, -0.04);
    flap.scale.x = side;
    jackal.add(flap);
  }
  // Gold cobra Uraeus brow crest
  const uraeus = shadowMesh(cachedGeo('an_uraeus', () => new THREE.ConeGeometry(0.09, 0.26, 5)), goldMat);
  uraeus.position.set(0, 0.56, 0.34);
  uraeus.rotation.x = 0.25;
  jackal.add(uraeus);
  attach(bones.head, jackal);

  // Broad terraced gold-and-lapis Usekh pectoral collar
  const collar = shadowMesh(cachedGeo('an_collar', () => new THREE.CylinderGeometry(0.46, 0.76, 0.24, 12)), goldMat);
  collar.position.set(0, 0.24, 0);
  attach(bones.chest, collar);
  const inlay = shadowMesh(cachedGeo('an_inlay', () => new THREE.TorusGeometry(0.62, 0.06, 6, 12)), lapisMat);
  inlay.rotation.x = Math.PI * 0.5;
  inlay.position.set(0, 0.22, 0);
  attach(bones.chest, inlay);

  // Stiff flared geometric Shendyt kilt + central golden apron
  const kilt = shadowMesh(cachedGeo('an_kilt', () => new THREE.CylinderGeometry(0.38, 0.58, 0.54, 10)), linenMat);
  kilt.position.set(0, -0.18, 0);
  attach(bones.hips, kilt);
  const apron = shadowMesh(cachedGeo('an_apron', () => new THREE.BoxGeometry(0.24, 0.62, 0.08)), goldMat);
  apron.position.set(0, -0.22, 0.44);
  apron.rotation.x = -0.18;
  attach(bones.hips, apron);
  const belt = shadowMesh(cachedGeo('an_belt', () => new THREE.CylinderGeometry(0.40, 0.40, 0.14, 10)), goldMat);
  belt.position.set(0, 0.08, 0);
  attach(bones.hips, belt);

  // Iconic curved golden Khopesh sickle-sword on handslot.r (points UPWARD — zero floor clipping!)
  const khopesh = new THREE.Group();
  khopesh.rotation.set(0, Math.PI, 0);
  const grip = shadowMesh(cachedGeo('an_grip', () => new THREE.CylinderGeometry(0.055, 0.065, 0.42, 8)), obsidianMat);
  grip.position.y = 0.20;
  khopesh.add(grip);
  const bladeGeo = makeExtrudedGeo(
    'an_khopesh',
    [
      [-0.06, 0], [0.06, 0], [0.08, 0.44], [0.34, 0.86],
      [0.32, 1.38], [0.08, 1.56], [-0.04, 1.30], [0.10, 0.92], [-0.08, 0.46],
    ],
    0.055
  );
  const blade = shadowMesh(bladeGeo, goldMat);
  blade.position.y = 0.36;
  blade.rotation.y = Math.PI * 0.5;
  khopesh.add(blade);
  attach(bones.handR, khopesh);

  // Floating Golden Ankh hovering near handslot.l
  const ankh = new THREE.Group();
  ankh.position.set(0, 0.28, 0.12);
  const loop = shadowMesh(cachedGeo('an_aloop', () => new THREE.TorusGeometry(0.16, 0.045, 6, 12)), solarMat, false);
  loop.scale.set(0.85, 1.15, 1);
  loop.position.y = 0.24;
  const stem = shadowMesh(cachedGeo('an_astem', () => new THREE.BoxGeometry(0.08, 0.36, 0.06)), goldMat);
  const bar = shadowMesh(cachedGeo('an_abar', () => new THREE.BoxGeometry(0.38, 0.075, 0.06)), goldMat);
  bar.position.y = 0.06;
  ankh.add(loop, stem, bar);
  attach(bones.handL, ankh);

  return {
    spec: {
      modelScale: [0.96, 1.12, 0.96],
      chestScale: [1.14, 1.06, 1.0],
      headScale: [0.94, 0.98, 0.94],
      armScale: [1.0, 1.04, 1.0],
      legScale: [0.94, 1.14, 0.94],
    },
    update: (t, _speed, attacking) => {
      ankh.position.y = 0.28 + Math.sin(t * 3.0) * 0.08;
      ankh.rotation.y = t * (attacking ? 4.0 : 1.5);
    },
  };
}

export function applyHeroSilhouette(
  heroId: string,
  model: THREE.Object3D
): HeroSilhouetteController {
  const bones = extractHeroBones(model);
  const materials: THREE.Material[] = [];
  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const attached: Array<{ parent: THREE.Object3D; child: THREE.Object3D }> = [];

  const attach = (bone: THREE.Object3D | null, obj: THREE.Object3D) => {
    const target = bone ?? model;
    obj.userData.isHeroSilhouette = true;
    target.add(obj);
    attached.push({ parent: target, child: obj });
  };

  let built: {
    spec: ProportionSpec;
    update: (t: number, speed: number, attacking: boolean) => void;
  };
  switch (heroId) {
    case 'wanderer':
      built = buildVanHelsing(bones, attach, materials, flashMaterials);
      break;
    case 'berserker':
      built = buildThor(bones, attach, materials, flashMaterials);
      break;
    case 'arcanist':
      built = buildMorgan(bones, attach, materials, flashMaterials);
      break;
    case 'engineer':
      built = buildFrankenstein(bones, attach, materials, flashMaterials);
      break;
    case 'pyromancer':
      built = buildDracula(bones, attach, materials, flashMaterials);
      break;
    case 'plague_doctor':
      built = buildPlagueDoctor(bones, attach, materials, flashMaterials);
      break;
    case 'grim_reaper':
      built = buildGrimReaper(bones, attach, materials, flashMaterials);
      break;
    case 'anubis':
      built = buildAnubis(bones, attach, materials, flashMaterials);
      break;
    default:
      built = {
        spec: { modelScale: [0.92, 0.92, 0.92] },
        update: () => {},
      };
      break;
  }

  const { spec } = built;
  const modelScale = new THREE.Vector3(...spec.modelScale);
  const spineHunch = spec.spineHunchX ?? 0;
  const savedSpineQuat = new THREE.Quaternion();
  let hasSavedSpineQuat = false;
  const legScaleY = spec.legScale ? spec.legScale[1] : 1;
  const groundLiftY = 0.52 * (legScaleY - 1) * spec.modelScale[1] + (spec.extraGroundOffset ?? 0);

  const beforeMixerUpdate = () => {
    if (spineHunch !== 0 && bones.spine && hasSavedSpineQuat) {
      bones.spine.quaternion.copy(savedSpineQuat);
      hasSavedSpineQuat = false;
    }
  };

  const applyProportions = () => {
    model.scale.copy(modelScale);
    model.position.y = groundLiftY;
    if (bones.chest && spec.chestScale) bones.chest.scale.set(...spec.chestScale);
    if (bones.head && spec.headScale) bones.head.scale.set(...spec.headScale);
    if (bones.upperArmL && spec.armScale) bones.upperArmL.scale.set(...spec.armScale);
    if (bones.upperArmR && spec.armScale) bones.upperArmR.scale.set(...spec.armScale);
    if (bones.upperLegL && spec.legScale) bones.upperLegL.scale.set(...spec.legScale);
    if (bones.upperLegR && spec.legScale) bones.upperLegR.scale.set(...spec.legScale);
    if (spineHunch !== 0 && bones.spine) {
      savedSpineQuat.copy(bones.spine.quaternion);
      hasSavedSpineQuat = true;
      _hunchEuler.set(spineHunch, 0, 0);
      _hunchQuat.setFromEuler(_hunchEuler);
      bones.spine.quaternion.multiply(_hunchQuat);
    }
  };

  applyProportions();

  return {
    materials,
    flashMaterials,
    modelScale,
    beforeMixerUpdate,
    applyProportions,
    updateSecondary: built.update,
    dispose: () => {
      for (const { parent, child } of attached) {
        parent.remove(child);
      }
      attached.length = 0;
      for (const mat of materials) mat.dispose();
      materials.length = 0;
    },
  };
}
