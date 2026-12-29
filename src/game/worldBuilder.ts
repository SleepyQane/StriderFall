import { swapTrees } from './worldModels';
import * as THREE from 'three';
import {
  ARENA_OUTER_RADIUS,
  getArenaRadiusAtAngle,
  getMapHills,
  getMapPlateaus,
  getTerrainHeightAt,
  getTerrainPathFactor,
  MapDef,
  MapId,
} from './types';
import {
  createContactShadowTexture,
  createFoliagePixelTexture,
  createGroundPBRMaps,
  createRockPBRMaps,
  createSkyDome,
  createStoneBrickTexture,
} from './textures';

export interface WorldObstacle {
  x: number;
  z: number;
  r: number;
  camR: number;
}

export interface GrassInstanceData {
  x: number;
  z: number;
  s: number;
  ry: number;
  phase: number;
}

export interface NormalMapBinding {
  mat: THREE.MeshStandardMaterial;
  normalMap: THREE.Texture;
}

export interface BuiltWorldResult {
  skyDome: THREE.Mesh;
  obstacles: WorldObstacle[];
  grassInst: THREE.InstancedMesh | null;
  grassBases: GrassInstanceData[];
  ambientParticles: THREE.Points | null;
  normalBindings: NormalMapBinding[];
}

function makeSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash2w(ix: number, iz: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2w(ix, iz, seed);
  const b = hash2w(ix + 1, iz, seed);
  const c = hash2w(ix, iz + 1, seed);
  const d = hash2w(ix + 1, iz + 1, seed);
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uz;
}

/** Multi-octave world-space FBM value noise returning roughly [-1, 1] with no grid/hex repetition. */
function fbm2(x: number, z: number, seed: number): number {
  const s = seed | 0;
  const n1 = valueNoise2(x * 0.032, z * 0.032, s);
  const n2 = valueNoise2(x * 0.074, z * 0.074, s + 101) * 0.5;
  const n3 = valueNoise2(x * 0.16, z * 0.16, s + 313) * 0.25;
  return ((n1 + n2 + n3) / 1.75) * 2 - 1;
}

function createInstanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  count: number,
  castShadow = true,
  receiveShadow = true
): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
  inst.castShadow = castShadow;
  inst.receiveShadow = receiveShadow;
  return inst;
}

function finalizeInstanced(
  parent: THREE.Group,
  inst: THREE.InstancedMesh,
  matrices: THREE.Matrix4[],
  colors?: THREE.Color[]
): void {
  if (matrices.length === 0) {
    inst.geometry.dispose();
    return;
  }
  inst.count = matrices.length;
  for (let i = 0; i < matrices.length; i++) {
    inst.setMatrixAt(i, matrices[i]);
    if (colors && colors[i]) inst.setColorAt(i, colors[i]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);
}

/**
 * Builds one of the three stylized low-poly natural 3D biomes matching the KayKit heroes:
 * - forgotten_forest: Whispering Woods (grass, dirt paths, pines, round trees, bushes, boulders, fallen logs)
 * - volcanic_wasteland: Sunbleached Dunes (sand, subtle dunes, mesas, cacti, dry shrubs, stone ruins)
 * - frozen_abyss / corrupted_void: Hollow Graveyard (dark soil, dead grass, gravestones, iron fences, bare trees, crypts)
 *
 * Uses InstancedMesh for repeated props, exact vertex-matched terrain height,
 * natural clustered placement with wide open combat lanes, and flat misty horizons.
 */
export function buildStylizedWorld(
  worldGroup: THREE.Group,
  map: MapDef,
  maxAniso: number,
  useNormalMaps = true
): BuiltWorldResult {
  const mapId: MapId = map.id;
  const isDesert = mapId === 'volcanic_wasteland' || mapId === 'ashen_highlands';
  const isCrystal = mapId === 'crystal_caverns';
  const isAshen = mapId === 'ashen_highlands';
  const isGraveyard = mapId === 'frozen_abyss' || mapId === 'corrupted_void' || isCrystal;
  const isForest = !isDesert && !isGraveyard;
  const biomeStyle: 'forest' | 'desert' | 'graveyard' = isDesert
    ? 'desert'
    : isGraveyard
    ? 'graveyard'
    : 'forest';

  const seed = isAshen ? 7717 : isCrystal ? 6631 : isDesert ? 9001 : isGraveyard ? 4407 : 1337;
  const rand = makeSeededRand(seed);
  const obstacles: WorldObstacle[] = [];
  const grassBases: GrassInstanceData[] = [];
  const normalBindings: NormalMapBinding[] = [];
  const aoMatrices: THREE.Matrix4[] = [];
  let grassInst: THREE.InstancedMesh | null = null;

  // Register a ground/rock material so graphicsQuality='low' can disable normal maps live
  const registerNormal = (mat: THREE.MeshStandardMaterial, normalMap: THREE.Texture) => {
    normalBindings.push({ mat, normalMap });
    mat.normalMap = useNormalMaps ? normalMap : null;
  };

  // 1. Clean gradient sky dome matching fog seamlessly at the horizon
  const skyDome = createSkyDome(map);
  worldGroup.add(skyDome);

  // 2. High-res vertex-colored terrain mesh matching getTerrainHeightAt EXACTLY
  const groundMaps = createGroundPBRMaps(map, maxAniso);
  const groundSize = ARENA_OUTER_RADIUS * 2;
  const segs = 240;
  const groundGeo = new THREE.PlaneGeometry(groundSize, groundSize, segs, segs);
  groundGeo.rotateX(-Math.PI * 0.5);

  const posAttr = groundGeo.attributes.position as THREE.BufferAttribute;
  const colorArray = new Float32Array(posAttr.count * 3);
  const cMain = new THREE.Color();
  const cAlt = new THREE.Color();
  const cPath = new THREE.Color();
  const cHigh = new THREE.Color();
  const tmpCol = new THREE.Color();

  if (isCrystal) {
    cMain.setHex(0x34465d);
    cAlt.setHex(0x25364e);
    cPath.setHex(0x718fa6);
    cHigh.setHex(0x83c9df);
  } else if (isAshen) {
    cMain.setHex(0x554039);
    cAlt.setHex(0x302522);
    cPath.setHex(0x9a5436);
    cHigh.setHex(0xe07845);
  } else if (isForest) {
    cMain.setHex(0x4c7c36); // rich olive-emerald retro forest grass
    cAlt.setHex(0x3b632b);  // deep mossy patches
    cPath.setHex(0x8f744c); // warm dirt trail
    cHigh.setHex(0x629442); // sunlit hilltop grass
  } else if (isDesert) {
    cMain.setHex(0xe5c58a); // sunlit golden sand
    cAlt.setHex(0xcda163);  // deeper warm dune sand
    cPath.setHex(0xd4b27c); // packed sandstone trail
    cHigh.setHex(0xd99b66); // warm terracotta mesa plateau cap
  } else {
    cMain.setHex(0x4e524a); // dark loamy cemetery soil
    cAlt.setHex(0x5d684a);  // desaturated dead olive grass patches
    cPath.setHex(0x6c685e); // worn gravel cemetery path
    cHigh.setHex(0x626b5c); // slightly lighter mossy mound top
  }

  const rockMaps = createRockPBRMaps(biomeStyle, maxAniso);
  const cDirt = new THREE.Color();
  if (isCrystal) {
    cDirt.setHex(0x1f3148);
  } else if (isAshen) {
    cDirt.setHex(0x2a1c19);
  } else if (isForest) {
    cDirt.setHex(0x8c7a56); // subtle worn earth patches in grass
  } else if (isDesert) {
    cDirt.setHex(0xc49257); // wind-swept darker sand patches
  } else {
    cDirt.setHex(0x3f433c); // damp loam patches
  }

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = getTerrainHeightAt(vx, vz, mapId);
    posAttr.setY(i, vy);

    const n = fbm2(vx, vz, seed) * 0.5 + 0.5;
    const nPatch = fbm2(vx + 53, vz - 37, seed + 77) * 0.5 + 0.5;
    tmpCol.copy(cMain).lerp(cAlt, n * 0.78);
    if (nPatch > 0.62) {
      tmpCol.lerp(cDirt, (nPatch - 0.62) * (isDesert ? 0.65 : 0.72));
    }

    // Blend elevated hills / plateau tops for natural height readability
    const elevT = THREE.MathUtils.clamp((vy - 2.5) / 10.0, 0, 1);
    tmpCol.lerp(cHigh, elevT * (isDesert ? 0.68 : 0.48));

    // Blend dirt / gravel trails cleanly onto ground
    const pathF = getTerrainPathFactor(vx, vz, mapId);
    if (pathF > 0.01) {
      tmpCol.lerp(cPath, pathF * (isDesert ? 0.54 : 0.88));
    }

    // Slight natural rim darkening near outer boundary trees/cliffs
    const rim = getArenaRadiusAtAngle(Math.atan2(vz, vx), mapId);
    const r = Math.hypot(vx, vz);
    const rimFade = THREE.MathUtils.clamp((r - (rim - 8)) / 18, 0, 1);
    if (rimFade > 0) {
      tmpCol.lerp(cAlt, rimFade * 0.42);
    }

    colorArray[i * 3] = tmpCol.r;
    colorArray[i * 3 + 1] = tmpCol.g;
    colorArray[i * 3 + 2] = tmpCol.b;
  }

  posAttr.needsUpdate = true;
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colorArray, 3));
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundMaps.albedo,
    normalScale: new THREE.Vector2(isDesert ? 0.85 : 0.95, isDesert ? 0.85 : 0.95),
    roughnessMap: groundMaps.roughness,
    roughness: 1.0,
    metalness: 0.02,
    vertexColors: true,
    flatShading: true,
  });
  registerNormal(groundMat, groundMaps.normal);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // Helper: check if an inner position is clear of spawn, paths, ramps, and existing obstacles
  const plateaus = getMapPlateaus(mapId);
  const hills = getMapHills(mapId);
  const isOnRamp = (x: number, z: number): boolean => {
    for (let i = 0; i < plateaus.length; i++) {
      const p = plateaus[i];
      const dx = x - p.cx;
      const dz = z - p.cz;
      const dirX = Math.cos(p.rampAngle);
      const dirZ = Math.sin(p.rampAngle);
      const along = dx * dirX + dz * dirZ;
      const perp = Math.abs(-dx * dirZ + dz * dirX);
      if (along >= p.rTop - 4 && along <= p.rTop + p.rampLength + 3 && perp <= p.rampWidth * 0.85) {
        return true;
      }
    }
    return false;
  };
  const isClear = (x: number, z: number, minObstacleGap = 4.6, skipPathCheck = false): boolean => {
    const r = Math.hypot(x, z);
    if (r < 19) return false;
    const rim = getArenaRadiusAtAngle(Math.atan2(z, x), mapId);
    if (r > rim - 4.5) return false;
    if (!skipPathCheck && getTerrainPathFactor(x, z, mapId) > 0.34) return false;
    if (isOnRamp(x, z)) return false;
    for (let i = 0; i < obstacles.length; i++) {
      if (Math.hypot(x - obstacles[i].x, z - obstacles[i].z) < minObstacleGap + obstacles[i].r) {
        return false;
      }
    }
    return true;
  };

  // Helper: compose matrix cleanly
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pVec = new THREE.Vector3();
  const sVec = new THREE.Vector3();
  const pushMat = (
    list: THREE.Matrix4[],
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    pVec.set(x, y, z);
    e.set(rx, ry, rz);
    q.setFromEuler(e);
    sVec.set(sx, sy, sz);
    m.compose(pVec, q, sVec);
    list.push(m.clone());
  };

  // Record a soft contact shadow AO decal flat on the terrain under trees, rocks, etc.
  const addAO = (x: number, z: number, radius: number, stretchZ = radius) => {
    const gy = getTerrainHeightAt(x, z, mapId);
    // Align decal slightly with local terrain slope so decals never clip or float on hills
    const eps = 0.65;
    const hL = getTerrainHeightAt(x - eps, z, mapId);
    const hR = getTerrainHeightAt(x + eps, z, mapId);
    const hD = getTerrainHeightAt(x, z - eps, mapId);
    const hU = getTerrainHeightAt(x, z + eps, mapId);
    const tiltZ = Math.atan2(hR - hL, eps * 2);
    const tiltX = -Math.atan2(hU - hD, eps * 2);
    pushMat(aoMatrices, x, gy + 0.045, z, -Math.PI * 0.5 + tiltX, 0, tiltZ, radius * 2, stretchZ * 2, 1);
  };

  // Create natural cluster anchors spaced around the arena leaving wide fighting lanes
  const makeClusters = (count: number, minR: number, maxR: number): Array<{ x: number; z: number }> => {
    const centers: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < count; i++) {
      for (let tries = 0; tries < 24; tries++) {
        const a = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.65;
        const rim = getArenaRadiusAtAngle(a, mapId);
        const dist = minR + rand() * Math.max(8, Math.min(maxR, rim - 16) - minR);
        const cx = Math.cos(a) * dist;
        const cz = Math.sin(a) * dist;
        if (getTerrainPathFactor(cx, cz, mapId) > 0.35 || isOnRamp(cx, cz)) continue;
        let ok = true;
        for (const c of centers) {
          if (Math.hypot(cx - c.x, cz - c.z) < 26) {
            ok = false;
            break;
          }
        }
        if (ok) {
          centers.push({ x: cx, z: cz });
          break;
        }
      }
    }
    return centers;
  };

  // Shared retro pixel-brick landmark builders (castle towers, ruin arches, torches, Moai head, crypt beacons)
  const stoneBrickTex = createStoneBrickTexture(biomeStyle);
  const stoneBrickMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stoneBrickTex,
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  });
  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    roughness: 0.95,
    metalness: 0.05,
    flatShading: true,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: isDesert ? 0xb58652 : isGraveyard ? 0x3b4450 : 0x5c665c,
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true,
  });
  const woodPostMat = new THREE.MeshStandardMaterial({
    color: isGraveyard ? 0x47413c : 0x6b4728,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: true,
  });
  const ironCollarMat = new THREE.MeshStandardMaterial({
    color: 0x2b3036,
    roughness: 0.5,
    metalness: 0.65,
    flatShading: true,
  });

  const addTower = (
    x: number,
    z: number,
    radius: number,
    height: number,
    roofStyle: 'crenellated' | 'obelisk' | 'spire',
    rot = 0
  ) => {
    const gy = getTerrainHeightAt(x, z, mapId);
    const g = new THREE.Group();
    // Stepped stone plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.12, radius * 1.24, 1.8, 8),
      trimStoneMat
    );
    plinth.position.y = 0.6;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);
    // Main pixel-brick shaft
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.94, radius * 1.06, height, 8),
      stoneBrickMat
    );
    shaft.position.y = height * 0.5 + 0.8;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);
    // Dark arched doorway
    const door = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.65, 2.8, 0.6), darkRecessMat);
    door.position.set(0, 1.5, radius * 0.92);
    g.add(door);
    // Narrow slit windows near top
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.6, 0.45), darkRecessMat);
      win.position.set(Math.sin(a) * radius * 0.92, height * 0.72, Math.cos(a) * radius * 0.92);
      win.rotation.y = a;
      g.add(win);
    }

    if (roofStyle === 'crenellated') {
      const rimY = height + 1.0;
      const deck = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.12, radius * 1.02, 1.1, 8),
        trimStoneMat
      );
      deck.position.y = rimY;
      deck.castShadow = true;
      deck.receiveShadow = true;
      g.add(deck);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, 1.05), stoneBrickMat);
        merlon.position.set(Math.sin(a) * radius * 0.95, rimY + 0.95, Math.cos(a) * radius * 0.95);
        merlon.rotation.y = a;
        merlon.castShadow = true;
        g.add(merlon);
      }
    } else if (roofStyle === 'obelisk') {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.14, radius * 1.06, 0.9, 4),
        trimStoneMat
      );
      cap.position.y = height + 1.1;
      cap.rotation.y = Math.PI * 0.25;
      g.add(cap);
      const peak = new THREE.Mesh(
        new THREE.ConeGeometry(radius * 0.95, 3.8, 4),
        new THREE.MeshStandardMaterial({ color: 0xe6b85c, roughness: 0.45, metalness: 0.45, flatShading: true })
      );
      peak.position.y = height + 3.4;
      peak.rotation.y = Math.PI * 0.25;
      peak.castShadow = true;
      g.add(peak);
    } else {
      // Gothic pointed slate spire + glowing lantern window
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(radius * 1.22, height * 0.58, 6),
        trimStoneMat
      );
      spire.position.y = height + height * 0.28 + 0.6;
      spire.castShadow = true;
      g.add(spire);
      const beacon = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.7, 1.1),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
      );
      beacon.position.y = height - 0.5;
      g.add(beacon);
    }

    g.position.set(x, gy - 0.35, z);
    g.rotation.y = rot;
    worldGroup.add(g);
    addAO(x, z, radius * 1.55);
    obstacles.push({ x, z, r: radius * 1.12, camR: radius * 1.55 });
  };

  const addRuinArch = (x: number, z: number, rot = 0) => {
    const gy = getTerrainHeightAt(x, z, mapId);
    const g = new THREE.Group();
    const pillarGeo = new THREE.BoxGeometry(1.45, 5.2, 1.45);
    const pL = new THREE.Mesh(pillarGeo, stoneBrickMat);
    pL.position.set(-2.5, 2.5, 0);
    pL.castShadow = true;
    pL.receiveShadow = true;
    g.add(pL);
    const pR = new THREE.Mesh(pillarGeo, stoneBrickMat);
    pR.position.set(2.5, 2.3, 0);
    pR.scale.y = 0.92;
    pR.castShadow = true;
    pR.receiveShadow = true;
    g.add(pR);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.15, 1.65), stoneBrickMat);
    lintel.position.set(-0.2, 5.1, 0);
    lintel.rotation.z = -0.05;
    lintel.castShadow = true;
    g.add(lintel);
    const rubble = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 1.2), trimStoneMat);
    rubble.position.set(3.9, 0.4, 0.9);
    rubble.rotation.y = 0.45;
    g.add(rubble);

    g.position.set(x, gy - 0.2, z);
    g.rotation.y = rot;
    worldGroup.add(g);
    const ca = Math.cos(rot);
    const sa = Math.sin(rot);
    obstacles.push({ x: x - ca * 2.5, z: z + sa * 2.5, r: 0.95, camR: 1.45 });
    obstacles.push({ x: x + ca * 2.5, z: z - sa * 2.5, r: 0.95, camR: 1.45 });
    addAO(x - ca * 2.5, z + sa * 2.5, 1.35);
    addAO(x + ca * 2.5, z - sa * 2.5, 1.35);
  };

  // Voxel flame torches (pure emissive MeshBasicMaterial so bloom picks them up cheaply with 0 PointLights)
  const torchPostGeo = new THREE.BoxGeometry(0.24, 1.85, 0.24);
  torchPostGeo.translate(0, 0.92, 0);
  const torchBracketGeo = new THREE.BoxGeometry(0.42, 0.26, 0.42);
  torchBracketGeo.translate(0, 1.82, 0);
  const flameOuterGeo = new THREE.BoxGeometry(0.36, 0.56, 0.36);
  flameOuterGeo.translate(0, 2.15, 0);
  const flameCoreGeo = new THREE.BoxGeometry(0.2, 0.34, 0.2);
  flameCoreGeo.translate(0, 2.12, 0);
  const torchPostMats: THREE.Matrix4[] = [];
  const torchBracketMats: THREE.Matrix4[] = [];
  const torchFlameMats: THREE.Matrix4[] = [];
  const addTorch = (x: number, z: number) => {
    const gy = getTerrainHeightAt(x, z, mapId) - 0.08;
    const rot = rand() * Math.PI * 2;
    pushMat(torchPostMats, x, gy, z, 0, rot, 0, 1, 1, 1);
    pushMat(torchBracketMats, x, gy, z, 0, rot, 0, 1, 1, 1);
    pushMat(torchFlameMats, x, gy, z, 0, rot + 0.4, 0, 1, 1, 1);
    addAO(x, z, 0.65);
  };

  // =========================================================================
  // FOREST: Whispering Woods
  // Grass, dirt paths, pine & round trees, bushes, boulders, fallen logs,
  // castle towers, ruin arches, Moai stone guardian head, dead brambles, torches
  // =========================================================================
  if (isForest) {
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.5, 2.8, 6);
    trunkGeo.translate(0, 1.4, 0);
    const pineCone1Geo = new THREE.ConeGeometry(2.15, 2.6, 7);
    pineCone1Geo.translate(0, 2.9, 0);
    const pineCone2Geo = new THREE.ConeGeometry(1.68, 2.35, 7);
    pineCone2Geo.translate(0, 4.35, 0);
    const pineCone3Geo = new THREE.ConeGeometry(1.18, 2.0, 7);
    pineCone3Geo.translate(0, 5.65, 0);

    const roundCrownGeo = new THREE.IcosahedronGeometry(1.78, 0);
    roundCrownGeo.scale(1.12, 0.9, 1.08);
    roundCrownGeo.translate(0, 3.85, 0);
    const roundPuffGeo = new THREE.IcosahedronGeometry(1.18, 0);
    roundPuffGeo.translate(0, 3.35, 0);

    const bushGeo = new THREE.IcosahedronGeometry(0.82, 0);
    bushGeo.scale(1.22, 0.72, 1.08);
    bushGeo.translate(0, 0.42, 0);

    const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
    rockGeo.scale(1.2, 0.74, 1.02);
    rockGeo.translate(0, 0.48, 0);

    const logGeo = new THREE.CylinderGeometry(0.32, 0.38, 3.2, 6);
    logGeo.rotateZ(Math.PI * 0.5);
    logGeo.translate(0, 0.25, 0);
    const mossCapGeo = new THREE.BoxGeometry(1.3, 0.16, 0.46);
    mossCapGeo.translate(0, 0.55, 0);

    const foliageTex = createFoliagePixelTexture(0xeef6dc, 42);
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x6c4c34, roughness: 0.95, metalness: 0.0, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: foliageTex, roughness: 0.92, metalness: 0.0, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rockMaps.albedo,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: rockMaps.roughness,
      roughness: 1.0,
      metalness: 0.04,
      flatShading: true,
    });
    registerNormal(rockMat, rockMaps.normal);
    const logMat = new THREE.MeshStandardMaterial({ color: 0x735237, roughness: 0.96, metalness: 0.0, flatShading: true });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x5c9c48, roughness: 0.94, metalness: 0.0, flatShading: true });

    const trunkMats: THREE.Matrix4[] = [];
    const pine1Mats: THREE.Matrix4[] = [];
    const pine2Mats: THREE.Matrix4[] = [];
    const pine3Mats: THREE.Matrix4[] = [];
    const pineCols: THREE.Color[] = [];
    const roundMainMats: THREE.Matrix4[] = [];
    const roundPuffMats: THREE.Matrix4[] = [];
    const roundCols: THREE.Color[] = [];
    const roundPuffCols: THREE.Color[] = [];
    const bushMats: THREE.Matrix4[] = [];
    const bushCols: THREE.Color[] = [];
    const rockMats: THREE.Matrix4[] = [];
    const rockCols: THREE.Color[] = [];
    const logMats: THREE.Matrix4[] = [];
    const mossMats: THREE.Matrix4[] = [];

    const pinePalette = [0x2e6635, 0x37763d, 0x418244, 0x2b5d36];
    const roundPalette = [0x589b44, 0x69ab4c, 0x4c8a3c, 0x7eb24d];
    const bushPalette = [0x46823a, 0x559442, 0x3d7335];
    const rockPalette = [0x7e837c, 0x8d9188, 0x6e756e];

    const addPine = (x: number, z: number, sc: number, rot: number) => {
      const y = getTerrainHeightAt(x, z, mapId) - 0.25;
      pushMat(trunkMats, x, y, z, 0, rot, 0, sc, sc, sc);
      pushMat(pine1Mats, x, y, z, 0, rot, 0, sc, sc, sc);
      pushMat(pine2Mats, x, y, z, 0, rot + 0.5, 0, sc, sc, sc);
      pushMat(pine3Mats, x, y, z, 0, rot + 1.0, 0, sc, sc, sc);
      pineCols.push(new THREE.Color(pinePalette[Math.floor(rand() * pinePalette.length)]));
    };
    const addRound = (x: number, z: number, sc: number, rot: number) => {
      const y = getTerrainHeightAt(x, z, mapId) - 0.25;
      const col = new THREE.Color(roundPalette[Math.floor(rand() * roundPalette.length)]);
      pushMat(trunkMats, x, y, z, 0, rot, 0, sc * 1.08, sc * 0.96, sc * 1.08);
      pushMat(roundMainMats, x, y, z, 0, rot, 0, sc, sc, sc);
      roundCols.push(col);
      pushMat(roundPuffMats, x + Math.cos(rot) * 0.95 * sc, y, z + Math.sin(rot) * 0.95 * sc, 0, rot, 0, sc * 0.9, sc * 0.85, sc * 0.9);
      roundPuffCols.push(col);
    };

    // Inner natural tree & boulder groves leaving huge open meadows between them
    const groves = makeClusters(9, 28, 122);
    for (const g of groves) {
      const treesInGrove = 3 + Math.floor(rand() * 3);
      for (let t = 0; t < treesInGrove; t++) {
        const a = rand() * Math.PI * 2;
        const d = 1.5 + rand() * 8.5;
        const tx = g.x + Math.cos(a) * d;
        const tz = g.z + Math.sin(a) * d;
        if (!isClear(tx, tz, 4.2)) continue;
        const sc = 0.88 + rand() * 0.42;
        const rot = rand() * Math.PI * 2;
        if (rand() > 0.42) addPine(tx, tz, sc, rot);
        else addRound(tx, tz, sc, rot);
        addAO(tx, tz, 2.55 * sc);
        obstacles.push({ x: tx, z: tz, r: 0.95 * sc, camR: 2.15 * sc });
      }
      // Companion bushes & boulders around grove base
      for (let b = 0; b < 4; b++) {
        const a = rand() * Math.PI * 2;
        const d = 3.2 + rand() * 7.8;
        const bx = g.x + Math.cos(a) * d;
        const bz = g.z + Math.sin(a) * d;
        if (Math.hypot(bx, bz) < 16 || getTerrainPathFactor(bx, bz, mapId) > 0.36) continue;
        const by = getTerrainHeightAt(bx, bz, mapId) - 0.14;
        const s = 0.72 + rand() * 0.6;
        pushMat(bushMats, bx, by, bz, 0, rand() * Math.PI * 2, 0, s, s * (0.85 + rand() * 0.3), s);
        bushCols.push(new THREE.Color(bushPalette[Math.floor(rand() * bushPalette.length)]));
        addAO(bx, bz, 1.15 * s);
      }
      if (rand() > 0.25) {
        const rx = g.x + (rand() - 0.5) * 10;
        const rz = g.z + (rand() - 0.5) * 10;
        if (isClear(rx, rz, 3.6)) {
          const rs = 0.75 + rand() * 0.55;
          const ry = getTerrainHeightAt(rx, rz, mapId) - 0.22;
          pushMat(rockMats, rx, ry, rz, 0, rand() * Math.PI * 2, 0, rs * 1.15, rs * 0.85, rs);
          rockCols.push(new THREE.Color(rockPalette[Math.floor(rand() * rockPalette.length)]));
          addAO(rx, rz, 1.65 * rs);
          obstacles.push({ x: rx, z: rz, r: 1.05 * rs, camR: 1.55 * rs });
        }
      }
    }

    // Scattered boulder clusters & fallen logs near hills/plateaus
    for (const hl of hills) {
      const rx = hl.cx + (rand() - 0.5) * 12;
      const rz = hl.cz + (rand() - 0.5) * 12;
      const rs = 1.05 + rand() * 0.55;
      pushMat(rockMats, rx, getTerrainHeightAt(rx, rz, mapId) - 0.28, rz, 0, rand() * Math.PI * 2, 0, rs * 1.2, rs * 0.9, rs);
      rockCols.push(new THREE.Color(rockPalette[Math.floor(rand() * rockPalette.length)]));
      addAO(rx, rz, 1.85 * rs);
      obstacles.push({ x: rx, z: rz, r: 1.25 * rs, camR: 1.8 * rs });
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rand() * 0.4;
      const dist = 28 + rand() * 92;
      const lx = Math.cos(a) * dist;
      const lz = Math.sin(a) * dist;
      if (!isClear(lx, lz, 3.5)) continue;
      const ly = getTerrainHeightAt(lx, lz, mapId) - 0.1;
      const rot = rand() * Math.PI * 2;
      pushMat(logMats, lx, ly, lz, 0, rot, 0, 0.95 + rand() * 0.4, 0.9, 0.95);
      pushMat(mossMats, lx, ly, lz, 0, rot, 0, 0.9, 1, 1);
      addAO(lx, lz, 1.4);
    }

    // Dense natural pine forest wall & low mossy cliff rocks marking the map edge
    const edgeRing1 = 104;
    for (let i = 0; i < edgeRing1; i++) {
      const a = (i / edgeRing1) * Math.PI * 2 + (rand() - 0.5) * 0.04;
      const rim = getArenaRadiusAtAngle(a, mapId);
      const d = rim + 4.2 + rand() * 4.5;
      const tx = Math.cos(a) * d;
      const tz = Math.sin(a) * d;
      const sc = 1.2 + rand() * 0.72;
      if (i % 5 === 0) addRound(tx, tz, sc * 0.95, rand() * Math.PI * 2);
      else addPine(tx, tz, sc, rand() * Math.PI * 2);
    }
    const edgeRing2 = 128;
    for (let i = 0; i < edgeRing2; i++) {
      const a = (i / edgeRing2) * Math.PI * 2 + (rand() - 0.5) * 0.05;
      const rim = getArenaRadiusAtAngle(a, mapId);
      const d = rim + 12.5 + rand() * 14.0;
      const tx = Math.cos(a) * d;
      const tz = Math.sin(a) * d;
      addPine(tx, tz, 1.35 + rand() * 0.95, rand() * Math.PI * 2);
    }
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2 + rand() * 0.08;
      const rim = getArenaRadiusAtAngle(a, mapId);
      const d = rim + 2.4 + rand() * 2.6;
      const rx = Math.cos(a) * d;
      const rz = Math.sin(a) * d;
      const rs = 1.6 + rand() * 1.4;
      pushMat(rockMats, rx, getTerrainHeightAt(rx, rz, mapId) - 0.45, rz, rand() * 0.25, rand() * Math.PI * 2, rand() * 0.25, rs * 1.5, rs * 1.1, rs * 1.15);
      rockCols.push(new THREE.Color(rockPalette[Math.floor(rand() * rockPalette.length)]));
    }

    const treeStart = worldGroup.children.length;
    finalizeInstanced(worldGroup, createInstanced(trunkGeo, barkMat, trunkMats.length), trunkMats);
    finalizeInstanced(worldGroup, createInstanced(pineCone1Geo, leafMat, pine1Mats.length), pine1Mats, pineCols);
    finalizeInstanced(worldGroup, createInstanced(pineCone2Geo, leafMat, pine2Mats.length), pine2Mats, pineCols);
    finalizeInstanced(worldGroup, createInstanced(pineCone3Geo, leafMat, pine3Mats.length), pine3Mats, pineCols);
    finalizeInstanced(worldGroup, createInstanced(roundCrownGeo, leafMat, roundMainMats.length), roundMainMats, roundCols);
    finalizeInstanced(worldGroup, createInstanced(roundPuffGeo, leafMat, roundPuffMats.length), roundPuffMats, roundPuffCols);
    swapTrees(worldGroup, worldGroup.children.slice(treeStart), trunkMats, ['tree_pine_yellow_large', 'tree_pine_yellow_medium', 'tree_pine_orange_medium']);
    finalizeInstanced(worldGroup, createInstanced(bushGeo, leafMat, bushMats.length, true, true), bushMats, bushCols);
    finalizeInstanced(worldGroup, createInstanced(rockGeo, rockMat, rockMats.length, true, true), rockMats, rockCols);
    finalizeInstanced(worldGroup, createInstanced(logGeo, logMat, logMats.length, true, true), logMats);
    finalizeInstanced(worldGroup, createInstanced(mossCapGeo, mossMat, mossMats.length, false, true), mossMats);

    // Signature Megabonk-inspired Forest Landmarks: mossy castle towers, ruin arches, Moai head, dead brambles & torches
    addTower(-22, -36, 4.6, 17, 'crenellated', 0.3);
    addTower(42, -32, 4.0, 14, 'crenellated', -0.5);
    addRuinArch(14, -22, 0.42);
    addRuinArch(-36, 18, -0.75);

    // Blocky carved Moai stone guardian head monolith near the central clearing (visible from menu!)
    const moaiX = -11;
    const moaiZ = -19;
    const moaiGroup = new THREE.Group();
    const moaiBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 2.8), trimStoneMat);
    moaiBase.position.y = 0.6;
    moaiGroup.add(moaiBase);
    const moaiHead = new THREE.Mesh(new THREE.BoxGeometry(2.5, 4.2, 2.1), stoneBrickMat);
    moaiHead.position.y = 3.1;
    moaiHead.castShadow = true;
    moaiHead.receiveShadow = true;
    moaiGroup.add(moaiHead);
    const moaiBrow = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.55, 0.65), trimStoneMat);
    moaiBrow.position.set(0, 4.25, 0.95);
    moaiGroup.add(moaiBrow);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.35), darkRecessMat);
    eyeL.position.set(-0.62, 3.75, 1.0);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.62;
    moaiGroup.add(eyeL, eyeR);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.45, 0.8), trimStoneMat);
    nose.position.set(0, 3.15, 1.15);
    moaiGroup.add(nose);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.25, 0.35), darkRecessMat);
    mouth.position.set(0, 2.1, 1.0);
    moaiGroup.add(mouth);
    moaiGroup.position.set(moaiX, getTerrainHeightAt(moaiX, moaiZ, mapId) - 0.15, moaiZ);
    moaiGroup.rotation.y = 0.35;
    worldGroup.add(moaiGroup);
    addAO(moaiX, moaiZ, 2.5);
    obstacles.push({ x: moaiX, z: moaiZ, r: 1.9, camR: 2.6 });

    // Dead-twig bramble thickets echoing the Forest clearing mood
    const brambleStemGeo = new THREE.CylinderGeometry(0.08, 0.18, 2.2, 5);
    brambleStemGeo.translate(0, 1.0, 0);
    const brambleMats: THREE.Matrix4[] = [];
    const brambleAnchors: Array<[number, number]> = [
      [-18, 12],
      [22, -8],
      [-26, -10],
      [16, 26],
      [32, 16],
    ];
    for (const [bx, bz] of brambleAnchors) {
      for (let k = 0; k < 7; k++) {
        const ox = bx + (rand() - 0.5) * 4.5;
        const oz = bz + (rand() - 0.5) * 4.5;
        const gy = getTerrainHeightAt(ox, oz, mapId) - 0.12;
        const sc = 0.7 + rand() * 0.7;
        pushMat(
          brambleMats,
          ox,
          gy,
          oz,
          (rand() - 0.5) * 0.55,
          rand() * Math.PI * 2,
          (rand() - 0.5) * 0.55,
          sc,
          sc * (0.85 + rand() * 0.5),
          sc
        );
      }
      addAO(bx, bz, 2.4);
    }
    finalizeInstanced(worldGroup, createInstanced(brambleStemGeo, woodPostMat, brambleMats.length, true, true), brambleMats);

    // Warm trail & landmark torches
    const forestTorches: Array<[number, number]> = [
      [-7, -14],
      [7, -14],
      [10, -20],
      [18, -20],
      [-16, -30],
      [36, -27],
      [-12, 10],
      [14, 10],
      [-28, 15],
      [28, -2],
    ];
    for (const [tx, tz] of forestTorches) addTorch(tx, tz);

    // Light swaying grass tufts & subtle meadow wildflowers (low and natural, distinct from pickups)
    const tuftCount = 240;
    const tuftGeo = new THREE.ConeGeometry(0.18, 0.56, 4);
    tuftGeo.translate(0, 0.26, 0);
    const tuftMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
    grassInst = createInstanced(tuftGeo, tuftMat, tuftCount, false, true);
    const gCol = new THREE.Color();
    let placed = 0;
    for (let i = 0; i < tuftCount; i++) {
      const a = rand() * Math.PI * 2;
      const rim = getArenaRadiusAtAngle(a, mapId);
      const d = 10 + rand() * (rim - 14);
      const tx = Math.cos(a) * d;
      const tz = Math.sin(a) * d;
      if (getTerrainPathFactor(tx, tz, mapId) > 0.45) continue;
      const s = 0.65 + rand() * 0.65;
      const ry = rand() * Math.PI * 2;
      grassBases.push({ x: tx, z: tz, s, ry, phase: rand() * Math.PI * 2 });
      pVec.set(tx, getTerrainHeightAt(tx, tz, mapId) - 0.04, tz);
      e.set(0, ry, 0);
      q.setFromEuler(e);
      sVec.set(s, s, s);
      m.compose(pVec, q, sVec);
      grassInst.setMatrixAt(placed, m);
      gCol.setHex(i % 5 === 0 ? 0x7cb853 : i % 2 === 0 ? 0x5c9a42 : 0x4b8536);
      grassInst.setColorAt(placed, gCol);
      placed++;
    }
    grassInst.count = placed;
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    grassInst.computeBoundingSphere();
    worldGroup.add(grassInst);
  }

  // =========================================================================
  // DESERT: Sunbleached Dunes
  // Sand with subtle dunes, mesas, cacti, dry shrubs, warm stone ruins
  // =========================================================================
  else if (isDesert) {
    const mesaBodyGeo = new THREE.CylinderGeometry(3.2, 4.9, 5.2, 7);
    mesaBodyGeo.translate(0, 2.3, 0);
    const mesaCapGeo = new THREE.CylinderGeometry(3.35, 3.6, 0.85, 7);
    mesaCapGeo.translate(0, 5.05, 0);

    const cactusTrunkGeo = new THREE.CylinderGeometry(0.32, 0.38, 3.4, 7);
    cactusTrunkGeo.translate(0, 1.6, 0);
    const cactusArmGeo = new THREE.CylinderGeometry(0.22, 0.24, 1.25, 6);
    cactusArmGeo.translate(0, 0.55, 0);

    const shrubGeo = new THREE.DodecahedronGeometry(0.62, 0);
    shrubGeo.scale(1.25, 0.65, 1.15);
    shrubGeo.translate(0, 0.32, 0);

    const ruinColGeo = new THREE.CylinderGeometry(0.55, 0.62, 2.9, 8);
    ruinColGeo.translate(0, 1.4, 0);
    const ruinBlockGeo = new THREE.BoxGeometry(2.2, 0.95, 1.05);
    ruinBlockGeo.translate(0, 0.42, 0);
    const rockGeo = new THREE.DodecahedronGeometry(1.05, 0);
    rockGeo.scale(1.28, 0.68, 1.0);
    rockGeo.translate(0, 0.38, 0);

    const mesaMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rockMaps.albedo,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: rockMaps.roughness,
      roughness: 1.0,
      metalness: 0.03,
      flatShading: true,
    });
    registerNormal(mesaMat, rockMaps.normal);
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.0, flatShading: true });
    const shrubMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.0, flatShading: true });
    const ruinMat = new THREE.MeshStandardMaterial({
      color: 0xd1b388,
      map: rockMaps.albedo,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: rockMaps.roughness,
      roughness: 1.0,
      metalness: 0.04,
      flatShading: true,
    });
    registerNormal(ruinMat, rockMaps.normal);

    const mesaBodyMats: THREE.Matrix4[] = [];
    const mesaCapMats: THREE.Matrix4[] = [];
    const mesaBodyCols: THREE.Color[] = [];
    const mesaCapCols: THREE.Color[] = [];
    const cactusTrunkMats: THREE.Matrix4[] = [];
    const cactusArmMats: THREE.Matrix4[] = [];
    const cactusCols: THREE.Color[] = [];
    const cactusArmCols: THREE.Color[] = [];
    const shrubMats: THREE.Matrix4[] = [];
    const shrubCols: THREE.Color[] = [];
    const ruinColMats: THREE.Matrix4[] = [];
    const ruinBlockMats: THREE.Matrix4[] = [];
    const rockMats: THREE.Matrix4[] = [];
    const rockCols: THREE.Color[] = [];

    const mesaPal = [0xc27d4e, 0xb86f42, 0xcc8b57, 0xad683e];
    const capPal = [0xd69a63, 0xcc8d58, 0xdeaa74];
    const cactusPal = [0x548749, 0x629651, 0x4b7843];
    const shrubPal = [0x9c8f4f, 0xab9657, 0x877d46];
    const rockPal = [0xc49560, 0xb58350, 0xd1a771];

    const addMesa = (x: number, z: number, sx: number, sy: number, sz: number, rot: number, collide: boolean) => {
      const y = getTerrainHeightAt(x, z, mapId) - 0.5;
      pushMat(mesaBodyMats, x, y, z, 0, rot, 0, sx, sy, sz);
      const capSy = 0.8 + sy * 0.25;
      const capY = y + 4.75 * sy - 4.625 * capSy;
      pushMat(mesaCapMats, x, capY, z, 0, rot, 0, sx, capSy, sz);
      mesaBodyCols.push(new THREE.Color(mesaPal[Math.floor(rand() * mesaPal.length)]));
      mesaCapCols.push(new THREE.Color(capPal[Math.floor(rand() * capPal.length)]));
      if (collide) {
        const rMax = Math.max(sx, sz) * 4.2;
        addAO(x, z, rMax * 1.18);
        obstacles.push({ x, z, r: rMax, camR: rMax + 0.9 });
      }
    };

    const addCactus = (x: number, z: number, sc: number, rot: number) => {
      const y = getTerrainHeightAt(x, z, mapId) - 0.18;
      const col = new THREE.Color(cactusPal[Math.floor(rand() * cactusPal.length)]);
      pushMat(cactusTrunkMats, x, y, z, 0, rot, 0, sc, sc, sc);
      cactusCols.push(col);
      // Side arm 1
      const c1x = x + Math.cos(rot) * 0.52 * sc;
      const c1z = z - Math.sin(rot) * 0.52 * sc;
      pushMat(cactusArmMats, c1x, y + 1.45 * sc, c1z, 0, rot, -0.32, sc, sc, sc);
      cactusArmCols.push(col);
      if (rand() > 0.3) {
        const c2x = x - Math.cos(rot) * 0.48 * sc;
        const c2z = z + Math.sin(rot) * 0.48 * sc;
        pushMat(cactusArmMats, c2x, y + 1.85 * sc, c2z, 0, rot, 0.35, sc * 0.86, sc * 0.85, sc * 0.86);
        cactusArmCols.push(col);
      }
    };

    // Natural clusters: stone ruins, sandstone rock outcrops, cacti & dry shrubs
    const clusters = makeClusters(8, 28, 120);
    for (let ci = 0; ci < clusters.length; ci++) {
      const c = clusters[ci];
      if (ci % 2 === 0) {
        // Ancient weathered sandstone ruin cluster (columns + broken low wall blocks)
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + rand() * 0.4;
          const rx = c.x + Math.cos(a) * (3.2 + rand() * 2.2);
          const rz = c.z + Math.sin(a) * (3.2 + rand() * 2.2);
          if (!isClear(rx, rz, 2.5)) continue;
          const hScale = 0.65 + rand() * 0.85;
          pushMat(ruinColMats, rx, getTerrainHeightAt(rx, rz, mapId) - 0.15, rz, (rand() - 0.5) * 0.12, rand() * Math.PI, (rand() - 0.5) * 0.1, 1, hScale, 1);
          addAO(rx, rz, 1.25);
          obstacles.push({ x: rx, z: rz, r: 0.72, camR: 1.35 });
        }
        for (let k = 0; k < 2; k++) {
          const bx = c.x + (rand() - 0.5) * 9;
          const bz = c.z + (rand() - 0.5) * 9;
          if (!isClear(bx, bz, 2.5)) continue;
          const rot = rand() * Math.PI;
          pushMat(ruinBlockMats, bx, getTerrainHeightAt(bx, bz, mapId) - 0.14, bz, 0, rot, 0, 1 + rand() * 0.6, 0.8 + rand() * 0.5, 1);
          addAO(bx, bz, 1.55);
          obstacles.push({ x: bx, z: bz, r: 1.15, camR: 1.6 });
        }
      } else {
        // Desert outcrop: small rock mesa/boulders + saguaro cacti
        if (isClear(c.x, c.z, 5.5)) {
          addMesa(c.x, c.z, 0.65 + rand() * 0.3, 0.65 + rand() * 0.35, 0.65 + rand() * 0.3, rand() * Math.PI, true);
        }
        for (let k = 0; k < 3; k++) {
          const a = rand() * Math.PI * 2;
          const d = 5.5 + rand() * 6.5;
          const cx = c.x + Math.cos(a) * d;
          const cz = c.z + Math.sin(a) * d;
          if (!isClear(cx, cz, 2.5)) continue;
          const sc = 0.82 + rand() * 0.48;
          addCactus(cx, cz, sc, rand() * Math.PI * 2);
          addAO(cx, cz, 1.05 * sc);
          obstacles.push({ x: cx, z: cz, r: 0.58 * sc, camR: 1.2 * sc });
        }
      }

      // Dry shrubs around cluster
      for (let s = 0; s < 5; s++) {
        const a = rand() * Math.PI * 2;
        const d = 3.5 + rand() * 9;
        const sx = c.x + Math.cos(a) * d;
        const sz = c.z + Math.sin(a) * d;
        if (Math.hypot(sx, sz) < 16 || getTerrainPathFactor(sx, sz, mapId) > 0.38) continue;
        const sc = 0.65 + rand() * 0.65;
        pushMat(shrubMats, sx, getTerrainHeightAt(sx, sz, mapId) - 0.1, sz, 0, rand() * Math.PI * 2, 0, sc, sc, sc);
        shrubCols.push(new THREE.Color(shrubPal[Math.floor(rand() * shrubPal.length)]));
      }
    }

    // Extra sparse saguaro cacti & sandstone boulders across open desert
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rand() * 0.35;
      const dist = 28 + rand() * 92;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      if (!isClear(x, z, 3.8)) continue;
      if (i % 2 === 0) {
        const sc = 0.85 + rand() * 0.42;
        addCactus(x, z, sc, rand() * Math.PI * 2);
        addAO(x, z, 1.05 * sc);
        obstacles.push({ x, z, r: 0.55 * sc, camR: 1.15 * sc });
      } else {
        const rs = 0.8 + rand() * 0.65;
        pushMat(rockMats, x, getTerrainHeightAt(x, z, mapId) - 0.2, z, 0, rand() * Math.PI * 2, 0, rs * 1.2, rs * 0.85, rs);
        rockCols.push(new THREE.Color(rockPal[Math.floor(rand() * rockPal.length)]));
        addAO(x, z, 1.6 * rs);
        obstacles.push({ x, z, r: 1.05 * rs, camR: 1.55 * rs });
      }
    }

    // Dramatic continuous canyon mesa cliffs framing the entire desert edge
    const edgeMesas = 44;
    for (let i = 0; i < edgeMesas; i++) {
      const a = (i / edgeMesas) * Math.PI * 2 + (rand() - 0.5) * 0.05;
      const rim = getArenaRadiusAtAngle(a, mapId);
      const d = rim + 8.5 + rand() * 9.0;
      const mx = Math.cos(a) * d;
      const mz = Math.sin(a) * d;
      addMesa(mx, mz, 2.2 + rand() * 1.8, 1.5 + rand() * 2.2, 1.8 + rand() * 1.5, rand() * Math.PI * 2, false);
    }
    // Outer canyon silhouettes for depth
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + rand() * 0.1;
      const rim = getArenaRadiusAtAngle(a, mapId);
      const d = rim + 28 + rand() * 24;
      addMesa(Math.cos(a) * d, Math.sin(a) * d, 3.8 + rand() * 2.4, 2.8 + rand() * 3.0, 3.0 + rand() * 2.0, rand() * Math.PI * 2, false);
    }

    finalizeInstanced(worldGroup, createInstanced(mesaBodyGeo, mesaMat, mesaBodyMats.length), mesaBodyMats, mesaBodyCols);
    finalizeInstanced(worldGroup, createInstanced(mesaCapGeo, mesaMat, mesaCapMats.length), mesaCapMats, mesaCapCols);
    finalizeInstanced(worldGroup, createInstanced(cactusTrunkGeo, cactusMat, cactusTrunkMats.length), cactusTrunkMats, cactusCols);
    finalizeInstanced(worldGroup, createInstanced(cactusArmGeo, cactusMat, cactusArmMats.length), cactusArmMats, cactusArmCols);
    finalizeInstanced(worldGroup, createInstanced(shrubGeo, shrubMat, shrubMats.length, false, true), shrubMats, shrubCols);
    finalizeInstanced(worldGroup, createInstanced(ruinColGeo, ruinMat, ruinColMats.length), ruinColMats);
    finalizeInstanced(worldGroup, createInstanced(ruinBlockGeo, ruinMat, ruinBlockMats.length), ruinBlockMats);
    finalizeInstanced(worldGroup, createInstanced(rockGeo, mesaMat, rockMats.length), rockMats, rockCols);

    // Signature Desert landmarks: sandstone watchtowers/obelisks, ruin arches & blazing braziers
    addTower(-24, -34, 4.2, 16, 'obelisk', 0.25);
    addTower(40, -30, 3.8, 13, 'obelisk', -0.4);
    addRuinArch(12, -21, 0.35);
    addRuinArch(-32, 22, -0.6);
    const desertTorches: Array<[number, number]> = [
      [-8, -14],
      [8, -14],
      [9, -19],
      [15, -19],
      [-18, -29],
      [34, -26],
      [-14, 14],
      [16, 12],
    ];
    for (const [tx, tz] of desertTorches) addTorch(tx, tz);
  }

  // =========================================================================
  // GRAVEYARD: Hollow Graveyard
  // Dark soil & dead grass, gravestones, iron fences, bare trees, a few crypts
  // =========================================================================
  else {
    const graveSlabGeo = new THREE.BoxGeometry(0.92, 1.38, 0.28);
    graveSlabGeo.translate(0, 0.65, 0);
    const graveCrossVGeo = new THREE.BoxGeometry(0.24, 1.48, 0.2);
    graveCrossVGeo.translate(0, 0.72, 0);
    const graveCrossHGeo = new THREE.BoxGeometry(0.84, 0.22, 0.2);
    graveCrossHGeo.translate(0, 1.02, 0);

    const fenceRailGeo = new THREE.BoxGeometry(3.8, 0.12, 0.12);
    const fencePicketGeo = new THREE.BoxGeometry(0.11, 1.55, 0.11);
    fencePicketGeo.translate(0, 0.76, 0);
    const fencePostGeo = new THREE.BoxGeometry(0.42, 1.85, 0.42);
    fencePostGeo.translate(0, 0.9, 0);

    const treeTrunkGeo = new THREE.CylinderGeometry(0.22, 0.48, 3.8, 6);
    treeTrunkGeo.translate(0, 1.85, 0);
    const treeBranchGeo = new THREE.CylinderGeometry(0.08, 0.2, 2.35, 5);
    treeBranchGeo.translate(0, 1.1, 0);

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rockMaps.albedo,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: rockMaps.roughness,
      roughness: 1.0,
      metalness: 0.04,
      flatShading: true,
    });
    registerNormal(stoneMat, rockMaps.normal);
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x363b42, roughness: 0.42, metalness: 0.72, flatShading: true });
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x564e48, roughness: 0.96, metalness: 0.0, flatShading: true });
    const cryptWallMat = new THREE.MeshStandardMaterial({
      color: 0x767d85,
      map: rockMaps.albedo,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: rockMaps.roughness,
      roughness: 1.0,
      metalness: 0.04,
      flatShading: true,
    });
    registerNormal(cryptWallMat, rockMaps.normal);
    const cryptRoofMat = new THREE.MeshStandardMaterial({ color: 0x4b535c, roughness: 0.88, metalness: 0.06, flatShading: true });
    const cryptDoorMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.65, metalness: 0.4 });

    const graveSlabMats: THREE.Matrix4[] = [];
    const graveSlabCols: THREE.Color[] = [];
    const crossVMats: THREE.Matrix4[] = [];
    const crossHMats: THREE.Matrix4[] = [];
    const fenceRailMats: THREE.Matrix4[] = [];
    const fencePicketMats: THREE.Matrix4[] = [];
    const fencePostMats: THREE.Matrix4[] = [];
    const trunkMats: THREE.Matrix4[] = [];
    const branchMats: THREE.Matrix4[] = [];

    const gravePal = [0x8b9299, 0x7b8288, 0x9aa2a8, 0x70767a];

    const addFenceSegment = (x: number, z: number, angle: number) => {
      const y = getTerrainHeightAt(x, z, mapId) - 0.1;
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);
      pushMat(fenceRailMats, x, y + 0.55, z, 0, -angle, 0, 1, 1, 1);
      pushMat(fenceRailMats, x, y + 1.28, z, 0, -angle, 0, 1, 1, 1);
      for (let p = -1.5; p <= 1.51; p += 0.6) {
        const px = x + dx * p;
        const pz = z + dz * p;
        pushMat(fencePicketMats, px, getTerrainHeightAt(px, pz, mapId) - 0.08, pz, 0, -angle, 0, 1, 1, 1);
      }
      pushMat(fencePostMats, x - dx * 1.9, getTerrainHeightAt(x - dx * 1.9, z - dz * 1.9, mapId) - 0.14, z - dz * 1.9, 0, -angle, 0, 1, 1, 1);
    };

    const addBareTree = (x: number, z: number, sc: number, rot: number) => {
      const y = getTerrainHeightAt(x, z, mapId) - 0.22;
      pushMat(trunkMats, x, y, z, (rand() - 0.5) * 0.08, rot, (rand() - 0.5) * 0.08, sc, sc, sc);
      const branches = 3;
      for (let i = 0; i < branches; i++) {
        const ba = rot + (i / branches) * Math.PI * 2 + 0.35;
        pushMat(
          branchMats,
          x + Math.cos(ba) * 0.15 * sc,
          y + (2.7 + (i % 2) * 0.45) * sc,
          z + Math.sin(ba) * 0.15 * sc,
          Math.sin(ba) * 0.72,
          0,
          -Math.cos(ba) * 0.72,
          sc,
          sc * (0.85 + (i % 2) * 0.28),
          sc
        );
      }
    };

    // Shared crypt geometries (only 3–4 crypts placed memorably on plateaus / outer groves)
    const cryptBaseGeo = new THREE.BoxGeometry(5.6, 3.6, 4.4);
    const cryptRoofGeo = new THREE.ConeGeometry(4.3, 2.3, 4);
    cryptRoofGeo.rotateY(Math.PI * 0.25);
    const cryptStepGeo = new THREE.BoxGeometry(3.2, 0.42, 1.3);
    const cryptDoorGeo = new THREE.BoxGeometry(1.55, 2.25, 0.28);

    const addCrypt = (x: number, z: number, rot: number) => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(cryptBaseGeo, cryptWallMat);
      base.position.y = 1.7;
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);
      const roof = new THREE.Mesh(cryptRoofGeo, cryptRoofMat);
      roof.position.y = 4.5;
      roof.scale.set(1.12, 0.9, 0.9);
      roof.castShadow = true;
      g.add(roof);
      const step = new THREE.Mesh(cryptStepGeo, cryptWallMat);
      step.position.set(0, 0.18, 2.65);
      step.receiveShadow = true;
      g.add(step);
      const door = new THREE.Mesh(cryptDoorGeo, cryptDoorMat);
      door.position.set(0, 1.15, 2.15);
      g.add(door);
      g.position.set(x, getTerrainHeightAt(x, z, mapId) - 0.16, z);
      g.rotation.y = rot;
      worldGroup.add(g);
      addAO(x, z, 4.15);
      obstacles.push({ x, z, r: 3.15, camR: 3.9 });
    };

    // Place 2 signature crypts on the raised graveyard plateaus & 2 flanking ones
    addCrypt(plateaus[0].cx, plateaus[0].cz - 1.5, 0);
    if (plateaus[1]) addCrypt(plateaus[1].cx, plateaus[1].cz, Math.PI * 0.35);
    addCrypt(52, -24, -Math.PI * 0.6);
    addCrypt(38, 52, -Math.PI * 0.8);

    // Burial plot clusters (gravestones + short wrought-iron fence lines + bare trees)
    const plots = makeClusters(8, 27, 116);
    for (const pl of plots) {
      // Rows of weathered gravestones (with subtle crooked angles)
      const rows = 2;
      const cols = 3;
      const plotAngle = rand() * Math.PI * 2;
      const ca = Math.cos(plotAngle);
      const sa = Math.sin(plotAngle);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lx = (c - 1) * 2.5 + (rand() - 0.5) * 0.45;
          const lz = (r - 0.5) * 3.1 + (rand() - 0.5) * 0.4;
          const gx = pl.x + lx * ca - lz * sa;
          const gz = pl.z + lx * sa + lz * ca;
          if (!isClear(gx, gz, 1.4)) continue;
          const gy = getTerrainHeightAt(gx, gz, mapId) - 0.14;
          const tiltX = (rand() - 0.5) * 0.16;
          const tiltZ = (rand() - 0.5) * 0.18;
          if (rand() > 0.38) {
            pushMat(graveSlabMats, gx, gy, gz, tiltX, plotAngle + (rand() - 0.5) * 0.18, tiltZ, 0.9 + rand() * 0.25, 0.85 + rand() * 0.3, 1);
            graveSlabCols.push(new THREE.Color(gravePal[Math.floor(rand() * gravePal.length)]));
          } else {
            pushMat(crossVMats, gx, gy, gz, tiltX, plotAngle, tiltZ, 1, 0.9 + rand() * 0.25, 1);
            pushMat(crossHMats, gx, gy, gz, tiltX, plotAngle, tiltZ, 1, 1, 1);
          }
          addAO(gx, gz, 0.85);
        }
      }
      // Short iron fence edge flanking each plot
      const fx = pl.x - sa * 3.8;
      const fz = pl.z + ca * 3.8;
      if (isClear(fx, fz, 2.2)) addFenceSegment(fx, fz, plotAngle);
      // Companion bare gnarled tree
      const tx = pl.x + ca * 5.2;
      const tz = pl.z + sa * 5.2;
      if (isClear(tx, tz, 3.2)) {
        const sc = 0.9 + rand() * 0.42;
        addBareTree(tx, tz, sc, rand() * Math.PI * 2);
        addAO(tx, tz, 2.0 * sc);
        obstacles.push({ x: tx, z: tz, r: 0.72 * sc, camR: 1.55 * sc });
      }
    }

    // Perimeter wrought-iron fence ring + dense bare trees framing the cemetery boundary
    const rimFences = 88;
    for (let i = 0; i < rimFences; i++) {
      const a = (i / rimFences) * Math.PI * 2;
      const rim = getArenaRadiusAtAngle(a, mapId) + 1.8;
      const fx = Math.cos(a) * rim;
      const fz = Math.sin(a) * rim;
      addFenceSegment(fx, fz, a + Math.PI * 0.5);
    }
    const edgeTrees = 96;
    for (let i = 0; i < edgeTrees; i++) {
      const a = (i / edgeTrees) * Math.PI * 2 + (rand() - 0.5) * 0.06;
      const rim = getArenaRadiusAtAngle(a, mapId);
      const d = rim + 6.5 + rand() * 14;
      addBareTree(Math.cos(a) * d, Math.sin(a) * d, 1.2 + rand() * 0.78, rand() * Math.PI * 2);
    }

    finalizeInstanced(worldGroup, createInstanced(graveSlabGeo, stoneMat, graveSlabMats.length), graveSlabMats, graveSlabCols);
    finalizeInstanced(worldGroup, createInstanced(graveCrossVGeo, stoneMat, crossVMats.length), crossVMats);
    finalizeInstanced(worldGroup, createInstanced(graveCrossHGeo, stoneMat, crossHMats.length), crossHMats);
    finalizeInstanced(worldGroup, createInstanced(fenceRailGeo, ironMat, fenceRailMats.length), fenceRailMats);
    finalizeInstanced(worldGroup, createInstanced(fencePicketGeo, ironMat, fencePicketMats.length), fencePicketMats);
    finalizeInstanced(worldGroup, createInstanced(fencePostGeo, cryptWallMat, fencePostMats.length), fencePostMats);
    const graveStart = worldGroup.children.length;
    finalizeInstanced(worldGroup, createInstanced(treeTrunkGeo, barkMat, trunkMats.length), trunkMats);
    finalizeInstanced(worldGroup, createInstanced(treeBranchGeo, barkMat, branchMats.length), branchMats);
    swapTrees(worldGroup, worldGroup.children.slice(graveStart), trunkMats, ['tree_dead_large', 'tree_dead_medium', 'tree_dead_small']);

    // Signature Graveyard landmarks: gothic stone belltower spire, ruin arches, spectral lanterns & 4 crimson crypt beacons
    addTower(-20, -38, 4.8, 20, 'spire', 0.2);
    addRuinArch(14, -20, 0.38);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beaconSpots: Array<[number, number]> = [
      [54, -46],
      [-54, -42],
      [52, 48],
      [-52, 46],
    ];
    for (const [bx, bz] of beaconSpots) {
      const gy = getTerrainHeightAt(bx, bz, mapId);
      const bg = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.5, 2.8), trimStoneMat);
      base.position.y = 0.7;
      bg.add(base);
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.5, 6.2, 1.5), stoneBrickMat);
      shaft.position.y = 4.1;
      shaft.castShadow = true;
      bg.add(shaft);
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), beaconMat);
      crystal.position.y = 8.4;
      bg.add(crystal);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.55, 24, 6, 1, true), beamMat);
      beam.position.y = 20;
      bg.add(beam);
      bg.position.set(bx, gy - 0.15, bz);
      worldGroup.add(bg);
      addAO(bx, bz, 2.2);
      obstacles.push({ x: bx, z: bz, r: 1.5, camR: 2.1 });
    }
    const graveTorches: Array<[number, number]> = [
      [-8, -14],
      [8, -14],
      [11, -18],
      [17, -18],
      [-14, -31],
      [-14, 14],
      [14, 12],
    ];
    for (const [tx, tz] of graveTorches) addTorch(tx, tz);

    // Sparse muted dead grass tufts around soil
    const tuftCount = 110;
    const tuftGeo = new THREE.ConeGeometry(0.16, 0.48, 4);
    tuftGeo.translate(0, 0.22, 0);
    const tuftMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, flatShading: true });
    grassInst = createInstanced(tuftGeo, tuftMat, tuftCount, false, true);
    const gCol = new THREE.Color();
    let placed = 0;
    for (let i = 0; i < tuftCount; i++) {
      const a = rand() * Math.PI * 2;
      const rim = getArenaRadiusAtAngle(a, mapId);
      const d = 9 + rand() * (rim - 13);
      const tx = Math.cos(a) * d;
      const tz = Math.sin(a) * d;
      if (getTerrainPathFactor(tx, tz, mapId) > 0.45) continue;
      const s = 0.65 + rand() * 0.55;
      const ry = rand() * Math.PI * 2;
      grassBases.push({ x: tx, z: tz, s, ry, phase: rand() * Math.PI * 2 });
      pVec.set(tx, getTerrainHeightAt(tx, tz, mapId) - 0.04, tz);
      e.set(0, ry, 0);
      q.setFromEuler(e);
      sVec.set(s, s, s);
      m.compose(pVec, q, sVec);
      grassInst.setMatrixAt(placed, m);
      gCol.setHex(i % 2 === 0 ? 0x616b4f : 0x525748);
      grassInst.setColorAt(placed, gCol);
      placed++;
    }
    grassInst.count = placed;
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    grassInst.computeBoundingSphere();
    worldGroup.add(grassInst);
  }

  // Instanced retro voxel flames & wooden torch posts (0 extra PointLights)
  if (torchPostMats.length > 0) {
    const flameOuterColor = isGraveyard ? 0x38bdf8 : 0xff7b1c;
    const flameCoreColor = isGraveyard ? 0xe0f2fe : 0xffe46b;
    const flameOuterMat = new THREE.MeshBasicMaterial({ color: flameOuterColor });
    const flameCoreMat = new THREE.MeshBasicMaterial({ color: flameCoreColor });
    finalizeInstanced(worldGroup, createInstanced(torchPostGeo, woodPostMat, torchPostMats.length, true, true), torchPostMats);
    finalizeInstanced(worldGroup, createInstanced(torchBracketGeo, ironCollarMat, torchBracketMats.length, false, false), torchBracketMats);
    finalizeInstanced(worldGroup, createInstanced(flameOuterGeo, flameOuterMat, torchFlameMats.length, false, false), torchFlameMats);
    finalizeInstanced(worldGroup, createInstanced(flameCoreGeo, flameCoreMat, torchFlameMats.length, false, false), torchFlameMats);
  }

  // 3. Instanced soft contact shadow AO decals under all static props (1 draw call!)
  if (aoMatrices.length > 0) {
    const aoGeo = new THREE.PlaneGeometry(1, 1);
    const aoTex = createContactShadowTexture();
    const aoMat = new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      depthWrite: false,
      opacity: isGraveyard ? 0.58 : 0.46,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const aoInst = createInstanced(aoGeo, aoMat, aoMatrices.length, false, false);
    finalizeInstanced(worldGroup, aoInst, aoMatrices);
  }

  // 4. Subtle natural ambient motes (pollen in Forest, warm dust in Desert, cool mist specks in Graveyard)
  const moteCount = 70;
  const positions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    positions[i * 3] = (rand() - 0.5) * 90;
    positions[i * 3 + 1] = 1.2 + rand() * 11;
    positions[i * 3 + 2] = (rand() - 0.5) * 90;
  }
  const ptGeo = new THREE.BufferGeometry();
  ptGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const ptMat = new THREE.PointsMaterial({
    color: isDesert ? 0xf5dfb3 : isGraveyard ? 0xbdd6eb : 0xfff8d6,
    size: 0.16,
    transparent: true,
    opacity: isGraveyard ? 0.38 : 0.32,
  });
  const ambientParticles = new THREE.Points(ptGeo, ptMat);
  worldGroup.add(ambientParticles);

  return {
    skyDome,
    obstacles,
    grassInst,
    grassBases,
    ambientParticles,
    normalBindings,
  };
}
