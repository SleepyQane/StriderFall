// Dense instanced ground cover, craggy platform rocks and drifting motes, themed per biome
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getTerrainHeightAt, platformAt } from './types';

// [grass, stone, moss/top, glow, crystal]
const PALETTES: Record<string, number[]> = {
  forgotten_forest: [0x3f6b3a, 0x57606a, 0x2f5d3a, 0x5eead4, 0x8b5cf6],
  volcanic_wasteland: [0x7a3b20, 0x3a2a2a, 0x5a2a1c, 0xff7a1a, 0xef4444],
  frozen_abyss: [0x8fb8c9, 0x56708a, 0xdbeafe, 0x7dd3fc, 0xbae6fd],
  crystal_caverns: [0x4c7897, 0x344d69, 0x9bdcf0, 0x55d9f2, 0xb7f3ff],
  ashen_highlands: [0x70483b, 0x302522, 0x9b4d32, 0xff7b38, 0xf4b15c],
};
const paletteFor = (mapId: string) => PALETTES[mapId] ?? PALETTES.forgotten_forest;

let group: THREE.Group | null = null;
let motes: THREE.Points | null = null;

export function craggyRock(r: number, h: number, mapId: string): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r * 1.2, h + 2, 9, 4);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const [, stone, top] = paletteFor(mapId);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const isTop = y > (h + 2) / 2 - 0.01;
    // Same position gives the same offset, so faces never split apart
    const n = Math.sin(x * 3.1 + y * 5.3) * Math.cos(z * 2.7 - y * 1.9);
    if (!isTop) pos.setXYZ(i, x * (1 + n * 0.16), y + n * 0.12, z * (1 + n * 0.16));
    c.setHex(isTop ? top : stone).multiplyScalar(isTop ? 0.45 + Math.abs(n) * 0.25 : 0.7 + Math.abs(n) * 0.5);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  // Tufts, pebbles and jagged teeth break up the flat top and rim
  const stoneMat = new THREE.MeshLambertMaterial({ color: stone, flatShading: true });
  const tuftMat = new THREE.MeshLambertMaterial({ color: top, flatShading: true });
  const pebbleGeo = new THREE.DodecahedronGeometry(0.45, 0);
  const tuftGeo = new THREE.ConeGeometry(0.14, 0.7, 3);
  const stones: THREE.BufferGeometry[] = [];
  const tufts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const rim = i < 14;
    const a = rim ? (i / 14) * Math.PI * 2 : Math.random() * Math.PI * 2;
    const d = rim ? r * 0.98 : Math.sqrt(Math.random()) * r * 0.85;
    const stony = rim || i % 5 === 0;
    const size = rim ? 0.8 + Math.random() * 0.7 : 0.5 + Math.random() * 0.6;
    const bit = (stony ? pebbleGeo : tuftGeo).clone();
    bit.scale(size, size, size);
    bit.rotateY(Math.random() * 6);
    bit.translate(Math.cos(a) * d, (h + 2) / 2 + (rim ? -0.15 : 0.15), Math.sin(a) * d);
    (stony ? stones : tufts).push(bit.index ? bit.toNonIndexed() : bit);
  }
  rock.add(new THREE.Mesh(mergeGeometries(stones), stoneMat), new THREE.Mesh(mergeGeometries(tufts), tuftMat));
  [...stones, ...tufts, pebbleGeo, tuftGeo].forEach((g) => g.dispose());
  return rock;
}

function scatter(geo: THREE.BufferGeometry, mat: THREE.Material, count: number, mapId: string, scale: [number, number], lift: number): void {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < count; i++) {
    // Clumps of eight look natural; an even sprinkle looks like noise
    if (i % 8 === 0) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * 185;
      cx = Math.cos(a) * d;
      cz = Math.sin(a) * d;
    }
    const x = cx + (Math.random() - 0.5) * 4;
    const z = cz + (Math.random() - 0.5) * 4;
    const s = scale[0] + Math.random() * (scale[1] - scale[0]);
    dummy.position.set(x, getTerrainHeightAt(x, z, mapId as any) + lift * s, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.3);
    dummy.scale.setScalar(platformAt(x, z) ? 0 : s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, tint.setScalar(0.7 + Math.random() * 0.6));
  }
  mesh.frustumCulled = false;
  group!.add(mesh);
}

export function clearScenery(): void {
  if (!group) return;
  group.removeFromParent();
  group.traverse((o: any) => {
    o.geometry?.dispose();
    o.material?.map?.dispose(); // the wall's canvas texture leaked without this
    o.material?.dispose();
    o.dispose?.();
  });
  group = null;
  motes = null;
}

export function buildScenery(scene: THREE.Scene, mapId: string): void {
  clearScenery();
  group = new THREE.Group();
  scene.add(group);
  const [grass, stone, , glow, crystal] = paletteFor(mapId);
  const lit = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });
  const bright = (color: number) => new THREE.MeshBasicMaterial({ color });
  scatter(new THREE.ConeGeometry(0.09, 0.8, 3), lit(grass), 6400, mapId, [1.0, 2.1], 0.35);
  scatter(new THREE.DodecahedronGeometry(0.5, 0), lit(stone), 480, mapId, [0.4, 1.5], 0.2);
  scatter(new THREE.SphereGeometry(0.16, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), bright(glow), 320, mapId, [0.6, 1.4], 0.3);
  scatter(new THREE.ConeGeometry(0.22, 1.5, 4), bright(crystal), 96, mapId, [0.5, 1.2], 0.6);

  const points = new Float32Array(300 * 3);
  for (let i = 0; i < 300; i++) {
    const x = (Math.random() - 0.5) * 260;
    const z = (Math.random() - 0.5) * 260;
    points.set([x, getTerrainHeightAt(x, z, mapId as any) + 0.8 + Math.random() * 4, z], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(points, 3));
  motes = new THREE.Points(geo, new THREE.PointsMaterial({ color: glow, size: 0.24, transparent: true, opacity: 0.85 }));
  group.add(motes);
}

export function updateScenery(time: number): void {
  if (motes) motes.position.y = Math.sin(time * 0.8) * 0.4;
}

// Tall ruined rampart around the arena. One-sided, so a camera just outside can still see in.
export function buildRampart(mapId: string, radiusAt: (angle: number) => number): void {
  if (!group) return;
  const [, stone, , glow] = paletteFor(mapId);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#15121a';
  ctx.fillRect(0, 0, 256, 256);
  const base = new THREE.Color(stone);
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 4; col++) {
      const shade = base.clone().multiplyScalar(0.6 + Math.random() * 0.5);
      ctx.fillStyle = `#${shade.getHexString()}`;
      ctx.fillRect(col * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 28);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(col * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 3);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;

  const steps = 180;
  const height = 55;
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const pillars: Array<[number, number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((i % steps) / steps) * Math.PI * 2;
    const r = radiusAt(a) - 0.4;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    pos.push(x, -8, z, x, height, z);
    uv.push(i / 2, 0, i / 2, (height + 8) / 9);
    if (i < steps) {
      const k = i * 2;
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      if (i % 6 === 0) pillars.push([x, z, a]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texture, color: 0x8a8490, side: THREE.DoubleSide })));
  // Cull the face that points away from the arena
  const wall = group.children[group.children.length - 1] as THREE.Mesh;
  const first = new THREE.Vector3().fromBufferAttribute(geo.attributes.normal as THREE.BufferAttribute, 0);
  const inward = first.x * pos[0] + first.z * pos[2] < 0;
  (wall.material as THREE.Material).side = inward ? THREE.FrontSide : THREE.BackSide;

  const buttressGeo = new THREE.BoxGeometry(2.4, 22, 1.6);
  const buttressMat = new THREE.MeshLambertMaterial({ color: stone, flatShading: true });
  const lampGeo = new THREE.OctahedronGeometry(0.55);
  const lampMat = new THREE.MeshBasicMaterial({ color: glow });
  for (const [x, z, a] of pillars) {
    const inset = 0.985;
    const post = new THREE.Mesh(buttressGeo, buttressMat);
    post.position.set(x * inset, 6, z * inset);
    post.rotation.y = -a + Math.PI / 2;
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(x * 0.972, getTerrainHeightAt(x * 0.972, z * 0.972, mapId as any) + 5, z * 0.972);
    group.add(post, lamp);
  }
}
