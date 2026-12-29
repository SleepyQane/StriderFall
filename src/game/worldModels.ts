import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { EnemyMeshBundle } from './models';
import type { EnemyType } from './types';
import { applyFresnelRim, applyPixelFiltering } from './graphics';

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

// Flyers keep their winged procedural model.
const SKELETONS: Partial<Record<EnemyType, [string, number]>> = {
  swarmer: ['Minion', 0x8a9a6a], splitter: ['Minion', 0x9dffb0], exploder: ['Minion', 0xff7a50],
  brute: ['Warrior', 0xffc9a0], shielded: ['Warrior', 0xa0c8ff], elite: ['Warrior', 0xffd35a],
  miniboss: ['Warrior', 0xff6a6a], charger: ['Rogue', 0xffa070], assassin: ['Rogue', 0x9a8ac0],
  spitter: ['Mage', 0xa8ff70], summoner: ['Mage', 0xd090ff], buffer: ['Mage', 0x70e8ff],
};

export function attachSkeleton(bundle: EnemyMeshBundle, type: EnemyType): void {
  const cfg = SKELETONS[type];
  if (!cfg) return;
  const height = new THREE.Box3().setFromObject(bundle.body).getSize(new THREE.Vector3()).y;
  const src = bundle.mainMat;
  const baseHex = bundle.baseEmissive ?? 0x000000;
  load('Skeleton_' + cfg[0] + '.glb').then((gltf) => {
    // Enemies can die or leave the scene while their shared GLB is loading.
    // Never attach late models to removed entities.
    if (!bundle.group.parent || !bundle.body.parent || bundle.group.userData.disposed) return;

    const model = clone(gltf.scene);
    let mat: THREE.MeshStandardMaterial | undefined;
    let driver: THREE.Mesh | undefined;
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (!mat) {
        mat = (mesh.material as THREE.MeshStandardMaterial).clone();
        markSharedTextures(mat);
        const tint: number = bundle.body.userData.tint ?? cfg[1];
        mat.color.setHex(tint).multiplyScalar(0.75);
        model.traverse((o) => { o.castShadow = false; });
        mat.emissive.setHex(baseHex);
        mat.emissiveIntensity = 0;
        const isWarrior = cfg[0] === 'Warrior';
        mat.roughness = isWarrior ? 0.5 : 0.78;
        mat.metalness = isWarrior ? 0.34 : 0.08;
        applyPixelFiltering(mat);
        applyFresnelRim(mat, tint, 0.32, 3.0);
      }
      mesh.material = mat;
      if (mesh.name.endsWith('_Body')) driver = mesh;
    });
    // Keep the procedural fallback visible unless the replacement has a usable
    // body driver and animation. This avoids invisible enemies on partial assets.
    const clip = THREE.AnimationClip.findByName(gltf.animations, 'Running_A') || gltf.animations[0];
    if (!driver || !mat || !clip) {
      mat?.dispose();
      return;
    }

    model.scale.setScalar(THREE.MathUtils.clamp(height / 2.3, 0.45, 2.2));
    bundle.body.add(model);
    for (const child of bundle.body.children) if (child !== model && !child.userData.keep) child.visible = false;

    const mixer = new THREE.AnimationMixer(model);
    const run = mixer.clipAction(clip).play();
    run.time = Math.random() * clip.duration;
    let last = performance.now();
    const skin = mat;
    const prevDispose = bundle.group.userData.disposeExtra as (() => void) | undefined;
    bundle.group.userData.disposeExtra = () => {
      prevDispose?.();
      driver!.onBeforeRender = () => {};
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      skin.dispose();
    };
    driver.onBeforeRender = () => {
      if (bundle.group.userData.disposed) return;
      const now = performance.now();
      const dt = (now - last) / 1000;
      if (dt < 0.004) return;
      last = now;
      const srcHex = src.emissive.getHex();
      const activeEmissive = srcHex !== baseHex && src.emissiveIntensity > 0.01;
      if (activeEmissive) {
        skin.emissive.copy(src.emissive);
        skin.emissiveIntensity = src.emissiveIntensity;
      } else {
        skin.emissive.setHex(baseHex);
        skin.emissiveIntensity = 0;
      }
      mixer.update(Math.min(dt, 0.1));
    };
  }).catch((err) => console.warn('Enemy model failed to load', err));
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
