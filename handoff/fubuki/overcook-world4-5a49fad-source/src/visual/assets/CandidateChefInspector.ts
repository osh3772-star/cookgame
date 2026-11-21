import * as THREE from 'three';
import type { ClipName, SocketName } from '../contracts-bridge';
import {
  computeGeometryHash,
  computeRigSignature,
  computeSocketSignature
} from './rig-signature';

const REQUIRED_CLIPS: readonly ClipName[] = [
  'idle',
  'walk',
  'carry_idle',
  'carry_walk',
  'pickup',
  'putdown',
  'chop',
  'throw'
];

const DEFAULT_SOCKET_PARENT_OFFSETS: Readonly<
  Record<SocketName, { parentCandidates: readonly string[]; pos: readonly [number, number, number] }>
> = {
  hand_r_socket: {
    parentCandidates: ['hand_R', 'hand.R'],
    pos: [0, -0.02, 0.06]
  },
  carry_socket: {
    parentCandidates: ['chest', 'torso', 'spine'],
    pos: [0, 0.02, 0.34]
  },
  hat_pivot: {
    parentCandidates: ['head'],
    pos: [0, 0.40, 0]
  }
};

export interface CandidateChefInspectionReport {
  readonly rigSignature: string;
  readonly socketSignature: string;
  readonly geometryHash: string;
  readonly rigNodeCount: number;
  readonly triangleCount: number;
  readonly withinTriangleBudget: boolean;
  readonly worldHeightU: number;
  readonly soleY: number;
  readonly suggestedUniformScaleTo136U: number;
  readonly presentClips: readonly string[];
  readonly missingClips: readonly ClipName[];
  readonly presentSockets: readonly SocketName[];
  readonly synthesizedSockets: readonly SocketName[];
  readonly missingSockets: readonly SocketName[];
  readonly hasTeamTintSlot: boolean;
  readonly hasSharedBaseSlot: boolean;
  readonly distinctBaseColorHexes: readonly string[];
  readonly hasCollapsedSingleGreyMaterial: boolean;
}

function isHelperNode(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.includes('forward_arrow') ||
    lower.includes('unit_marker') ||
    lower.includes('gripprobe') ||
    lower.includes('contactshadow')
  );
}

/**
 * Stage 2 incoming `C`/`M` chef GLB diagnostic & pilot socket adapter (`T04`, `T08`, `T12`, `T15`).
 */
export async function inspectCandidateChefScene(
  scene: THREE.Object3D,
  animations: readonly THREE.AnimationClip[],
  options: { synthesizeMissingSockets?: boolean } = {}
): Promise<CandidateChefInspectionReport> {
  const synthesize = Boolean(options.synthesizeMissingSockets);

  const presentSockets: SocketName[] = [];
  const synthesizedSockets: SocketName[] = [];
  const missingSockets: SocketName[] = [];

  for (const sockName of ['hand_r_socket', 'carry_socket', 'hat_pivot'] as const) {
    const existing = scene.getObjectByName(sockName);
    if (existing) {
      presentSockets.push(sockName);
      continue;
    }

    if (synthesize) {
      const cfg = DEFAULT_SOCKET_PARENT_OFFSETS[sockName];
      let parentBone: THREE.Object3D | undefined;
      for (const candidateName of cfg.parentCandidates) {
        parentBone = scene.getObjectByName(candidateName);
        if (parentBone) break;
      }
      if (parentBone) {
        const sockNode = new THREE.Object3D();
        sockNode.name = sockName;
        sockNode.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
        sockNode.scale.set(1, 1, 1);
        parentBone.add(sockNode);
        synthesizedSockets.push(sockName);
        continue;
      }
    }
    missingSockets.push(sockName);
  }

  scene.updateMatrixWorld(true);

  const [rigRes, sockRes, geomRes] = await Promise.all([
    computeRigSignature(scene),
    computeSocketSignature(scene),
    computeGeometryHash(scene)
  ]);

  // Measure body bounds excluding helper arrows / 1u markers / GripProbe
  const bounds = new THREE.Box3();
  const vScratch = new THREE.Vector3();
  const colorHexSet = new Set<string>();
  let hasTeamTintSlot = false;
  let hasSharedBaseSlot = false;

  scene.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    if (isHelperNode(mesh.name)) return;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.name === 'mat_chef_cloth_tint') hasTeamTintSlot = true;
      if (m.name === 'mat_chef_shared_base') hasSharedBaseSlot = true;
      const std = m as THREE.MeshStandardMaterial;
      if (std.color && (std.color as THREE.Color).isColor) {
        colorHexSet.add('#' + std.color.getHexString().toLowerCase());
      }
    }

    const posAttr = mesh.geometry.getAttribute('position');
    if (posAttr) {
      for (let i = 0; i < posAttr.count; i++) {
        mesh.getVertexPosition(i, vScratch).applyMatrix4(mesh.matrixWorld);
        bounds.expandByPoint(vScratch);
      }
    }
  });

  const worldHeightU = bounds.isEmpty() ? 0 : bounds.max.y - bounds.min.y;
  const soleY = bounds.isEmpty() ? 0 : bounds.min.y;
  const targetRefHeightU = 1.3604846557229757; // proxy-v0.1 reference height (`chef-scale`)
  const suggestedUniformScaleTo136U =
    worldHeightU > 1e-4 ? targetRefHeightU / worldHeightU : 1.0;

  const presentClips = animations.map((c) => c.name);
  const clipSet = new Set(presentClips);
  const missingClips = REQUIRED_CLIPS.filter((c) => !clipSet.has(c));

  const distinctBaseColorHexes = [...colorHexSet];
  // Check vertex colors if shared material carries vertex attributes
  let hasVertexColors = false;
  scene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && !isHelperNode(obj.name)) {
      if ((obj as THREE.Mesh).geometry.getAttribute('color')) {
        hasVertexColors = true;
      }
    }
  });

  const hasCollapsedSingleGreyMaterial =
    distinctBaseColorHexes.length <= 1 && !hasVertexColors && !hasTeamTintSlot;

  return {
    rigSignature: rigRes.rigSignature,
    socketSignature: sockRes.socketSignature,
    geometryHash: geomRes.geometryHash,
    rigNodeCount: rigRes.rowCount,
    triangleCount: geomRes.triangleCount,
    withinTriangleBudget: geomRes.triangleCount <= 6000,
    worldHeightU,
    soleY,
    suggestedUniformScaleTo136U,
    presentClips,
    missingClips,
    presentSockets,
    synthesizedSockets,
    missingSockets,
    hasTeamTintSlot,
    hasSharedBaseSlot,
    distinctBaseColorHexes,
    hasCollapsedSingleGreyMaterial
  };
}
