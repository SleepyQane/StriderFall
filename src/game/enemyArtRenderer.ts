import * as THREE from 'three';
import { BOSSES, ENEMY_ARCHETYPES } from './data';
import { buildDistinctEnemyModel } from './enemyModels';
import { buildBossModel, EnemyMeshBundle } from './models';
import type { BossId, EnemyType } from './types';

const PORTRAIT_CACHE = new Map<string, string>();
const W = 260;
const H = 200;

let portraitRenderer: THREE.WebGLRenderer | null = null;
let disposeTimer: number | null = null;

function ensurePortraitRenderer(): THREE.WebGLRenderer | null {
  try {
    if (!portraitRenderer) {
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      portraitRenderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'default',
      });
      portraitRenderer.setPixelRatio(1);
      portraitRenderer.setSize(W, H, false);
      portraitRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      portraitRenderer.toneMappingExposure = 1.18;
    }
    if (disposeTimer !== null) {
      window.clearTimeout(disposeTimer);
    }
    disposeTimer = window.setTimeout(() => {
      disposeTimer = null;
      if (portraitRenderer) {
        portraitRenderer.dispose();
        portraitRenderer = null;
      }
    }, 3000);
    return portraitRenderer;
  } catch {
    return null;
  }
}

function disposeTransientEnemy(root: THREE.Object3D, extraMats: THREE.Material[]): void {
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry && !mesh.geometry.userData.shared && !seenGeos.has(mesh.geometry)) {
      seenGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (m && !m.userData.shared && !seenMats.has(m)) {
        seenMats.add(m);
        m.dispose();
      }
    }
  });
  for (const m of extraMats) {
    if (!m.userData.shared && !seenMats.has(m)) {
      seenMats.add(m);
      m.dispose();
    }
  }
}

function hexToRgba(hex: number, alpha: number): string {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function renderBundlePortrait(
  key: string,
  buildFn: () => EnemyMeshBundle,
  colorHex: number,
  accentHex: number,
  silhouette: boolean,
  yaw = 0.52,
  elev = 0.3
): string {
  const cached = PORTRAIT_CACHE.get(key);
  if (cached !== undefined) return cached;

  const renderer = ensurePortraitRenderer();
  if (!renderer) {
    return '';
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 100);
  const bundle = buildFn();
  const extraMats: THREE.Material[] = [];
  if (silhouette) {
    extraMats.push(bundle.mainMat);
    const silMat = new THREE.MeshStandardMaterial({
      color: 0x05070a,
      roughness: 0.95,
      metalness: 0.0,
      flatShading: true,
      emissive: accentHex,
      emissiveIntensity: 0.08,
    });
    extraMats.push(silMat);
    bundle.body.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) m.material = silMat;
    });
    // Hide bright ground aura rings for cleaner unseen silhouettes.
    for (const child of [...bundle.group.children]) {
      if (child !== bundle.body) {
        child.visible = false;
      }
    }
  }

  scene.add(bundle.group);

  // Measure body bounds so small crawlers and colossal bosses frame identically.
  const box = new THREE.Box3().setFromObject(bundle.body);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x * 0.92, size.y * 1.08, size.z * 0.85, 1.0);
  const dist = ((maxDim * 0.5) / Math.tan(THREE.MathUtils.degToRad(17))) * 1.28;

  camera.position.set(
    center.x + Math.sin(yaw) * Math.cos(elev) * dist,
    center.y + Math.sin(elev) * dist,
    center.z + Math.cos(yaw) * Math.cos(elev) * dist
  );
  camera.lookAt(center.x, center.y, center.z);

  const hemi = new THREE.HemisphereLight(
    silhouette ? 0x263044 : 0xdbeafe,
    silhouette ? 0x05070a : 0x221d2a,
    silhouette ? 0.55 : 1.05
  );
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(silhouette ? 0x475569 : 0xfff3dd, silhouette ? 0.75 : 2.35);
  keyLight.position.set(3.8, 5.2, 4.6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(accentHex, silhouette ? 2.2 : 1.8);
  rimLight.position.set(-4.2, 3.0, -3.5);
  scene.add(rimLight);

  renderer.clear();
  renderer.render(scene, camera);

  // Composite onto a moody radial backdrop matching Striderfall's dark fantasy UI.
  let dataUrl = '';
  try {
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.52, 8, W * 0.5, H * 0.52, W * 0.68);
      if (silhouette) {
        grad.addColorStop(0, '#141923');
        grad.addColorStop(1, '#07090e');
      } else {
        grad.addColorStop(0, hexToRgba(colorHex, 0.55));
        grad.addColorStop(0.58, '#10141c');
        grad.addColorStop(1, '#080b10');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      if (!silhouette) {
        const glowGrad = ctx.createRadialGradient(W * 0.5, H * 0.64, 4, W * 0.5, H * 0.64, W * 0.44);
        glowGrad.addColorStop(0, hexToRgba(accentHex, 0.24));
        glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glowGrad;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.drawImage(renderer.domElement, 0, 0);
      dataUrl = out.toDataURL('image/png');
    }
  } catch {
    dataUrl = '';
  }

  scene.remove(bundle.group);
  disposeTransientEnemy(bundle.group, extraMats);

  if (dataUrl) {
    PORTRAIT_CACHE.set(key, dataUrl);
  }
  return dataUrl;
}

export function renderEnemyPortrait(type: EnemyType, silhouette = false): string {
  const def = ENEMY_ARCHETYPES[type];
  return renderBundlePortrait(
    silhouette ? `e:${type}:sil` : `e:${type}`,
    () => buildDistinctEnemyModel(type),
    def.colorHex,
    def.accentHex,
    silhouette
  );
}

export function renderBossPortrait(bossId: BossId, silhouette = false): string {
  const def = BOSSES[bossId];
  return renderBundlePortrait(
    silhouette ? `b:${bossId}:sil` : `b:${bossId}`,
    () => buildBossModel(bossId),
    def.colorHex,
    def.accentHex,
    silhouette,
    0.44,
    0.18
  );
}
