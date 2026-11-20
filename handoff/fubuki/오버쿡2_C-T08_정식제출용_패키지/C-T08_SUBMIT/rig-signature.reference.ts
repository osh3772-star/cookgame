import * as THREE from 'three';

export type RestTrsRow = readonly [
  string,
  string | null,
  readonly [number, number, number],
  readonly [number, number, number, number],
  readonly [number, number, number]
];

export interface RigSignatureResult {
  readonly revision: 'rest-trs-v1';
  readonly rigSignature: string;
  readonly rowCount: number;
  readonly rows: readonly RestTrsRow[];
}

export interface SocketSignatureResult {
  readonly revision: 'rest-trs-v1';
  readonly socketSignature: string;
  readonly rows: readonly RestTrsRow[];
}

export interface GeometryHashResult {
  readonly geometryHash: string;
  readonly meshCount: number;
  readonly triangleCount: number;
  readonly vertexCount: number;
}

const REQUIRED_SOCKET_NAMES = ['hand_r_socket', 'carry_socket', 'hat_pivot'] as const;

async function sha256HexUtf8(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  const arr = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < arr.length; i++) {
    hex += arr[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Exact `contracts/rig-contract.json` (`signatureFormat.quantization`) integer quantization:
 * `sign(v) * floor(abs(v) * 1_000_000 + 0.5)` with `-0` normalized to `0`.
 */
export function quantizeTrsComponent(v: number): number {
  if (!Number.isFinite(v)) {
    throw new Error(`[rest-trs-v1] Non-finite TRS component: ${String(v)}`);
  }
  const mag = Math.floor(Math.abs(v) * 1_000_000 + 0.5);
  if (mag === 0) return 0;
  return v < 0 ? -mag : mag;
}

/**
 * Exact `contracts/rig-contract.json` (`signatureFormat.quaternion`) canonicalization:
 * Normalize `(x,y,z,w)` and pick the sign (`q` or `-q`) whose first nonzero quantized
 * component in `(w,x,y,z)` order is positive. Returns quantized `[qx, qy, qz, qw]`.
 */
export function canonicalizeQuaternionQ(
  q: readonly [number, number, number, number]
): [number, number, number, number] {
  const [x, y, z, w] = q;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(w)) {
    throw new Error(`[rest-trs-v1] Non-finite quaternion component: [${q.join(', ')}]`);
  }
  const len = Math.hypot(x, y, z, w);
  if (len <= 0 || !Number.isFinite(len)) {
    throw new Error('[rest-trs-v1] Zero-length quaternion cannot be canonicalized');
  }

  let nx = x / len;
  let ny = y / len;
  let nz = z / len;
  let nw = w / len;

  const qwPre = quantizeTrsComponent(nw);
  const qxPre = quantizeTrsComponent(nx);
  const qyPre = quantizeTrsComponent(ny);
  const qzPre = quantizeTrsComponent(nz);

  let flip = false;
  for (const c of [qwPre, qxPre, qyPre, qzPre]) {
    if (c !== 0) {
      flip = c < 0;
      break;
    }
  }
  if (flip) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
    nw = -nw;
  }

  return [
    quantizeTrsComponent(nx),
    quantizeTrsComponent(ny),
    quantizeTrsComponent(nz),
    quantizeTrsComponent(nw)
  ];
}

function buildTrsRow(node: THREE.Object3D, boundaryNode: THREE.Object3D | null): RestTrsRow {
  const name = node === boundaryNode ? 'ChefRig' : node.name;
  let parentName: string | null = null;
  if (node !== boundaryNode && node.parent) {
    parentName = node.parent === boundaryNode ? 'ChefRig' : node.parent.name || null;
  }

  const pos = node.position;
  const quat = node.quaternion;
  const scale = node.scale;

  return [
    name,
    parentName,
    [quantizeTrsComponent(pos.x), quantizeTrsComponent(pos.y), quantizeTrsComponent(pos.z)],
    canonicalizeQuaternionQ([quat.x, quat.y, quat.z, quat.w]),
    [quantizeTrsComponent(scale.x), quantizeTrsComponent(scale.y), quantizeTrsComponent(scale.z)]
  ];
}

function sortRowsUnicode(rows: RestTrsRow[]): RestTrsRow[] {
  return rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

function findBoundaryRigNode(root: THREE.Object3D): THREE.Object3D | null {
  const exact = root.getObjectByName('ChefRig');
  if (exact) return exact;

  let foundPrefixed: THREE.Object3D | null = null;
  root.traverse((n) => {
    if (!foundPrefixed && n.name.startsWith('ChefRig_')) {
      foundPrefixed = n;
    }
  });
  if (foundPrefixed) return foundPrefixed;

  const jointRoot = root.getObjectByName('root');
  if (jointRoot?.parent) return jointRoot.parent;
  return root;
}

/**
 * Computes canonical `rest-trs-v1` `rigSignature` across `ChefRig`, all skin joints,
 * and every intervening node up to `ChefRig` (`contracts/rig-contract.json`).
 */
export async function computeRigSignature(root: THREE.Object3D): Promise<RigSignatureResult> {
  const boundary = findBoundaryRigNode(root);
  const included = new Set<THREE.Object3D>();
  if (boundary) {
    included.add(boundary);
  }

  root.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sk = obj as THREE.SkinnedMesh;
      if (sk.skeleton) {
        for (const bone of sk.skeleton.bones) {
          let cur: THREE.Object3D | null = bone;
          while (cur) {
            included.add(cur);
            if (cur === boundary) break;
            cur = cur.parent;
          }
        }
      }
    }
  });

  // Fallback for skeletal rigs where bones are present before SkinnedMesh binding check
  if (included.size <= 1) {
    root.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        let cur: THREE.Object3D | null = obj;
        while (cur) {
          included.add(cur);
          if (cur === boundary) break;
          cur = cur.parent;
        }
      }
    });
  }

  const seenNames = new Set<string>();
  const rows: RestTrsRow[] = [];
  for (const node of included) {
    const row = buildTrsRow(node, boundary);
    if (!row[0]) {
      throw new Error('[rest-trs-v1] Rig node missing unique name');
    }
    if (seenNames.has(row[0])) {
      throw new Error(`[rest-trs-v1] Duplicate rig node name '${row[0]}' in boundary set`);
    }
    seenNames.add(row[0]);
    rows.push(row);
  }

  sortRowsUnicode(rows);
  const compactJson = JSON.stringify(rows);
  const rigSignature = await sha256HexUtf8(compactJson);

  return {
    revision: 'rest-trs-v1',
    rigSignature,
    rowCount: rows.length,
    rows
  };
}

/**
 * Computes canonical `rest-trs-v1` `socketSignature` across present sockets
 * (`hand_r_socket`, `carry_socket`, `hat_pivot`) per `contracts/socket-contract.json`.
 */
export async function computeSocketSignature(root: THREE.Object3D): Promise<SocketSignatureResult> {
  const boundary = findBoundaryRigNode(root);
  const rows: RestTrsRow[] = [];

  for (const sockName of REQUIRED_SOCKET_NAMES) {
    const sock = root.getObjectByName(sockName);
    if (sock) {
      rows.push(buildTrsRow(sock, boundary));
    }
  }

  sortRowsUnicode(rows);
  const compactJson = JSON.stringify(rows);
  const socketSignature = await sha256HexUtf8(compactJson);

  return {
    revision: 'rest-trs-v1',
    socketSignature,
    rows
  };
}

/**
 * Computes deterministic `geometryHash` across non-helper chef meshes.
 */
export async function computeGeometryHash(root: THREE.Object3D): Promise<GeometryHashResult> {
  const entries: {
    name: string;
    vertices: number;
    triangles: number;
    checksum: number;
  }[] = [];

  let totalTriangles = 0;
  let totalVertices = 0;

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const lower = mesh.name.toLowerCase();
    if (
      lower.includes('forward_arrow') ||
      lower.includes('unit_marker') ||
      lower.includes('gripprobe') ||
      lower.includes('contactshadow')
    ) {
      return;
    }

    const posAttr = mesh.geometry.getAttribute('position');
    const idxAttr = mesh.geometry.index;
    const vCount = posAttr ? posAttr.count : 0;
    const tCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(vCount / 3);
    totalVertices += vCount;
    totalTriangles += tCount;

    let acc = 0;
    if (posAttr) {
      const sampleStep = Math.max(1, Math.floor(posAttr.count / 64));
      for (let i = 0; i < posAttr.count; i += sampleStep) {
        acc +=
          quantizeTrsComponent(posAttr.getX(i)) +
          quantizeTrsComponent(posAttr.getY(i)) * 3 +
          quantizeTrsComponent(posAttr.getZ(i)) * 7;
      }
    }

    entries.push({
      name: mesh.name || `mesh_${entries.length}`,
      vertices: vCount,
      triangles: tCount,
      checksum: acc
    });
  });

  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const geometryHash = await sha256HexUtf8(JSON.stringify(entries));

  return {
    geometryHash,
    meshCount: entries.length,
    triangleCount: totalTriangles,
    vertexCount: totalVertices
  };
}

