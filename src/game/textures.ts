import * as THREE from 'three';
import { MapDef } from './types';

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
 * Generates clean, tileable stylized-low-poly ground textures with NO grids,
 * hexagons, or artificial lines:
 * - Forest: soft painterly grass blades, clover, and subtle organic variation
 * - Desert: wind-rippled golden sand ridges and fine sandstone grit
 * - Graveyard: rich dark loamy soil, mossy dead-grass specks, and small pebbles
 * Multiplied with terrain vertex colors for dirt paths, dune crests, and dead-grass patches.
 */
export function createGroundPBRMaps(map: MapDef, maxAnisotropy: number): GroundPBRMaps {
  const size = 512;
  const seed =
    map.id === 'volcanic_wasteland'
      ? 202
      : map.id === 'frozen_abyss' || map.id === 'corrupted_void'
      ? 303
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

  // Near-neutral high-key base so terrain vertex colors drive the exact hue cleanly
  aCtx.fillStyle = '#e6e6e6';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dedede';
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

  // Soft organic tonal blotches (keeps the ground painterly and natural)
  for (let i = 0; i < 140; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 54;
    const light = rand() > 0.5;
    drawWrappedCircle(aCtx, x, y, r, light ? '#f4f4f0' : '#c8c8c0', 0.22 + rand() * 0.16);
    drawWrappedCircle(bCtx, x, y, r * 0.9, light ? '#9a9a9a' : '#646464', 0.2);
    drawWrappedCircle(rCtx, x, y, r * 0.9, light ? '#d4d4d4' : '#efefef', 0.24);
  }

  if (map.id === 'forgotten_forest') {
    // Stylized meadow grass blade strokes & subtle clover specks
    for (let i = 0; i < 950; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 5 + rand() * 10;
      const tilt = (rand() - 0.5) * 0.7;
      const shade = rand() > 0.5 ? '#ffffff' : '#b7c4a6';
      aCtx.strokeStyle = shade;
      aCtx.globalAlpha = 0.2 + rand() * 0.16;
      aCtx.lineWidth = 1.6 + rand() * 1.4;
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.lineTo(x + Math.sin(tilt) * len, y - Math.cos(tilt) * len);
      aCtx.stroke();

      bCtx.strokeStyle = rand() > 0.5 ? '#b4b4b4' : '#585858';
      bCtx.globalAlpha = 0.28;
      bCtx.lineWidth = 1.8;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x + Math.sin(tilt) * len, y - Math.cos(tilt) * len);
      bCtx.stroke();
    }
    // Small pebbles
    for (let i = 0; i < 160; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.2 + rand() * 2.8;
      drawWrappedCircle(aCtx, x, y, r, rand() > 0.5 ? '#d0ccc2' : '#9ea296', 0.28);
      drawWrappedCircle(bCtx, x, y, r, '#cfcfcf', 0.4);
    }
  } else if (map.id === 'volcanic_wasteland') {
    // Smooth horizontal wind-rippled sand waves (wrapping seamlessly left-to-right)
    for (let row = 0; row < 28; row++) {
      const yBase = (row / 28) * size;
      const amp = 4 + rand() * 5;
      const phase = rand() * Math.PI * 2;
      aCtx.strokeStyle = row % 2 === 0 ? '#faf1da' : '#b89f76';
      aCtx.globalAlpha = row % 2 === 0 ? 0.28 : 0.24;
      aCtx.lineWidth = 5 + rand() * 5;
      bCtx.strokeStyle = row % 2 === 0 ? '#adadad' : '#5c5c5c';
      bCtx.globalAlpha = 0.34;
      bCtx.lineWidth = 6;
      aCtx.beginPath();
      bCtx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const y = yBase + Math.sin((x / size) * Math.PI * 2 * 2 + phase) * amp;
        if (x === 0) {
          aCtx.moveTo(x, y);
          bCtx.moveTo(x, y);
        } else {
          aCtx.lineTo(x, y);
          bCtx.lineTo(x, y);
        }
      }
      aCtx.stroke();
      bCtx.stroke();
    }
    // Fine desert sand & sandstone grit
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.9 + rand() * 2.2;
      drawWrappedCircle(aCtx, x, y, r, rand() > 0.45 ? '#fff6e0' : '#a88a5d', 0.26);
      drawWrappedCircle(bCtx, x, y, r, rand() > 0.5 ? '#c4c4c4' : '#4a4a4a', 0.34);
    }
  } else {
    // Graveyard: loamy earth clumps, sparse dead-grass strokes & weathered gravel
    for (let i = 0; i < 520; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 4 + rand() * 8;
      const tilt = (rand() - 0.5) * 1.1;
      aCtx.strokeStyle = rand() > 0.45 ? '#c9ccc0' : '#8d8f82';
      aCtx.globalAlpha = 0.24;
      aCtx.lineWidth = 1.4 + rand() * 1.0;
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.lineTo(x + Math.sin(tilt) * len, y - Math.cos(tilt) * len);
      aCtx.stroke();
    }
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.2 + rand() * 3.0;
      drawWrappedCircle(aCtx, x, y, r, rand() > 0.5 ? '#b4b8b0' : '#6c6e68', 0.3);
      drawWrappedCircle(bCtx, x, y, r, rand() > 0.5 ? '#d0d0d0' : '#3a3a3a', 0.45);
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
    tex.repeat.set(22, 22);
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
  grad.addColorStop(0, 'rgba(18, 20, 24, 0.52)');
  grad.addColorStop(0.5, 'rgba(18, 20, 24, 0.24)');
  grad.addColorStop(1, 'rgba(18, 20, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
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
      uGlowStrength: { value: isGraveyard ? 0.24 : 0.42 },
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
        col += uSunColor * smoothstep(uSunSize, uSunSize + 0.0022, sunAmt) * 0.95;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return new THREE.Mesh(geo, mat);
}
