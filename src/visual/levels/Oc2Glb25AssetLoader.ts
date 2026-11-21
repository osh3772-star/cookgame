/**
 * Shared loader and registry for the 25 Blender GLBs delivered on 2026-11-21
 * (`public/assets/astra/*.glb`, verified against `oc2-glb-manifest-2026-11-21_v2.json`).
 *
 * Headless-safe: returns `null` in Node/Vitest runtimes without `window`/`document`/`fetch` so
 * procedural fallbacks remain intact and tests emit no network noise.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface Oc2Glb25EntrySpec {
  readonly glbName: string;
  readonly mapId: string;
  readonly courseId: string;
  readonly fileSizeBytes: number;
  readonly md5: string;
  readonly sha256: string;
  readonly url: string;
}

export const OC2_GLB25_MANIFEST: readonly Oc2Glb25EntrySpec[] = [
  {
    glbName: 's11-crate-fish-display-v01.glb',
    mapId: '1-1',
    courseId: 'course_story_1_1_sashimi',
    fileSizeBytes: 69568,
    md5: 'b3cedec2f79a4eda0990c5ec384f6b51',
    sha256: '6e929cb4baf1215dd552d95d25b94696fbcdcd860cfd6aa1e45f410b3ffd7ac3',
    url: '/assets/astra/s11-crate-fish-display-v01.glb'
  },
  {
    glbName: 's11-crate-shrimp-display-v01.glb',
    mapId: '1-1',
    courseId: 'course_story_1_1_sashimi',
    fileSizeBytes: 69924,
    md5: '309dfacb30c1ec2d4938d4ba90533557',
    sha256: '5d271f71eb76d737235ce0d901e16b790ab69e71090d0d96479e719fb357e9ee',
    url: '/assets/astra/s11-crate-shrimp-display-v01.glb'
  },
  {
    glbName: 's16-airborne-study-v02.glb',
    mapId: '1-6',
    courseId: 'story-1-6 balloon stage',
    fileSizeBytes: 1713840,
    md5: 'a1095f5d8f3055422e47ebd95128c5c5',
    sha256: '90641d9605c752c1fd9c88033dd274205d494dea24bcf7d73ada44622d9666c7',
    url: '/assets/astra/s16-airborne-study-v02.glb'
  },
  {
    glbName: 's21-river-bank-layered-v01.glb',
    mapId: '2-1',
    courseId: 'course_story_2_1_river_fry',
    fileSizeBytes: 165488,
    md5: '04d24f6079eaea9ad9bc62a32f8a980d',
    sha256: '02cdc2d54ce638d3518abf16824ac8049bb2a6d47816b3df2b947674a9ecd9cb',
    url: '/assets/astra/s21-river-bank-layered-v01.glb'
  },
  {
    glbName: 's22-roof-steam-vent-v01.glb',
    mapId: '2-2',
    courseId: 'course_story_2_2_sky_pasta',
    fileSizeBytes: 134336,
    md5: 'b19b24eaef57bf81d0b4b7f4ac9115c1',
    sha256: 'bf6955f48cabd2b0a9b987638cdd02ed90284a578d6b978f6bbfcb7bfcec148b',
    url: '/assets/astra/s22-roof-steam-vent-v01.glb'
  },
  {
    glbName: 's23-dining-checkered-v01.glb',
    mapId: '2-3',
    courseId: 'course_story_2_3_shuttle_pasta',
    fileSizeBytes: 249520,
    md5: '1e2ba3c67b0ea02de44a50618da47e5e',
    sha256: '6e540254f18a0897accebbcdbbccc486bf2d17f64093aef2d0c97cecd8d65bec',
    url: '/assets/astra/s23-dining-checkered-v01.glb'
  },
  {
    glbName: 's25-crystal-cluster-blue-v01.glb',
    mapId: '2-5',
    courseId: 'course_story_2_5_mine_burrito',
    fileSizeBytes: 27848,
    md5: 'dc562036a14aef394711f3e15d61768d',
    sha256: '271faace588f651fe140a6e15f613a15d429710daf34368e63cefd06f1d3bbae',
    url: '/assets/astra/s25-crystal-cluster-blue-v01.glb'
  },
  {
    glbName: 's25-crystal-cluster-green-v01.glb',
    mapId: '2-5',
    courseId: 'course_story_2_5_mine_burrito',
    fileSizeBytes: 27876,
    md5: '00a24efc9f4306fab3c0923fbc9faf3c',
    sha256: '5d82ca1531aef223e11ae1ee56845d963833a1e9051198e4f76a88612fbedf74',
    url: '/assets/astra/s25-crystal-cluster-green-v01.glb'
  },
  {
    glbName: 's26-turntable-rail-trim-v01.glb',
    mapId: '2-6',
    courseId: 'course_story_2_6_mine_burger',
    fileSizeBytes: 182828,
    md5: 'd93bc636a2069775a0897c11b6c959ba',
    sha256: '793ca8fc63ff7c2aff5d3448e47ab604f2238404eed73b354249ffd82ba698ee',
    url: '/assets/astra/s26-turntable-rail-trim-v01.glb'
  },
  {
    glbName: 's34-portal-brass-frame-v01.glb',
    mapId: '3-4',
    courseId: 'course_story_3_4_castle_portal_burger',
    fileSizeBytes: 149568,
    md5: '28ec3407b68b478c649b68a54091ed8e',
    sha256: 'bf61e1a5fc58bc2383f76fcde984b15c0c02626520d02f6c5f3b0b90f4b87e6d',
    url: '/assets/astra/s34-portal-brass-frame-v01.glb'
  },
  {
    glbName: 's35-raft-deck-seam-v01.glb',
    mapId: '3-5',
    courseId: 'course_story_3_5_river_raft_fried',
    fileSizeBytes: 2630020,
    md5: '733c21172692ffc317c907a99fcb5b03',
    sha256: '4ecadb533009dc7bc134525248354f7bf053702e508eef1fc41e6e496687533c',
    url: '/assets/astra/s35-raft-deck-seam-v01.glb'
  },
  {
    glbName: 's36-timber-lattice-v01.glb',
    mapId: '3-6',
    courseId: 'course_story_3_6_mine_kitchen',
    fileSizeBytes: 591500,
    md5: '39c054f993158a132809210e14ff242c',
    sha256: '2d3f188ceba30ddd7cc4fa5fc22b1c122686e334fc386c140e233359fd09c455',
    url: '/assets/astra/s36-timber-lattice-v01.glb'
  },
  {
    glbName: 's41-street-edge-v01.glb',
    mapId: '4-1',
    courseId: 'course_story_4_1_traffic_sushi',
    fileSizeBytes: 63344,
    md5: 'f8872a859321cf3340a4ab913c8a557c',
    sha256: '7b862fdabb6a2346e8b807a158870cb4d9347e90b921e52460d0b21c9352e213',
    url: '/assets/astra/s41-street-edge-v01.glb'
  },
  {
    glbName: 's42-swamp-bank-stakes-v01.glb',
    mapId: '4-2',
    courseId: 'course_story_4_2_raft_kitchen',
    fileSizeBytes: 391912,
    md5: '54cc5189ddcd93d23d23227934f883ad',
    sha256: '3c1c1c85d77485d6bafd38a199e141dc7945df9f970d8e16606f0aa338a9c9b6',
    url: '/assets/astra/s42-swamp-bank-stakes-v01.glb'
  },
  {
    glbName: 's43-moss-wall-v01.glb',
    mapId: '4-3',
    courseId: 'course_story_4_3_conveyor_burger',
    fileSizeBytes: 173480,
    md5: 'e16bc896302c0c590ac2dc77fa8ab93c',
    sha256: '381c08db02e5fa3a910f687f32bbc170372fda3e3dfaef724f1266de56679474',
    url: '/assets/astra/s43-moss-wall-v01.glb'
  },
  {
    glbName: 's45-lavender-mosaic-v01.glb',
    mapId: '4-5',
    courseId: 'course_story_4_5_sushi_kitchen',
    fileSizeBytes: 366356,
    md5: '241125d1968c15223705938069222931',
    sha256: '992575cc2e7e3827f245daedf241564df293865dab9b8260b5c91ccc8deee6c9',
    url: '/assets/astra/s45-lavender-mosaic-v01.glb'
  },
  {
    glbName: 's46-chasm-rope-v01.glb',
    mapId: '4-6',
    courseId: 'course_story_4_6_mine_burger',
    fileSizeBytes: 157420,
    md5: '7e50dd4076cc2e048f65e0bb00054749',
    sha256: 'f558604be2871164fcc8c886479d6c559d2c162545e0ba8c5892f9546f9dc7fd',
    url: '/assets/astra/s46-chasm-rope-v01.glb'
  },
  {
    glbName: 's51-plank-lanes-v01.glb',
    mapId: '5-1',
    courseId: 'course_story_5_1_kitchen',
    fileSizeBytes: 245916,
    md5: '143e04636d08b68c0388fc1390668763',
    sha256: 'e05f2bb2bbc6a491feddf81ed67196dbdc4847485ffa268a59ae0ceaf25fdc9e',
    url: '/assets/astra/s51-plank-lanes-v01.glb'
  },
  {
    glbName: 's52-burner-housing-v01.glb',
    mapId: '5-2',
    courseId: 'course_story_5_2_kitchen',
    fileSizeBytes: 85928,
    md5: '6e0eb69b0d80fe61065df836831332a3',
    sha256: 'f644297102db29710a318b1caabd433403b63931370704234fbee80b9e3cb4ea',
    url: '/assets/astra/s52-burner-housing-v01.glb'
  },
  {
    glbName: 'surf34-boardwalk-trim-v01.glb',
    mapId: 'surf-3-4',
    courseId: 'course_surf_3_4_wave_beach',
    fileSizeBytes: 229480,
    md5: '5a2ded470c71da5b267b88a923dbb6c2',
    sha256: '2a96de1c0479d7987a9980075adbdf89f8be5c90f33bcb267ebb55f6a1ed1e45',
    url: '/assets/astra/surf34-boardwalk-trim-v01.glb'
  },
  {
    glbName: 'horde11-moss-cobbles-v01.glb',
    mapId: 'horde-1-1',
    courseId: 'course_dlc_hangry_horde_1_1_soup',
    fileSizeBytes: 608048,
    md5: 'bd5a95319c761f095c2838b9058a9b81',
    sha256: 'd5241d54a6e1658471e9f6b08a55e3b883c8cc7fcc37087d06b277c2f224d649',
    url: '/assets/astra/horde11-moss-cobbles-v01.glb'
  },
  {
    glbName: 's53-mine-crossing-deck-v01.glb',
    mapId: '5-3',
    courseId: 'course_story_5_3_steam_dumplings',
    fileSizeBytes: 186060,
    md5: '3cf8d747268c2e1e7ef07fb6388bbc35',
    sha256: 'a4487b3f260da997f16a00a55ada3b8f3956e9b90ee83b25e6c079795a7bec1e',
    url: '/assets/astra/s53-mine-crossing-deck-v01.glb'
  },
  {
    glbName: 's54-join-seam-swatch-v01.glb',
    mapId: '5-4',
    courseId: 'course_story_5_4_pancake_kitchen',
    fileSizeBytes: 71392,
    md5: '0825144e6b4a3b9c5dae28b0ed615f80',
    sha256: '6a000a84c521f289fc3a776ccee7e8bc9d03eb7ca63e089dbc335407976bac1f',
    url: '/assets/astra/s54-join-seam-swatch-v01.glb'
  },
  {
    glbName: 's65-shared-hall-runner-v01.glb',
    mapId: '6-5,6-6',
    courseId: 'course_story_6_5_burrito_cake_gauntlet',
    fileSizeBytes: 40380,
    md5: 'e32dc2ee53976a1cc2cfc971dc039e66',
    sha256: '7cb6cfe5c07131bb932d8bfc2aa9c28007e977e1c5132f5e2396b2ce1eb6f356',
    url: '/assets/astra/s65-shared-hall-runner-v01.glb'
  },
  {
    glbName: 'horde12-oven-cabinet-visual-v01.glb',
    mapId: 'horde-1-2',
    courseId: 'course_dlc_hangry_horde_1_2_roast',
    fileSizeBytes: 85992,
    md5: '3b00ad3ac0420321624a885860a45213',
    sha256: 'b10b2e1b66749062734d31106e579f14300f5fb612716f7e2c860b6c7c64a1d8',
    url: '/assets/astra/horde12-oven-cabinet-visual-v01.glb'
  }
];

/** Confirmed engineering decisions for the 7 items flagged for coordinator review. */
export const OC2_GLB25_DECISIONS = {
  story26TurntableScale: 1.0,
  story51PlankLanesScale: 1.0,
  horde12OvenScale: 1.0,
  story52BurnerHousingScale: 0.8,
  story41CurbRoadBoundaryX: 2.1,
  story41CurbZPositions: [-9, -6, -3, 0, 3, 6, 9] as readonly number[],
  story22RoofVentParentGroup: 'Story22ExternalBackground',
  story22RoofVentPosition: [6.8, 0.2, -3.6] as readonly [number, number, number],
  story43MossWallParentGroup: 'Story43MossPerimeterWalls',
  story43MossWallPositions: [
    [-4.2, 0, -3.45],
    [4.2, 0, -3.45]
  ] as readonly (readonly [number, number, number])[],
  surf34BoardwalkParentGroup: 'surf34_boardwalk_trim_group',
  surf34BoardwalkXPositions: [-3.87, -1.29, 1.29, 3.87] as readonly number[],
  story16WrapperRootName: 'S16_AirborneStudy'
} as const;

export interface LoadedOc2Glb25Asset {
  readonly glbName: string;
  readonly url: string;
  readonly scene: THREE.Group;
  /** Returns a fresh clone (geometry/materials remain shared with `scene`). */
  create(): THREE.Group | null;
  /** Releases the cached template's geometries, materials, and textures once. */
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
  'envMap'
] as const;

function stripCamerasAndLights(root: THREE.Object3D): void {
  const toRemove: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (node === root) return;
    const typed = node as THREE.Object3D & { isCamera?: boolean; isLight?: boolean };
    if (typed.isCamera || typed.isLight) toRemove.push(node);
  });
  for (const node of toRemove) node.removeFromParent();
}

export function disposeOc2GlbSubtree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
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
  for (const tex of textures) tex.dispose();
  for (const mat of materials) mat.dispose();
  for (const geo of geometries) geo.dispose();
}

function canLoadInRuntime(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined' && typeof fetch === 'function';
}

export function getOc2Glb25Url(glbName: string): string {
  const entry = OC2_GLB25_MANIFEST.find((item) => item.glbName === glbName);
  return entry?.url ?? `/assets/astra/${glbName}`;
}

export async function loadOc2Glb25Asset(glbName: string): Promise<LoadedOc2Glb25Asset | null> {
  if (!canLoadInRuntime()) return null;
  const url = getOc2Glb25Url(glbName);
  try {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);
    const scene = gltf.scene;
    stripCamerasAndLights(scene);
    scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    let disposed = false;
    return {
      glbName,
      url,
      scene,
      create(): THREE.Group | null {
        if (disposed) return null;
        const clone = scene.clone(true);
        clone.name = `oc2_glb25_${glbName.replace(/\.glb$/, '')}`;
        return clone;
      },
      dispose(): void {
        if (disposed) return;
        disposed = true;
        disposeOc2GlbSubtree(scene);
        scene.clear();
      }
    };
  } catch {
    return null;
  }
}
