import * as THREE from 'three';
import { MapDef } from './types';

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function makeSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface GroundPBRMaps {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

export function createGroundPBRMaps(map: MapDef, maxAnisotropy: number): GroundPBRMaps {
  const size = 512;
  const seed =
    map.id === 'volcanic_wasteland'
      ? 202
      : map.id === 'frozen_abyss'
      ? 303
      : map.id === 'corrupted_void'
      ? 404
      : 101;
  const rand = makeSeededRand(seed);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base fill
  aCtx.fillStyle = map.groundBase;
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = map.id === 'frozen_abyss' ? '#929292' : '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  // Tileable multi-octave organic blotches
  const drawWrappedCircle = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    fill: string,
    alpha: number
  ) => {
    ctx.fillStyle = fill;
    ctx.globalAlpha = alpha;
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) continue;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  // Organic layered ground variation
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 52;
    const light = hash2d(x, y, seed) > 0.5;
    drawWrappedCircle(aCtx, x, y, r, light ? map.groundAlt : map.groundBase, 0.24 + rand() * 0.22);
    drawWrappedCircle(bCtx, x, y, r * 0.85, light ? '#a4a4a4' : '#5e5e5e', 0.2);
    drawWrappedCircle(rCtx, x, y, r * 0.8, light ? '#c0c0c0' : '#f0f0f0', 0.22);
  }
  aCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;
  rCtx.globalAlpha = 1;

  if (map.id === 'forgotten_forest') {
    // Rich woodland floor: mossy pads, earthy loam patches, pebbles, fallen leaves & tiny clover/wildflowers
    for (let i = 0; i < 140; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 8 + rand() * 24;
      const soil = i % 4 === 0;
      drawWrappedCircle(
        aCtx,
        x,
        y,
        r,
        soil ? '#5d4a35' : i % 3 === 0 ? '#65944d' : '#355c31',
        soil ? 0.28 : 0.34
      );
      drawWrappedCircle(bCtx, x, y, r * 0.9, soil ? '#505050' : '#9c9c9c', 0.24);
      drawWrappedCircle(rCtx, x, y, r, soil ? '#f4f4f4' : '#b2b2b2', 0.28);
    }
    // Fine grass grain strokes
    aCtx.lineWidth = 1.6;
    bCtx.lineWidth = 1.6;
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 4 + rand() * 8;
      const ang = -Math.PI * 0.5 + (rand() - 0.5) * 1.4;
      aCtx.strokeStyle = i % 3 === 0 ? '#85b863' : i % 2 === 0 ? '#2f582c' : '#4f7a3f';
      aCtx.globalAlpha = 0.42;
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      aCtx.stroke();
      bCtx.strokeStyle = '#bcbcbc';
      bCtx.globalAlpha = 0.28;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      bCtx.stroke();
    }
    // Pebbles & fallen amber leaves
    for (let i = 0; i < 120; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.5 + rand() * 3.8;
      const isLeaf = i % 2 === 0;
      drawWrappedCircle(
        aCtx,
        x,
        y,
        r,
        isLeaf ? (i % 4 === 0 ? '#c2792c' : '#94622d') : '#8b9188',
        0.58
      );
      drawWrappedCircle(bCtx, x, y, r, isLeaf ? '#a8a8a8' : '#e0e0e0', 0.48);
    }
    // Tiny wildflowers
    for (let i = 0; i < 55; i++) {
      const x = rand() * size;
      const y = rand() * size;
      drawWrappedCircle(
        aCtx,
        x,
        y,
        2.1,
        i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#f9a8d4' : '#f1f5f9',
        0.65
      );
    }
  } else if (map.id === 'volcanic_wasteland') {
    // Cracked cooled basalt plates with glowing magma seams & scorched ash gravel
    const cell = 64;
    aCtx.strokeStyle = '#1d1210';
    aCtx.lineWidth = 4;
    bCtx.strokeStyle = '#202020';
    bCtx.lineWidth = 5;
    rCtx.strokeStyle = '#606060';
    rCtx.lineWidth = 4;

    for (let i = 0; i < 36; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      const isHot = i % 3 === 0;
      aCtx.beginPath();
      bCtx.beginPath();
      rCtx.beginPath();
      aCtx.moveTo(cx, cy);
      bCtx.moveTo(cx, cy);
      rCtx.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (rand() - 0.5) * cell * 1.4;
        cy += (rand() - 0.5) * cell * 1.4;
        aCtx.lineTo(cx, cy);
        bCtx.lineTo(cx, cy);
        rCtx.lineTo(cx, cy);
      }
      aCtx.globalAlpha = isHot ? 0.65 : 0.48;
      aCtx.strokeStyle = isHot ? '#ff5a1f' : '#1b110f';
      aCtx.lineWidth = isHot ? 2.4 : 3.6;
      aCtx.stroke();
      if (isHot) {
        aCtx.globalAlpha = 0.25;
        aCtx.strokeStyle = '#facc15';
        aCtx.lineWidth = 1.1;
        aCtx.stroke();
      }
      bCtx.globalAlpha = 0.7;
      bCtx.stroke();
      rCtx.globalAlpha = isHot ? 0.7 : 0.35;
      rCtx.stroke();
    }
    // Basalt rubble & ash grit
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.2 + rand() * 3.8;
      drawWrappedCircle(aCtx, x, y, r, i % 5 === 0 ? '#6e4738' : '#261a17', 0.52);
      drawWrappedCircle(bCtx, x, y, r, i % 3 === 0 ? '#d8d8d8' : '#404040', 0.55);
      drawWrappedCircle(rCtx, x, y, r, i % 4 === 0 ? '#707070' : '#f0f0f0', 0.42);
    }
  } else if (map.id === 'frozen_abyss') {
    // Wind-carved sastrugi snowdrifts, glacial ice fractures & frosted specular variation
    aCtx.lineWidth = 2.0;
    bCtx.lineWidth = 2.4;
    for (let i = 0; i < 60; i++) {
      const y = rand() * size;
      const x = rand() * size;
      const len = 40 + rand() * 90;
      aCtx.strokeStyle = i % 2 === 0 ? '#eef9ff' : '#8cb3cc';
      aCtx.globalAlpha = 0.34;
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.quadraticCurveTo(x + len * 0.5, y + (rand() - 0.5) * 14, x + len, y);
      aCtx.stroke();
      bCtx.strokeStyle = i % 2 === 0 ? '#d8d8d8' : '#585858';
      bCtx.globalAlpha = 0.35;
      bCtx.stroke();
    }
    // Crisp dark ice fissure cracks
    for (let i = 0; i < 24; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      aCtx.beginPath();
      bCtx.beginPath();
      rCtx.beginPath();
      aCtx.moveTo(cx, cy);
      bCtx.moveTo(cx, cy);
      rCtx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (rand() - 0.5) * 70;
        cy += (rand() - 0.5) * 70;
        aCtx.lineTo(cx, cy);
        bCtx.lineTo(cx, cy);
        rCtx.lineTo(cx, cy);
      }
      aCtx.strokeStyle = '#3c7da6';
      aCtx.lineWidth = 1.8;
      aCtx.globalAlpha = 0.48;
      aCtx.stroke();
      bCtx.strokeStyle = '#242424';
      bCtx.lineWidth = 2.6;
      bCtx.globalAlpha = 0.65;
      bCtx.stroke();
      rCtx.strokeStyle = '#303030';
      rCtx.lineWidth = 4;
      rCtx.globalAlpha = 0.65;
      rCtx.stroke();
    }
    // Sparkling ice grain
    for (let i = 0; i < 280; i++) {
      const x = rand() * size;
      const y = rand() * size;
      drawWrappedCircle(aCtx, x, y, 1.5 + rand() * 2.2, '#ffffff', 0.36);
      drawWrappedCircle(rCtx, x, y, 2.2, '#3a3a3a', 0.55);
    }
  } else {
    // Corrupted Void: fractured obsidian masonry flagstones + luminous arcane circuit conduits
    const tile = 64;
    aCtx.strokeStyle = '#150d24';
    aCtx.lineWidth = 3;
    bCtx.strokeStyle = '#282828';
    bCtx.lineWidth = 4;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        const shade = rand() > 0.5 ? '#35254d' : '#241838';
        aCtx.fillStyle = shade;
        aCtx.globalAlpha = 0.45;
        aCtx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        aCtx.globalAlpha = 0.72;
        aCtx.strokeRect(x, y, tile, tile);
        bCtx.globalAlpha = 0.65;
        bCtx.strokeRect(x, y, tile, tile);
        rCtx.fillStyle = rand() > 0.5 ? '#6e6e6e' : '#a8a8a8';
        rCtx.globalAlpha = 0.4;
        rCtx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      }
    }
    // Luminous geometric rune conduits
    for (let i = 0; i < 18; i++) {
      const cx = Math.floor(rand() * 8) * tile + tile * 0.5;
      const cy = Math.floor(rand() * 8) * tile + tile * 0.5;
      const r = 20 + rand() * 28;
      aCtx.strokeStyle = i % 2 === 0 ? '#c084fc' : '#22d3ee';
      aCtx.lineWidth = 2.0;
      aCtx.globalAlpha = 0.42;
      aCtx.beginPath();
      for (let s = 0; s <= 6; s++) {
        const a = (s / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (s === 0) aCtx.moveTo(px, py);
        else aCtx.lineTo(px, py);
      }
      aCtx.stroke();
      bCtx.strokeStyle = '#d4d4d4';
      bCtx.lineWidth = 2;
      bCtx.globalAlpha = 0.45;
      bCtx.stroke();
    }
    for (let i = 0; i < 160; i++) {
      const x = rand() * size;
      const y = rand() * size;
      drawWrappedCircle(aCtx, x, y, 1.5 + rand() * 2.5, i % 2 === 0 ? '#e879f9' : '#38bdf8', 0.34);
    }
  }

  aCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;
  rCtx.globalAlpha = 1;

  const configure = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    tex.anisotropy = Math.max(1, maxAnisotropy);
    return tex;
  };

  return {
    albedo: configure(albedoCanvas, true),
    bump: configure(bumpCanvas, false),
    roughness: configure(roughCanvas, false),
  };
}

export function createGroundTexture(map: MapDef, maxAnisotropy: number): THREE.CanvasTexture {
  return createGroundPBRMaps(map, maxAnisotropy).albedo;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(6, 10, 14, 0.66)');
  grad.addColorStop(0.5, 'rgba(6, 10, 14, 0.28)');
  grad.addColorStop(1, 'rgba(6, 10, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyDome(map: MapDef): THREE.Mesh {
  const geo = new THREE.SphereGeometry(185, 28, 16);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const horizon = new THREE.Color(map.fogColor);
  const mid = new THREE.Color(map.skyColor);
  const zenith = new THREE.Color(map.skyColor).multiplyScalar(
    map.id === 'corrupted_void' || map.id === 'volcanic_wasteland' ? 0.38 : 0.68
  );
  if (map.id === 'forgotten_forest') {
    mid.setHex(0x88c0dc);
    zenith.setHex(0x2f6fa3);
  } else if (map.id === 'frozen_abyss') {
    mid.setHex(0xa8cce4);
    zenith.setHex(0x3f709c);
  } else if (map.id === 'volcanic_wasteland') {
    mid.setHex(0x6e2b20);
    zenith.setHex(0x1a090d);
  } else if (map.id === 'corrupted_void') {
    mid.setHex(0x311859);
    zenith.setHex(0x090418);
  }

  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp((y + 8) / 148, 0, 1);
    if (t < 0.35) {
      tmp.copy(horizon).lerp(mid, t / 0.35);
    } else {
      tmp.copy(mid).lerp(zenith, Math.pow((t - 0.35) / 0.65, 0.85));
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  return new THREE.Mesh(geo, mat);
}
