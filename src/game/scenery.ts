// Dense instanced ground cover, craggy platform rocks and drifting motes, themed per biome
import * as THREE from 'three';
import { getTerrainHeightAt, platformAt } from './types';

// [grass, stone, moss/top, glow, crystal]
const PALETTES: Record<string, number[]> = {
  forgotten_forest: [0x3f6b3a, 0x57606a, 0x2f5d3a, 0x5eead4, 0x8b5cf6],
  volcanic_wasteland: [0x7a3b20, 0x3a2a2a, 0x5a2a1c, 0xff7a1a, 0xef4444],
  frozen_abyss: [0x8fb8c9, 0x56708a, 0xdbeafe, 0x7dd3fc, 0xbae6fd],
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
  for (let i = 0; i < 46; i++) {
    const rim = i < 14;
    const a = rim ? (i / 14) * Math.PI * 2 : Math.random() * Math.PI * 2;
    const d = rim ? r * 0.98 : Math.sqrt(Math.random()) * r * 0.85;
    const bit = new THREE.Mesh(rim || i % 5 === 0 ? pebbleGeo : tuftGeo, rim || i % 5 === 0 ? stoneMat : tuftMat);
    bit.position.set(Math.cos(a) * d, (h + 2) / 2 + (rim ? -0.15 : 0.15), Math.sin(a) * d);
    bit.scale.setScalar(rim ? 0.8 + Math.random() * 0.7 : 0.5 + Math.random() * 0.6);
    bit.rotation.y = Math.random() * 6;
    rock.add(bit);
  }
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

export function buildScenery(scene: THREE.Scene, mapId: string): void {
  if (group) {
    group.removeFromParent();
    group.traverse((o: any) => {
      o.geometry?.dispose();
      o.material?.dispose();
      o.dispose?.();
    });
  }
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
