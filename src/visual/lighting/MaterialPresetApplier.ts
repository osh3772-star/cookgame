import * as THREE from 'three';
import materialPresetsJson from '../../../art/materials/material-presets.json';

export interface MaterialPresetDefinition {
  readonly baseColor?: string;
  readonly metalness: number;
  readonly roughness: number;
}

export interface MaterialPresetApplyResult {
  readonly appliedCount: number;
  readonly matchedSlots: readonly string[];
}

export function getMaterialPresetTable(): Readonly<Record<string, MaterialPresetDefinition>> {
  return materialPresetsJson.materials as Readonly<Record<string, MaterialPresetDefinition>>;
}

/**
 * Applies `art/materials/material-presets.json` PBR roughness/metalness/baseColor values
 * to matching named materials in a kitchen, prop, or chef scene graph (`T21`).
 */
export function applyMaterialPresetsToRoot(root: THREE.Object3D): MaterialPresetApplyResult {
  const presets = getMaterialPresetTable();
  const matchedSlots: string[] = [];
  let appliedCount = 0;

  root.traverse((node) => {
    if (!(node as THREE.Mesh).isMesh) return;
    const mesh = node as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    for (const m of mats) {
      if (!m || !m.name) continue;
      const def = presets[m.name];
      if (!def) continue;

      const std = m as THREE.MeshStandardMaterial;
      if (typeof std.roughness === 'number') {
        std.roughness = def.roughness;
      }
      if (typeof std.metalness === 'number') {
        std.metalness = def.metalness;
      }
      if (def.baseColor && std.color && (std.color as THREE.Color).isColor) {
        std.color.set(def.baseColor);
      }
      std.needsUpdate = true;
      appliedCount += 1;
      if (!matchedSlots.includes(m.name)) {
        matchedSlots.push(m.name);
      }
    }
  });

  return { appliedCount, matchedSlots };
}
