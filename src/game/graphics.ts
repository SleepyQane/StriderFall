import * as THREE from 'three';

/**
 * Shared live uniform toggled by graphicsQuality ('low' disables Fresnel rim instantly
 * without recompiling shaders).
 */
const sharedRimEnabled = { value: 1.0 };

export function setFresnelRimEnabled(enabled: boolean): void {
  sharedRimEnabled.value = enabled ? 1.0 : 0.0;
}

const RIM_APPLIED_FLAG = '__striderfallRimApplied';

/**
 * Adds a subtle view-dependent Fresnel rim outline to a MeshStandardMaterial via
 * onBeforeCompile so the hero and enemies pop cleanly off the natural ground.
 * Uses a shared uniform for zero-cost quality toggling and a stable cache key
 * so 100+ enemies share compiled shader programs.
 */
export function applyFresnelRim(
  mat: THREE.MeshStandardMaterial,
  colorHex: number,
  strength = 0.42,
  power = 3.2
): void {
  if ((mat.userData as Record<string, unknown>)[RIM_APPLIED_FLAG]) return;
  (mat.userData as Record<string, unknown>)[RIM_APPLIED_FLAG] = true;

  const rimColor = new THREE.Color(colorHex);
  mat.customProgramCacheKey = () => `sf-fresnel-rim-v1`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimColor };
    shader.uniforms.uRimStrength = { value: strength };
    shader.uniforms.uRimPower = { value: power };
    shader.uniforms.uRimEnabled = sharedRimEnabled;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uRimColor;
uniform float uRimStrength;
uniform float uRimPower;
uniform float uRimEnabled;`
      )
      .replace(
        '#include <opaque_fragment>',
        `if (uRimEnabled > 0.5) {
  vec3 sfV = normalize(vViewPosition);
  float sfNdotV = clamp(dot(normalize(normal), sfV), 0.0, 1.0);
  float sfRim = pow(1.0 - sfNdotV, uRimPower);
  outgoingLight += uRimColor * sfRim * uRimStrength;
}
#include <opaque_fragment>`
      );
  };
  mat.needsUpdate = true;
}

const METAL_NAME_RE = /sword|axe|dagger|blade|spear|halberd|mace|hammer|shield|armor|armour|helmet|helm|pauldron|chestplate|plate|crossbow|bolt|iron|steel|metal|buckler|crest|crown/i;
const WOOD_CLOTH_NAME_RE = /cape|cloak|hood|hat|robe|cloth|fabric|pants|boot|staff|wand|bow|wood|handle|leather|body|head|arm|leg/i;

/**
 * Calibrates PBR roughness/metalness by mesh name so weapons and armor catch a crisp
 * sheen while cloth, skin, and wood stay grounded and matte.
 */
export function tuneActorMaterialRoughness(
  mat: THREE.MeshStandardMaterial,
  meshName: string
): void {
  if (METAL_NAME_RE.test(meshName)) {
    mat.roughness = 0.34;
    mat.metalness = Math.max(mat.metalness, 0.56);
  } else if (WOOD_CLOTH_NAME_RE.test(meshName)) {
    mat.roughness = Math.max(mat.roughness, 0.86);
    mat.metalness = Math.min(mat.metalness, 0.04);
  } else {
    mat.roughness = Math.max(mat.roughness, 0.78);
  }
}

/** Forces crisp nearest-neighbor filtering on GLTF albedo maps for the 3D pixelish look. */
export function applyPixelFiltering(mat: THREE.Material): void {
  const std = mat as THREE.MeshStandardMaterial;
  if (!std || !std.isMeshStandardMaterial) return;
  for (const tex of [std.map, std.emissiveMap, std.roughnessMap, std.normalMap]) {
    if (!tex) continue;
    if (
      tex.magFilter === THREE.NearestFilter &&
      tex.minFilter === THREE.NearestFilter &&
      tex.generateMipmaps === false &&
      tex.anisotropy === 1
    ) {
      continue;
    }
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.anisotropy = 1;
    tex.needsUpdate = true;
  }
}
