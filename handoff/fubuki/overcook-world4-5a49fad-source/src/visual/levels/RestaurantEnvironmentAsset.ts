// 식당 환경 GLB 부품 로더. React Three Fiber / Three.js 베이스.
// 기존 Story15GondolaAsset.ts 로직을 재사용·확장한다. 기존 UI/앱/Story11/controller/scene는 다른 담당.
//
// 계약(명시): caller는 모든 인스턴스를 장면에서 제거한 뒤 library.dispose()를 호출한다.
// create()는 새 THREE.Group과 하위 object tree를 복제하고 mesh geometry/material은 라이브러리 내부 공유.
// dispose()는 라이브러리 소유 resources만 Set으로 중복 제거 후.release()한다.
//
// 환경: glTF Y-up/미터값 사용, 추가 90도 회전 금지. 재사용 root 6개:
//   RST_FloorPatch(2.64x2.64), RST_WallPanel(1.48w x1.25h), RST_Drain(.43x.43),
//   RST_DiningSet(1.62x1.62), RST_BambooPot(약1.4h), RST_LowRail(.98w).
// 전시용으로 평행 이동되어 있으므로 원본 root/상위 world transform을 추출해 분해한 뒤
// 전시용 translation만 0으로 정규화. glTF 보존 rotation/scale 및 자식 local position은 유지.
// 새 clone마다 position/rotation/scale을 변경해도 다른 복제/원본에 영향이 없다(깊은 GPU 복제 없음).

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const RESTAURANT_ENV_GLB_URL = '/assets/astra/restaurant-environment-v1.glb';

export const RestaurantEnvironmentPart = {
  floorPatch: 'RST_FloorPatch' as const,
  wallPanel: 'RST_WallPanel' as const,
  drain: 'RST_Drain' as const,
  diningSet: 'RST_DiningSet' as const,
  bambooPot: 'RST_BambooPot' as const,
  lowRail: 'RST_LowRail' as const,
} as const;

export type RestaurantEnvironmentPart =
  (typeof RestaurantEnvironmentPart)[keyof typeof RestaurantEnvironmentPart];

export interface RestaurantEnvironmentAsset {
  create(part: RestaurantEnvironmentPart): THREE.Group | null;
  dispose(): void;
}

const MATERIAL_TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'bumpMap',
  'envMap',
] as const;

interface SubtreeResourceSet {
  readonly geometries: Set<THREE.BufferGeometry>;
  readonly materials: Set<THREE.Material>;
  readonly textures: Set<THREE.Texture>;
}

function collectSubtreeResources(roots: readonly THREE.Object3D[]): SubtreeResourceSet {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  for (const root of roots) {
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.geometry) geometries.add(mesh.geometry);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat) continue;
        materials.add(mat);
        const record = mat as unknown as Record<string, unknown>;
        for (const key of MATERIAL_TEXTURE_KEYS) {
          const tex = record[key];
          if (tex && typeof tex === 'object' && (tex as THREE.Texture).isTexture) {
            textures.add(tex as THREE.Texture);
          }
        }
      }
    });
  }
  return { geometries, materials, textures };
}

function stripCamerasAndLights(root: THREE.Object3D): void {
  const toRemove: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (node === root) return;
    const typed = node as THREE.Object3D & { isCamera?: boolean; isLight?: boolean };
    if (typed.isCamera || typed.isLight) toRemove.push(node);
  });
  for (const node of toRemove) node.removeFromParent();
}

function isDescendantOfAny(candidate: THREE.Object3D, others: readonly THREE.Object3D[]): boolean {
  let cur = candidate.parent;
  while (cur) {
    if (others.includes(cur)) return true;
    cur = cur.parent;
  }
  return false;
}

export async function loadRestaurantEnvironmentAsset(
  url = RESTAURANT_ENV_GLB_URL
): Promise<RestaurantEnvironmentAsset> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);

  gltf.scene.updateMatrixWorld(true);

  const rootNames: readonly string[] = [
    'RST_FloorPatch',
    'RST_WallPanel',
    'RST_Drain',
    'RST_DiningSet',
    'RST_BambooPot',
    'RST_LowRail',
  ];

  // nullable 후보 먼저 Collection -> missing 목록 확인 -> loaded gltf.scene 자원 정리 -> throw -> 이후 모두 있는 root 배열 확정
  const missing: string[] = rootNames.filter((name) => !gltf.scene.getObjectByName(name));
  if (missing.length) {
    disposeRestaurantEnvironmentResources([gltf.scene]);
    gltf.scene.clear();
    throw new Error(`Incomplete restaurant environment GLB (${url}): missing ${missing.join(', ')}`);
  }

  const roots: readonly THREE.Object3D[] = rootNames.map((name) =>
    gltf.scene.getObjectByName(name) as THREE.Object3D
  );

  if (
    roots.some((r, idx) => isDescendantOfAny(r, roots.filter((_, otherIdx) => otherIdx !== idx)))
  ) {
    disposeRestaurantEnvironmentResources([gltf.scene]);
    gltf.scene.clear();
    throw new Error(`Invalid restaurant environment GLB hierarchy (${url}): roots must be disjoint`);
  }

  const worldMatrices = roots.map((r) => r.matrixWorld.clone());
  const meshCounts = roots.map((r, idx) => {
    const extracted = prepareExtractedRoot(r, worldMatrices[idx]);
    return extracted;
  });

  const keptResources = collectSubtreeResources(roots);
  disposeRestaurantEnvironmentResources([gltf.scene], keptResources);
  gltf.scene.clear();

  if (meshCounts.some((count) => count === 0)) {
    disposeRestaurantEnvironmentResources(roots);
    throw new Error(`Invalid restaurant environment GLB (${url}): empty mesh root detected`);
  }

  const internalObjects = new Map<RestaurantEnvironmentPart, THREE.Object3D[]>();

  for (let idx = 0; idx < rootNames.length; idx++) {
    internalObjects.set(rootNames[idx] as RestaurantEnvironmentPart, [roots[idx]]);
  }

  let disposed = false;
  return {
    create(part: RestaurantEnvironmentPart): THREE.Group | null {
      const sourceRoots = internalObjects.get(part);
      if (!sourceRoots || disposed) return null;
      return cloneObjectTree(sourceRoots);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      for (const root of roots) root.removeFromParent();
      disposeRestaurantEnvironmentResources(roots);
    },
  };
}

function cloneObjectTree(sourceRoots: readonly THREE.Object3D[]): THREE.Group {
  const group = new THREE.Group();
  for (const sourceRoot of sourceRoots) {
    const clone = sourceRoot.clone(true);
    group.add(clone);
  }
  return group;
}

function prepareExtractedRoot(node: THREE.Object3D, worldMatrix: THREE.Matrix4): number {
  node.removeFromParent();
  worldMatrix.decompose(node.position, node.quaternion, node.scale);
  node.position.set(0, 0, 0);
  node.updateMatrix();
  stripCamerasAndLights(node);

  let meshCount = 0;
  node.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      meshCount += 1;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
  return meshCount;
}

function disposeRestaurantEnvironmentResources(
  roots: readonly THREE.Object3D[],
  exclude?: SubtreeResourceSet
): void {
  const owned = collectSubtreeResources(roots);
  for (const tex of owned.textures) {
    if (!exclude?.textures.has(tex)) tex.dispose();
  }
  for (const mat of owned.materials) {
    if (!exclude?.materials.has(mat)) mat.dispose();
  }
  for (const geo of owned.geometries) {
    if (!exclude?.geometries.has(geo)) geo.dispose();
  }
}