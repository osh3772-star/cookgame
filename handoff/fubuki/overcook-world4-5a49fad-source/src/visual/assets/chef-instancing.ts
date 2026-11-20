import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ChefColorVariant } from '../contracts-bridge';

export const CHEF_VARIANT_HEX: Readonly<Record<ChefColorVariant, string>> = {
  blue: '#2B6CB0',
  red: '#E53E3E',
  yellow: '#ECC94B',
  green: '#38A169'
};

export interface ClonedChefInstance {
  readonly actorId: string;
  readonly variant: ChefColorVariant;
  readonly actorRoot: THREE.Group;
  readonly rigRoot: THREE.Object3D;
  readonly contactShadowDisc: THREE.Mesh;
  readonly privateMaterials: THREE.MeshStandardMaterial[];
  setColorVariant(variant: ChefColorVariant): void;
  disposeInstanceOnly(): void;
}

/**
 * Clones a chef from an immutable GLB template while preserving skeleton bindings (`SkeletonUtils.clone`),
 * sharing geometry & base materials across all instances, and isolating ONLY `mat_chef_cloth_tint`
 * per chef so tint changes never bleed across chefs (Card T11, Appendix E9, V08).
 */
export function instantiateChefFromTemplate(
  templateScene: THREE.Group,
  actorId: string,
  variant: ChefColorVariant,
  sharedShadowGeom: THREE.BufferGeometry,
  sharedShadowMat: THREE.Material
): ClonedChefInstance {
  const actorRoot = new THREE.Group();
  actorRoot.name = `ActorRoot_${actorId}`;
  actorRoot.scale.set(1, 1, 1);

  const clonedRig = SkeletonUtils.clone(templateScene);
  clonedRig.name = `ChefRig_${actorId}`;
  clonedRig.position.set(0, 0, 0);
  clonedRig.quaternion.identity();
  clonedRig.scale.set(1, 1, 1);

  const privateMaterials: THREE.MeshStandardMaterial[] = [];

  clonedRig.traverse((node) => {
    node.scale.set(1, 1, 1);
    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat && mat.name === 'mat_chef_cloth_tint') {
        const clonedTint = mat.clone();
        clonedTint.color.set(CHEF_VARIANT_HEX[variant]);
        mesh.material = clonedTint;
        privateMaterials.push(clonedTint);
      }
    }
  });

  // Subtle grounded contact shadow disc under feet (child of ActorRoot, outside socket ancestor chain!)
  const contactShadowDisc = new THREE.Mesh(sharedShadowGeom, sharedShadowMat);
  contactShadowDisc.name = `ContactShadow_${actorId}`;
  contactShadowDisc.rotation.x = -Math.PI / 2;
  contactShadowDisc.position.set(0, 0.008, 0);
  contactShadowDisc.renderOrder = 1;

  actorRoot.add(contactShadowDisc);
  actorRoot.add(clonedRig);

  let currentVariant = variant;
  let disposed = false;

  return {
    actorId,
    get variant() {
      return currentVariant;
    },
    actorRoot,
    rigRoot: clonedRig,
    contactShadowDisc,
    privateMaterials,
    setColorVariant(nextVariant: ChefColorVariant) {
      currentVariant = nextVariant;
      for (const m of privateMaterials) {
        m.color.set(CHEF_VARIANT_HEX[nextVariant]);
      }
    },
    disposeInstanceOnly() {
      if (disposed) return;
      disposed = true;
      if (actorRoot.parent) {
        actorRoot.parent.remove(actorRoot);
      }
      for (const m of privateMaterials) {
        m.dispose();
      }
      privateMaterials.length = 0;
    }
  };
}
