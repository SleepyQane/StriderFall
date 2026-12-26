import * as THREE from 'three';
import { MapDef } from './types';

function hash2(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep01(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Seamless tileable 2D value noise on [0, 1) with integer period. */
function tileableValueNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep01(x - ix);
  const fy = smoothstep01(y - iy);

  const a = hash2(ix, iy, period, seed);
  const b = hash2(ix + 1, iy, period, seed);
  const c = hash2(ix, iy + 1, period, seed);
  const d = hash2(ix + 1, iy + 1, period, seed);

  const top = a + (b - a) * fx;
  const bot = c + (d - c) * fx;
  return top + (bot - top) * fy;
}

/** Seamless tileable multi-octave FBM noise returning roughly [0, 1]. */
function tileableFbm(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += tileableValueNoise(u, v, period, seed + o * 79) * amp;
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

/** Seamless ridged noise for rock cracks & cliff strata. */
function tileableRidge(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = basePeriod;
  for (let o = 0; o < octaves; o++) {
    const n = tileableValueNoise(u, v, period, seed + o * 131);
    const ridge = 1 - Math.abs(n * 2 - 1);
    sum += ridge * ridge * amp;
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

/** Builds a tileable tangent-space normal map canvas from a float heightfield [0..1]. */
function heightfieldToNormalCanvas(heights: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // 3x3 Sobel derivative for smooth, crisp bumps and cracks
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

function makeSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

export interface GroundPBRMaps {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

/**
 * Generates seamless tileable procedural ground PBR maps from multi-octave noise:
 * - Forest: organic grass patches, clover, tiny pebbles, soft dirt variation
 * - Desert: wind-rippled golden sand ridges, fine sand grain, pebble grit
 * - Graveyard: dark loamy earth clumps, muted dead grass patches, cracked gravel
 *
 * Near-neutral high-key albedo multiplies cleanly with terrain vertex colors.
 * Both albedo and the Sobel tangent-space normal map derive from the exact same heightfield.
 */
export function createGroundPBRMaps(map: MapDef, maxAnisotropy: number): GroundPBRMaps {
  const size = 256;
  const isDesert = map.id === 'volcanic_wasteland';
  const isGraveyard = map.id === 'frozen_abyss' || map.id === 'corrupted_void';
  const seed = isDesert ? 202 : isGraveyard ? 303 : 101;
  const rand = makeSeededRand(seed);

  const heights = new Float32Array(size * size);
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const idx = i * 4;

      // Multi-octave organic base noise (never grid/hex)
      const macro = tileableFbm(u, v, 4, 3, seed);
      const mid = tileableFbm(u, v, 10, 2, seed + 511);
      const grain = tileableValueNoise(u, v, 64, seed + 997);

      let h = 0.5;
      let ar = 230;
      let ag = 230;
      let ab = 226;
      let rough = 0.94;

      if (isDesert) {
        // Seamless wind-rippled sand warped by organic noise + fine sand grain
        const warp = (macro - 0.5) * 0.24 + (mid - 0.5) * 0.08;
        const ripple = Math.sin((v * 14 + warp) * Math.PI * 2) * 0.5 + 0.5;
        const ridge = Math.pow(ripple, 1.35);
        h = ridge * 0.56 + macro * 0.22 + grain * 0.22;

        // Warm sand tonal variation (multiplies with golden vertex colors)
        const shade = 0.8 + h * 0.34;
        ar = clampByte(232 * shade + (grain - 0.5) * 20);
        ag = clampByte(226 * shade + (grain - 0.5) * 18);
        ab = clampByte(212 * shade + (grain - 0.5) * 14);
        // Sand is mostly matte with tiny quartz grain shimmer on sunlit crests
        rough = 0.87 + (1 - ridge) * 0.08 + (grain > 0.86 ? -0.14 : 0);
      } else if (isGraveyard) {
        // Loamy earth clumps, cracked soil seams, sparse dead grass mottling
        const crack = 1 - tileableRidge(u, v, 6, 3, seed + 331);
        const loam = macro * 0.5 + mid * 0.32 + grain * 0.18;
        h = loam * 0.72 + crack * 0.28;

        const shade = 0.76 + loam * 0.38 - (1 - crack) * 0.14;
        const mossTint = macro > 0.58 ? (macro - 0.58) * 1.4 : 0;
        ar = clampByte(216 * shade - mossTint * 14);
        ag = clampByte(218 * shade + mossTint * 12);
        ab = clampByte(212 * shade - mossTint * 20);
        rough = 0.91 + (1 - h) * 0.07;
      } else {
        // Forest meadow: soft organic grass patches + tiny dirt & clover mottling
        const tuft = tileableFbm(u, v, 16, 2, seed + 701);
        h = macro * 0.42 + mid * 0.32 + tuft * 0.16 + grain * 0.1;

        const shade = 0.82 + h * 0.3;
        const warmDirt = Math.max(0, 0.36 - macro) * 1.5;
        ar = clampByte(214 * shade + warmDirt * 24);
        ag = clampByte(228 * shade - warmDirt * 10);
        ab = clampByte(206 * shade - warmDirt * 18);
        rough = 0.88 + (1 - tuft) * 0.09;
      }

      heights[i] = Math.max(0, Math.min(1, h));
      aImg.data[idx] = ar;
      aImg.data[idx + 1] = ag;
      aImg.data[idx + 2] = ab;
      aImg.data[idx + 3] = 255;

      const rb = clampByte(Math.max(0.68, Math.min(0.99, rough)) * 255);
      rImg.data[idx] = rb;
      rImg.data[idx + 1] = rb;
      rImg.data[idx + 2] = rb;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Subtle organic blade/pebble strokes stamped onto albedo AND matching heightfield
  const stampHeightDot = (cx: number, cy: number, r: number, delta: number) => {
    const rInt = Math.ceil(r);
    for (let dy = -rInt; dy <= rInt; dy++) {
      for (let dx = -rInt; dx <= rInt; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 > r * r) continue;
        const w = 1 - Math.sqrt(d2) / Math.max(0.5, r);
        const px = ((Math.round(cx) + dx) % size + size) % size;
        const py = ((Math.round(cy) + dy) % size + size) % size;
        const idx = py * size + px;
        heights[idx] = Math.max(0, Math.min(1, heights[idx] + delta * w));
      }
    }
  };

  if (!isDesert) {
    // Organic grass blade wisps (Forest) or dead grass wisps (Graveyard)
    const count = isGraveyard ? 260 : 480;
    for (let i = 0; i < count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 3 + rand() * 6;
      const tilt = (rand() - 0.5) * 0.9;
      aCtx.strokeStyle = isGraveyard
        ? rand() > 0.45 ? '#c4c7b4' : '#858879'
        : rand() > 0.5 ? '#f5ffea' : '#aec299';
      aCtx.globalAlpha = 0.22 + rand() * 0.14;
      aCtx.lineWidth = 1.1 + rand() * 1.0;
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.lineTo(x + Math.sin(tilt) * len, y - Math.cos(tilt) * len);
      aCtx.stroke();
      stampHeightDot(x, y, 1.4, rand() > 0.5 ? 0.1 : -0.06);
    }
    aCtx.globalAlpha = 1;
  }

  // Scattered small pebbles matched between albedo and normal map
  const pebbleCount = isDesert ? 120 : isGraveyard ? 180 : 90;
  for (let i = 0; i < pebbleCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.0 + rand() * 2.1;
    aCtx.fillStyle = isDesert
      ? rand() > 0.5 ? '#e6cba1' : '#9c7d55'
      : rand() > 0.5 ? '#c5c7bf' : '#7b7f78';
    aCtx.globalAlpha = 0.3;
    aCtx.beginPath();
    aCtx.arc(x, y, r, 0, Math.PI * 2);
    aCtx.fill();
    stampHeightDot(x, y, r, 0.22);
  }
  aCtx.globalAlpha = 1;

  const normalCanvas = heightfieldToNormalCanvas(heights, size, isDesert ? 2.4 : isGraveyard ? 3.2 : 2.5);

  const configure = (canvas: HTMLCanvasElement, srgb: boolean, repeat: number) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = Math.max(1, maxAnisotropy);
    return tex;
  };

  return {
    albedo: configure(albedoCanvas, true, 24),
    normal: configure(normalCanvas, false, 24),
    roughness: configure(roughCanvas, false, 24),
  };
}

export interface RockPBRMaps {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

/**
 * Generates seamless tileable rock/cliff/stone PBR maps with strata, cracks,
 * and surface grit derived from a single noise heightfield.
 * Multiplies cleanly with per-instance rock/mesa/gravestone colors.
 */
export function createRockPBRMaps(
  style: 'forest' | 'desert' | 'graveyard',
  maxAnisotropy: number
): RockPBRMaps {
  const size = 256;
  const seed = style === 'desert' ? 611 : style === 'graveyard' ? 722 : 505;
  const heights = new Float32Array(size * size);

  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const idx = i * 4;

      const macro = tileableFbm(u, v, 4, 3, seed);
      const cracks = tileableRidge(u, v, 5, 3, seed + 173);
      const grit = tileableValueNoise(u, v, 32, seed + 409);

      // Desert mesas get horizontal sedimentary rock strata
      const strata =
        style === 'desert'
          ? Math.sin((v * 10 + (macro - 0.5) * 0.6) * Math.PI * 2) * 0.5 + 0.5
          : macro;

      const crevice = Math.pow(cracks, 2.2); // sharp narrow crack ridges -> recessed grooves
      const h = Math.max(0, Math.min(1, macro * 0.42 + strata * 0.24 + grit * 0.16 + (1 - crevice) * 0.26));

      const shade = 0.72 + h * 0.38 - crevice * 0.26;
      const moss = style === 'forest' && macro > 0.62 ? (macro - 0.62) * 1.15 : 0;
      const lichen = style === 'graveyard' && macro > 0.66 ? (macro - 0.66) * 0.9 : 0;

      const base = style === 'desert' ? 236 : 226;
      aImg.data[idx] = clampByte(base * shade - moss * 34 - lichen * 18);
      aImg.data[idx + 1] = clampByte((base + (style === 'forest' ? 4 : 0)) * shade + moss * 18 + lichen * 8);
      aImg.data[idx + 2] = clampByte((base - (style === 'desert' ? 14 : 2)) * shade - moss * 32 - lichen * 14);
      aImg.data[idx + 3] = 255;

      const rough = 0.88 + crevice * 0.1 + (1 - grit) * 0.04;
      const rb = clampByte(Math.min(0.99, rough) * 255);
      rImg.data[idx] = rb;
      rImg.data[idx + 1] = rb;
      rImg.data[idx + 2] = rb;
      rImg.data[idx + 3] = 255;

      heights[i] = h;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = heightfieldToNormalCanvas(heights, size, style === 'desert' ? 4.0 : 3.8);

  const configure = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.5, 1.5);
    tex.anisotropy = Math.max(1, maxAnisotropy);
    return tex;
  };

  return {
    albedo: configure(aCanvas, true),
    normal: configure(normalCanvas, false),
    roughness: configure(rCanvas, false),
  };
}

export function createGroundTexture(map: MapDef, maxAnisotropy: number): THREE.CanvasTexture {
  return createGroundPBRMaps(map, maxAnisotropy).albedo;
}

/** Smooth soft radial contact shadow decal texture for cheap AO grounding. */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(14, 18, 22, 0.54)');
  grad.addColorStop(0.45, 'rgba(14, 18, 22, 0.28)');
  grad.addColorStop(0.76, 'rgba(14, 18, 22, 0.08)');
  grad.addColorStop(1, 'rgba(14, 18, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Clean, seamless sky gradient backdrop with NO curved bowl or horizon seam.
 * The horizon band matches scene.fog.color identically so the flat distant terrain
 * dissolves naturally into the sky, with a soft sun (Forest/Desert) or pale moon (Graveyard).
 */
export function createSkyDome(map: MapDef): THREE.Mesh {
  const geo = new THREE.SphereGeometry(380, 32, 20);
  const isDesert = map.id === 'volcanic_wasteland';
  const isGraveyard = map.id === 'frozen_abyss' || map.id === 'corrupted_void';

  const horizon = new THREE.Color(map.fogColor);
  const mid = new THREE.Color(
    isDesert ? 0x8cc2ea : isGraveyard ? 0x2c4261 : 0x7cbbe4
  );
  const zenith = new THREE.Color(
    isDesert ? 0x3b86d1 : isGraveyard ? 0x17253b : 0x3b89cc
  );
  const sunDir = new THREE.Vector3(
    isGraveyard ? -0.42 : 0.48,
    isGraveyard ? 0.34 : 0.42,
    -0.76
  ).normalize();
  const sunColor = new THREE.Color(
    isDesert ? 0xfff0c4 : isGraveyard ? 0xe6f0ff : 0xfff6d8
  );

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uHorizon: { value: horizon },
      uMid: { value: mid },
      uZenith: { value: zenith },
      uSunDir: { value: sunDir },
      uSunColor: { value: sunColor },
      uSunSize: { value: isGraveyard ? 0.9965 : 0.995 },
      uGlowStrength: { value: isGraveyard ? 0.2 : 0.32 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uHorizon;
      uniform vec3 uMid;
      uniform vec3 uZenith;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunSize;
      uniform float uGlowStrength;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.34, h));
        col = mix(col, uZenith, smoothstep(0.28, 0.92, h));
        float sunAmt = max(dot(normalize(vWorldDir), uSunDir), 0.0);
        col += uSunColor * pow(sunAmt, 14.0) * uGlowStrength;
        col += uSunColor * smoothstep(uSunSize, uSunSize + 0.0022, sunAmt) * 0.88;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return new THREE.Mesh(geo, mat);
}
