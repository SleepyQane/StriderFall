import * as THREE from 'three';
import { getArmorTexture, getClothTexture, getFaceTexture } from './charTextures';
import { attachHeroModel } from './heroModels';
import { buildDistinctEnemyModel } from './enemyModels';
import { applyFresnelRim } from './graphics';
import { BOSSES, ENEMY_ARCHETYPES } from './data';
import { BossId, CharacterDef, EnemyType, MapId } from './types';

function makeMat(
  color: number,
  roughness = 0.78,
  metalness = 0.08,
  emissive = 0x000000,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
    emissive,
    emissiveIntensity,
  });
}

function makeSmoothMat(
  color: number,
  roughness = 0.62,
  metalness = 0.12,
  emissive = 0x000000,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: false,
    emissive,
    emissiveIntensity,
  });
}

export interface PlayerRig {
  group: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  cloak: THREE.Object3D;
  weaponPivot: THREE.Group;
  flashMaterials: THREE.MeshStandardMaterial[];
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  wings?: THREE.Object3D;
}

function buildArticulatedLeg(
  hipX: number,
  hipY: number,
  thighRadius: number,
  calfRadius: number,
  pantsMat: THREE.Material,
  bootMat: THREE.Material,
  trimMat: THREE.Material,
  heavy: boolean
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(hipX, hipY, 0);

  const thigh = new THREE.Mesh(
    new THREE.CylinderGeometry(thighRadius, thighRadius * 0.84, 0.42, 10),
    pantsMat
  );
  thigh.position.y = -0.21;
  thigh.castShadow = true;
  pivot.add(thigh);

  const knee = new THREE.Mesh(
    new THREE.SphereGeometry(thighRadius * 0.88, 10, 8),
    heavy ? trimMat : bootMat
  );
  knee.position.set(0, -0.42, 0.025);
  knee.scale.set(1, 0.88, 1.08);
  pivot.add(knee);

  const calf = new THREE.Mesh(
    new THREE.CylinderGeometry(calfRadius, calfRadius * 0.82, 0.38, 10),
    bootMat
  );
  calf.position.y = -0.61;
  calf.castShadow = true;
  pivot.add(calf);

  const cuff = new THREE.Mesh(
    new THREE.CylinderGeometry(calfRadius * 1.08, calfRadius * 1.02, 0.07, 10),
    trimMat
  );
  cuff.position.y = -0.46;
  pivot.add(cuff);

  const foot = new THREE.Mesh(
    new THREE.BoxGeometry(calfRadius * 1.95, 0.12, calfRadius * 3.1),
    bootMat
  );
  foot.position.set(0, -0.82, 0.07);
  foot.castShadow = true;
  pivot.add(foot);

  return pivot;
}

function buildArticulatedArm(
  shX: number,
  shY: number,
  armR: number,
  sleeveMat: THREE.Material,
  bracerMat: THREE.Material,
  skinMat: THREE.Material,
  pauldronMat: THREE.Material,
  pauldronScale = 1
): { pivot: THREE.Group; handPos: THREE.Vector3 } {
  const pivot = new THREE.Group();
  pivot.position.set(shX, shY, 0);

  const pauldron = new THREE.Mesh(
    new THREE.SphereGeometry(armR * 1.48 * pauldronScale, 10, 8),
    pauldronMat
  );
  pauldron.scale.set(1.08, 0.9, 1.06);
  pauldron.position.set(Math.sign(shX) * 0.03, 0.02, 0);
  pauldron.castShadow = true;
  pivot.add(pauldron);

  const upper = new THREE.Mesh(
    new THREE.CylinderGeometry(armR, armR * 0.86, 0.34, 9),
    sleeveMat
  );
  upper.position.y = -0.17;
  upper.castShadow = true;
  pivot.add(upper);

  const elbow = new THREE.Mesh(
    new THREE.SphereGeometry(armR * 0.86, 8, 8),
    bracerMat
  );
  elbow.position.y = -0.34;
  pivot.add(elbow);

  const forearm = new THREE.Mesh(
    new THREE.CylinderGeometry(armR * 0.88, armR * 0.72, 0.3, 9),
    bracerMat
  );
  forearm.position.set(0, -0.49, 0.04);
  forearm.rotation.x = -0.26;
  forearm.castShadow = true;
  pivot.add(forearm);

  const hand = new THREE.Mesh(
    new THREE.SphereGeometry(armR * 0.82, 8, 8),
    skinMat
  );
  hand.position.set(0, -0.64, 0.09);
  pivot.add(hand);

  return { pivot, handPos: new THREE.Vector3(0, -0.64, 0.11) };
}

function buildFeatheredWing(side: number, featherMat: THREE.Material, goldMat: THREE.Material): THREE.Group {
  const wing = new THREE.Group();
  wing.position.set(side * 0.2, 1.42, -0.22);

  const spar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.11, 0.1), goldMat);
  spar.position.set(side * 0.45, 0.22, -0.05);
  spar.rotation.z = side * 0.38;
  spar.rotation.y = -side * 0.25;
  wing.add(spar);

  for (let i = 0; i < 6; i++) {
    const len = 1.05 - i * 0.1;
    const width = 0.22 - i * 0.015;
    const feather = new THREE.Mesh(new THREE.BoxGeometry(width, len, 0.05), featherMat);
    const fx = side * (0.28 + i * 0.18);
    const fy = 0.34 - i * 0.12 - len * 0.32;
    const fz = -0.1 - i * 0.04;
    feather.position.set(fx, fy, fz);
    feather.rotation.z = side * (0.58 - i * 0.08);
    feather.rotation.y = -side * 0.28;
    feather.castShadow = true;
    wing.add(feather);
  }
  return wing;
}

export function buildPlayerModel(charDef: CharacterDef): PlayerRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const isHeavy = charDef.id === 'berserker';
  const isWitch = charDef.id === 'arcanist';
  const isValk = charDef.id === 'grim_reaper';
  const isDrac = charDef.id === 'pyromancer';
  const isEng = charDef.id === 'engineer';
  const isHunter = charDef.id === 'wanderer';

  const faceStyle: 'hunter' | 'thor' | 'witch' | 'alchemist' | 'valkyrie' | 'vampire' = isHeavy
    ? 'thor'
    : isWitch
    ? 'witch'
    : isEng
    ? 'alchemist'
    : isValk
    ? 'valkyrie'
    : isDrac
    ? 'vampire'
    : 'hunter';

  const armorTex = getArmorTexture(charDef.bodyHex, charDef.accentHex);
  const clothTex = getClothTexture(charDef.cloakHex, charDef.accentHex);

  const skinColor = isDrac ? 0xe5d8dc : isWitch ? 0xecd2c8 : isValk ? 0xf5ddc7 : 0xebcaa9;
  const eyeColor = isDrac ? 0xff4242 : isWitch ? 0xd8b4fe : isValk ? 0x7dd3fc : isEng ? 0x5eead4 : charDef.accentHex;
  const faceTex = getFaceTexture(skinColor, eyeColor, faceStyle);

  // Subtle self-illumination guarantees heroes never disappear into dark ground shadows
  const armorMat = new THREE.MeshStandardMaterial({
    map: armorTex,
    color: 0xffffff,
    roughness: isHeavy || isValk ? 0.34 : 0.54,
    metalness: isHeavy || isValk ? 0.62 : 0.24,
    emissive: charDef.bodyHex,
    emissiveIntensity: 0.24,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    map: clothTex,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.08,
    side: THREE.DoubleSide,
    emissive: charDef.cloakHex,
    emissiveIntensity: 0.18,
  });

  const trimMat = makeSmoothMat(charDef.accentHex, 0.24, 0.84, charDef.accentHex, 0.28);
  const leatherMat = makeSmoothMat(0x422d22, 0.72, 0.1, 0x1a110c, 0.08);
  const darkMat = makeSmoothMat(0x26242e, 0.58, 0.22, 0x121118, 0.08);
  const steelMat = makeSmoothMat(0xdce6f2, 0.22, 0.88, 0x4b5c70, 0.1);
  const woodMat = makeSmoothMat(0x5c3a23, 0.82, 0.05);
  const skinMat = makeSmoothMat(skinColor, 0.66, 0.02, skinColor, 0.08);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.02,
    emissive: skinColor,
    emissiveIntensity: 0.12,
  });
  const glowMat = makeSmoothMat(eyeColor, 0.14, 0.14, eyeColor, 1.85);

  const hipY = isHeavy ? 0.9 : isWitch || isValk ? 0.94 : 0.9;
  const hipSpread = isHeavy ? 0.23 : 0.165;
  const thighR = isHeavy ? 0.15 : isWitch ? 0.11 : 0.125;
  const calfR = isHeavy ? 0.13 : 0.1;

  const leftLeg = buildArticulatedLeg(-hipSpread, hipY, thighR, calfR, darkMat, leatherMat, trimMat, isHeavy || isValk);
  const rightLeg = buildArticulatedLeg(hipSpread, hipY, thighR, calfR, darkMat, leatherMat, trimMat, isHeavy || isValk);
  body.add(leftLeg, rightLeg);

  // Sculpted LatheGeometry torso cuirass (tapered waist -> muscular chest -> rounded collar)
  const chestW = isHeavy ? 0.45 : isWitch ? 0.3 : isValk ? 0.32 : 0.36;
  const waistW = isHeavy ? 0.3 : isWitch ? 0.19 : isValk ? 0.22 : 0.25;
  const torsoH = isHeavy ? 0.68 : 0.62;
  const torsoPoints = [
    new THREE.Vector2(waistW * 0.92, 0),
    new THREE.Vector2(waistW, torsoH * 0.18),
    new THREE.Vector2(waistW * 1.18, torsoH * 0.48),
    new THREE.Vector2(chestW, torsoH * 0.78),
    new THREE.Vector2(chestW * 0.88, torsoH * 0.94),
    new THREE.Vector2(0.14, torsoH),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPoints, 18);
  const torso = new THREE.Mesh(torsoGeo, armorMat);
  torso.position.y = hipY + 0.14;
  torso.scale.set(1.06, 1, 0.74);
  torso.castShadow = true;
  body.add(torso);

  // Sculpted waist belt & ornate buckle
  const pelvis = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(waistW * 1.05, -0.14),
        new THREE.Vector2(waistW * 1.12, 0),
        new THREE.Vector2(waistW * 0.98, 0.12),
      ],
      16
    ),
    armorMat
  );
  pelvis.position.y = hipY + 0.1;
  pelvis.scale.set(1.08, 1, 0.78);
  pelvis.castShadow = true;
  body.add(pelvis);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(waistW * 1.08, 0.055, 8, 18), leatherMat);
  belt.rotation.x = Math.PI * 0.5;
  belt.position.y = hipY + 0.18;
  belt.scale.set(1.08, 0.82, 1);
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.09), trimMat);
  buckle.position.set(0, hipY + 0.18, waistW * 0.88);
  body.add(buckle);

  // Ornate gorget / chest trim arc for strong front silhouette
  const gorget = new THREE.Mesh(new THREE.TorusGeometry(chestW * 0.52, 0.042, 7, 16), trimMat);
  gorget.rotation.x = Math.PI * 0.5;
  gorget.position.y = hipY + 0.14 + torsoH * 0.93;
  gorget.scale.set(1.18, 0.85, 1);
  body.add(gorget);

  // Crossed sash or chest emblem
  if (isHunter || isEng) {
    const bandolier = new THREE.Mesh(new THREE.BoxGeometry(0.1, torsoH * 1.08, 0.06), leatherMat);
    bandolier.position.set(0, hipY + 0.48, chestW * 0.62);
    bandolier.rotation.z = 0.52;
    body.add(bandolier);
    for (let i = -1; i <= 1; i++) {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 6), steelMat);
      stake.position.set(i * 0.08, hipY + 0.48 + i * 0.13, chestW * 0.68);
      stake.rotation.z = -1.04;
      body.add(stake);
    }
  } else {
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), trimMat);
    emblem.position.set(0, hipY + 0.56, chestW * 0.72);
    emblem.scale.set(1, 1.35, 0.45);
    body.add(emblem);
  }

  const neckY = hipY + 0.14 + torsoH;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.12, 0.15, 10), skinMat);
  neck.position.y = neckY + 0.05;
  body.add(neck);

  // Sculpted head with painted expressive face texture aligned along +Z
  const headY = neckY + 0.25;
  const headGroup = new THREE.Group();
  headGroup.position.y = headY;
  body.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.23, 20, 16), faceMat);
  cranium.rotation.y = -Math.PI * 0.5;
  cranium.scale.set(0.96, 1.08, 0.94);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.085, 6), skinMat);
  nose.rotation.x = Math.PI * 0.5;
  nose.position.set(0, -0.015, 0.22);
  headGroup.add(nose);

  // Curved flowing cape / cloak (not a flat box!)
  const cloak = new THREE.Group();
  cloak.position.set(0, neckY - 0.03, -0.06);
  const cloakLen = isWitch || isDrac ? 1.36 : 1.14;
  const cloakGeo = new THREE.CylinderGeometry(
    isHeavy ? 0.34 : 0.26,
    isHeavy ? 0.72 : 0.62,
    cloakLen,
    14,
    3,
    true,
    Math.PI * 0.68,
    Math.PI * 0.64
  );
  const cloakPanel = new THREE.Mesh(cloakGeo, cloakMat);
  cloakPanel.position.set(0, -cloakLen * 0.5, -0.04);
  cloakPanel.rotation.x = 0.14;
  cloakPanel.castShadow = true;
  cloak.add(cloakPanel);

  // Ornate brocade hem arc
  const hemGeo = new THREE.TorusGeometry(isHeavy ? 0.7 : 0.6, 0.032, 6, 16, Math.PI * 0.64);
  const cloakTrim = new THREE.Mesh(hemGeo, trimMat);
  cloakTrim.rotation.x = Math.PI * 0.5;
  cloakTrim.rotation.z = -Math.PI * 0.82;
  cloakTrim.position.set(0, -cloakLen + 0.04, -0.18);
  cloak.add(cloakTrim);

  // Twin shoulder cloak clasps
  for (let side = -1; side <= 1; side += 2) {
    const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.035, 10), trimMat);
    clasp.rotation.x = Math.PI * 0.5;
    clasp.position.set(side * (chestW * 0.6), -0.03, 0.19);
    cloak.add(clasp);
  }
  body.add(cloak);

  const shX = chestW + (isHeavy ? 0.13 : 0.09);
  const shY = neckY - 0.1;
  const leftArmRig = buildArticulatedArm(
    -shX,
    shY,
    isHeavy ? 0.13 : 0.098,
    armorMat,
    leatherMat,
    skinMat,
    isHeavy || isValk ? trimMat : armorMat,
    isHeavy ? 1.32 : 1.08
  );
  const rightArmRig = buildArticulatedArm(
    shX,
    shY,
    isHeavy ? 0.13 : 0.098,
    armorMat,
    leatherMat,
    skinMat,
    isHeavy || isValk ? trimMat : armorMat,
    isHeavy ? 1.32 : 1.08
  );
  body.add(leftArmRig.pivot, rightArmRig.pivot);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.copy(rightArmRig.handPos);
  rightArmRig.pivot.add(weaponPivot);

  let wings: THREE.Object3D | undefined;

  if (isHunter) {
    // Van Helsing: scarf + flared hunter duster + wide-brim hat + gilded hunter crossbow
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.062, 8, 16), cloakMat);
    scarf.rotation.x = Math.PI * 0.5;
    scarf.position.y = neckY + 0.01;
    body.add(scarf);

    const coatSkirt = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.48, -0.58),
          new THREE.Vector2(0.39, -0.3),
          new THREE.Vector2(0.28, 0),
        ],
        16
      ),
      cloakMat
    );
    coatSkirt.position.y = hipY + 0.12;
    coatSkirt.castShadow = true;
    body.add(coatSkirt);

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.045, 20), darkMat);
    brim.position.y = 0.15;
    brim.rotation.x = 0.08;
    brim.castShadow = true;
    headGroup.add(brim);
    const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, 0.3, 14), darkMat);
    hatTop.position.y = 0.31;
    headGroup.add(hatTop);
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.255, 0.065, 16), trimMat);
    hatBand.position.y = 0.19;
    headGroup.add(hatBand);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 1.05), woodMat);
    stock.position.set(0, 0.08, 0.38);
    weaponPivot.add(stock);
    const prod = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.12), steelMat);
    prod.position.set(0, 0.12, 0.78);
    weaponPivot.add(prod);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.9, 6), glowMat);
    bolt.rotation.x = Math.PI * 0.5;
    bolt.position.set(0, 0.16, 0.56);
    weaponPivot.add(bolt);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), glowMat);
    tip.rotation.x = Math.PI * 0.5;
    tip.position.set(0, 0.16, 1.08);
    weaponPivot.add(tip);
  } else if (isHeavy) {
    // Thor Odinson: chest armor disks + braided red beard + winged helm + crackling Mjolnir
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sy = 0; sy < 2; sy++) {
        const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.045, 12), steelMat);
        disk.rotation.x = Math.PI * 0.5;
        disk.position.set(sx * 0.18, hipY + 0.64 - sy * 0.24, 0.31);
        body.add(disk);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 5, 12), trimMat);
        rim.position.set(sx * 0.18, hipY + 0.64 - sy * 0.24, 0.335);
        body.add(rim);
      }
    }
    const beardMat = makeSmoothMat(0x9e5928, 0.84, 0.03, 0x3b1f0d, 0.08);
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.38, 9), beardMat);
    beard.rotation.x = Math.PI + 0.12;
    beard.position.set(0, -0.2, 0.12);
    headGroup.add(beard);

    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), steelMat);
    helm.position.y = 0.05;
    headGroup.add(helm);
    const helmRim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 6, 18), trimMat);
    helmRim.rotation.x = Math.PI * 0.5;
    helmRim.position.y = 0.05;
    headGroup.add(helmRim);
    for (let side = -1; side <= 1; side += 2) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.38, 4), steelMat);
      wing.position.set(side * 0.29, 0.21, -0.02);
      wing.rotation.z = -side * 0.9;
      wing.rotation.x = -0.3;
      headGroup.add(wing);
    }

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.98, 10), woodMat);
    handle.position.set(0, 0.22, 0.34);
    handle.rotation.x = Math.PI * 0.28;
    weaponPivot.add(handle);
    const headBlock = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.66), steelMat);
    headBlock.position.set(0, 0.57, 0.68);
    headBlock.castShadow = true;
    weaponPivot.add(headBlock);
    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.1, 0.52), glowMat);
    rune.position.set(0, 0.57, 0.68);
    weaponPivot.add(rune);
  } else if (isWitch) {
    // Morgan le Fay: sweeping LatheGeometry gown + raven hair + eclipse crown + astrolabe staff
    const skirt = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.58, 0),
          new THREE.Vector2(0.42, 0.34),
          new THREE.Vector2(0.28, 0.68),
          new THREE.Vector2(0.21, 0.94),
        ],
        20
      ),
      cloakMat
    );
    skirt.position.y = 0.02;
    skirt.castShadow = true;
    body.add(skirt);

    const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.026, 6, 20), trimMat);
    hemTrim.rotation.x = Math.PI * 0.5;
    hemTrim.position.y = 0.04;
    body.add(hemTrim);

    const hair = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.31, 0.64, 14), darkMat);
    hair.position.set(0, -0.1, -0.09);
    headGroup.add(hair);

    for (let side = -1; side <= 1; side += 2) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.48, 8), trimMat);
      horn.position.set(side * 0.19, 0.25, 0.04);
      horn.rotation.z = -side * 0.45;
      horn.rotation.x = -0.15;
      headGroup.add(horn);
    }
    const eclipse = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 7, 18), glowMat);
    eclipse.position.set(0, 0.35, -0.05);
    headGroup.add(eclipse);

    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 2.32, 10), darkMat);
    staff.position.set(0, 0.36, 0.14);
    weaponPivot.add(staff);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 7, 18), trimMat);
    ring.position.set(0, 1.6, 0.14);
    weaponPivot.add(ring);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 6, 16), glowMat);
    innerRing.rotation.y = Math.PI * 0.35;
    innerRing.position.set(0, 1.6, 0.14);
    weaponPivot.add(innerRing);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), glowMat);
    orb.position.set(0, 1.6, 0.14);
    weaponPivot.add(orb);
  } else if (isEng) {
    // Victor Frankenstein: flared alchemist coat + brass Tesla backpack + glowing goggles + voltaic cannon
    const coatSkirt = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.46, -0.52),
          new THREE.Vector2(0.36, -0.25),
          new THREE.Vector2(0.27, 0),
        ],
        16
      ),
      cloakMat
    );
    coatSkirt.position.y = hipY + 0.12;
    body.add(coatSkirt);

    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.26), leatherMat);
    pack.position.set(0, hipY + 0.5, -0.32);
    pack.castShadow = true;
    body.add(pack);
    for (let side = -1; side <= 1; side += 2) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.08, 0.56, 10), trimMat);
      coil.position.set(side * 0.19, hipY + 0.86, -0.34);
      body.add(coil);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), glowMat);
      bulb.position.set(side * 0.19, hipY + 1.18, -0.34);
      body.add(bulb);
    }

    const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.032, 7, 18), leatherMat);
    goggleStrap.rotation.x = Math.PI * 0.5;
    goggleStrap.position.y = 0.07;
    headGroup.add(goggleStrap);
    for (let side = -1; side <= 1; side += 2) {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.06, 12), trimMat);
      bezel.rotation.x = Math.PI * 0.5;
      bezel.position.set(side * 0.095, 0.07, 0.19);
      headGroup.add(bezel);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.075, 12), glowMat);
      lens.rotation.x = Math.PI * 0.5;
      lens.position.set(side * 0.095, 0.07, 0.2);
      headGroup.add(lens);
    }

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.98, 12), steelMat);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.08, 0.45);
    weaponPivot.add(barrel);
    for (const zOff of [0.35, 0.62, 0.82]) {
      const coilRing = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.025, 6, 14), trimMat);
      coilRing.position.set(0, 0.08, zOff);
      weaponPivot.add(coilRing);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat);
    core.position.set(0, 0.08, 0.96);
    weaponPivot.add(core);
  } else if (isValk) {
    // Freyja the Valkyrie: luminous arched feathered wings + war-skirt + winged diadem + radiant spear
    const warSkirt = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.45, -0.42),
          new THREE.Vector2(0.36, -0.18),
          new THREE.Vector2(0.24, 0.04),
        ],
        16
      ),
      cloakMat
    );
    warSkirt.position.y = hipY + 0.1;
    body.add(warSkirt);

    const wingsGroup = new THREE.Group();
    const featherMat = makeSmoothMat(0xeef6ff, 0.36, 0.12, 0x93d5ff, 0.26);
    const leftWing = buildFeatheredWing(-1, featherMat, trimMat);
    const rightWing = buildFeatheredWing(1, featherMat, trimMat);
    wingsGroup.add(leftWing, rightWing);
    body.add(wingsGroup);
    wings = wingsGroup;

    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), trimMat);
    helm.position.y = 0.05;
    headGroup.add(helm);
    for (let side = -1; side <= 1; side += 2) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 4), steelMat);
      fin.position.set(side * 0.26, 0.28, -0.06);
      fin.rotation.z = -side * 0.65;
      fin.rotation.x = -0.35;
      headGroup.add(fin);
    }

    const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 2.65, 10), steelMat);
    spear.rotation.x = Math.PI * 0.5;
    spear.position.set(0, 0.12, 0.52);
    weaponPivot.add(spear);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.09), trimMat);
    guard.position.set(0, 0.12, 1.65);
    weaponPivot.add(guard);
    const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.66, 4), glowMat);
    spearHead.rotation.x = Math.PI * 0.5;
    spearHead.position.set(0, 0.12, 2.02);
    weaponPivot.add(spearHead);
  } else {
    // Count Dracula: dramatic high vampire collar + flared tailcoat + ruby chalice scepter
    const tailcoat = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.5, -0.62),
          new THREE.Vector2(0.38, -0.3),
          new THREE.Vector2(0.27, 0),
        ],
        16
      ),
      cloakMat
    );
    tailcoat.position.y = hipY + 0.12;
    body.add(tailcoat);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.22, 0.48, 16, 1, true, Math.PI * 0.16, Math.PI * 1.68),
      cloakMat
    );
    collar.position.set(0, neckY + 0.18, -0.05);
    collar.rotation.y = Math.PI;
    body.add(collar);

    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.245, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), darkMat);
    hair.position.set(0, 0.04, -0.02);
    headGroup.add(hair);

    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 1.5, 10), trimMat);
    rod.position.set(0, 0.25, 0.16);
    rod.rotation.x = Math.PI * 0.2;
    weaponPivot.add(rod);
    const cup = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.36, 10), trimMat);
    cup.rotation.x = Math.PI;
    cup.position.set(0, 1.0, 0.45);
    weaponPivot.add(cup);
    const bloodOrb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), glowMat);
    bloodOrb.position.set(0, 1.13, 0.48);
    weaponPivot.add(bloodOrb);
  }

  // Heroic scale so characters read clearly from both Preview & Combat cameras
  group.scale.setScalar(1.24);

  const flashMaterials = [armorMat, cloakMat, trimMat, leatherMat];

  const rig: PlayerRig = {
    group,
    body,
    leftLeg,
    rightLeg,
    cloak,
    weaponPivot,
    flashMaterials,
    leftArm: leftArmRig.pivot,
    rightArm: rightArmRig.pivot,
    wings,
  };
  for (const fm of rig.flashMaterials) {
    applyFresnelRim(fm, charDef.accentHex, 0.4, 3.1);
  }
  attachHeroModel(rig, charDef.id);
  return rig;
}


export interface EnemyMeshBundle {
  group: THREE.Group;
  body: THREE.Group;
  mainMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  baseColor: number;
  baseEmissive: number;
  spinParts?: Array<{ obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }>;
  flapParts?: Array<{ obj: THREE.Object3D; axis: 'x' | 'z'; base: number; amp: number; speed: number; phase: number }>;
  bobParts?: Array<{ obj: THREE.Object3D; baseY: number; amp: number; speed: number; phase: number }>;
}

/**
 * Helper to create a segmented articulated limb (hip/shoulder -> joint -> claw/foot).
 */
function addSpiderLeg(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  side: number,
  yaw: number,
  len1: number,
  len2: number,
  thickness: number,
  mat: THREE.Material,
  clawMat: THREE.Material
): void {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.rotation.y = yaw;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(len1, thickness, thickness), mat);
  upper.position.set(side * len1 * 0.48, len1 * 0.16, 0);
  upper.rotation.z = side * 0.34;
  upper.castShadow = true;
  pivot.add(upper);

  const joint = new THREE.Mesh(new THREE.OctahedronGeometry(thickness * 0.72, 0), clawMat);
  joint.position.set(side * len1 * 0.92, len1 * 0.3, 0);
  pivot.add(joint);

  const lower = new THREE.Mesh(new THREE.ConeGeometry(thickness * 0.56, len2, 4), mat);
  lower.position.set(side * (len1 * 0.92 + len2 * 0.24), len1 * 0.3 - len2 * 0.46, 0);
  lower.rotation.z = Math.PI + side * 0.42;
  lower.castShadow = true;
  pivot.add(lower);

  parent.add(pivot);
}

/**
 * All 13 enemy archetypes redesigned as distinct non-human silhouettes across
 * Insectoid Aliens, Undead/Zombies, Industrial Robots, and Eldritch Constructs.
 */
function buildBaseEnemyModel(type: EnemyType): EnemyMeshBundle {
  const r = __enemy(type);
  applyFresnelRim(r.mainMat, ENEMY_ARCHETYPES[type].colorHex, 0.34, 3.3);
  return r;
}

function __enemy(type: EnemyType): EnemyMeshBundle {
  const def = ENEMY_ARCHETYPES[type];
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const isMetal = type === 'charger' || type === 'shielded' || type === 'flyer' || type === 'assassin' || type === 'miniboss';
  const mainMat = makeMat(def.colorHex, isMetal ? 0.42 : 0.78, isMetal ? 0.62 : 0.1);
  const accentMat = makeMat(def.accentHex, 0.22, 0.38, def.accentHex, 0.95);
  const darkMat = makeMat(0x181c22, 0.58, 0.48);
  const steelMat = makeMat(0x64748b, 0.34, 0.78);
  const boneMat = makeMat(0xd6cbb8, 0.88, 0.04);
  const chitinMat = makeMat(0x2a1c28, 0.46, 0.28);

  const spinParts: NonNullable<EnemyMeshBundle['spinParts']> = [];
  const flapParts: NonNullable<EnemyMeshBundle['flapParts']> = [];
  const bobParts: NonNullable<EnemyMeshBundle['bobParts']> = [];

  if (type === 'swarmer') {
    // Glyphid Skitterer (6-legged alien arachnid insectoid)
    const thorax = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), mainMat);
    thorax.scale.set(0.95, 0.65, 1.25);
    thorax.position.set(0, 0.38, 0.08);
    thorax.castShadow = true;
    body.add(thorax);

    const carapace = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.62), chitinMat);
    carapace.position.set(0, 0.56, 0.02);
    carapace.rotation.x = -0.18;
    body.add(carapace);

    const abdomen = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 0), mainMat);
    abdomen.scale.set(0.88, 0.75, 1.32);
    abdomen.position.set(0, 0.46, -0.52);
    abdomen.rotation.x = 0.25;
    abdomen.castShadow = true;
    body.add(abdomen);

    const venomTip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), accentMat);
    venomTip.rotation.x = -Math.PI * 0.4;
    venomTip.position.set(0, 0.52, -0.96);
    body.add(venomTip);

    // 3 glowing alien eyes + twin mandibles
    [-0.14, 0, 0.14].forEach((ex, idx) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.08), accentMat);
      eye.position.set(ex, idx === 1 ? 0.5 : 0.44, 0.48);
      body.add(eye);
    });
    for (let side = -1; side <= 1; side += 2) {
      const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.36, 4), boneMat);
      jaw.rotation.x = Math.PI * 0.48;
      jaw.rotation.z = side * 0.36;
      jaw.position.set(side * 0.22, 0.34, 0.62);
      body.add(jaw);

      addSpiderLeg(body, side * 0.28, 0.36, 0.24, side, side * 0.42, 0.34, 0.42, 0.08, chitinMat, accentMat);
      addSpiderLeg(body, side * 0.32, 0.34, -0.02, side, 0, 0.38, 0.44, 0.08, chitinMat, accentMat);
      addSpiderLeg(body, side * 0.28, 0.34, -0.28, side, -side * 0.42, 0.34, 0.42, 0.08, chitinMat, accentMat);
    }
  } else if (type === 'brute') {
    // Necro-Juggernaut Zombie / Stitched Flesh-Golem
    const fleshMat = makeMat(0x52614e, 0.88, 0.02);
    const bileMat = makeMat(0x84cc16, 0.2, 0.1, 0x84cc16, 1.1);

    // Thick asymmetrical zombie legs
    for (let side = -1; side <= 1; side += 2) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.72, 6), fleshMat);
      leg.position.set(side * 0.34, 0.36, side === -1 ? 0.08 : -0.06);
      leg.castShadow = true;
      body.add(leg);
      const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.34), darkMat);
      wrap.position.set(side * 0.34, 0.14, side === -1 ? 0.08 : -0.06);
      body.add(wrap);
    }

    // Hunched rotting torso with glowing exposed ribcage
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 0), fleshMat);
    torso.scale.set(1.18, 1.15, 0.88);
    torso.position.set(0, 1.24, 0.08);
    torso.rotation.x = 0.22;
    torso.castShadow = true;
    body.add(torso);

    const gutCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), bileMat);
    gutCore.position.set(0, 1.12, 0.52);
    body.add(gutCore);
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 4, 8, Math.PI * 0.9), boneMat);
      rib.position.set(0, 1.0 + r * 0.18, 0.38);
      rib.rotation.z = Math.PI * 0.05;
      body.add(rib);
    }

    // Asymmetric bolted iron shoulder plate + spikes
    const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), steelMat);
    pauldron.position.set(-0.88, 1.65, 0.08);
    pauldron.scale.set(1.05, 0.85, 1.15);
    pauldron.castShadow = true;
    body.add(pauldron);
    for (let s = 0; s < 2; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.44, 4), accentMat);
      spike.position.set(-0.98 + s * 0.22, 2.02, 0.06);
      spike.rotation.z = 0.45 - s * 0.2;
      body.add(spike);
    }

    // Massive clubbed dragging zombie arms
    for (let side = -1; side <= 1; side += 2) {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(side === -1 ? 0.42 : 0.52, 1.18, 0.42),
        side === -1 ? fleshMat : mainMat
      );
      arm.position.set(side * 0.94, 1.02, 0.28);
      arm.rotation.z = -side * 0.18;
      arm.rotation.x = -0.35;
      arm.castShadow = true;
      body.add(arm);
    }

    // Exposed rotting skull with mismatched glowing eyes & jaw
    const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), boneMat);
    skull.position.set(0, 1.98, 0.32);
    skull.castShadow = true;
    body.add(skull);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.28), fleshMat);
    jaw.position.set(0, 1.72, 0.44);
    jaw.rotation.x = 0.22;
    body.add(jaw);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.08), accentMat);
    eyeL.position.set(-0.14, 2.02, 0.62);
    body.add(eyeL);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.08), bileMat);
    eyeR.position.set(0.14, 2.0, 0.62);
    body.add(eyeR);
  } else if (type === 'charger') {
    // Scrap-Rammer Bull Robot (Industrial Wedge Mech)
    for (let side = -1; side <= 1; side += 2) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.44, 1.38), darkMat);
      tread.position.set(side * 0.58, 0.22, -0.05);
      tread.castShadow = true;
      body.add(tread);
      // Glowing wheel hubs
      for (const wz of [-0.4, 0.3]) {
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 8), steelMat);
        hub.rotation.z = Math.PI * 0.5;
        hub.position.set(side * 0.58, 0.22, wz);
        body.add(hub);
      }
    }
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 1.32), mainMat);
    hull.position.set(0, 0.58, 0);
    hull.castShadow = true;
    body.add(hull);
    const plow = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.88, 4), steelMat);
    plow.rotation.x = Math.PI * 0.5;
    plow.rotation.y = Math.PI * 0.25;
    plow.scale.set(1.1, 0.72, 0.75);
    plow.position.set(0, 0.5, 0.85);
    plow.castShadow = true;
    body.add(plow);
    // Glowing cyclops scanner slit
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.12), accentMat);
    visor.position.set(0, 0.74, 0.64);
    body.add(visor);
    // Piston battering rams / heat tusks
    for (let side = -1; side <= 1; side += 2) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.86, 5), accentMat);
      tusk.rotation.x = Math.PI * 0.45;
      tusk.position.set(side * 0.42, 0.48, 0.92);
      body.add(tusk);
    }
    // Spinning rear exhaust turbine
    const fan = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 5, 8), steelMat);
    fan.position.set(0, 0.64, -0.7);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.06), accentMat);
    fan.add(blade);
    body.add(fan);
    spinParts.push({ obj: fan, axis: 'z', speed: 8.5 });
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.58, 6), darkMat);
    pipe.position.set(0, 1.02, -0.35);
    pipe.rotation.x = -0.32;
    body.add(pipe);
  } else if (type === 'spitter') {
    // Bio-Mechanical Acid Stalker Turret
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      addSpiderLeg(
        body,
        Math.cos(a) * 0.25,
        0.52,
        Math.sin(a) * 0.25,
        1,
        -a,
        0.52,
        0.65,
        0.11,
        darkMat,
        steelMat
      );
    }
    const sac = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), accentMat);
    sac.scale.set(0.95, 1.15, 1.15);
    sac.position.set(0, 0.98, -0.18);
    sac.castShadow = true;
    body.add(sac);
    const ribCage = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.075, 5, 8), mainMat);
    ribCage.position.set(0, 0.98, -0.18);
    ribCage.rotation.x = Math.PI * 0.35;
    body.add(ribCage);
    // Elongated mortar snout
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.85, 6), mainMat);
    snout.rotation.x = Math.PI * 0.38;
    snout.position.set(0, 1.24, 0.42);
    snout.castShadow = true;
    body.add(snout);
    const nozzle = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.055, 5, 8), accentMat);
    nozzle.position.set(0, 1.4, 0.78);
    nozzle.rotation.x = -0.35;
    body.add(nozzle);
    // Sensor antenna
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 4), steelMat);
    ant.position.set(0.32, 1.55, -0.1);
    body.add(ant);
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), accentMat);
    tip.position.set(0.32, 1.88, -0.1);
    body.add(tip);
    bobParts.push({ obj: sac, baseY: 0.98, amp: 0.06, speed: 5.5, phase: 0 });
  } else if (type === 'exploder') {
    // Blighted Volatile Tick / Kamikaze Plasma Pod
    const sac = new THREE.Mesh(new THREE.IcosahedronGeometry(0.56, 0), mainMat);
    sac.scale.set(1.08, 0.95, 1.15);
    sac.position.y = 0.62;
    sac.castShadow = true;
    body.add(sac);
    // Dark chitin harness bands
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.06, 4, 10), darkMat);
    band.rotation.x = Math.PI * 0.5;
    band.position.y = 0.62;
    body.add(band);
    // 4 unstable glowing plasma canisters protruding out of its back
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.48, 6), accentMat);
      cell.position.set(Math.cos(a) * 0.44, 0.95, Math.sin(a) * 0.44);
      cell.rotation.z = -Math.cos(a) * 0.55;
      cell.rotation.x = Math.sin(a) * 0.55;
      body.add(cell);
    }
    for (let side = -1; side <= 1; side += 2) {
      addSpiderLeg(body, side * 0.42, 0.44, 0.25, side, side * 0.45, 0.35, 0.45, 0.08, darkMat, accentMat);
      addSpiderLeg(body, side * 0.42, 0.44, -0.25, side, -side * 0.45, 0.35, 0.45, 0.08, darkMat, accentMat);
    }
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.0, 16),
      new THREE.MeshBasicMaterial({
        color: def.accentHex,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.05;
    group.add(ring);
    bobParts.push({ obj: sac, baseY: 0.62, amp: 0.07, speed: 9.0, phase: 0.6 });
  } else if (type === 'assassin') {
    // Wraith-Mantis Stalker Bot (Agile Cyber-Insect)
    const torso = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.25, 5), mainMat);
    torso.position.y = 0.92;
    torso.rotation.x = 0.28;
    torso.castShadow = true;
    body.add(torso);
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.38), steelMat);
    chestPlate.position.set(0, 1.18, 0.14);
    body.add(chestPlate);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.48, 3), darkMat);
    head.rotation.x = Math.PI * 0.5;
    head.position.set(0, 1.48, 0.24);
    body.add(head);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.08), accentMat);
    visor.position.set(0, 1.48, 0.44);
    body.add(visor);
    // Twin curved plasma scythe forearms + back thruster fins
    for (let side = -1; side <= 1; side += 2) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 1.18), accentMat);
      blade.position.set(side * 0.48, 0.96, 0.48);
      blade.rotation.y = side * 0.16;
      body.add(blade);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 3), steelMat);
      fin.position.set(side * 0.38, 1.38, -0.32);
      fin.rotation.x = -0.82;
      fin.rotation.z = -side * 0.45;
      body.add(fin);
    }
  } else if (type === 'summoner') {
    // Eldritch Lich-Obelisk (Undead/Alien Floating Construct)
    const shroud = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.65, 6), mainMat);
    shroud.position.y = 1.05;
    shroud.castShadow = true;
    body.add(shroud);
    // Rib-like obsidian cage floating around central soul lantern
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), accentMat);
    lantern.position.set(0, 1.85, 0);
    body.add(lantern);
    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.065, 5, 6), boneMat);
    cage.position.set(0, 1.85, 0);
    cage.rotation.x = Math.PI * 0.35;
    body.add(cage);
    spinParts.push({ obj: cage, axis: 'y', speed: 2.2 });
    bobParts.push({ obj: lantern, baseY: 1.85, amp: 0.14, speed: 3.4, phase: 0 });
    // Floating obsidian rune shards orbiting crown
    const shardRing = new THREE.Group();
    shardRing.position.y = 2.0;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const sh = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 4), darkMat);
      sh.position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72);
      sh.rotation.z = -Math.cos(a) * 0.25;
      shardRing.add(sh);
    }
    body.add(shardRing);
    spinParts.push({ obj: shardRing, axis: 'y', speed: -1.4 });
  } else if (type === 'shielded') {
    // Bastion Riot Automaton (Heavy Armored Mech)
    for (let side = -1; side <= 1; side += 2) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.68, 0.42), darkMat);
      leg.position.set(side * 0.36, 0.34, 0);
      leg.castShadow = true;
      body.add(leg);
    }
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.05, 0.8), mainMat);
    torso.position.y = 1.12;
    torso.castShadow = true;
    body.add(torso);
    // Shoulder vents
    for (let side = -1; side <= 1; side += 2) {
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.45, 6), steelMat);
      vent.position.set(side * 0.64, 1.65, -0.1);
      body.add(vent);
    }
    // Head visor turret
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.56), steelMat);
    helm.position.set(0, 1.84, 0.05);
    body.add(helm);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.1), accentMat);
    visor.position.set(0, 1.86, 0.33);
    body.add(visor);
    // Massive hydraulic riot tower shield + recessed energy bars
    const shield = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.56, 0.2), darkMat);
    shield.position.set(0, 0.96, 0.6);
    shield.castShadow = true;
    body.add(shield);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.16, 0.24), steelMat);
    rim.position.set(0, 1.68, 0.6);
    body.add(rim);
    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.96, 0.08), accentMat);
    rune.position.set(0, 0.96, 0.72);
    body.add(rune);
  } else if (type === 'flyer') {
    // Rival Wasp-Drone (Aerial Combat Robot)
    const hull = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), steelMat);
    hull.scale.set(1.0, 0.85, 1.25);
    hull.position.set(0, 1.55, 0);
    hull.castShadow = true;
    body.add(hull);
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 8), accentMat);
    eye.rotation.x = Math.PI * 0.5;
    eye.position.set(0, 1.52, 0.44);
    body.add(eye);
    // Dorsal spinning rotor ring
    const rotor = new THREE.Group();
    rotor.position.set(0, 2.02, 0);
    const rRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 4, 12), mainMat);
    rRing.rotation.x = Math.PI * 0.5;
    rotor.add(rRing);
    const rBlade = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.04, 0.12), accentMat);
    rotor.add(rBlade);
    body.add(rotor);
    spinParts.push({ obj: rotor, axis: 'y', speed: 16 });
    // Flapping swept wing blades
    for (let side = -1; side <= 1; side += 2) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(side * 0.36, 1.62, -0.05);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.34), mainMat);
      wing.position.set(side * 0.48, 0, 0);
      wing.rotation.y = side * 0.25;
      wingPivot.add(wing);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.16), accentMat);
      tip.position.set(side * 0.92, 0, -0.1);
      wingPivot.add(tip);
      body.add(wingPivot);
      flapParts.push({ obj: wingPivot, axis: 'z', base: 0, amp: 0.45, speed: 14, phase: side > 0 ? 0 : Math.PI });
    }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 4), darkMat);
    tail.rotation.x = -Math.PI * 0.62;
    tail.position.set(0, 1.24, -0.58);
    body.add(tail);
  } else if (type === 'splitter') {
    // Spore-Hive Broodpod (Parasitic Zombie-Egg Horror)
    const egg = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), mainMat);
    egg.scale.set(1.12, 0.92, 1.12);
    egg.position.y = 0.72;
    egg.castShadow = true;
    body.add(egg);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addSpiderLeg(body, Math.cos(a) * 0.42, 0.38, Math.sin(a) * 0.42, 1, -a, 0.36, 0.48, 0.12, boneMat, darkMat);
    }
    // Bulging glowing larva pods bursting through cracked ribs
    const pods: Array<[number, number, number]> = [
      [-0.45, 1.08, 0.22],
      [0.44, 1.02, -0.18],
      [0.0, 1.32, 0.05],
    ];
    pods.forEach(([px, py, pz], idx) => {
      const pod = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3 - idx * 0.03, 0), accentMat);
      pod.position.set(px, py, pz);
      body.add(pod);
      bobParts.push({ obj: pod, baseY: py, amp: 0.08, speed: 6 + idx, phase: idx * 1.4 });
    });
  } else if (type === 'buffer') {
    // War-Beacon Herald Drone (Hovering Support Construct)
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 1.65, 6), mainMat);
    core.position.y = 1.25;
    core.castShadow = true;
    body.add(core);
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), accentMat);
    beacon.position.y = 2.55;
    body.add(beacon);
    bobParts.push({ obj: beacon, baseY: 2.55, amp: 0.15, speed: 4.0, phase: 0 });
    const haloA = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 5, 12), accentMat);
    haloA.position.y = 2.15;
    haloA.rotation.x = Math.PI * 0.35;
    body.add(haloA);
    spinParts.push({ obj: haloA, axis: 'y', speed: 2.6 });
    const haloB = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.05, 5, 12), steelMat);
    haloB.position.y = 1.6;
    haloB.rotation.x = -Math.PI * 0.35;
    body.add(haloB);
    spinParts.push({ obj: haloB, axis: 'y', speed: -2.0 });
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.1, 24),
      new THREE.MeshBasicMaterial({
        color: def.accentHex,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    aura.rotation.x = -Math.PI * 0.5;
    aura.position.y = 0.06;
    group.add(aura);
  } else if (type === 'elite') {
    // Dreadnought Cyber-Demon Champion
    for (let side = -1; side <= 1; side += 2) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.8, 0.44), darkMat);
      leg.position.set(side * 0.38, 0.4, 0);
      leg.castShadow = true;
      body.add(leg);
    }
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.52, 1.4, 6), mainMat);
    torso.position.y = 1.38;
    torso.castShadow = true;
    body.add(torso);
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), accentMat);
    chestCore.position.set(0, 1.42, 0.62);
    body.add(chestCore);
    for (let side = -1; side <= 1; side += 2) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, 0.82), steelMat);
      pauldron.position.set(side * 0.96, 1.85, 0);
      pauldron.rotation.z = -side * 0.25;
      pauldron.castShadow = true;
      body.add(pauldron);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 5), boneMat);
      horn.position.set(side * 0.44, 2.55, 0.12);
      horn.rotation.z = -side * 0.5;
      body.add(horn);
      const claw = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.38), darkMat);
      claw.position.set(side * 1.05, 1.15, 0.22);
      body.add(claw);
    }
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), darkMat);
    head.position.set(0, 2.28, 0.12);
    body.add(head);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 5, 8), accentMat);
    crown.rotation.x = Math.PI * 0.42;
    crown.position.y = 2.68;
    body.add(crown);
    spinParts.push({ obj: crown, axis: 'y', speed: 2.2 });
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(1.18, 1.42, 20),
      new THREE.MeshBasicMaterial({
        color: def.accentHex,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      })
    );
    aura.rotation.x = -Math.PI * 0.5;
    aura.position.y = 0.06;
    group.add(aura);
  } else {
    // Mini-boss: Siege-Breaker Industrial Mech Golem
    for (let side = -1; side <= 1; side += 2) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 1.12), darkMat);
      foot.position.set(side * 0.82, 0.17, 0.12);
      body.add(foot);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.98, 0.62), steelMat);
      leg.position.set(side * 0.82, 0.72, 0);
      leg.castShadow = true;
      body.add(leg);
    }
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.75, 1.55), mainMat);
    hull.position.y = 1.88;
    hull.castShadow = true;
    body.add(hull);
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.42, 10), darkMat);
    boiler.rotation.x = Math.PI * 0.5;
    boiler.position.set(0, 1.9, 0.72);
    body.add(boiler);
    const furnace = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), accentMat);
    furnace.position.set(0, 1.9, 0.94);
    body.add(furnace);
    spinParts.push({ obj: furnace, axis: 'z', speed: 3.2 });
    // Twin shoulder smokestack cannons + hydraulic crusher arms
    for (let side = -1; side <= 1; side += 2) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.25, 6), steelMat);
      stack.position.set(side * 1.1, 3.02, -0.2);
      stack.rotation.z = -side * 0.2;
      body.add(stack);
      const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.06, 5, 8), accentMat);
      glowRing.rotation.x = Math.PI * 0.5;
      glowRing.position.set(side * 1.22, 3.55, -0.2);
      body.add(glowRing);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.48, 0.72), darkMat);
      arm.position.set(side * 1.52, 1.55, 0.28);
      arm.rotation.z = -side * 0.14;
      arm.castShadow = true;
      body.add(arm);
    }
    const turret = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.62, 0.95), steelMat);
    turret.position.set(0, 3.05, 0.15);
    body.add(turret);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.18, 0.14), accentMat);
    visor.position.set(0, 3.08, 0.62);
    body.add(visor);
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.15, 24),
      new THREE.MeshBasicMaterial({
        color: def.accentHex,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
      })
    );
    aura.rotation.x = -Math.PI * 0.5;
    aura.position.y = 0.08;
    group.add(aura);
  }

  return {
    group,
    body,
    mainMat,
    accentMat,
    baseColor: def.colorHex,
    baseEmissive: 0x000000,
    spinParts,
    flapParts,
    bobParts,
  };
}

/**
 * Complex, multi-part, articulated biome bosses combining eldritch anatomy,
 * mechanical engines, rotating astrolabe rings, mandibles, and glowing cores.
 */
export function buildBossModel(bossId: BossId): EnemyMeshBundle {
  return buildBaseBossModel(bossId);
}

function buildBaseBossModel(bossId: BossId): EnemyMeshBundle {
  const def = BOSSES[bossId];
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const mainMat = makeMat(def.colorHex, bossId === 'cinder_colossus' ? 0.58 : 0.74, bossId === 'glacial_leviathan' ? 0.35 : 0.25);
  applyFresnelRim(mainMat, def.accentHex, 0.45, 2.9);
  const accentMat = makeMat(def.accentHex, 0.14, 0.42, def.accentHex, 1.45);
  const darkMat = makeMat(0x18171c, 0.55, 0.55);
  const steelMat = makeMat(0x475569, 0.35, 0.82);
  const boneMat = makeMat(0xcfc2ab, 0.85, 0.04);

  const spinParts: NonNullable<EnemyMeshBundle['spinParts']> = [];
  const flapParts: NonNullable<EnemyMeshBundle['flapParts']> = [];
  const bobParts: NonNullable<EnemyMeshBundle['bobParts']> = [];

  if (bossId === 'elder_bramble') {
    // The Wendigo Prime: towering stag-skulled horror with articulated limbs, sunken ribcage & bone lanterns
    for (let side = -1; side <= 1; side += 2) {
      const leg = buildArticulatedLeg(side * 0.85, 2.25, 0.32, 0.24, darkMat, boneMat, mainMat, true);
      leg.scale.set(1.35, 2.4, 1.35);
      body.add(leg);
    }
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 3.0, 9), mainMat);
    spine.position.set(0, 3.45, -0.1);
    spine.rotation.x = 0.2;
    spine.castShadow = true;
    body.add(spine);

    // Sunken pale ribcage framing the glowing emerald soul-heart
    const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 1), accentMat);
    heart.position.set(0, 3.55, 0.72);
    body.add(heart);
    spinParts.push({ obj: heart, axis: 'y', speed: 2.2 });
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.95 - r * 0.08, 0.11, 6, 12, Math.PI * 1.15), boneMat);
      rib.position.set(0, 2.65 + r * 0.44, 0.25);
      rib.rotation.z = -0.05;
      body.add(rib);
    }

    // Long clawed predatory arms
    for (let side = -1; side <= 1; side += 2) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 3.1, 8), mainMat);
      arm.position.set(side * 1.48, 2.9, 0.45);
      arm.rotation.z = -side * 0.22;
      arm.rotation.x = -0.35;
      arm.castShadow = true;
      body.add(arm);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.05, 5), boneMat);
      claw.position.set(side * 1.72, 1.25, 1.15);
      claw.rotation.x = 0.45;
      body.add(claw);
    }

    // Sculpted bleached stag skull + towering branched antlers + swinging soul lanterns
    const skull = new THREE.Mesh(new THREE.ConeGeometry(0.74, 1.85, 8), boneMat);
    skull.rotation.x = Math.PI * 0.56;
    skull.position.set(0, 5.15, 0.88);
    skull.castShadow = true;
    body.add(skull);
    for (let side = -1; side <= 1; side += 2) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), accentMat);
      eye.position.set(side * 0.34, 5.3, 1.08);
      body.add(eye);
      const antler = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 3.1, 6), boneMat);
      antler.position.set(side * 1.25, 6.45, 0.15);
      antler.rotation.z = -side * 0.56;
      antler.castShadow = true;
      body.add(antler);
      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.55, 5), boneMat);
      prong.position.set(side * 2.05, 6.9, 0.35);
      prong.rotation.z = -side * 0.92;
      body.add(prong);
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), accentMat);
      lantern.position.set(side * 2.15, 5.75, 0.4);
      body.add(lantern);
      bobParts.push({ obj: lantern, baseY: 5.75, amp: 0.28, speed: 2.6, phase: side });
    }
  } else if (bossId === 'cinder_colossus') {
    // Typhon, Father of Monsters: horned volcanic demon-titan with articulated wings & molten rib-furnace
    for (let side = -1; side <= 1; side += 2) {
      const leg = buildArticulatedLeg(side * 1.15, 2.0, 0.42, 0.34, mainMat, darkMat, accentMat, true);
      leg.scale.set(1.5, 2.25, 1.5);
      body.add(leg);
    }
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.25, 2.75, 10), mainMat);
    chest.position.y = 3.25;
    chest.scale.set(1.18, 1, 0.85);
    chest.castShadow = true;
    body.add(chest);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), accentMat);
    core.position.set(0, 3.25, 1.32);
    body.add(core);
    spinParts.push({ obj: core, axis: 'z', speed: 2.4 });

    for (let side = -1; side <= 1; side += 2) {
      // Huge articulated volcanic bat-wings
      const wingPivot = new THREE.Group();
      wingPivot.position.set(side * 1.25, 4.15, -0.75);
      const spar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.34, 0.24), darkMat);
      spar.position.set(side * 1.75, 0.75, -0.1);
      spar.rotation.z = side * 0.45;
      wingPivot.add(spar);
      const web = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.9, 4), makeSmoothMat(0x521515, 0.65, 0.12, 0xff5a1f, 0.32));
      web.position.set(side * 1.95, -0.15, -0.18);
      web.rotation.z = -side * 1.05;
      web.scale.set(0.32, 1, 1.15);
      wingPivot.add(web);
      body.add(wingPivot);
      flapParts.push({ obj: wingPivot, axis: 'z', base: 0, amp: 0.22, speed: 2.5, phase: side > 0 ? 0 : Math.PI });

      // Towering obsidian gauntlets
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 2.7, 8), darkMat);
      arm.position.set(side * 2.55, 2.55, 0.35);
      arm.rotation.z = -side * 0.18;
      arm.castShadow = true;
      body.add(arm);
      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 0), accentMat);
      fist.position.set(side * 2.8, 1.1, 0.85);
      body.add(fist);
    }

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), darkMat);
    head.position.set(0, 5.15, 0.32);
    body.add(head);
    const maw = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 0.22), accentMat);
    maw.position.set(0, 5.08, 1.12);
    body.add(maw);
    for (let side = -1; side <= 1; side += 2) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.4, 6), steelMat);
      horn.position.set(side * 0.92, 6.25, 0.15);
      horn.rotation.z = -side * 0.52;
      horn.rotation.x = -0.22;
      body.add(horn);
    }
    const orbit = new THREE.Group();
    orbit.position.y = 3.2;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const ember = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), accentMat);
      ember.position.set(Math.cos(a) * 3.1, 0, Math.sin(a) * 3.1);
      orbit.add(ember);
    }
    body.add(orbit);
    spinParts.push({ obj: orbit, axis: 'y', speed: 1.1 });
  } else if (bossId === 'glacial_leviathan') {
    // Ymir, First Frost-Giant: crowned glacial titan with frozen beard, ice pauldrons & storm-axe
    for (let side = -1; side <= 1; side += 2) {
      const leg = buildArticulatedLeg(side * 1.1, 2.15, 0.4, 0.32, mainMat, steelMat, accentMat, true);
      leg.scale.set(1.45, 2.35, 1.45);
      body.add(leg);
    }
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.15, 2.9, 10), mainMat);
    torso.position.y = 3.45;
    torso.scale.set(1.12, 1, 0.85);
    torso.castShadow = true;
    body.add(torso);
    const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), accentMat);
    heart.position.set(0, 3.6, 1.28);
    body.add(heart);
    spinParts.push({ obj: heart, axis: 'y', speed: 1.8 });

    for (let side = -1; side <= 1; side += 2) {
      const crystalShoulder = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.1, 5), accentMat);
      crystalShoulder.position.set(side * 2.15, 4.95, 0);
      crystalShoulder.rotation.z = -side * 0.42;
      body.add(crystalShoulder);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 2.6, 8), steelMat);
      arm.position.set(side * 2.25, 2.8, 0.32);
      arm.rotation.z = -side * 0.16;
      arm.castShadow = true;
      body.add(arm);
    }
    // Giant Frost-Cleaver Axe on right arm
    const axeShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.8, 7), darkMat);
    axeShaft.position.set(2.55, 2.65, 1.15);
    axeShaft.rotation.x = 0.55;
    body.add(axeShaft);
    const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.85, 1.45), accentMat);
    axeBlade.position.set(2.55, 4.25, 2.25);
    axeBlade.rotation.x = 0.55;
    body.add(axeBlade);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.88, 12, 10), mainMat);
    head.position.set(0, 5.45, 0.25);
    body.add(head);
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.76, 1.95, 7), makeSmoothMat(0xdcebf7, 0.42, 0.15));
    beard.rotation.x = Math.PI + 0.12;
    beard.position.set(0, 4.25, 0.92);
    body.add(beard);
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, i === 0 ? 1.55 : 1.05, 4), accentMat);
      spike.position.set(i * 0.35, 6.45 - Math.abs(i) * 0.12, 0.1);
      spike.rotation.z = -i * 0.16;
      body.add(spike);
    }
    const frostRing = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.14, 6, 18), accentMat);
    frostRing.rotation.x = Math.PI * 0.5;
    frostRing.position.y = 0.55;
    body.add(frostRing);
    spinParts.push({ obj: frostRing, axis: 'z', speed: 1.4 });
  } else if (bossId === 'pale_mother') {
    // The Pale Mother, Brood Queen of the Barrows: wide bone-ribbed brood dome, 6 spider legs,
    // 4 pulsing lime egg sacs, hunched corpse-matriarch torso, and horned veiled crown.
    const broodAbdomen = new THREE.Mesh(new THREE.SphereGeometry(2.05, 14, 10), mainMat);
    broodAbdomen.scale.set(1.22, 0.78, 1.35);
    broodAbdomen.position.set(0, 1.78, -0.55);
    broodAbdomen.castShadow = true;
    body.add(broodAbdomen);

    const broodCore = new THREE.Mesh(new THREE.SphereGeometry(1.38, 10, 8), accentMat);
    broodCore.scale.set(1.15, 0.62, 1.25);
    broodCore.position.set(0, 1.98, -0.55);
    body.add(broodCore);
    bobParts.push({ obj: broodCore, baseY: 1.98, amp: 0.14, speed: 3.2, phase: 0 });

    // Arching pale bone ribs cradling the swollen brood sac
    for (let i = -1; i <= 1; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(2.05 - Math.abs(i) * 0.22, 0.16, 6, 16, Math.PI * 1.1), boneMat);
      rib.position.set(0, 1.72, -0.55 + i * 0.92);
      rib.rotation.z = -Math.PI * 0.05;
      rib.castShadow = true;
      body.add(rib);
    }

    // 4 bulging bobbing egg sacs erupting from rear carapace
    const sacSpecs: Array<[number, number, number, number]> = [
      [-1.05, 2.95, -1.15, 0.68],
      [1.05, 2.95, -1.15, 0.68],
      [0, 3.25, -1.75, 0.78],
      [0, 2.45, -2.55, 0.62],
    ];
    sacSpecs.forEach(([sx, sy, sz, sr], idx) => {
      const sac = new THREE.Mesh(new THREE.SphereGeometry(sr, 9, 7), accentMat);
      sac.position.set(sx, sy, sz);
      body.add(sac);
      bobParts.push({ obj: sac, baseY: sy, amp: 0.16, speed: 3.8 + idx * 0.5, phase: idx * 1.3 });
    });

    // 6 heavy articulated bone-chitin crab legs supporting the dome
    for (let side = -1; side <= 1; side += 2) {
      const zOffsets = [0.65, -0.45, -1.55];
      const yaws = [side * 0.42, 0, -side * 0.48];
      zOffsets.forEach((zo, idx) => {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 1.95, 1.55, zo);
        legPivot.rotation.y = yaws[idx];
        const femur = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.28, 0.28), boneMat);
        femur.position.set(side * 0.72, 0.48, 0);
        femur.rotation.z = side * 0.52;
        femur.castShadow = true;
        const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), darkMat);
        knee.position.set(side * 1.38, 0.85, 0);
        const tibia = new THREE.Mesh(new THREE.ConeGeometry(0.2, 2.35, 5), mainMat);
        tibia.position.set(side * 1.82, -0.25, 0);
        tibia.rotation.z = Math.PI + side * 0.34;
        tibia.castShadow = true;
        legPivot.add(femur, knee, tibia);
        body.add(legPivot);
        flapParts.push({
          obj: legPivot,
          axis: 'z',
          base: 0,
          amp: 0.08,
          speed: 3.6,
          phase: idx * 1.2 + (side > 0 ? 0 : Math.PI),
        });
      });
    }

    // Hunched pale corpse-matriarch upper torso rising from the front of the dome
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.18, 2.25, 9), mainMat);
    torso.position.set(0, 3.25, 0.92);
    torso.rotation.x = 0.28;
    torso.castShadow = true;
    body.add(torso);
    const mantle = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.65, 1.15), darkMat);
    mantle.position.set(0, 4.1, 0.86);
    mantle.rotation.x = 0.22;
    body.add(mantle);

    // Veiled horned barrow crown + hollow visage with recessed lime eye cluster
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 8), boneMat);
    head.position.set(0, 4.88, 1.18);
    head.castShadow = true;
    body.add(head);
    const veil = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.92, 1.45, 7, 1, true), mainMat);
    veil.position.set(0, 4.65, 0.96);
    veil.rotation.x = -0.22;
    body.add(veil);
    for (let i = -2; i <= 2; i++) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, i === 0 ? 1.55 : 1.05, 5), boneMat);
      horn.position.set(i * 0.34, 5.75 - Math.abs(i) * 0.14, 1.02 - Math.abs(i) * 0.08);
      horn.rotation.z = -i * 0.32;
      horn.rotation.x = -0.18;
      body.add(horn);
    }
    const eyeOffsets: Array<[number, number, number, number]> = [
      [-0.24, 4.96, 1.82, 0.12],
      [0.24, 4.96, 1.82, 0.12],
      [0, 5.14, 1.86, 0.1],
      [-0.4, 4.82, 1.72, 0.08],
      [0.4, 4.82, 1.72, 0.08],
    ];
    for (const [ex, ey, ez, er] of eyeOffsets) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(er, 6, 6), accentMat);
      eye.position.set(ex, ey, ez);
      body.add(eye);
    }

    // Long cradling arms + swinging glowing spore-censers
    for (let side = -1; side <= 1; side += 2) {
      const arm = new THREE.Group();
      arm.position.set(side * 1.18, 3.92, 0.98);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 1.95, 7), mainMat);
      upper.position.set(side * 0.25, -0.82, 0.45);
      upper.rotation.x = -0.58;
      upper.rotation.z = side * 0.18;
      upper.castShadow = true;
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 5), boneMat);
      claw.position.set(side * 0.42, -1.62, 1.25);
      claw.rotation.x = Math.PI * 0.62;
      const censer = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), accentMat);
      censer.position.set(side * 0.56, -2.05, 0.72);
      arm.add(upper, claw, censer);
      body.add(arm);
      flapParts.push({ obj: arm, axis: 'x', base: 0, amp: 0.14, speed: 2.2, phase: side > 0 ? 0 : Math.PI });
    }
  } else if (bossId === 'hollow_hunter') {
    // The Hollow Hunter: towering razor-thin apex stalker with arched spine, eyeless cracked bone mask,
    // reverse-jointed twin crimson scythe arms, tattered cloak ribbons, and floating crescent halo.
    for (let side = -1; side <= 1; side += 2) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.68, 2.55, -0.15);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.65, 0.34), darkMat);
      thigh.position.set(0, -0.68, 0.32);
      thigh.rotation.x = -0.45;
      thigh.castShadow = true;
      const shin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.75, 5), mainMat);
      shin.position.set(0, -1.72, 0.18);
      shin.rotation.x = Math.PI - 0.38;
      shin.castShadow = true;
      const talon = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 4), boneMat);
      talon.position.set(0, -2.42, 0.58);
      talon.rotation.x = Math.PI * 0.52;
      hip.add(thigh, shin, talon);
      body.add(hip);
    }

    // Hollow arched ribcage framing a violently spinning crimson predator-heart
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 3.15, 7), mainMat);
    spine.position.set(0, 3.92, -0.48);
    spine.rotation.x = 0.34;
    spine.castShadow = true;
    body.add(spine);

    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.76 - r * 0.06, 0.085, 5, 12, Math.PI * 1.45), boneMat);
      rib.position.set(0, 3.2 + r * 0.44, 0.02 + r * 0.08);
      rib.rotation.x = Math.PI * 0.46;
      rib.rotation.z = Math.PI * 0.78;
      body.add(rib);
    }

    const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), accentMat);
    heart.position.set(0, 3.95, 0.34);
    body.add(heart);
    spinParts.push({ obj: heart, axis: 'y', speed: 4.0 });

    // Tattered dark-crimson hunting mantle & trailing shadow cloak ribbons
    const mantle = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.62, 0.78), darkMat);
    mantle.position.set(0, 4.92, -0.05);
    mantle.rotation.x = 0.25;
    mantle.castShadow = true;
    body.add(mantle);
    for (let i = -2; i <= 2; i++) {
      const ribbon = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 3.2 - Math.abs(i) * 0.35, 4),
        i % 2 === 0 ? mainMat : darkMat
      );
      ribbon.position.set(i * 0.42, 3.25, -0.78 - Math.abs(i) * 0.14);
      ribbon.rotation.x = Math.PI - 0.22;
      body.add(ribbon);
      flapParts.push({ obj: ribbon, axis: 'x', base: Math.PI - 0.22, amp: 0.14, speed: 3.4, phase: i * 0.9 });
    }

    // Elongated eyeless cracked bone hunter mask split by a glowing crimson fissure + scythe-horns
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.38, 0.66), boneMat);
    head.position.set(0, 5.75, 0.56);
    head.rotation.x = 0.22;
    head.castShadow = true;
    body.add(head);
    const fissure = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.16, 0.12), accentMat);
    fissure.position.set(0, 5.72, 0.92);
    fissure.rotation.x = 0.22;
    body.add(fissure);
    for (let side = -1; side <= 1; side += 2) {
      const hornA = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.85, 5), darkMat);
      hornA.position.set(side * 0.55, 6.48, 0.02);
      hornA.rotation.x = -0.78;
      hornA.rotation.z = -side * 0.38;
      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1.45, 4), accentMat);
      hornTip.position.set(side * 0.92, 6.95, -0.82);
      hornTip.rotation.x = -1.25;
      hornTip.rotation.z = -side * 0.22;
      body.add(hornA, hornTip);

      // Massive reverse-jointed reaper arms ending in twin curved crimson scythes
      const arm = new THREE.Group();
      arm.position.set(side * 1.12, 4.78, 0.08);
      const pauldron = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), mainMat);
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.15, 0.24), darkMat);
      upperArm.position.set(side * 0.28, -0.78, 0.42);
      upperArm.rotation.x = -0.62;
      upperArm.rotation.z = side * 0.2;
      upperArm.castShadow = true;
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.05, 6), mainMat);
      forearm.position.set(side * 0.48, -1.78, 1.28);
      forearm.rotation.x = Math.PI * 0.42;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 2.85), steelMat);
      blade.position.set(side * 0.48, -1.96, 2.68);
      blade.rotation.x = 0.26;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.95), accentMat);
      edge.position.set(side * 0.48, -2.18, 2.72);
      edge.rotation.x = 0.26;
      arm.add(pauldron, upperArm, forearm, blade, edge);
      body.add(arm);
      flapParts.push({ obj: arm, axis: 'x', base: 0, amp: 0.16, speed: 3.1, phase: side > 0 ? 0 : Math.PI });
    }

    // Floating jagged crimson crescent halo orbiting behind hunchback
    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.12, 6, 20, Math.PI * 1.4), accentMat);
    halo.position.set(0, 5.25, -0.92);
    halo.rotation.z = Math.PI * 0.8;
    body.add(halo);
    spinParts.push({ obj: halo, axis: 'z', speed: 1.45 });
  } else {
    // Anubis, Outer Gatekeeper: towering jackal-headed god with gold usekh collar, solar disk & crook scepter
    const goldMat = makeSmoothMat(0xd8b468, 0.24, 0.86, 0x997028, 0.3);
    for (let side = -1; side <= 1; side += 2) {
      const leg = buildArticulatedLeg(side * 0.85, 2.15, 0.34, 0.26, darkMat, goldMat, accentMat, true);
      leg.scale.set(1.3, 2.35, 1.3);
      body.add(leg);
    }
    const kilt = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 1.55, 10), makeSmoothMat(0xe6dfd0, 0.82, 0.05));
    kilt.position.y = 2.05;
    body.add(kilt);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 0.92, 2.45, 10), mainMat);
    torso.position.y = 3.6;
    torso.scale.set(1.06, 1, 0.78);
    torso.castShadow = true;
    body.add(torso);
    const usekhCollar = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.3, 8, 18), goldMat);
    usekhCollar.rotation.x = Math.PI * 0.5;
    usekhCollar.position.y = 4.68;
    body.add(usekhCollar);

    // Sculpted jackal head with long tapered snout & towering pointed ears
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.76, 12, 10), mainMat);
    head.position.set(0, 5.45, 0.2);
    body.add(head);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.45, 7), mainMat);
    snout.rotation.x = Math.PI * 0.52;
    snout.position.set(0, 5.3, 1.12);
    body.add(snout);
    for (let side = -1; side <= 1; side += 2) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.65, 4), mainMat);
      ear.position.set(side * 0.42, 6.65, -0.05);
      ear.rotation.z = -side * 0.08;
      body.add(ear);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.09), accentMat);
      eye.position.set(side * 0.32, 5.56, 0.8);
      body.add(eye);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 2.55, 8), mainMat);
      arm.position.set(side * 1.65, 3.15, 0.22);
      arm.rotation.z = -side * 0.14;
      arm.castShadow = true;
      body.add(arm);
    }

    // Towering solar-eclipse disk behind head + rotating astrolabe rings
    const solarDisk = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.18, 8, 24), goldMat);
    solarDisk.position.set(0, 5.45, -0.55);
    body.add(solarDisk);
    spinParts.push({ obj: solarDisk, axis: 'z', speed: 0.7 });
    const voidOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), makeSmoothMat(0x281340, 0.18, 0.35, 0x9c6ade, 0.95));
    voidOrb.position.set(0, 5.45, -0.55);
    body.add(voidOrb);
    const astro = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.12, 6, 20), accentMat);
    astro.position.y = 3.9;
    astro.rotation.x = Math.PI * 0.3;
    body.add(astro);
    spinParts.push({ obj: astro, axis: 'y', speed: 1.3 });

    // Golden Ankh-Scepter
    const scepter = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 5.1, 8), goldMat);
    scepter.position.set(2.05, 3.05, 0.9);
    scepter.rotation.x = 0.22;
    body.add(scepter);
    const ankh = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.1, 6, 14), accentMat);
    ankh.position.set(2.05, 5.75, 1.48);
    body.add(ankh);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(def.radius + 0.22, def.radius + 0.72, 36),
    new THREE.MeshBasicMaterial({
      color: def.accentHex,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.y = 0.08;
  group.add(ring);

  return {
    group,
    body,
    mainMat,
    accentMat,
    baseColor: def.colorHex,
    baseEmissive: 0x000000,
    spinParts,
    flapParts,
    bobParts,
  };
}

export function buildTreeProp(mapId: MapId, scale = 1, variant = 0): THREE.Group {
  const g = new THREE.Group();
  if (mapId === 'forgotten_forest') {
    const trunkMat = makeMat(0x705139, 0.92, 0.02);
    if (variant % 2 === 0) {
      // Stylized low-poly pine
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 2.8, 6), trunkMat);
      trunk.position.y = 1.4;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      g.add(trunk);
      const greens = [0x356e3a, 0x3f7f41, 0x4c9149];
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(2.1 - i * 0.42, 2.4 - i * 0.25, 7),
          makeMat(greens[i], 0.86, 0.02)
        );
        cone.position.y = 2.6 + i * 1.35;
        cone.castShadow = true;
        g.add(cone);
      }
    } else {
      // Stylized round deciduous tree
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 2.8, 6), trunkMat);
      trunk.position.y = 1.4;
      trunk.castShadow = true;
      g.add(trunk);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 0), makeMat(0x559444, 0.86, 0.02));
      crown.position.y = 3.85;
      crown.scale.set(1.08, 0.92, 1.05);
      crown.castShadow = true;
      g.add(crown);
    }
  } else if (mapId === 'volcanic_wasteland') {
    // Saguaro cactus
    const cactusMat = makeMat(0x5a8c4c, 0.85, 0.02);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 3.6, 7), cactusMat);
    trunk.position.y = 1.8;
    trunk.castShadow = true;
    g.add(trunk);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.4, 6), cactusMat);
    arm.position.set(0.65, 2.15, 0);
    arm.rotation.z = -0.35;
    g.add(arm);
  } else {
    // Bare gnarled graveyard tree
    const bark = makeMat(0x4f4842, 0.94, 0.02);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 3.6, 6), bark);
    trunk.position.y = 1.8;
    trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 2.0, 5), bark);
      br.position.set(Math.cos(a) * 0.55, 3.25 + (i % 2) * 0.35, Math.sin(a) * 0.55);
      br.rotation.set(Math.sin(a) * 0.65, 0, -Math.cos(a) * 0.65);
      br.castShadow = true;
      g.add(br);
    }
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildRockCluster(mapId: MapId, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mainCol =
    mapId === 'forgotten_forest'
      ? 0x7d837d
      : mapId === 'volcanic_wasteland'
      ? 0xc69764
      : 0x62676b;
  const matMain = makeMat(mainCol, 0.9, 0.02);

  const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), matMain);
  b1.position.set(0, 0.55, 0);
  b1.scale.set(1.25, 0.72, 1.05);
  b1.castShadow = true;
  b1.receiveShadow = true;
  g.add(b1);

  const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), matMain);
  b2.position.set(0.9, 0.36, 0.42);
  b2.scale.set(1.05, 0.68, 0.9);
  b2.castShadow = true;
  g.add(b2);

  g.scale.setScalar(scale);
  return g;
}

export function buildBiomeDetail(mapId: MapId, _variant = 0): THREE.Group {
  const g = new THREE.Group();
  if (mapId === 'forgotten_forest') {
    const bushMat = makeMat(0x4b873e, 0.9, 0);
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 - i * 0.07, 0), bushMat);
      b.position.set((i - 1) * 0.4, 0.35, (i % 2) * 0.22);
      b.castShadow = true;
      g.add(b);
    }
  } else if (mapId === 'volcanic_wasteland') {
    const shrubMat = makeMat(0x9a8f54, 0.92, 0);
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), shrubMat);
    s.position.y = 0.26;
    s.scale.set(1.2, 0.65, 1.1);
    g.add(s);
  } else {
    const stoneMat = makeMat(0x7c8287, 0.9, 0.02);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.05, 0.22), stoneMat);
    slab.position.y = 0.5;
    slab.castShadow = true;
    g.add(slab);
  }
  return g;
}

export function buildRuinPillar(mapId: MapId): THREE.Group {
  const g = new THREE.Group();
  const stoneColor =
    mapId === 'forgotten_forest'
      ? 0x8d9187
      : mapId === 'volcanic_wasteland'
      ? 0xc4a173
      : 0x6f757a;
  const mat = makeMat(stoneColor, 0.9, 0.02);

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 1.9), mat);
  base.position.y = 0.22;
  base.receiveShadow = true;
  g.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 2.8, 8), mat);
  shaft.position.y = 1.8;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);
  return g;
}

export function buildBiomeArch(mapId: MapId): THREE.Group {
  const g = new THREE.Group();
  const stoneColor =
    mapId === 'forgotten_forest'
      ? 0x8b8f84
      : mapId === 'volcanic_wasteland'
      ? 0xc49f71
      : 0x6e747a;
  const stone = makeMat(stoneColor, 0.9, 0.02);

  for (let side = -1; side <= 1; side += 2) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.5, 6.4, 1.5), stone);
    col.position.set(side * 3.5, 3.2, 0);
    col.castShadow = true;
    g.add(col);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.25, 1.8), stone);
  beam.position.set(0, 6.8, 0);
  beam.castShadow = true;
  g.add(beam);
  return g;
}

export function buildChestModel(): { group: THREE.Group; lid: THREE.Group; beam: THREE.Mesh } {
  const group = new THREE.Group();
  const wood = makeMat(0x7c4a21, 0.9, 0.04);
  const gold = makeMat(0xfbbf24, 0.24, 0.88, 0xf59e0b, 0.42);

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.82, 1.05), wood);
  box.position.y = 0.41;
  box.castShadow = true;
  group.add(box);

  const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.86, 1.12), gold);
  bandL.position.set(-0.46, 0.43, 0);
  group.add(bandL);
  const bandR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.86, 1.12), gold);
  bandR.position.set(0.46, 0.43, 0);
  group.add(bandR);

  const lid = new THREE.Group();
  lid.position.set(0, 0.82, -0.52);
  const lidTop = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.38, 1.1), wood);
  lidTop.position.set(0, 0.19, 0.52);
  lidTop.castShadow = true;
  lid.add(lidTop);
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.16), gold);
  clasp.position.set(0, 0.06, 1.08);
  lid.add(clasp);
  group.add(lid);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.95, 16, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.position.y = 8;
  group.add(beam);

  return { group, lid, beam };
}

export function buildShrineModel(colorHex: number): {
  group: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
} {
  const group = new THREE.Group();
  const stone = makeMat(0x525d66, 0.85, 0.08);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.45, 0.6, 6), stone);
  base.position.y = 0.3;
  base.castShadow = true;
  group.add(base);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.6, 6), stone);
  pillar.position.y = 1.25;
  pillar.castShadow = true;
  group.add(pillar);

  const step = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.25, 8), stone);
  step.position.y = 0.1;
  group.add(step);
  const rune = makeMat(colorHex, 0.2, 0.3, colorHex, 1.4);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * 1.8;
    const z = Math.sin(a) * 1.8;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 2.3, 5), stone);
    post.position.set(x, 1.3, z);
    post.rotation.set(Math.sin(a) * -0.18, 0, Math.cos(a) * 0.18);
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), rune);
    tip.position.set(x * 0.9, 2.65, z * 0.9);
    group.add(post, tip);
  }
  for (const tilt of [0.4, -0.55]) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.05, 6, 32), rune);
    halo.position.y = 3.15;
    halo.rotation.set(Math.PI / 2 + tilt, tilt, 0);
    group.add(halo);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.8, 9, 10, 1, true), new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.y = 6;
  group.add(beam);

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.68, 0),
    makeMat(colorHex, 0.1, 0.18, colorHex, 1.85)
  );
  crystal.position.y = 3.15;
  crystal.scale.set(0.8, 1.45, 0.8);
  group.add(crystal);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.75, 3.1, 28),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.y = 0.08;
  group.add(ring);

  return { group, crystal, ring };
}

export function buildArtifactModel(
  kind:
    | 'magnet_core'
    | 'elixir_potion'
    | 'xp_tome'
    | 'chrono_hourglass'
    | 'solar_bomb'
    | 'golden_clover'
    | 'wisdom_crown'
    | 'duplicator_prism'
    | 'zephyr_boots'
    | 'lodestone_ring',
  colorHex: number
): { group: THREE.Group; core: THREE.Object3D; halo: THREE.Mesh } {
  const group = new THREE.Group();
  const core = new THREE.Group();
  const emissiveMat = makeMat(colorHex, 0.1, 0.32, colorHex, 1.85);
  const goldMat = makeMat(0xfde68a, 0.2, 0.9, 0xfbbf24, 0.52);

  switch (kind) {
    case 'magnet_core': {
      // Twin-prong horseshoe magnet floating above a ring
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 6, 12, Math.PI), emissiveMat);
      arc.rotation.z = Math.PI;
      arc.position.y = 0.08;
      core.add(arc);
      const tipMat = makeMat(0xe2e8f0, 0.25, 0.8);
      const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), tipMat);
      tipL.position.set(-0.42, 0.19, 0);
      const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), tipMat);
      tipR.position.set(0.42, 0.19, 0);
      core.add(tipL, tipR);
      break;
    }
    case 'elixir_potion': {
      // Rounded flask + cork neck
      const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), emissiveMat);
      bulb.scale.set(1, 0.92, 1);
      bulb.position.y = -0.05;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.34, 6), makeMat(0xe2e8f0, 0.3, 0.1));
      neck.position.y = 0.34;
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.14, 6), makeMat(0x92400e, 0.9, 0));
      cork.position.y = 0.54;
      core.add(bulb, neck, cork);
      break;
    }
    case 'xp_tome': {
      // Glowing floating grimoire book
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.86), emissiveMat);
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.78), makeMat(0xfef9c3, 0.7, 0));
      cover.rotation.set(0.35, 0.2, 0.15);
      pages.rotation.set(0.35, 0.2, 0.15);
      pages.position.y = 0.04;
      core.add(cover, pages);
      break;
    }
    case 'chrono_hourglass': {
      // Opposed cones + gold frames
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.45, 6), emissiveMat);
      top.rotation.x = Math.PI;
      top.position.y = 0.22;
      const bot = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.45, 6), emissiveMat);
      bot.position.y = -0.22;
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 6), goldMat);
      capTop.position.y = 0.46;
      const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 6), goldMat);
      capBot.position.y = -0.46;
      core.add(top, bot, capTop, capBot);
      break;
    }
    case 'solar_bomb': {
      // Spiked fiery orb
      const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 0), emissiveMat);
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 4, 16), goldMat);
      ringA.rotation.x = Math.PI * 0.35;
      core.add(sphere, ringA);
      break;
    }
    case 'golden_clover': {
      // Four-leaf radiant clover
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(0.27, 0), emissiveMat);
        leaf.scale.set(1.1, 0.45, 1.1);
        leaf.position.set(Math.cos(a) * 0.28, 0.08, Math.sin(a) * 0.28);
        core.add(leaf);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), goldMat);
      gem.position.y = 0.14;
      core.add(gem);
      break;
    }
    case 'wisdom_crown': {
      // Royal floating circlet with points
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.1, 5, 10), emissiveMat);
      band.rotation.x = Math.PI * 0.5;
      core.add(band);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 4), goldMat);
        spire.position.set(Math.cos(a) * 0.4, 0.18, Math.sin(a) * 0.4);
        core.add(spire);
      }
      break;
    }
    case 'zephyr_boots': {
      // Winged Hermes Gale Greaves
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.34), emissiveMat);
      boot.position.set(0, -0.02, -0.06);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.56), goldMat);
      sole.position.set(0, -0.26, 0.08);
      core.add(boot, sole);
      for (let side = -1; side <= 1; side += 2) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 4), makeMat(0xe0f2fe, 0.25, 0.4, colorHex, 0.9));
        wing.position.set(side * 0.26, 0.14, -0.14);
        wing.rotation.z = -side * 1.1;
        wing.rotation.x = -0.35;
        core.add(wing);
      }
      break;
    }
    case 'lodestone_ring': {
      // Magnetized abyssal ring with orbiting pull shards
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.11, 8, 18), emissiveMat);
      ring.rotation.x = Math.PI * 0.38;
      core.add(ring);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), goldMat);
        shard.position.set(Math.cos(a) * 0.62, Math.sin(a) * 0.2, Math.sin(a) * 0.62);
        core.add(shard);
      }
      break;
    }
    default: {
      // duplicator_prism — twin interlocking octahedrons
      const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), emissiveMat);
      const outer = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), makeMat(0xe0f2fe, 0.1, 0.3, colorHex, 0.6));
      outer.scale.set(0.65, 1.25, 0.65);
      (outer.material as THREE.MeshStandardMaterial).wireframe = true;
      core.add(inner, outer);
      break;
    }
  }

  core.position.y = 1.05;
  group.add(core);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.02, 20),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  halo.rotation.x = -Math.PI * 0.5;
  halo.position.y = 0.08;
  group.add(halo);

  return { group, core, halo };
}


export function buildEnemyModel(type: EnemyType): EnemyMeshBundle {
  return buildDistinctEnemyModel(type);
}
