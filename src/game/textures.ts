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

function quantize(v: number, steps: number): number {
  return Math.round(v * steps) / steps;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function heightfieldToNormalCanvas(heights: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const sample = (x: number, y: number) => heights[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const invLen = 1 / Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Configures a crisp nearest-neighbor retro pixel texture (no blurry mipmaps). */
function configurePixelTexture(canvas: HTMLCanvasElement, srgb: boolean, repeat: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

export interface GroundPBRMaps {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

/**
 * Generates crisp 48x48 nearest-neighbor pixel-art terrain textures inspired by
 * classic low-poly retro survival games (patchy grass pixels, blocky sand ripples,
 * loamy moss soil + pebbles) with quantized palette ramps.
 */
export function createGroundPBRMaps(map: MapDef, _maxAnisotropy: number): GroundPBRMaps {
  const size = 256;
  const isDesert = map.id === 'volcanic_wasteland';
  const isGraveyard = map.id === 'frozen_abyss' || map.id === 'corrupted_void';
  const seed = isDesert ? 202 : isGraveyard ? 303 : 101;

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

      const macro = tileableFbm(u, v, 4, 2, seed);
      const clump = tileableValueNoise(u, v, 64, seed + 71);
      const path = Math.abs(tileableFbm(u, v, 3, 3, seed + 900) - 0.5); // winding dirt trails
      const detail = tileableValueNoise(u, v, 12, seed + 313);

      let h = 0.5;
      let ar = 220;
      let ag = 220;
      let ab = 220;
      let rough = 0.96;

      if (isDesert) {
        // Chunky wind-rippled golden sand pixel bands
        const wave = Math.sin((v * 6 + macro * 1.4) * Math.PI * 2) * 0.5 + 0.5;
        h = wave * 0.6 + macro * 0.25 + clump * 0.15;
        const shade = 0.8 + h * 0.34;
        ar = clampByte(242 * shade);
        ag = clampByte(226 * shade);
        ab = clampByte(192 * shade);
        if (clump > 0.93) {
          ar = clampByte(ar - 28);
          ag = clampByte(ag - 28);
          ab = clampByte(ab - 24);
        }
        rough = clump > 0.9 ? 0.84 : 0.95;
      } else if (isGraveyard) {
        // Chunky dark soil & olive dead-grass moss clusters
        h = macro * 0.55 + detail * 0.25 + clump * 0.2;
        const shade = 0.72 + h * 0.42;
        const moss = detail > 0.62 ? 1 : 0;
        ar = clampByte((moss ? 186 : 196) * shade);
        ag = clampByte((moss ? 210 : 198) * shade);
        ab = clampByte((moss ? 176 : 194) * shade);
        if (clump > 0.95) {
          // Tiny pale stone pebbles
          ar = 195;
          ag = 200;
          ab = 205;
        }
        rough = 0.96;
      } else {
        // Forest: rich retro pixel-grass tufts, clover flecks, and olive moss patches
        h = macro * 0.5 + detail * 0.3 + clump * 0.2;
        const shade = 0.78 + h * 0.38;
        const warm = macro < 0.36 ? 1 : 0;
        ar = clampByte((warm ? 218 : 198) * shade);
        ag = clampByte((warm ? 214 : 236) * shade);
        ab = clampByte((warm ? 178 : 182) * shade);
        if (clump > 0.965) {
          // Tiny bright sunlit clover/blade pixel speck
          ar = 232;
          ag = 248;
          ab = 186;
        } else if (clump < 0.03) {
          ar = 128;
          ag = 152;
          ab = 112;
        }
        rough = 0.95;
      }

      if (path < 0.035) {
        const t = 1 - path / 0.035;
        ar = clampByte(ar * (1 - 0.3 * t));
        ag = clampByte(ag * (1 - 0.42 * t));
        ab = clampByte(ab * (1 - 0.45 * t));
      }
      heights[i] = Math.max(0, Math.min(1, h));
      aImg.data[idx] = ar;
      aImg.data[idx + 1] = ag;
      aImg.data[idx + 2] = ab;
      aImg.data[idx + 3] = 255;

      const rb = clampByte(rough * 255);
      rImg.data[idx] = rb;
      rImg.data[idx + 1] = rb;
      rImg.data[idx + 2] = rb;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const nCanvas = heightfieldToNormalCanvas(heights, size, isDesert ? 2.1 : 2.3);

  return {
    albedo: configurePixelTexture(aCanvas, true, 32),
    normal: configurePixelTexture(nCanvas, false, 32),
    roughness: configurePixelTexture(rCanvas, false, 32),
  };
}

export interface RockPBRMaps {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

/**
 * Generates crisp 48x48 pixel-art rock/mesa/grave stone textures.
 */
export function createRockPBRMaps(
  style: 'forest' | 'desert' | 'graveyard',
  _maxAnisotropy: number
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

      const macro = tileableFbm(u, v, 4, 2, seed);
      const speck = hash2(x, y, size, seed + 409);
      const strata = style === 'desert' ? Math.sin((v * 5 + macro * 0.6) * Math.PI * 2) * 0.5 + 0.5 : macro;
      const h = macro * 0.45 + strata * 0.35 + speck * 0.2;
      const shade = 0.72 + h * 0.42;

      const moss = style === 'forest' && macro > 0.6 && y < size * 0.42 ? 1 : 0;
      const base = style === 'desert' ? 236 : 212;
      aImg.data[idx] = clampByte((moss ? 148 : base) * shade);
      aImg.data[idx + 1] = clampByte((moss ? 196 : base + 2) * shade);
      aImg.data[idx + 2] = clampByte((moss ? 124 : base - (style === 'desert' ? 24 : 0)) * shade);
      aImg.data[idx + 3] = 255;

      const rb = clampByte((0.92 + (1 - h) * 0.06) * 255);
      rImg.data[idx] = rb;
      rImg.data[idx + 1] = rb;
      rImg.data[idx + 2] = rb;
      rImg.data[idx + 3] = 255;
      heights[i] = h;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCanvas = heightfieldToNormalCanvas(heights, size, 3.0);

  return {
    albedo: configurePixelTexture(aCanvas, true, 1.5),
    normal: configurePixelTexture(nCanvas, false, 1.5),
    roughness: configurePixelTexture(rCanvas, false, 1.5),
  };
}

/**
 * Generates a crisp 48x48 medieval stone-brick pixel texture for castle towers,
 * ruin archways, sandstone watchtowers, and gothic crypts.
 */
export function createStoneBrickTexture(
  style: 'forest' | 'desert' | 'graveyard'
): THREE.CanvasTexture {
  const size = 256;
  const seed = style === 'desert' ? 811 : style === 'graveyard' ? 913 : 707;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  const brickH = 8;
  const brickW = 12;

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / brickH);
    const localY = y % brickH;
    const xOff = (row % 2) * (brickW >> 1);
    for (let x = 0; x < size; x++) {
      const sx = (x + xOff) % size;
      const col = Math.floor(sx / brickW);
      const localX = sx % brickW;
      const idx = (y * size + x) * 4;
      const mortar = localY === 0 || localX === 0;
      const brickTint = hash2(col, row, 16, seed);
      const grit = hash2(x, y, size, seed + 55);

      let r = 135;
      let g = 142;
      let b = 136;
      if (style === 'desert') {
        r = 210;
        g = 178;
        b = 128;
      } else if (style === 'graveyard') {
        r = 104;
        g = 114;
        b = 126;
      }

      if (mortar) {
        r = Math.round(r * 0.56);
        g = Math.round(g * 0.56);
        b = Math.round(b * 0.56);
      } else {
        const shade = 0.8 + brickTint * 0.28 + (grit - 0.5) * 0.14;
        r = clampByte(r * shade);
        g = clampByte(g * shade);
        b = clampByte(b * shade);
        // Subtle bevel highlight along top edge of each brick
        if (localY === 1) {
          r = clampByte(r + 18);
          g = clampByte(g + 18);
          b = clampByte(b + 16);
        }
        // Retro moss vines creeping over forest tower bricks
        if (style === 'forest' && brickTint > 0.7 && localY > 4 && grit > 0.3) {
          r = 76;
          g = 134;
          b = 62;
        }
      }

      img.data[idx] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return configurePixelTexture(canvas, true, 2);
}

/**
 * Generates chunky pixel-art foliage texture for retro canopy blocks/spheres.
 */
export function createFoliagePixelTexture(baseHex: number, seed = 42): THREE.CanvasTexture {
  const size = 24;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const base = new THREE.Color(baseHex);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = hash2(x, y, size, seed);
      const shade = n > 0.76 ? 1.18 : n > 0.36 ? 0.96 : 0.72;
      img.data[idx] = clampByte(base.r * 255 * shade);
      img.data[idx + 1] = clampByte(base.g * 255 * shade);
      img.data[idx + 2] = clampByte(base.b * 255 * shade);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return configurePixelTexture(canvas, true, 2);
}

export function createGroundTexture(map: MapDef, maxAnisotropy: number): THREE.CanvasTexture {
  return createGroundPBRMaps(map, maxAnisotropy).albedo;
}

/** Stepped retro contact shadow decal texture for grounded pixel AO shadows. */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / c;
      if (d > 0.95) continue;
      const alpha = d < 0.45 ? 0.55 : d < 0.72 ? 0.34 : 0.14;
      ctx.fillStyle = `rgba(10, 14, 18, ${alpha})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Stylized stepped retro sky dome with bright teal/cobalt/moonlit color bands
 * and subtle chunky sky clouds inspired by Megabonk's Forest/Desert/Graveyard skies.
 */
export function createSkyDome(map: MapDef): THREE.Mesh {
  const geo = new THREE.SphereGeometry(380, 28, 16);
  const isDesert = map.id === 'volcanic_wasteland';
  const isGraveyard = map.id === 'frozen_abyss' || map.id === 'corrupted_void';

  const horizon = new THREE.Color(map.fogColor);
  const mid = new THREE.Color(
    isDesert ? 0x6ab4e0 : isGraveyard ? 0x263f5b : 0x2d8fb2
  );
  const zenith = new THREE.Color(
    isDesert ? 0x2d77bf : isGraveyard ? 0x162438 : 0x186694
  );
  const cloudCol = new THREE.Color(
    isDesert ? 0xffeccf : isGraveyard ? 0x4b627d : 0x63b7c8
  );
  const sunDir = new THREE.Vector3(
    isGraveyard ? -0.45 : 0.48,
    isGraveyard ? 0.38 : 0.45,
    -0.75
  ).normalize();
  const sunColor = new THREE.Color(
    isDesert ? 0xfff1be : isGraveyard ? 0xe5f0ff : 0xfff7d4
  );

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uHorizon: { value: horizon },
      uMid: { value: mid },
      uZenith: { value: zenith },
      uCloudColor: { value: cloudCol },
      uSunDir: { value: sunDir },
      uSunColor: { value: sunColor },
      uSunSize: { value: isGraveyard ? 0.996 : 0.9945 },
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
      uniform vec3 uCloudColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunSize;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        // Quantized retro sky bands for crisp PS1/Megabonk gradient look
        float hb = floor(h * 14.0) / 14.0;
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.36, hb));
        col = mix(col, uZenith, smoothstep(0.32, 0.92, hb));

        // Chunky floating pixel clouds
        if (d.y > 0.08) {
          vec2 cuv = floor((d.xz / (d.y + 0.35)) * 10.0);
          float cn = hash21(cuv);
          float cn2 = hash21(cuv + vec2(1.0, 0.0));
          float cloudMask = step(0.84, cn * 0.65 + cn2 * 0.35) * smoothstep(0.08, 0.24, d.y);
          col = mix(col, uCloudColor, cloudMask * 0.42);
        }

        // Crisp disk sun / moon
        float sunAmt = max(dot(d, uSunDir), 0.0);
        col += uSunColor * smoothstep(uSunSize - 0.015, uSunSize, sunAmt) * 0.24;
        col += uSunColor * step(uSunSize, sunAmt) * 0.9;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return new THREE.Mesh(geo, mat);
}
