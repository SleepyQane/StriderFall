import * as THREE from 'three';

const TEXTURE_CACHE = new Map<string, THREE.CanvasTexture>();

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function adjustHex(hex: number, factor: number): string {
  const r = Math.min(255, Math.max(0, Math.round(((hex >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((hex >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((hex & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

/**
 * Painted 256×256 stylized armor texture with brushed metal grain,
 * plate seam lines, rivets, and tarnished gold trim band.
 */
export function getArmorTexture(baseHex: number, trimHex: number): THREE.CanvasTexture {
  const key = `armor_${baseHex}_${trimHex}`;
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, adjustHex(baseHex, 1.32));
  grad.addColorStop(0.5, hexToCss(baseHex));
  grad.addColorStop(1, adjustHex(baseHex, 0.68));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle brushed metal grain
  ctx.globalAlpha = 0.09;
  for (let i = 0; i < 420; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#000000';
    ctx.fillRect(x, y, 22, 1.5);
  }
  ctx.globalAlpha = 1;

  // Armor panel seams
  ctx.strokeStyle = adjustHex(baseHex, 0.42);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 86);
  ctx.lineTo(256, 86);
  ctx.moveTo(0, 174);
  ctx.lineTo(256, 174);
  ctx.stroke();

  // Ornate trim filigree bands
  ctx.strokeStyle = hexToCss(trimHex);
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 18, 248, 8);
  ctx.strokeRect(4, 228, 248, 8);

  // Corner filigree diamond
  ctx.fillStyle = hexToCss(trimHex);
  ctx.beginPath();
  ctx.moveTo(128, 108);
  ctx.lineTo(146, 130);
  ctx.lineTo(128, 152);
  ctx.lineTo(110, 130);
  ctx.closePath();
  ctx.fill();

  // Rivets along seams
  for (let i = 16; i < 256; i += 32) {
    ctx.fillStyle = adjustHex(trimHex, 1.25);
    ctx.beginPath();
    ctx.arc(i, 86, 3.2, 0, Math.PI * 2);
    ctx.arc(i, 174, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.userData.shared = true;
  TEXTURE_CACHE.set(key, tex);
  return tex;
}

/**
 * Painted woven fabric cloak texture with soft vertical folds and ornate hem brocade.
 */
export function getClothTexture(baseHex: number, trimHex: number): THREE.CanvasTexture {
  const key = `cloth_${baseHex}_${trimHex}`;
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, adjustHex(baseHex, 1.24));
  grad.addColorStop(0.65, hexToCss(baseHex));
  grad.addColorStop(1, adjustHex(baseHex, 0.58));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Vertical fabric drapery pleats
  for (let x = 0; x < 256; x += 32) {
    const fold = ctx.createLinearGradient(x, 0, x + 32, 0);
    fold.addColorStop(0, 'rgba(0,0,0,0.22)');
    fold.addColorStop(0.45, 'rgba(255,255,255,0.12)');
    fold.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = fold;
    ctx.fillRect(x, 0, 32, 256);
  }

  // Fine weave cross-hatch
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 256, 1.5);
  }

  // Ornate brocade hem border
  ctx.fillStyle = hexToCss(trimHex);
  ctx.fillRect(0, 224, 256, 10);
  ctx.fillRect(0, 240, 256, 4);
  for (let x = 16; x < 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 206);
    ctx.lineTo(x + 8, 218);
    ctx.lineTo(x, 226);
    ctx.lineTo(x - 8, 218);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  TEXTURE_CACHE.set(key, tex);
  return tex;
}

/**
 * Painted 256×256 stylized face texture mapped onto the front of the head sphere.
 */
export function getFaceTexture(
  skinHex: number,
  eyeHex: number,
  style: 'hunter' | 'thor' | 'witch' | 'alchemist' | 'valkyrie' | 'vampire'
): THREE.CanvasTexture {
  const key = `face_${skinHex}_${eyeHex}_${style}`;
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Warm sculpted skin base
  ctx.fillStyle = hexToCss(skinHex);
  ctx.fillRect(0, 0, 256, 128);

  // Subtle cheekbone / forehead shading
  const centerX = 128;
  const shade = ctx.createRadialGradient(centerX, 62, 10, centerX, 62, 72);
  shade.addColorStop(0, adjustHex(skinHex, 1.15));
  shade.addColorStop(1, adjustHex(skinHex, 0.72));
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 256, 128);

  // Expressive eyes at front UV (u=0.5)
  for (const dir of [-1, 1]) {
    const ex = centerX + dir * 20;
    const ey = 58;

    // Dark kohl / socket contour
    ctx.fillStyle = style === 'witch' || style === 'vampire' ? 'rgba(20,8,24,0.65)' : 'rgba(40,22,16,0.35)';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 11.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sclera
    ctx.fillStyle = style === 'vampire' ? '#f7d6d8' : '#f4f0e8';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 9, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing iris
    ctx.fillStyle = hexToCss(eyeHex);
    ctx.beginPath();
    ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Pupil + catchlight
    ctx.fillStyle = '#09090d';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 1.5, ey - 1.5, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted eyebrow
    ctx.strokeStyle = style === 'thor' ? '#7a421d' : style === 'valkyrie' ? '#b0894c' : '#18141a';
    ctx.lineWidth = style === 'thor' ? 4.5 : 3.2;
    ctx.beginPath();
    ctx.moveTo(ex - dir * 10, ey - 10);
    ctx.lineTo(ex + dir * 9, ey - 13);
    ctx.stroke();
  }

  // Nose bridge highlight & shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.moveTo(centerX - 4, 72);
  ctx.lineTo(centerX, 76);
  ctx.lineTo(centerX + 4, 72);
  ctx.fill();

  // Stern mouth / crimson lips
  ctx.strokeStyle = style === 'witch' || style === 'vampire' ? '#7a1c28' : '#6e3d35';
  ctx.lineWidth = style === 'witch' ? 3.5 : 2.6;
  ctx.beginPath();
  ctx.moveTo(centerX - 11, 88);
  ctx.quadraticCurveTo(centerX, style === 'vampire' ? 85 : 90, centerX + 11, 88);
  ctx.stroke();

  // Fierce hunter scar
  if (style === 'hunter') {
    ctx.strokeStyle = 'rgba(130,38,38,0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(centerX - 24, 42);
    ctx.lineTo(centerX - 14, 76);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  TEXTURE_CACHE.set(key, tex);
  return tex;
}
