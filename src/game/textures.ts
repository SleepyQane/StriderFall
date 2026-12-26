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

/**
 * Generates high-detail tileable PBR textures (albedo, bump, roughness) crafted for
 * a moody, surreal, shadowy dark-fantasy aesthetic: weathered masonry, wet specular
 * puddles that catch slanted moonlight, deep fissure relief, and fine mineral grain.
 */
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

  aCtx.fillStyle = map.groundBase;
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#cccccc';
  rCtx.fillRect(0, 0, size, size);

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

  // Multi-octave organic soil / damp stone blotches
  for (let i = 0; i < 190; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 56;
    const light = hash2d(x, y, seed) > 0.5;
    drawWrappedCircle(aCtx, x, y, r, light ? map.groundAlt : map.groundBase, 0.28 + rand() * 0.24);
    drawWrappedCircle(bCtx, x, y, r * 0.85, light ? '#a2a2a2' : '#525252', 0.24);
    drawWrappedCircle(rCtx, x, y, r * 0.8, light ? '#b0b0b0' : '#f2f2f2', 0.25);
  }

  // Wet rain-slicked specular puddles (Bloodborne/Elden Ring glints under moonlight!)
  for (let i = 0; i < 16; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 34;
    drawWrappedCircle(aCtx, x, y, r, '#0b0c0f', 0.26);
    drawWrappedCircle(bCtx, x, y, r, '#646464', 0.55);
    drawWrappedCircle(rCtx, x, y, r * 0.92, '#222222', 0.72); // crisp low roughness reflection!
  }

  aCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;
  rCtx.globalAlpha = 1;

  if (map.id === 'forgotten_forest') {
    // Ashen Hollow: dark damp loam, weathered slate flagstones, muted sage lichen & bone pebbles
    const tile = 64;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        if (rand() > 0.52) continue;
        aCtx.fillStyle = rand() > 0.5 ? '#262d2b' : '#1b2120';
        aCtx.globalAlpha = 0.42;
        aCtx.fillRect(x + 3, y + 3, tile - 6, tile - 6);
        aCtx.strokeStyle = '#0d1110';
        aCtx.lineWidth = 2.5;
        aCtx.globalAlpha = 0.58;
        aCtx.strokeRect(x + 2, y + 2, tile - 4, tile - 4);
        bCtx.strokeStyle = '#282828';
        bCtx.lineWidth = 3.5;
        bCtx.globalAlpha = 0.65;
        bCtx.strokeRect(x + 2, y + 2, tile - 4, tile - 4);
        rCtx.fillStyle = rand() > 0.5 ? '#707070' : '#b8b8b8';
        rCtx.globalAlpha = 0.4;
        rCtx.fillRect(x + 3, y + 3, tile - 6, tile - 6);
      }
    }
    // Tarnished moss & ash wisps
    for (let i = 0; i < 160; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 4 + rand() * 14;
      drawWrappedCircle(aCtx, x, y, r, i % 3 === 0 ? '#2f4539' : '#26302a', 0.34);
      drawWrappedCircle(bCtx, x, y, r * 0.85, '#9e9e9e', 0.25);
    }
    // Fine ash grit & bone specks
    for (let i = 0; i < 520; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.9 + rand() * 2.2;
      drawWrappedCircle(aCtx, x, y, r, i % 6 === 0 ? '#8c9991' : '#121514', 0.45);
      drawWrappedCircle(bCtx, x, y, r, i % 2 === 0 ? '#dadada' : '#303030', 0.45);
    }
  } else if (map.id === 'volcanic_wasteland') {
    // Obsidian Caldera: fractured wet basalt columns, deep soot cracks, restrained smoldering embers
    for (let i = 0; i < 42; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      const isHot = i % 4 === 0;
      aCtx.beginPath();
      bCtx.beginPath();
      rCtx.beginPath();
      aCtx.moveTo(cx, cy);
      bCtx.moveTo(cx, cy);
      rCtx.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (rand() - 0.5) * 86;
        cy += (rand() - 0.5) * 86;
        aCtx.lineTo(cx, cy);
        bCtx.lineTo(cx, cy);
        rCtx.lineTo(cx, cy);
      }
      aCtx.globalAlpha = isHot ? 0.55 : 0.65;
      aCtx.strokeStyle = isHot ? '#c8501c' : '#0a0808';
      aCtx.lineWidth = isHot ? 1.8 : 3.6;
      aCtx.stroke();
      if (isHot) {
        aCtx.globalAlpha = 0.22;
        aCtx.strokeStyle = '#fb923c';
        aCtx.lineWidth = 0.9;
        aCtx.stroke();
      }
      bCtx.globalAlpha = 0.78;
      bCtx.strokeStyle = '#181818';
      bCtx.lineWidth = 4.5;
      bCtx.stroke();
      rCtx.globalAlpha = 0.6;
      rCtx.strokeStyle = isHot ? '#555555' : '#303030';
      rCtx.lineWidth = 3;
      rCtx.stroke();
    }
    // Scorched grit & volcanic glass specks
    for (let i = 0; i < 580; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1 + rand() * 3.0;
      drawWrappedCircle(aCtx, x, y, r, i % 6 === 0 ? '#4d3a34' : '#0e0b0a', 0.55);
      drawWrappedCircle(bCtx, x, y, r, i % 3 === 0 ? '#dcdcdc' : '#2e2e2e', 0.58);
      drawWrappedCircle(rCtx, x, y, r, i % 5 === 0 ? '#3a3a3a' : '#e8e8e8', 0.45);
    }
  } else if (map.id === 'frozen_abyss') {
    // Pale Mourning: dark glacial slate, moonlit frost fissures, wind-scoured ash-snow streaks
    for (let i = 0; i < 70; i++) {
      const y = rand() * size;
      const x = rand() * size;
      const len = 45 + rand() * 110;
      aCtx.strokeStyle = i % 2 === 0 ? '#5c7285' : '#141d26';
      aCtx.lineWidth = 2.2;
      aCtx.globalAlpha = 0.34;
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.quadraticCurveTo(x + len * 0.5, y + (rand() - 0.5) * 16, x + len, y);
      aCtx.stroke();
      bCtx.strokeStyle = i % 2 === 0 ? '#cfcfcf' : '#404040';
      bCtx.lineWidth = 2.6;
      bCtx.globalAlpha = 0.38;
      bCtx.stroke();
    }
    // Deep glacial cracks catching crisp specular moonlight
    for (let i = 0; i < 30; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      aCtx.beginPath();
      bCtx.beginPath();
      rCtx.beginPath();
      aCtx.moveTo(cx, cy);
      bCtx.moveTo(cx, cy);
      rCtx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (rand() - 0.5) * 76;
        cy += (rand() - 0.5) * 76;
        aCtx.lineTo(cx, cy);
        bCtx.lineTo(cx, cy);
        rCtx.lineTo(cx, cy);
      }
      aCtx.strokeStyle = '#7ca4c4';
      aCtx.lineWidth = 1.6;
      aCtx.globalAlpha = 0.38;
      aCtx.stroke();
      bCtx.strokeStyle = '#181818';
      bCtx.lineWidth = 3.2;
      bCtx.globalAlpha = 0.72;
      bCtx.stroke();
      rCtx.strokeStyle = '#1e1e1e';
      rCtx.lineWidth = 4.5;
      rCtx.globalAlpha = 0.78;
      rCtx.stroke();
    }
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      drawWrappedCircle(aCtx, x, y, 1.2 + rand() * 2.1, '#a9c2d4', 0.25);
      drawWrappedCircle(rCtx, x, y, 2.0, '#2a2a2a', 0.55);
    }
  } else {
    // The Monolith Rift (Control-inspired brutalist obsidian slabs + restrained gold/silver filigree)
    const tile = 64;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        const shade = rand() > 0.5 ? '#1f182c' : '#14101f';
        aCtx.fillStyle = shade;
        aCtx.globalAlpha = 0.6;
        aCtx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        aCtx.strokeStyle = '#07050c';
        aCtx.lineWidth = 3.2;
        aCtx.globalAlpha = 0.85;
        aCtx.strokeRect(x, y, tile, tile);
        bCtx.strokeStyle = '#181818';
        bCtx.lineWidth = 4.5;
        bCtx.globalAlpha = 0.82;
        bCtx.strokeRect(x, y, tile, tile);
        rCtx.fillStyle = rand() > 0.5 ? '#484848' : '#8c8c8c';
        rCtx.globalAlpha = 0.5;
        rCtx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      }
    }
    // Restrained geometric fracture seals in tarnished silver & faint violet
    for (let i = 0; i < 16; i++) {
      const cx = Math.floor(rand() * 8) * tile + tile * 0.5;
      const cy = Math.floor(rand() * 8) * tile + tile * 0.5;
      const r = 18 + rand() * 28;
      aCtx.strokeStyle = i % 3 === 0 ? '#b39a62' : '#7c62b5';
      aCtx.lineWidth = 1.6;
      aCtx.globalAlpha = 0.34;
      aCtx.beginPath();
      for (let s = 0; s <= 6; s++) {
        const a = (s / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (s === 0) aCtx.moveTo(px, py);
        else aCtx.lineTo(px, py);
      }
      aCtx.stroke();
      bCtx.strokeStyle = '#e0e0e0';
      bCtx.lineWidth = 2.0;
      bCtx.globalAlpha = 0.42;
      bCtx.stroke();
    }
  }

  // Universal micro-noise stone grain so flat surfaces never look plastic or synthetic
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const bright = rand() > 0.5;
    aCtx.fillStyle = bright ? '#ffffff' : '#000000';
    aCtx.globalAlpha = 0.045;
    aCtx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = bright ? '#dcdcdc' : '#242424';
    bCtx.globalAlpha = 0.14;
    bCtx.fillRect(x, y, 2, 2);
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
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(2, 2, 5, 0.82)');
  grad.addColorStop(0.5, 'rgba(2, 2, 5, 0.36)');
  grad.addColorStop(1, 'rgba(2, 2, 5, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

/**
 * Dramatic 4-stop surreal chiaroscuro twilight sky dome for dark-fantasy depth.
 */
export function createSkyDome(map: MapDef): THREE.Mesh {
  const geo = new THREE.SphereGeometry(188, 30, 18);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const abyss = new THREE.Color(0x060508);
  const horizon = new THREE.Color(map.fogColor).multiplyScalar(1.22);
  const mid = new THREE.Color(map.skyColor);
  const zenith = new THREE.Color(0x040308);

  if (map.id === 'forgotten_forest') {
    horizon.setHex(0x283a40);
    mid.setHex(0x131d24);
    zenith.setHex(0x05080b);
  } else if (map.id === 'frozen_abyss') {
    horizon.setHex(0x2b3e52);
    mid.setHex(0x121d2b);
    zenith.setHex(0x050810);
  } else if (map.id === 'volcanic_wasteland') {
    horizon.setHex(0x4a1f16);
    mid.setHex(0x1a0b0c);
    zenith.setHex(0x060305);
  } else {
    horizon.setHex(0x2a1e42);
    mid.setHex(0x120b20);
    zenith.setHex(0x04020a);
  }

  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp((y + 16) / 156, 0, 1);
    if (t < 0.14) {
      tmp.copy(abyss).lerp(horizon, t / 0.14);
    } else if (t < 0.42) {
      tmp.copy(horizon).lerp(mid, (t - 0.14) / 0.28);
    } else {
      tmp.copy(mid).lerp(zenith, Math.pow((t - 0.42) / 0.58, 0.85));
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
