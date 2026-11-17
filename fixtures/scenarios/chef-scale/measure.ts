import { Box3, Camera, Group, Mesh, Object3D, Vector3 } from 'three';

export const frame = { width: 1280, height: 720 } as const;
export const stagePoint = new Vector3(-2.5, 0, 1.5);

// Measure the visible, posed triangles. Projecting an axis-aligned bounding box would
// count empty corners as silhouette and bias the result for differently shaped hats.
export function measure(root: Object3D, camera: Camera) {
  const bounds = new Box3();
  const v = new Vector3();
  let low = Infinity, high = -Infinity, triangles = 0;
  root.updateMatrixWorld(true);
  root.traverseVisible(node => {
    if (!(node instanceof Mesh)) return;
    const geometry = node.geometry;
    const position = geometry.getAttribute('position');
    const index = geometry.index;
    const count = index?.count ?? position.count;
    triangles += count / 3;
    const visited = new Uint8Array(position.count);
    for (let i = 0; i < count; i++) {
      const vertex = index ? index.getX(i) : i;
      if (visited[vertex]) continue;
      visited[vertex] = 1;
      node.getVertexPosition(vertex, v).applyMatrix4(node.matrixWorld);
      bounds.expandByPoint(v);
      v.project(camera);
      low = Math.min(low, v.y);
      high = Math.max(high, v.y);
    }
  });
  if (bounds.isEmpty() || high <= low) throw new Error('화면에 표시할 셰프 메시가 없습니다.');
  return { worldHeight: bounds.max.y - bounds.min.y, floorY: bounds.min.y,
    screenHeight: (high-low) * frame.height / 2, triangles };
}

export function positionChef(actor: Group, sourceFloor: number, scale: number) {
  actor.scale.setScalar(scale);
  actor.position.copy(stagePoint);
  actor.position.y -= sourceFloor * scale;
  actor.updateMatrixWorld(true);
}
