import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { applyPixelFiltering } from './graphics';

const loader = new GLTFLoader();
const cache = new Map<string, Promise<GLTF>>();
function load(path: string) {
  let p = cache.get(path);
  if (!p) {
    p = loader.loadAsync(import.meta.env.BASE_URL + 'models/' + path);
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p;
}

function markSharedTextures(mat: THREE.MeshStandardMaterial): void {
  const texs = [
    mat.map,
    mat.normalMap,
    mat.bumpMap,
    mat.roughnessMap,
    mat.metalnessMap,
    mat.emissiveMap,
    mat.aoMap,
    mat.alphaMap,
  ];
  for (const t of texs) {
    if (t) t.userData.shared = true;
  }
}

export function swapTrees(world: THREE.Group, originals: THREE.Object3D[], matrices: THREE.Matrix4[], names: string[]): void {
  if (!originals.length || !matrices.length) return;
  let height = 0;
  for (const o of originals) {
    const geo = (o as THREE.InstancedMesh).geometry;
    geo.computeBoundingBox();
    height = Math.max(height, geo.boundingBox!.max.y);
  }
  Promise.all(names.map((n) => load('scenery/' + n + '.gltf'))).then((models) => {
    if (originals[0].parent !== world) return; // map changed while loading
    models.forEach((gltf, i) => {
      gltf.scene.updateMatrixWorld(true);
      let src: THREE.Mesh | undefined;
      gltf.scene.traverse((o) => { if (!src && (o as THREE.Mesh).isMesh) src = o as THREE.Mesh; });
      const mine = matrices.filter((_, k) => k % names.length === i);
      if (!src || !mine.length) return;
      const geo = src.geometry.clone().applyMatrix4(src.matrixWorld);
      geo.computeBoundingBox();
      const k = height / (geo.boundingBox!.max.y - geo.boundingBox!.min.y);
      geo.scale(k, k, k);
      const treeMat = (src.material as THREE.Material).clone();
      if ((treeMat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = treeMat as THREE.MeshStandardMaterial;
        markSharedTextures(std);
        std.roughness = Math.max(std.roughness ?? 0.9, 0.92);
        std.metalness = 0.0;
        applyPixelFiltering(std);
      }
      (treeMat as THREE.MeshStandardMaterial).color?.multiply(new THREE.Color(0x5a4a48));
      const inst = new THREE.InstancedMesh(geo, treeMat, mine.length);
      mine.forEach((m, j) => inst.setMatrixAt(j, m));
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.computeBoundingSphere();
      world.add(inst);
    });
    for (const o of originals) o.visible = false;
  }).catch((err) => console.warn('Tree models failed to load', err));
}
