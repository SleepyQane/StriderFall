import * as THREE from 'three';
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

export interface PlayerRig {
  group: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  cloak: THREE.Mesh;
  weaponPivot: THREE.Group;
  flashMaterials: THREE.MeshStandardMaterial[];
  shieldMesh: THREE.Mesh;
}

export function buildPlayerModel(charDef: CharacterDef): PlayerRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const armorMat = makeMat(charDef.bodyHex, 0.45, 0.36);
  const cloakMat = makeMat(charDef.cloakHex, 0.82, 0.04);
  const trimMat = makeMat(charDef.accentHex, 0.28, 0.72, charDef.accentHex, 0.22);
  const skinMat = makeMat(0xefc8a6, 0.82, 0.0);
  const darkMat = makeMat(0x1b2129, 0.62, 0.3);
  const steelMat = makeMat(0xcbd5e1, 0.28, 0.78);
  const woodMat = makeMat(0x6b4423, 0.85, 0.05);
  const glowMat = new THREE.MeshStandardMaterial({
    color: charDef.accentHex,
    emissive: charDef.accentHex,
    emissiveIntensity: 1.45,
    roughness: 0.18,
    metalness: 0.1,
  });

  // Base stance legs (sized per archetype)
  const isHeavy = charDef.id === 'berserker';
  const isTall = charDef.id === 'arcanist' || charDef.id === 'frostwarden';
  const legW = isHeavy ? 0.34 : 0.26;
  const legH = isTall ? 0.6 : 0.56;
  const legGeo = new THREE.BoxGeometry(legW, legH, legW);
  legGeo.translate(0, -legH * 0.5, 0);
  const legOffset = isHeavy ? 0.23 : 0.18;

  const leftLeg = new THREE.Mesh(legGeo, darkMat);
  leftLeg.position.set(-legOffset, legH, 0);
  leftLeg.castShadow = true;
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, darkMat);
  rightLeg.position.set(legOffset, legH, 0);
  rightLeg.castShadow = true;
  body.add(rightLeg);

  // Boot cuffs
  const bootGeo = new THREE.BoxGeometry(legW * 1.12, 0.2, legW * 1.18);
  const lb = new THREE.Mesh(bootGeo, charDef.id === 'wanderer' ? woodMat : trimMat);
  lb.position.set(0, -legH + 0.1, 0.02);
  leftLeg.add(lb);
  const rb = new THREE.Mesh(bootGeo, charDef.id === 'wanderer' ? woodMat : trimMat);
  rb.position.set(0, -legH + 0.1, 0.02);
  rightLeg.add(rb);

  // Cloak / Scarf (animated in engine)
  const cloakW = isHeavy ? 0.96 : charDef.id === 'engineer' ? 0.56 : 0.82;
  const cloakH = charDef.id === 'engineer' ? 0.62 : isTall ? 1.18 : 0.96;
  const cloakGeo = new THREE.BoxGeometry(cloakW, cloakH, 0.12);
  cloakGeo.translate(0, -cloakH * 0.44, 0);
  const cloak = new THREE.Mesh(cloakGeo, cloakMat);
  cloak.position.set(0, 1.24, -0.32);
  cloak.rotation.x = 0.24;
  cloak.castShadow = true;
  body.add(cloak);

  // Held weapon pivot (positioned per hero silhouette)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(isHeavy ? 0.68 : 0.54, 0.96, 0.14);
  body.add(weaponPivot);

  const flashMaterials: THREE.MeshStandardMaterial[] = [armorMat, cloakMat, trimMat];

  // Head baseline
  const headY = isTall ? 1.62 : isHeavy ? 1.56 : 1.54;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.31, 0), skinMat);
  head.position.set(0, headY, 0.02);
  head.castShadow = true;
  body.add(head);

  const addEyes = (yOff: number, zOff: number, spread = 0.11, size = 0.09) => {
    const eyeGeo = new THREE.BoxGeometry(size, 0.06, 0.06);
    const le = new THREE.Mesh(eyeGeo, glowMat);
    le.position.set(-spread, yOff, zOff);
    body.add(le);
    const re = new THREE.Mesh(eyeGeo, glowMat);
    re.position.set(spread, yOff, zOff);
    body.add(re);
  };

  if (charDef.id === 'wanderer') {
    // Ranger tunic + flared moss poncho + leather sash + quiver + Void Scythe
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.34, 0.72, 6), armorMat);
    torso.position.y = 0.92;
    torso.castShadow = true;
    body.add(torso);

    const poncho = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.64, 0.42, 6), cloakMat);
    poncho.position.y = 1.12;
    poncho.castShadow = true;
    body.add(poncho);

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.09, 5, 10), trimMat);
    scarf.rotation.x = Math.PI * 0.5;
    scarf.position.set(0, 1.32, 0.02);
    body.add(scarf);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 0.62), woodMat);
    strap.position.set(0, 0.96, 0.02);
    strap.rotation.z = 0.62;
    body.add(strap);

    // Ranger quiver with glowing fletchings
    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.65, 6), woodMat);
    quiver.position.set(-0.22, 1.24, -0.34);
    quiver.rotation.z = 0.32;
    body.add(quiver);
    for (let i = -1; i <= 1; i++) {
      const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 4), glowMat);
      fletch.position.set(-0.31 + i * 0.06, 1.62, -0.34);
      body.add(fletch);
    }

    // Wide pointed ranger hood with gold clasp
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.62, 6), cloakMat);
    hood.position.set(0, 1.72, -0.06);
    hood.rotation.x = -0.3;
    hood.castShadow = true;
    body.add(hood);
    const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 4, 8), trimMat);
    hoodRim.position.set(0, 1.56, 0.05);
    hoodRim.rotation.x = 0.28;
    body.add(hoodRim);
    addEyes(1.54, 0.29);

    // Held Void Scythe
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.68, 6), darkMat);
    shaft.position.set(0, 0.42, 0.22);
    shaft.rotation.x = Math.PI * 0.18;
    weaponPivot.add(shaft);
    const scytheBlade = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.065, 4, 8, Math.PI * 0.85),
      makeMat(0xa855f7, 0.22, 0.65, 0x7e22ce, 0.65)
    );
    scytheBlade.position.set(0, 1.05, 0.48);
    scytheBlade.rotation.y = Math.PI * 0.5;
    scytheBlade.rotation.z = 0.5;
    weaponPivot.add(scytheBlade);
  } else if (charDef.id === 'berserker') {
    // Broad juggernaut chest + fur mantle + spiked pauldrons + horned war helm + Thunder Hammer
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.36, 0.82, 6), armorMat);
    torso.position.y = 0.96;
    torso.castShadow = true;
    body.add(torso);

    // Fur mantle collar
    const furMat = makeMat(0x8c705f, 0.96, 0.0);
    const fur = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.14, 5, 8), furMat);
    fur.rotation.x = Math.PI * 0.5;
    fur.position.set(0, 1.32, -0.02);
    body.add(fur);

    // Spiked massive pauldrons
    for (let side = -1; side <= 1; side += 2) {
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), armorMat);
      p.position.set(side * 0.62, 1.24, 0);
      p.scale.set(1.1, 0.82, 1.2);
      p.castShadow = true;
      body.add(p);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 5), trimMat);
      spike.position.set(side * 0.72, 1.5, 0);
      spike.rotation.z = -side * 0.65;
      body.add(spike);
      // Heavy gauntlet arm
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.28), trimMat);
      fist.position.set(side * 0.62, 0.84, 0.12);
      body.add(fist);
    }

    // Iron war belt with skull-gold buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.18, 6), darkMat);
    belt.position.y = 0.6;
    body.add(belt);
    const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), trimMat);
    buckle.position.set(0, 0.62, 0.38);
    body.add(buckle);

    // Horned iron helmet
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.42, 6), darkMat);
    helm.position.set(0, 1.66, 0);
    helm.castShadow = true;
    body.add(helm);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.4, 0.56), cloakMat);
    crest.position.set(0, 1.94, -0.05);
    body.add(crest);
    for (let side = -1; side <= 1; side += 2) {
      const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.52, 5), trimMat);
      h1.position.set(side * 0.38, 1.84, 0.08);
      h1.rotation.z = -side * 0.75;
      h1.rotation.x = 0.2;
      body.add(h1);
    }
    addEyes(1.56, 0.31, 0.12, 0.11);

    // Colossal Thunder Hammer
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 6), woodMat);
    shaft.position.set(0, 0.45, 0.25);
    shaft.rotation.x = Math.PI * 0.25;
    weaponPivot.add(shaft);
    const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.74), steelMat);
    headBox.position.set(0, 0.96, 0.62);
    headBox.rotation.x = Math.PI * 0.25;
    weaponPivot.add(headBox);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.28), glowMat);
    core.position.set(0, 0.96, 0.62);
    core.rotation.x = Math.PI * 0.25;
    weaponPivot.add(core);
  } else if (charDef.id === 'arcanist') {
    // Tall celestial robe + floating golden rings + pointed star wizard hat + Arcane Orb staff
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 1.12, 7), armorMat);
    robe.position.y = 0.72;
    robe.castShadow = true;
    body.add(robe);

    const stole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.98, 0.52), cloakMat);
    stole.position.set(0, 0.85, 0.08);
    body.add(stole);

    // Orbiting shoulder collar ring + floating mini rune
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.045, 5, 16), trimMat);
    collarRing.rotation.x = Math.PI * 0.36;
    collarRing.position.set(0, 1.28, -0.05);
    body.add(collarRing);

    const backTome = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.44, 0.1),
      makeMat(0x1d4ed8, 0.4, 0.35, 0x38bdf8, 0.35)
    );
    backTome.position.set(-0.48, 1.48, -0.25);
    backTome.rotation.set(0.2, 0.45, -0.2);
    body.add(backTome);

    // Iconic wide-brimmed pointed wizard hat
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.68, 0.08, 8), cloakMat);
    brim.position.set(0, 1.82, 0);
    brim.castShadow = true;
    body.add(brim);
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.92, 7), cloakMat);
    hatCone.position.set(0, 2.24, -0.08);
    hatCone.rotation.x = -0.24;
    hatCone.castShadow = true;
    body.add(hatCone);
    const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.05, 5, 10), trimMat);
    hatBand.position.set(0, 1.88, -0.02);
    hatBand.rotation.x = Math.PI * 0.5;
    body.add(hatBand);
    const hatGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat);
    hatGem.position.set(0, 1.98, 0.34);
    body.add(hatGem);
    addEyes(1.62, 0.29, 0.11, 0.09);

    // Crystal Orb Staff
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.55, 6), woodMat);
    shaft.position.set(0, 0.42, 0.22);
    shaft.rotation.x = Math.PI * 0.16;
    weaponPivot.add(shaft);
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 5, 10), trimMat);
    cradle.position.set(0, 1.18, 0.44);
    weaponPivot.add(cradle);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 1), glowMat);
    orb.position.set(0, 1.18, 0.44);
    weaponPivot.add(orb);
  } else if (charDef.id === 'engineer') {
    // Stocky armored artificer + twin jet/turbine backpack + brass welding goggles + Turret Blaster
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.62), armorMat);
    torso.position.y = 0.92;
    torso.castShadow = true;
    body.add(torso);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.62, 0.14), cloakMat);
    apron.position.set(0, 0.78, 0.32);
    body.add(apron);

    // Twin turbine backpack
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.34), steelMat);
    pack.position.set(0, 1.04, -0.44);
    pack.castShadow = true;
    body.add(pack);
    for (let side = -1; side <= 1; side += 2) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.74, 8), cloakMat);
      tank.position.set(side * 0.34, 1.08, -0.5);
      body.add(tank);
      const glowCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 8), makeMat(0x22d3ee, 0.1, 0.2, 0x22d3ee, 1.2));
      glowCap.position.set(side * 0.34, 1.48, -0.5);
      body.add(glowCap);
    }
    // Antenna mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 5), steelMat);
    mast.position.set(0.28, 1.72, -0.42);
    body.add(mast);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), glowMat);
    bulb.position.set(0.28, 2.08, -0.42);
    body.add(bulb);

    // Dome engineer helm + glowing twin lens goggles
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), trimMat);
    helm.position.set(0, 1.58, 0.01);
    helm.castShadow = true;
    body.add(helm);
    const goggleBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.2), darkMat);
    goggleBar.position.set(0, 1.56, 0.26);
    body.add(goggleBar);
    for (let side = -1; side <= 1; side += 2) {
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.12, 8),
        makeMat(0x22d3ee, 0.15, 0.2, 0x06b6d4, 1.3)
      );
      lens.rotation.x = Math.PI * 0.5;
      lens.position.set(side * 0.15, 1.56, 0.34);
      body.add(lens);
    }

    // Spirit Turret Wrench-Blaster
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.88), steelMat);
    receiver.position.set(0, 0.25, 0.44);
    weaponPivot.add(receiver);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.28, 8), trimMat);
    muzzle.rotation.x = Math.PI * 0.5;
    muzzle.position.set(0, 0.25, 0.92);
    weaponPivot.add(muzzle);
    const coreCell = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.36), makeMat(0x22d3ee, 0.1, 0.2, 0x22d3ee, 1.3));
    coreCell.position.set(0, 0.38, 0.42);
    weaponPivot.add(coreCell);
  } else if (charDef.id === 'frostwarden') {
    // Regal angular frost knight + ice-shard shoulder fins + crystalline crown + Frost Scepter
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.32, 0.8, 6), armorMat);
    torso.position.y = 0.96;
    torso.castShadow = true;
    body.add(torso);

    const iceCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), glowMat);
    iceCore.position.set(0, 1.05, 0.36);
    body.add(iceCore);

    // Sweeping glacier shoulder fins
    for (let side = -1; side <= 1; side += 2) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.92, 4), cloakMat);
      fin.position.set(side * 0.56, 1.38, -0.06);
      fin.rotation.z = -side * 0.72;
      fin.castShadow = true;
      body.add(fin);
      const subFin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 4), glowMat);
      subFin.position.set(side * 0.48, 1.54, -0.14);
      subFin.rotation.z = -side * 0.35;
      body.add(subFin);
    }

    // Tall crystalline crown helm
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.36, 6), armorMat);
    helm.position.set(0, 1.68, 0);
    body.add(helm);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.085, i === 0 ? 0.62 : 0.44, 4),
        i % 2 === 0 ? glowMat : cloakMat
      );
      spike.position.set(Math.sin(a) * 0.28, 1.98, Math.cos(a) * 0.28);
      spike.rotation.x = Math.cos(a) * 0.24;
      spike.rotation.z = -Math.sin(a) * 0.24;
      body.add(spike);
    }
    addEyes(1.62, 0.3, 0.11, 0.09);

    // Glacial Scepter
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.6, 6), steelMat);
    shaft.position.set(0, 0.42, 0.24);
    shaft.rotation.x = Math.PI * 0.2;
    weaponPivot.add(shaft);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowMat);
    crystal.scale.set(0.72, 1.55, 0.72);
    crystal.position.set(0, 1.15, 0.5);
    crystal.rotation.x = Math.PI * 0.2;
    weaponPivot.add(crystal);
  } else {
    // Pyromancer: obsidian mantle + high upturned flame collar + solar halo + Blazing Fire Wand
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.52, 1.02, 6), armorMat);
    robe.position.y = 0.76;
    robe.castShadow = true;
    body.add(robe);

    const flameSash = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 0.48), cloakMat);
    flameSash.position.set(0, 0.84, 0.12);
    body.add(flameSash);

    // Dramatic high upturned flame collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.36, 0.48, 6, 1, true, Math.PI * 0.5, Math.PI), cloakMat);
    collar.position.set(0, 1.46, -0.08);
    collar.material.side = THREE.DoubleSide;
    body.add(collar);

    // Floating solar ember halo behind the head
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 5, 12), trimMat);
    halo.position.set(0, 1.72, -0.28);
    body.add(halo);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const flameTip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 4), i % 2 === 0 ? glowMat : cloakMat);
      flameTip.position.set(Math.cos(a) * 0.68, 1.72 + Math.sin(a) * 0.68, -0.28);
      flameTip.rotation.z = a - Math.PI * 0.5;
      body.add(flameTip);
    }

    // Obsidian ember crown
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.28, 6), darkMat);
    crown.position.set(0, 1.78, 0.02);
    body.add(crown);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat);
    jewel.position.set(0, 1.98, 0.06);
    body.add(jewel);
    addEyes(1.54, 0.29, 0.11, 0.1);

    // Blazing Fire Wand
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.45, 6), darkMat);
    shaft.position.set(0, 0.4, 0.24);
    shaft.rotation.x = Math.PI * 0.2;
    weaponPivot.add(shaft);
    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 4, 6), trimMat);
    cage.position.set(0, 1.05, 0.48);
    weaponPivot.add(cage);
    const ember = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), makeMat(0xff6b2c, 0.1, 0.1, 0xfbbf24, 1.4));
    ember.position.set(0, 1.08, 0.48);
    weaponPivot.add(ember);
  }

  // Shield bubble (hidden unless shield > 0)
  const shieldMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.22, 1),
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.2,
      wireframe: true,
    })
  );
  shieldMesh.position.y = 0.95;
  shieldMesh.visible = false;
  group.add(shieldMesh);

  return {
    group,
    body,
    leftLeg,
    rightLeg,
    cloak,
    weaponPivot,
    flashMaterials,
    shieldMesh,
  };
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
export function buildEnemyModel(type: EnemyType): EnemyMeshBundle {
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
  const def = BOSSES[bossId];
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const mainMat = makeMat(def.colorHex, bossId === 'cinder_colossus' ? 0.58 : 0.74, bossId === 'glacial_leviathan' ? 0.35 : 0.25);
  const accentMat = makeMat(def.accentHex, 0.18, 0.42, def.accentHex, 1.05);
  const darkMat = makeMat(0x18171c, 0.55, 0.55);
  const steelMat = makeMat(0x475569, 0.35, 0.82);
  const boneMat = makeMat(0xcfc2ab, 0.85, 0.04);

  const spinParts: NonNullable<EnemyMeshBundle['spinParts']> = [];
  const flapParts: NonNullable<EnemyMeshBundle['flapParts']> = [];
  const bobParts: NonNullable<EnemyMeshBundle['bobParts']> = [];

  if (bossId === 'elder_bramble') {
    // Rootbound Wyrm-Warden: massive hollow bark ribcage + stag-horn crown + floating lanterns + vine claws
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addSpiderLeg(body, Math.cos(a) * 1.1, 0.95, Math.sin(a) * 1.1, 1, -a, 0.9, 1.2, 0.36, mainMat, darkMat);
    }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.9, 3.2, 7), mainMat);
    trunk.position.y = 2.15;
    trunk.castShadow = true;
    body.add(trunk);

    // Ribcage bark framing the blazing emerald/gold Forge-Heart
    const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.88, 0), accentMat);
    heart.position.set(0, 2.55, 1.15);
    body.add(heart);
    spinParts.push({ obj: heart, axis: 'y', speed: 2.0 });
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(1.35 - r * 0.12, 0.16, 5, 10, Math.PI * 1.1), boneMat);
      rib.position.set(0, 1.9 + r * 0.55, 0.5);
      rib.rotation.z = -0.05;
      body.add(rib);
    }

    // Lush mossy layered crown canopy
    const canopyMat = makeMat(0x225c32, 0.88, 0.02);
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(2.05, 0), canopyMat);
    canopy.position.set(0, 4.35, -0.15);
    canopy.scale.set(1.32, 0.78, 1.12);
    canopy.castShadow = true;
    body.add(canopy);

    // Towering asymmetrical deadwood stag antlers draped in glowing spore lanterns
    for (let side = -1; side <= 1; side += 2) {
      const antler = new THREE.Mesh(new THREE.ConeGeometry(0.38, 2.85, 5), darkMat);
      antler.position.set(side * 1.75, 5.15, -0.05);
      antler.rotation.z = -side * 0.52;
      antler.castShadow = true;
      body.add(antler);
      const branch = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.65, 4), boneMat);
      branch.position.set(side * 2.5, 5.75, 0.15);
      branch.rotation.z = -side * 0.95;
      body.add(branch);
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), accentMat);
      lantern.position.set(side * 2.45, 4.65, 0.25);
      body.add(lantern);
      bobParts.push({ obj: lantern, baseY: 4.65, amp: 0.25, speed: 2.8, phase: side });

      // Heavy gnarled vine-claw arms
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.95, 0.95), mainMat);
      arm.position.set(side * 2.35, 2.15, 0.55);
      arm.rotation.z = -side * 0.28;
      arm.rotation.x = -0.25;
      arm.castShadow = true;
      body.add(arm);
      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), darkMat);
      fist.position.set(side * 2.75, 0.95, 1.05);
      fist.castShadow = true;
      body.add(fist);
    }
    const skull = new THREE.Mesh(new THREE.ConeGeometry(0.88, 1.65, 5), boneMat);
    skull.rotation.x = Math.PI * 0.55;
    skull.position.set(0, 3.85, 1.45);
    body.add(skull);
    for (let side = -1; side <= 1; side += 2) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.14), accentMat);
      eye.position.set(side * 0.36, 4.0, 1.9);
      body.add(eye);
    }
  } else if (bossId === 'cinder_colossus') {
    // Furnace-Titan Dreadnought: industrial volcanic siege-engine + orbiting armor plates + smokestacks
    for (let side = -1; side <= 1; side += 2) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 2.2), darkMat);
      tread.position.set(side * 1.35, 0.42, 0);
      tread.castShadow = true;
      body.add(tread);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 1.55, 6), steelMat);
      shin.position.set(side * 1.3, 1.35, 0);
      shin.castShadow = true;
      body.add(shin);
    }
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.15, 2.65, 8), mainMat);
    boiler.position.y = 3.05;
    boiler.castShadow = true;
    body.add(boiler);
    // Lava grate core
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.02, 0), accentMat);
    core.position.set(0, 3.05, 1.65);
    body.add(core);
    spinParts.push({ obj: core, axis: 'z', speed: 2.6 });
    const grate = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.14, 5, 8), steelMat);
    grate.position.set(0, 3.05, 1.55);
    body.add(grate);
    // Twin towering shoulder furnaces + piston arms
    for (let side = -1; side <= 1; side += 2) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 1.75), darkMat);
      pauldron.position.set(side * 2.55, 3.95, 0);
      pauldron.rotation.z = -side * 0.2;
      pauldron.castShadow = true;
      body.add(pauldron);
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 1.95, 6), steelMat);
      stack.position.set(side * 2.45, 5.4, -0.3);
      stack.rotation.z = -side * 0.12;
      body.add(stack);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.35, 5), accentMat);
      flame.position.set(side * 2.55, 6.75, -0.3);
      body.add(flame);
      bobParts.push({ obj: flame, baseY: 6.75, amp: 0.22, speed: 7.0, phase: side });
      // Massive siege hammer arm / magma claw
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.7, 1.05), steelMat);
      arm.position.set(side * 2.78, 2.25, 0.55);
      arm.rotation.z = -side * 0.18;
      arm.castShadow = true;
      body.add(arm);
      const fist = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 1.65), darkMat);
      fist.position.set(side * 2.95, 1.05, 1.15);
      fist.castShadow = true;
      body.add(fist);
    }
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.15, 1.2, 6), darkMat);
    helm.position.set(0, 4.88, 0.28);
    body.add(helm);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.2), accentMat);
    slit.position.set(0, 4.88, 1.15);
    body.add(slit);
    // Orbiting cinder armor plates
    const orbitRing = new THREE.Group();
    orbitRing.position.y = 3.1;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.25), darkMat);
      plate.position.set(Math.cos(a) * 3.15, 0, Math.sin(a) * 3.15);
      plate.rotation.y = -a;
      orbitRing.add(plate);
    }
    body.add(orbitRing);
    spinParts.push({ obj: orbitRing, axis: 'y', speed: 1.0 });
  } else if (bossId === 'glacial_leviathan') {
    // Cryo-Seraph Leviathan: beetle-serpent carapace + sweeping elytra wings + Abyssal Eye mandibles
    const vortex = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.28, 6, 16), accentMat);
    vortex.rotation.x = Math.PI * 0.5;
    vortex.position.y = 0.5;
    body.add(vortex);
    spinParts.push({ obj: vortex, axis: 'z', speed: 2.2 });

    // Sinuous rising armored carapace segments
    for (let s = 0; s < 5; s++) {
      const seg = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.6 - s * 0.14, 0),
        s % 2 === 0 ? mainMat : steelMat
      );
      seg.position.set(0, 1.1 + s * 0.85, -s * 0.35 + (s === 4 ? 0.65 : 0));
      seg.scale.set(1.15, 0.72, 1.05);
      seg.castShadow = true;
      body.add(seg);
    }
    // Sweeping crystalline elytra wing-cases (animated flapping!)
    for (let side = -1; side <= 1; side += 2) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(side * 1.1, 3.6, -0.45);
      const wingMain = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.2, 4), mainMat);
      wingMain.position.set(side * 1.85, 0.65, -0.35);
      wingMain.rotation.z = -side * 1.18;
      wingMain.rotation.x = 0.28;
      wingMain.scale.set(0.32, 1, 1.05);
      wingMain.castShadow = true;
      wingPivot.add(wingMain);
      const edge = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.2, 4), accentMat);
      edge.position.set(side * 2.15, 1.3, -0.1);
      edge.rotation.z = -side * 0.95;
      edge.scale.set(0.26, 1, 0.8);
      wingPivot.add(edge);
      body.add(wingPivot);
      flapParts.push({ obj: wingPivot, axis: 'z', base: 0, amp: 0.2, speed: 3.1, phase: side > 0 ? 0 : Math.PI });
      // Interlocking frost-iron mandibles framing the central Abyssal Eye
      const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.36, 2.2, 4), boneMat);
      jaw.position.set(side * 1.15, 3.75, 1.85);
      jaw.rotation.x = Math.PI * 0.45;
      jaw.rotation.z = side * 0.42;
      body.add(jaw);
    }
    // Suspended Abyssal Eye core + double halo rings
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), accentMat);
    eye.position.set(0, 3.95, 1.45);
    body.add(eye);
    spinParts.push({ obj: eye, axis: 'y', speed: 2.6 });
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.14, 6, 12), accentMat);
    ringA.position.y = 3.75;
    ringA.rotation.x = Math.PI * 0.35;
    body.add(ringA);
    spinParts.push({ obj: ringA, axis: 'y', speed: -1.6 });
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.1, 5, 12), steelMat);
    ringB.position.y = 3.75;
    ringB.rotation.x = -Math.PI * 0.35;
    body.add(ringB);
    spinParts.push({ obj: ringB, axis: 'z', speed: 1.1 });
  } else {
    // Void Overlord: Panopticon Arch-Entity (Mechanical-Eldritch Sovereign)
    const robes = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5.2, 6), mainMat);
    robes.position.y = 2.65;
    robes.castShadow = true;
    body.add(robes);
    // Concentric rotating astrolabe rings framing the suspended Panopticon Eye
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(1.12, 0), accentMat);
    eye.position.set(0, 3.85, 0.95);
    body.add(eye);
    spinParts.push({ obj: eye, axis: 'y', speed: 2.4 });
    const goldMat = makeMat(0xfbbf24, 0.25, 0.85, 0xd97706, 0.4);
    const astroA = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.16, 6, 18), goldMat);
    astroA.position.y = 3.95;
    astroA.rotation.x = Math.PI * 0.28;
    body.add(astroA);
    spinParts.push({ obj: astroA, axis: 'y', speed: 1.4 });
    const astroB = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.11, 5, 16), accentMat);
    astroB.position.y = 3.95;
    astroB.rotation.z = Math.PI * 0.32;
    body.add(astroB);
    spinParts.push({ obj: astroB, axis: 'x', speed: -1.15 });
    // 6 orbiting obsidian cathedral monoliths + glowing shard crowns
    const monoGroup = new THREE.Group();
    monoGroup.position.y = 3.2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const mono = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.75, 0.55), darkMat);
      mono.position.set(Math.cos(a) * 2.85, 0, Math.sin(a) * 2.85);
      mono.rotation.z = -Math.cos(a) * 0.22;
      mono.rotation.x = Math.sin(a) * 0.22;
      monoGroup.add(mono);
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), accentMat);
      tip.position.set(Math.cos(a) * 2.95, 1.75, Math.sin(a) * 2.95);
      monoGroup.add(tip);
    }
    body.add(monoGroup);
    spinParts.push({ obj: monoGroup, axis: 'y', speed: 0.7 });
    // Sweeping jagged void wings
    for (let side = -1; side <= 1; side += 2) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(side * 1.4, 3.7, -0.7);
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.9, 3), darkMat);
      wing.position.set(side * 1.75, 0.85, -0.4);
      wing.rotation.z = -side * 1.05;
      wing.scale.set(0.28, 1, 1.0);
      wingPivot.add(wing);
      body.add(wingPivot);
      flapParts.push({ obj: wingPivot, axis: 'z', base: 0, amp: 0.22, speed: 2.5, phase: side > 0 ? 0 : Math.PI });
    }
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
    const trunkMat = makeMat(variant % 2 === 0 ? 0x5c3d28 : 0x6b4c35, 0.92, 0.02);
    if (variant % 3 === 0) {
      // Tall layered pine tree
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.54, 3.2, 6), trunkMat);
      trunk.position.y = 1.6;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      g.add(trunk);
      const greens = [0x265c32, 0x347840, 0x45944c, 0x5db055];
      for (let i = 0; i < 4; i++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(2.2 - i * 0.44, 2.35 - i * 0.24, 7),
          makeMat(greens[i], 0.86, 0.02)
        );
        cone.position.y = 2.6 + i * 1.25;
        cone.rotation.y = i * 0.7;
        cone.castShadow = true;
        g.add(cone);
      }
    } else if (variant % 3 === 1) {
      // Broad leafy oak tree
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.68, 2.8, 6), trunkMat);
      trunk.position.y = 1.4;
      trunk.castShadow = true;
      g.add(trunk);
      const leafColors = [0x3d8a3f, 0x53a646, 0x6ec24f];
      const puffs: Array<[number, number, number, number]> = [
        [0, 3.6, 0, 1.75],
        [-1.05, 3.15, 0.45, 1.15],
        [1.05, 3.25, -0.35, 1.2],
        [0.2, 4.55, 0.2, 1.1],
      ];
      puffs.forEach(([x, y, z, r], i) => {
        const leaf = new THREE.Mesh(
          new THREE.DodecahedronGeometry(r, 0),
          makeMat(leafColors[i % leafColors.length], 0.88, 0.02)
        );
        leaf.position.set(x, y, z);
        leaf.scale.set(1.12, 0.86, 1.08);
        leaf.castShadow = true;
        g.add(leaf);
      });
    } else {
      // Birch/autumn golden accent tree
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.42, 3.6, 6),
        makeMat(0xd6d3c9, 0.9, 0.02)
      );
      trunk.position.y = 1.8;
      trunk.castShadow = true;
      g.add(trunk);
      const crownColors = [0xd97706, 0xf59e0b, 0x84cc16];
      for (let i = 0; i < 3; i++) {
        const puff = new THREE.Mesh(
          new THREE.IcosahedronGeometry(1.35 - i * 0.22, 0),
          makeMat(crownColors[(i + variant) % 3], 0.86, 0.02)
        );
        puff.position.set((i - 1) * 0.65, 3.65 + (i === 1 ? 0.85 : 0), (i % 2) * 0.3);
        puff.castShadow = true;
        g.add(puff);
      }
    }
    // Base root tuft / moss mound
    const moss = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.25, 0.24, 6),
      makeMat(0x4b7f3e, 0.95, 0.0)
    );
    moss.position.y = 0.12;
    g.add(moss);
  } else if (mapId === 'volcanic_wasteland') {
    const h = 3.4 + (variant % 3) * 1.1;
    const rock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.75, h, 5),
      makeMat(0x2a1f1d, 0.92, 0.1)
    );
    rock.position.y = h * 0.5;
    rock.castShadow = true;
    g.add(rock);
    const sub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.95, h * 0.62, 5),
      makeMat(0x3b2824, 0.9, 0.08)
    );
    sub.position.set(1.0, h * 0.3, 0.5);
    sub.rotation.z = -0.26;
    sub.castShadow = true;
    g.add(sub);
    if (variant % 2 === 0) {
      // Glowing magma crystal vein on top
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.72, 0),
        makeMat(0xff5a1f, 0.22, 0.2, 0xff5a1f, 1.25)
      );
      crystal.position.set(0.15, h * 0.92, 0.1);
      crystal.scale.set(0.85, 1.35, 0.85);
      g.add(crystal);
    } else {
      // Charred volcanic branch tree
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 2.2, 5), makeMat(0x1f1715, 0.95, 0.05));
      branch.position.set(-0.6, h * 0.78, 0.25);
      branch.rotation.z = 0.78;
      g.add(branch);
      const ember = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), makeMat(0xfb923c, 0.15, 0.1, 0xf97316, 1.6));
      ember.position.set(-1.35, h * 0.92, 0.25);
      g.add(ember);
    }
  } else if (mapId === 'frozen_abyss') {
    if (variant % 2 === 0) {
      // Snow-dusted frost pine
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, 2.8, 6), makeMat(0x4b5563, 0.9, 0.04));
      trunk.position.y = 1.4;
      trunk.castShadow = true;
      g.add(trunk);
      for (let i = 0; i < 3; i++) {
        const pine = new THREE.Mesh(
          new THREE.ConeGeometry(2.0 - i * 0.45, 2.2 - i * 0.22, 6),
          makeMat(0x2e6485, 0.72, 0.08)
        );
        pine.position.y = 2.6 + i * 1.3;
        pine.castShadow = true;
        g.add(pine);
        const snow = new THREE.Mesh(
          new THREE.ConeGeometry(1.45 - i * 0.34, 0.95 - i * 0.1, 6),
          makeMat(0xe8f4fc, 0.6, 0.04)
        );
        snow.position.y = 3.25 + i * 1.3;
        g.add(snow);
      }
    } else {
      // Towering crystalline glacier spire
      const h = 3.8 + (variant % 3) * 1.2;
      const shard = new THREE.Mesh(
        new THREE.ConeGeometry(1.22, h, 5),
        makeMat(0x69b8e3, 0.18, 0.22, 0x38bdf8, 0.32)
      );
      shard.position.y = h * 0.5;
      shard.castShadow = true;
      g.add(shard);
      const sub = new THREE.Mesh(
        new THREE.ConeGeometry(0.72, h * 0.6, 5),
        makeMat(0xd6effc, 0.16, 0.15, 0x7dd3fc, 0.24)
      );
      sub.position.set(0.85, h * 0.28, 0.35);
      sub.rotation.z = -0.25;
      g.add(sub);
    }
  } else {
    // Corrupted Void twisted crystal obelisk / spire
    const h = 4.2 + (variant % 3) * 1.2;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.78, 1.48, h * 0.45, 5),
      makeMat(0x211438, 0.82, 0.25)
    );
    base.position.y = h * 0.225;
    base.castShadow = true;
    g.add(base);
    const spire = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      makeMat(variant % 2 === 0 ? 0xc084fc : 0x38bdf8, 0.18, 0.45, variant % 2 === 0 ? 0xa855f7 : 0x0ea5e9, 0.95)
    );
    spire.position.y = h * 0.72;
    spire.scale.set(0.85, 1.85, 0.85);
    g.add(spire);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.08, 5, 12),
      makeMat(0xe879f9, 0.15, 0.3, 0xe879f9, 1.2)
    );
    ring.position.y = h * 0.56;
    ring.rotation.x = Math.PI * 0.42;
    g.add(ring);
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildRockCluster(mapId: MapId, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mainCol =
    mapId === 'forgotten_forest'
      ? 0x6c756c
      : mapId === 'volcanic_wasteland'
      ? 0x362724
      : mapId === 'corrupted_void'
      ? 0x2c1c45
      : 0x8eb8d0;
  const accentCol =
    mapId === 'forgotten_forest'
      ? 0x4b8744
      : mapId === 'volcanic_wasteland'
      ? 0xf97316
      : mapId === 'corrupted_void'
      ? 0xc084fc
      : 0xe8f4fc;
  const matMain = makeMat(mainCol, 0.9, 0.06);
  const matAcc = makeMat(accentCol, mapId === 'forgotten_forest' || mapId === 'frozen_abyss' ? 0.75 : 0.2, 0.15, mapId === 'volcanic_wasteland' || mapId === 'corrupted_void' ? accentCol : 0x000000, mapId === 'volcanic_wasteland' || mapId === 'corrupted_void' ? 0.85 : 0);

  const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), matMain);
  b1.position.set(0, 0.62, 0);
  b1.scale.set(1.25, 0.78, 1.05);
  b1.castShadow = true;
  b1.receiveShadow = true;
  g.add(b1);

  const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), matMain);
  b2.position.set(0.95, 0.42, 0.45);
  b2.scale.set(1.05, 0.75, 0.9);
  b2.castShadow = true;
  g.add(b2);

  const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), matAcc);
  cap.position.set(mapId === 'volcanic_wasteland' || mapId === 'corrupted_void' ? -0.35 : 0, 1.08, 0.1);
  cap.scale.set(mapId === 'volcanic_wasteland' || mapId === 'corrupted_void' ? 0.55 : 1.1, mapId === 'volcanic_wasteland' || mapId === 'corrupted_void' ? 1.15 : 0.32, mapId === 'volcanic_wasteland' || mapId === 'corrupted_void' ? 0.55 : 0.95);
  g.add(cap);

  g.scale.setScalar(scale);
  return g;
}

export function buildBiomeDetail(mapId: MapId, variant = 0): THREE.Group {
  const g = new THREE.Group();
  if (mapId === 'forgotten_forest') {
    if (variant % 2 === 0) {
      // Cluster of glowing red/gold forest mushrooms
      const stemMat = makeMat(0xf5ead2, 0.88, 0);
      const capCol = variant % 4 === 0 ? 0xef4444 : 0xf59e0b;
      const capMat = makeMat(capCol, 0.55, 0.05, capCol, 0.25);
      const positions: Array<[number, number, number]> = [
        [0, 0, 1],
        [0.55, 0.25, 0.72],
        [-0.45, 0.32, 0.58],
      ];
      positions.forEach(([x, z, s]) => {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.14 * s, 0.52 * s, 5), stemMat);
        stem.position.set(x, 0.26 * s, z);
        g.add(stem);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38 * s, 0.32 * s, 6), capMat);
        cap.position.set(x, 0.58 * s, z);
        g.add(cap);
      });
    } else {
      // Berry bush cluster
      const bushMat = makeMat(0x2f7d3a, 0.88, 0);
      for (let i = 0; i < 3; i++) {
        const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 - i * 0.08, 0), bushMat);
        b.position.set((i - 1) * 0.45, 0.4, (i % 2) * 0.25);
        b.castShadow = true;
        g.add(b);
      }
      const berryMat = makeMat(0xf43f5e, 0.3, 0.1, 0xf43f5e, 0.35);
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 5, 5), berryMat);
        b.position.set((i - 1.5) * 0.35, 0.58, 0.42);
        g.add(b);
      }
    }
  } else if (mapId === 'volcanic_wasteland') {
    const cMat = makeMat(0xff6a26, 0.2, 0.2, 0xf97316, 1.35);
    for (let i = 0; i < 3; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95 + i * 0.25, 5), cMat);
      spike.position.set((i - 1) * 0.38, 0.45, (i % 2) * 0.2);
      spike.rotation.z = (i - 1) * 0.3;
      g.add(spike);
    }
  } else if (mapId === 'frozen_abyss') {
    const iceMat = makeMat(0x7dd3fc, 0.18, 0.2, 0x38bdf8, 0.45);
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.32 + i * 0.08, 0), iceMat);
      s.scale.set(0.7, 1.6, 0.7);
      s.position.set((i - 1) * 0.38, 0.42, (i % 2) * 0.2);
      s.rotation.z = (i - 1) * 0.28;
      g.add(s);
    }
  } else {
    const vMat = makeMat(variant % 2 === 0 ? 0xc084fc : 0x22d3ee, 0.18, 0.35, variant % 2 === 0 ? 0xa855f7 : 0x06b6d4, 1.25);
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), vMat);
    shard.scale.set(0.65, 1.85, 0.65);
    shard.position.y = 0.75;
    g.add(shard);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.05, 4, 10), vMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.1;
    g.add(ring);
  }
  return g;
}

export function buildRuinPillar(mapId: MapId): THREE.Group {
  const g = new THREE.Group();
  const stoneColor =
    mapId === 'forgotten_forest'
      ? 0x8b9288
      : mapId === 'volcanic_wasteland'
      ? 0x3f3432
      : mapId === 'corrupted_void'
      ? 0x31234a
      : 0x8da6b8;
  const runeColor =
    mapId === 'forgotten_forest'
      ? 0x5eead4
      : mapId === 'volcanic_wasteland'
      ? 0xf97316
      : mapId === 'corrupted_void'
      ? 0xe879f9
      : 0x7dd3fc;

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.6, 2.1),
    makeMat(stoneColor, 0.88, 0.05)
  );
  base.position.y = 0.3;
  base.receiveShadow = true;
  g.add(base);

  const shaft = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 3.6, 1.25),
    makeMat(stoneColor, 0.85, 0.06)
  );
  shaft.position.y = 2.1;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 0.45, 1.65),
    makeMat(stoneColor, 0.82, 0.08)
  );
  cap.position.y = 4.05;
  g.add(cap);

  const rune = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    makeMat(runeColor, 0.22, 0.2, runeColor, 1.15)
  );
  rune.position.y = 4.85;
  g.add(rune);
  return g;
}

export function buildBiomeArch(mapId: MapId): THREE.Group {
  const g = new THREE.Group();
  const stoneColor =
    mapId === 'forgotten_forest'
      ? 0x6f7c6c
      : mapId === 'volcanic_wasteland'
      ? 0x2d211e
      : mapId === 'corrupted_void'
      ? 0x281940
      : 0x80aec9;
  const glowColor =
    mapId === 'forgotten_forest'
      ? 0x4ade80
      : mapId === 'volcanic_wasteland'
      ? 0xff5a1f
      : mapId === 'corrupted_void'
      ? 0xc084fc
      : 0x67e8f9;
  const stone = makeMat(stoneColor, 0.88, 0.08);
  const glowM = makeMat(glowColor, 0.2, 0.2, glowColor, 1.1);

  for (let side = -1; side <= 1; side += 2) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.6, 8.2, 1.6), stone);
    col.position.set(side * 3.8, 4.1, 0);
    col.castShadow = true;
    g.add(col);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.5, 2.0), stone);
  beam.position.set(0, 8.4, 0);
  beam.castShadow = true;
  g.add(beam);
  const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glowM);
  keystone.position.set(0, 9.8, 0);
  g.add(keystone);
  return g;
}

export function buildChestModel(): { group: THREE.Group; lid: THREE.Group; beam: THREE.Mesh } {
  const group = new THREE.Group();
  const wood = makeMat(0x7c4a21, 0.72, 0.08);
  const gold = makeMat(0xfbbf24, 0.28, 0.85, 0xf59e0b, 0.35);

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

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.68, 0),
    makeMat(colorHex, 0.18, 0.2, colorHex, 1.35)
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
    | 'duplicator_prism',
  colorHex: number
): { group: THREE.Group; core: THREE.Object3D; halo: THREE.Mesh } {
  const group = new THREE.Group();
  const core = new THREE.Group();
  const emissiveMat = makeMat(colorHex, 0.16, 0.4, colorHex, 1.45);
  const goldMat = makeMat(0xfde68a, 0.2, 0.85, 0xfbbf24, 0.45);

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

