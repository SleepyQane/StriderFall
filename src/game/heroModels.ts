import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { PlayerRig } from './models';
import { applyFresnelRim, applyPixelFiltering, tuneActorMaterialRoughness } from './graphics';
import { applyHeroSilhouette } from './heroSilhouettes';

interface HeroModelConfig {
  file: string;
  gear: string[];
  tint: number;
  rimHex: number;
  idle: string;
  idleSpeed: number;
  run: string;
  runSpeed: number;
  attack: string;
  attackSpeed: number;
}

// KayKit Adventurers & Skeletons (CC0) as rigged bases + custom per-hero silhouettes, weapons & unique clip sets.
const HEROES: Record<string, HeroModelConfig> = {
  wanderer: {
    file: 'Rogue',
    gear: [],
    tint: 0x6b6158,
    rimHex: 0xb89660,
    idle: '2H_Ranged_Aiming',
    idleSpeed: 0.9,
    run: 'Running_B',
    runSpeed: 1.12,
    attack: '2H_Ranged_Shoot',
    attackSpeed: 1.18,
  },
  berserker: {
    file: 'Barbarian',
    gear: [],
    tint: 0x8e695c,
    rimHex: 0x38bdf8,
    idle: '2H_Melee_Idle',
    idleSpeed: 0.88,
    run: 'Walking_C',
    runSpeed: 1.58,
    attack: '2H_Melee_Attack_Chop',
    attackSpeed: 1.15,
  },
  arcanist: {
    file: 'Mage',
    gear: [],
    tint: 0x5c4b70,
    rimHex: 0xa871e8,
    idle: 'Spellcast_Raise',
    idleSpeed: 0.75,
    run: 'Walking_A',
    runSpeed: 1.45,
    attack: 'Spellcast_Long',
    attackSpeed: 1.22,
  },
  engineer: {
    file: 'Rogue',
    gear: [],
    tint: 0x506e64,
    rimHex: 0x3ad68a,
    idle: 'Block',
    idleSpeed: 0.8,
    run: 'Walking_B',
    runSpeed: 1.5,
    attack: '1H_Ranged_Shoot',
    attackSpeed: 1.25,
  },
  pyromancer: {
    file: 'Knight',
    gear: [],
    tint: 0x4b444f,
    rimHex: 0xa82838,
    idle: 'Spellcasting',
    idleSpeed: 0.7,
    run: 'Walking_A',
    runSpeed: 1.55,
    attack: 'Spellcast_Shoot',
    attackSpeed: 1.22,
  },
  plague_doctor: {
    file: 'Rogue',
    gear: [],
    tint: 0x48544e,
    rimHex: 0x4ade80,
    idle: 'Unarmed_Idle',
    idleSpeed: 0.85,
    run: 'Walking_C',
    runSpeed: 1.48,
    attack: 'Throw',
    attackSpeed: 1.22,
  },
  grim_reaper: {
    file: 'Skeleton_Mage',
    gear: [],
    tint: 0x8d9aa6,
    rimHex: 0x38bdf8,
    idle: 'Blocking',
    idleSpeed: 0.75,
    run: 'Running_A',
    runSpeed: 1.12,
    attack: '2H_Melee_Attack_Slice',
    attackSpeed: 1.18,
  },
  anubis: {
    file: 'Skeleton_Warrior',
    gear: [],
    tint: 0x3e4252,
    rimHex: 0xd4a437,
    idle: 'Idle',
    idleSpeed: 0.88,
    run: 'Running_B',
    runSpeed: 1.18,
    attack: '1H_Melee_Attack_Chop',
    attackSpeed: 1.2,
  },
};
const BODY = /_(Arm(Left|Right)|Body|Head(_Hooded)?|Skull|Jaw|Eyes|Leg(Left|Right))$/;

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
      if (!child.userData.isHeroGlb) {
        child.visible = visible;
      }
    }
  };

  // Keep old procedural model (including procedural wings) hidden while the real GLB loads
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
    const idleClip =
      THREE.AnimationClip.findByName(gltf.animations, cfg.idle) ??
      THREE.AnimationClip.findByName(gltf.animations, 'Idle') ??
      gltf.animations[0];
    const runClip =
      THREE.AnimationClip.findByName(gltf.animations, cfg.run) ??
      THREE.AnimationClip.findByName(gltf.animations, 'Running_A') ??
      idleClip;
    const attackClip =
      THREE.AnimationClip.findByName(gltf.animations, cfg.attack) ??
      idleClip;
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
      if (mesh.name.endsWith('_Eyes')) {
        mat.color.setHex(cfg.rimHex);
        mat.emissive.setHex(cfg.rimHex);
        mat.emissiveIntensity = 1.35;
        mat.roughness = 0.2;
      } else {
        applyFresnelRim(mat, cfg.rimHex, 0.24, 2.85);
      }
      mesh.material = mat;
      heroMats.push(mat);
    }

    // Attach distinct hero silhouette (proportions, headgear, coat/wings/collar, weapon & offhand)
    const silhouette = applyHeroSilhouette(heroId, model);

    // Replace flashMaterials with the active GLB + primary silhouette materials
    rig.flashMaterials.length = 0;
    for (const mat of heroMats) rig.flashMaterials.push(mat);
    for (const mat of silhouette.flashMaterials) rig.flashMaterials.push(mat);

    // Ensure procedural meshes & old wings stay hidden
    setFallbackVisible(false);
    rig.body.add(model);

    const mixer = new THREE.AnimationMixer(model);
    const idle = mixer.clipAction(idleClip);
    idle.setEffectiveTimeScale(cfg.idleSpeed);
    const run = mixer.clipAction(runClip);
    run.setEffectiveTimeScale(cfg.runSpeed);
    const attack = mixer.clipAction(attackClip);
    attack.setEffectiveTimeScale(cfg.attackSpeed * 1.6);
    attack.setLoop(THREE.LoopOnce, 1);
    attack.clampWhenFinished = false;

    let current: THREE.AnimationAction = idle.play();
    let last = performance.now();
    let elapsed = 0;
    let lastAttackSeq = rig.body.userData.attackSeq ?? 0;
    const prev = rig.group.position.clone();

    const startAttackAnimation = () => {
      lastAttackSeq = rig.body.userData.attackSeq ?? 0;
      attack.stop();
      attack.reset();
      attack.setEffectiveTimeScale(cfg.attackSpeed * 1.6);
      attack.setEffectiveWeight(1);
      attack.play();
      if (current !== attack) {
        current.fadeOut(0.025);
        attack.fadeIn(0.025);
        current = attack;
      }
    };
    rig.body.userData.playAttackNow = startAttackAnimation;

    const prevDispose = rig.group.userData.disposeExtra as (() => void) | undefined;
    rig.group.userData.disposeExtra = () => {
      prevDispose?.();
      driver.onBeforeRender = () => {};
      if (rig.body.userData.playAttackNow === startAttackAnimation) {
        delete rig.body.userData.playAttackNow;
      }
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      silhouette.dispose();
      for (const m of heroMats) m.dispose();
    };

    // Apply initial pose once immediately so frame 0 matches proportions & ground offset
    mixer.update(0);
    silhouette.applyProportions();
    silhouette.updateSecondary(0, 0, false);

    // Self-animates from the render hook; attacks restart immediately with zero cooldown or lock.
    driver.onBeforeRender = () => {
      if (rig.group.userData.disposed) return;
      const now = performance.now();
      const dt = (now - last) / 1000;
      if (dt < 0.004) return;
      last = now;
      const clampedDt = Math.min(dt, 0.1);
      elapsed += clampedDt;

      const speed = Math.hypot(rig.group.position.x - prev.x, rig.group.position.z - prev.z) / dt;
      prev.copy(rig.group.position);

      const attackSeq = rig.body.userData.attackSeq ?? 0;
      if (attackSeq !== lastAttackSeq) {
        lastAttackSeq = attackSeq;
        // Fallback for attack signals received before the GLB callback was attached.
        startAttackAnimation();
      } else {
        const attacking = current === attack && attack.isRunning();
        const next = attacking ? attack : speed > 1 ? run : idle;
        if (next !== current) {
          next.reset().fadeIn(0.1).play();
          current.fadeOut(0.1);
          current = next;
        }
      }

      silhouette.beforeMixerUpdate();
      mixer.update(clampedDt);
      silhouette.applyProportions();
      const isAttacking = current === attack && attack.isRunning();
      silhouette.updateSecondary(elapsed, speed, isAttacking);
    };
  }).catch((err) => {
    console.warn('Hero model failed to load', err);
    if (rig.body.parent && rig.body.userData.heroReqId === reqId && !rig.group.userData.disposed) {
      setFallbackVisible(true);
    }
  });
}

