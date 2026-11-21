import * as THREE from 'three';
import type { RoundtripFixtureInspection } from '../../../src/visual/assets/AssetStore';

export interface FixtureSpec {
  clip: string;
  source_fps: number;
  frames_inclusive: [number, number];
  duration_seconds: number;
  loop: boolean;
  root_motion: boolean;
  contract_rev: string;
}

function node(scene: THREE.Group, name: string): THREE.Object3D {
  const found = scene.getObjectByName(name);
  if (!found) throw new Error('GLB 노드를 찾을 수 없습니다. ' + name);
  return found;
}

const point = (object: THREE.Object3D) => object.getWorldPosition(new THREE.Vector3());
const round = (value: number) => Number(value.toFixed(7));
const xyz = (v: THREE.Vector3) => v.toArray().map(round);
const bounds = (object: THREE.Object3D) => new THREE.Box3().setFromObject(object, true);

export function inspectWalk(info: RoundtripFixtureInspection, spec: FixtureSpec) {
  const scene = info.scene;
  const [first, last] = spec.frames_inclusive;
  const clip = info.animations.find(a => a.name === spec.clip);
  if (!clip || !(spec.source_fps > 0 && last > first)) throw new Error('인계 명세의 프레임과 클립을 확인하세요.');
  scene.updateMatrixWorld(true);
  const marker = bounds(node(scene, 'unit_marker_1u'));
  const tip = bounds(node(scene, 'forward_arrow_tip'));
  const shaft = bounds(node(scene, 'forward_arrow_shaft'));
  const root = node(scene, 'root');
  const socket = node(scene, 'hand_r_socket');
  const prop = node(scene, 'GripProbe');
  const soleAtRest = bounds(node(scene, 'ChefFixtureBody')).min.y;
  const originAtRest = point(root);
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  node(scene, 'ChefFixtureBody').traverse(object => {
    if (object instanceof THREE.SkinnedMesh) skinnedMeshes.push(object);
  });
  if (!skinnedMeshes.length) throw new Error('셰프의 스킨 메시가 없습니다.');

  const mixer = new THREE.AnimationMixer(scene);
  const action = mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true;
  function pose(t: number) {
    // Reset the action so seeking back from the final clamped frame is reversible.
    action.reset().play();
    mixer.setTime(Math.min(clip!.duration, t));
    scene.updateMatrixWorld(true);
  }

  const frames = [];
  const baseline: THREE.Vector3[] = [];
  const vertex = new THREE.Vector3();
  const frameBounds = new THREE.Box3();
  let peakSkinDelta = 0;
  let maxRootDrift = 0;
  let maxGripError = 0;
  let maxSocketTravel = 0;
  let firstSocket = new THREE.Vector3();
  for (let frame = first; frame <= last; frame++) {
    const t = (frame - first) / spec.source_fps;
    pose(t);
    frameBounds.makeEmpty();
    let i = 0;
    let skinDelta = 0;
    for (const mesh of skinnedMeshes) {
      for (let n = 0; n < mesh.geometry.getAttribute('position').count; n++, i++) {
        mesh.getVertexPosition(n, vertex).applyMatrix4(mesh.matrixWorld);
        frameBounds.expandByPoint(vertex);
        if (frame === first) baseline.push(vertex.clone());
        else skinDelta = Math.max(skinDelta, vertex.distanceTo(baseline[i]));
      }
    }
    const socketWorld = point(socket);
    if (frame === first) firstSocket = socketWorld.clone();
    const probeWorld = point(prop);
    maxSocketTravel = Math.max(maxSocketTravel, socketWorld.distanceTo(firstSocket));
    maxGripError = Math.max(maxGripError, socketWorld.distanceTo(probeWorld));
    maxRootDrift = Math.max(maxRootDrift, point(root).distanceTo(originAtRest));
    peakSkinDelta = Math.max(peakSkinDelta, skinDelta);
    frames.push({ frame, timeSec:round(t), minSkinY:round(frameBounds.min.y),
      vertexDeltaFromFirst:round(skinDelta), socketXYZ:xyz(socketWorld), propXYZ:xyz(probeWorld) });
  }
  const epsilon = 0.0001;
  const end = frames[frames.length - 1];
  const height = marker.max.y - marker.min.y;
  const forwardZ = tip.max.z - shaft.min.z;
  const checks = {
    oneUnitVerticalMarker:Math.abs(height - 1) < epsilon && Math.abs(marker.min.y) < epsilon,
    forwardArrowPositiveZ:tip.max.z > shaft.max.z && shaft.min.z > 0 && tip.max.x > 0 && tip.min.x < 0,
    originAndSolesAtRest:Math.abs(soleAtRest) < epsilon && originAtRest.length() < epsilon,
    walkDuration:Math.abs(clip.duration-spec.duration_seconds) < epsilon &&
      Math.abs((last-first)/spec.source_fps-spec.duration_seconds) < epsilon,
    fixedMotionRoot:!spec.root_motion && maxRootDrift < epsilon,
    deformedSkin:peakSkinDelta > epsilon,
    loopCloses:spec.loop && end.vertexDeltaFromFirst < epsilon,
    attachedPropTracksRightHand:socket.parent?.name === 'hand_R' && prop.parent === socket &&
      maxGripError < epsilon && maxSocketTravel > epsilon
  };
  const report = {
    asset:info.url, glbSha256:info.sha256, contract:spec.contract_rev, clip:clip.name,
    durationSec:clip.duration, checks, epsilonU:epsilon, markerHeightU:round(height),
    arrowExtentZ:round(forwardZ), originAtRest:xyz(originAtRest), soleAtRestY:round(soleAtRest),
    minAnimatedSkinY:Math.min(...frames.map(f => f.minSkinY)),
    maxAnimatedMinSkinY:Math.max(...frames.map(f => f.minSkinY)),
    skinnedPrimitives:skinnedMeshes.length, verticesSampledPerFrame:baseline.length,
    maxVertexDeltaU:round(peakSkinDelta), loopEndVertexDeltaU:end.vertexDeltaFromFirst,
    maxRootDriftU:round(maxRootDrift), maxProbeSocketDistanceU:round(maxGripError),
    maxSocketTravelU:round(maxSocketTravel), frames
  };
  pose(0);
  return { report, pose, dispose() { mixer.stopAllAction(); mixer.uncacheRoot(scene); } };
}
