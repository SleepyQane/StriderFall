import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { PlayerRig } from './models';
import { applyFresnelRim, applyPixelFiltering, tuneActorMaterialRoughness } from './graphics';

// KayKit Adventurers (CC0). gear lists the only optional meshes each hero shows.
const HEROES: Record<string, { file: string; gear: string[]; tint: number; attack: string }> = {
  wanderer: { file: 'Rogue_Hooded', gear: ['Rogue_Cape', '2H_Crossbow'], tint: 0x6f6258, attack: '2H_Ranged_Shoot' },
  berserker: { file: 'Barbarian', gear: ['Barbarian_Cape', 'Barbarian_Hat', '2H_Axe'], tint: 0x8a6a62, attack: '2H_Melee_Attack_Chop' },
  arcanist: { file: 'Mage', gear: ['Mage_Cape', 'Mage_Hat', '2H_Staff'], tint: 0x6d5a85, attack: 'Spellcast_Shoot' },
  engineer: { file: 'Rogue', gear: ['1H_Crossbow'], tint: 0x5d7a70, attack: '1H_Ranged_Shoot' },
  frostwarden: { file: 'Knight', gear: ['Knight_Cape', '2H_Sword'], tint: 0x71879c, attack: '2H_Melee_Attack_Spin' },
  pyromancer: { file: 'Mage', gear: ['Mage_Cape', '1H_Wand'], tint: 0x8c3f3f, attack: 'Spellcast_Shoot' },
};
const BODY = /_(Arm(Left|Right)|Body|Head(_Hooded)?|Leg(Left|Right))$/;

const loader = new GLTFLoader();
const cache = new Map<string, Promise<GLTF>>();
const load = (file: string) => {
  let p = cache.get(file);
  if (!p) {
    p = loader.loadAsync(import.meta.env.BASE_URL + 'models/' + file + '.glb');
    p.catch(() => cache.delete(file));
    cache.set(file, p);
  }
  return p;
};

const HERO_FILES = Array.from(new Set(Object.values(HEROES).map((h) => h.file)));
let heroReqCounter = 1;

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

/** Preloads all hero GLB models so character selection never flashes a fallback. */
export function preloadHeroModels(): void {
  for (const file of HERO_FILES) {
    load(file).catch(() => {
      // Retry lazily if a model fails to preload
    });
  }
}

/**
 * Hides the procedural fallback immediately so it never flashes during GLB loading,
 * revealing it only if loading actually fails. Safe under rapid hero switching.
 */
export function attachHeroModel(rig: PlayerRig, heroId: string): void {
  const cfg = HEROES[heroId];
  if (!cfg) return;

  const reqId = ++heroReqCounter;
  rig.body.userData.heroReqId = reqId;
  rig.group.userData.heroId = heroId;

  const setFallbackVisible = (visible: boolean) => {
    for (const child of rig.body.children) {
      if (child !== rig.wings && !child.userData.isHeroGlb) {
        child.visible = visible;
      }
    }
  };

  // Keep old procedural model hidden while the real GLB loads
  setFallbackVisible(false);

  load(cfg.file).then((gltf) => {
    if (
      !rig.group.parent ||
      !rig.body.parent ||
      rig.group.userData.disposed ||
      rig.body.userData.heroReqId !== reqId
    ) {
      return;
    }

    const model = clone(gltf.scene);
    model.userData.isHeroGlb = true;
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    const driver = meshes.find((m) => BODY.test(m.name) && m.name.endsWith('_Body'));
    const idleClip = THREE.AnimationClip.findByName(gltf.animations, 'Idle') ?? gltf.animations[0];
    const runClip = THREE.AnimationClip.findByName(gltf.animations, 'Running_A') ?? idleClip;
    const attackClip = THREE.AnimationClip.findByName(gltf.animations, cfg.attack) ?? idleClip;
    if (!driver || !idleClip || !runClip || !attackClip) {
      setFallbackVisible(true);
      return;
    }

    const heroMats: THREE.MeshStandardMaterial[] = [];
    for (const mesh of meshes) {
      mesh.visible = BODY.test(mesh.name) || cfg.gear.includes(mesh.name);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
      markSharedTextures(mat);
      mat.color.setHex(cfg.tint);
      tuneActorMaterialRoughness(mat, mesh.name);
      applyPixelFiltering(mat);
      // Blood-red edge light so dark heroes still read against dark maps
      applyFresnelRim(mat, 0xc0262d, 0.55, 2.4);
      mesh.material = mat;
      heroMats.push(mat);
    }

    // Replace flashMaterials with the active GLB materials only
    rig.flashMaterials.length = 0;
    for (const mat of heroMats) rig.flashMaterials.push(mat);

    // Ensure procedural meshes stay hidden
    setFallbackVisible(false);
    model.scale.setScalar(0.9);
    rig.body.add(model);

    const mixer = new THREE.AnimationMixer(model);
    const idle = mixer.clipAction(idleClip);
    const run = mixer.clipAction(runClip);
    const attack = mixer.clipAction(attackClip);
    attack.setLoop(THREE.LoopOnce, 1);
    attack.clampWhenFinished = false;

    let current: THREE.AnimationAction = idle.play();
    let last = performance.now();
    let lastAttackSeq = rig.body.userData.attackSeq ?? 0;
    const prev = rig.group.position.clone();

    const prevDispose = rig.group.userData.disposeExtra as (() => void) | undefined;
    rig.group.userData.disposeExtra = () => {
      prevDispose?.();
      driver.onBeforeRender = () => {};
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      for (const m of heroMats) m.dispose();
    };

    // Self-animates from the render hook; attacks restart immediately with zero cooldown or lock.
    driver.onBeforeRender = () => {
      if (rig.group.userData.disposed) return;
      const now = performance.now();
      const dt = (now - last) / 1000;
      if (dt < 0.004) return;
      last = now;

      const speed = Math.hypot(rig.group.position.x - prev.x, rig.group.position.z - prev.z) / dt;
      prev.copy(rig.group.position);

      const attackSeq = rig.body.userData.attackSeq ?? 0;
      if (attackSeq !== lastAttackSeq) {
        lastAttackSeq = attackSeq;
        // Immediate restart on every attack signal — never gated or delayed
        attack.stop();
        attack.reset();
        attack.setEffectiveWeight(1);
        attack.play();
        if (current !== attack) {
          current.fadeOut(0.06);
          current = attack;
        }
      } else {
        const attacking = current === attack && attack.isRunning();
        const next = attacking ? attack : speed > 1 ? run : idle;
        if (next !== current) {
          next.reset().fadeIn(0.1).play();
          current.fadeOut(0.1);
          current = next;
        }
      }

      mixer.update(Math.min(dt, 0.1));
    };
  }).catch((err) => {
    console.warn('Hero model failed to load', err);
    if (rig.body.parent && rig.body.userData.heroReqId === reqId && !rig.group.userData.disposed) {
      setFallbackVisible(true);
    }
  });
}
