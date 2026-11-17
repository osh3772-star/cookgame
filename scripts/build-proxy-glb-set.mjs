/**
 * scripts/build-proxy-glb-set.mjs
 *
 * Generates the W-owned PROXY glTF 2.0 binary asset bundle (`public/assets/sets/proxy-v0.1/`)
 * so the entire Web 3D runtime (GLTFLoader, SkeletonUtils.clone, AnimationMixer, 3 sockets,
 * 8 clips, prop grip/rest anchors, chop whole->chopped swap, and SHA-256 verification) runs
 * through the exact production binary `.glb` code path while awaiting final Blender assets
 * from Leads C, E, and M.
 *
 * Marked strictly `"isProxy": true` per Overcooked2_Web3D_Visual_Motion_Design_v0.3.md (A3.6, E5).
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Polyfill FileReader for Three.js GLTFExporter in pure Node.js
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    constructor() {
      this.result = null;
      this.onloadend = null;
      this.onload = null;
      this.onerror = null;
    }
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((ab) => {
        this.result = ab;
        if (this.onload) this.onload({ target: this });
        if (this.onloadend) this.onloadend({ target: this });
      }).catch((err) => {
        if (this.onerror) this.onerror(err);
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((ab) => {
        const b64 = Buffer.from(ab).toString('base64');
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
        if (this.onload) this.onload({ target: this });
        if (this.onloadend) this.onloadend({ target: this });
      }).catch((err) => {
        if (this.onerror) this.onerror(err);
      });
    }
  };
}

const ROOT_DIR = process.cwd();
const OUT_SET_ID = 'proxy-v0.1';
const OUT_DIR = path.join(ROOT_DIR, 'public', 'assets', 'sets', OUT_SET_ID);

function sha256Hex(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function paintGeometry(geom, hexColor, boneIdxA = 0, weightA = 1.0, boneIdxB = 0, weightB = 0.0) {
  const nonIndexed = geom.index ? geom.toNonIndexed() : geom.clone();
  // Strip tangents/uvs if inconsistent so mergeGeometries succeeds cleanly
  nonIndexed.deleteAttribute('uv');
  const count = nonIndexed.attributes.position.count;
  const color = new THREE.Color(hexColor);
  const colors = new Float32Array(count * 3);
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    colors[i * 3 + 0] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;

    skinIndices[i * 4 + 0] = boneIdxA;
    skinIndices[i * 4 + 1] = boneIdxB;
    skinIndices[i * 4 + 2] = 0;
    skinIndices[i * 4 + 3] = 0;

    skinWeights[i * 4 + 0] = weightA;
    skinWeights[i * 4 + 1] = weightB;
    skinWeights[i * 4 + 2] = 0;
    skinWeights[i * 4 + 3] = 0;
  }

  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIndexed.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  nonIndexed.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return nonIndexed;
}

function skinnedPart(geom, boneIdx) {
  const nonIndexed = geom.index ? geom.toNonIndexed() : geom.clone();
  nonIndexed.deleteAttribute('uv');
  const count = nonIndexed.attributes.position.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    skinIndices[i * 4 + 0] = boneIdx;
    skinWeights[i * 4 + 0] = 1.0;
  }
  nonIndexed.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  nonIndexed.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return nonIndexed;
}

function quatFromEulerDeg(rx, ry, rz) {
  const e = new THREE.Euler(
    THREE.MathUtils.degToRad(rx),
    THREE.MathUtils.degToRad(ry),
    THREE.MathUtils.degToRad(rz),
    'XYZ'
  );
  const q = new THREE.Quaternion().setFromEuler(e);
  return [q.x, q.y, q.z, q.w];
}

function buildQuatTrack(boneName, times, eulerFramesDeg) {
  const values = [];
  for (const [rx, ry, rz] of eulerFramesDeg) {
    values.push(...quatFromEulerDeg(rx, ry, rz));
  }
  return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
}

function buildPosTrack(boneName, times, posFrames) {
  const values = [];
  for (const [x, y, z] of posFrames) {
    values.push(x, y, z);
  }
  return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, values);
}

/**
 * 1. Build Chef GLB (`1.30u` tall, +Z forward, origin [0,0,0] between feet, 3 sockets, 8 clips)
 */
function createChefAsset() {
  const scene = new THREE.Scene();
  scene.name = 'ChefScene';

  const rigGroup = new THREE.Group();
  rigGroup.name = 'ChefRig';
  scene.add(rigGroup);

  // Bone indices and hierarchy matching character-spec.md
  const boneDefs = [
    { name: 'root', parent: -1, pos: [0, 0, 0] },              // 0
    { name: 'pelvis', parent: 0, pos: [0, 0.26, 0] },          // 1
    { name: 'spine', parent: 1, pos: [0, 0.12, 0] },           // 2 (Y=0.38)
    { name: 'chest', parent: 2, pos: [0, 0.12, 0] },           // 3 (Y=0.50)
    { name: 'neck', parent: 3, pos: [0, 0.11, 0] },            // 4 (Y=0.61)
    { name: 'head', parent: 4, pos: [0, 0.05, 0] },            // 5 (Y=0.66)
    { name: 'hat_bone', parent: 5, pos: [0, 0.40, 0] },        // 6 (Y=1.06)
    { name: 'clavicle_L', parent: 3, pos: [0.11, 0.07, 0] },   // 7 (X=+0.11 left in +Z forward)
    { name: 'upper_arm_L', parent: 7, pos: [0.09, -0.01, 0] }, // 8 (X=+0.20, Y=0.56)
    { name: 'forearm_L', parent: 8, pos: [0.08, -0.10, 0.02] },// 9 (X=+0.28, Y=0.46)
    { name: 'hand_L', parent: 9, pos: [0.05, -0.09, 0.04] },   // 10 (X=+0.33, Y=0.37, Z=0.06)
    { name: 'clavicle_R', parent: 3, pos: [-0.11, 0.07, 0] },  // 11 (X=-0.11 right in +Z forward)
    { name: 'upper_arm_R', parent: 11, pos: [-0.09, -0.01, 0] },// 12
    { name: 'forearm_R', parent: 12, pos: [-0.08, -0.10, 0.02] },// 13
    { name: 'hand_R', parent: 13, pos: [-0.05, -0.09, 0.04] }, // 14 (X=-0.33, Y=0.37, Z=0.06)
    { name: 'thigh_L', parent: 1, pos: [0.10, -0.04, 0] },     // 15 (X=+0.10, Y=0.22)
    { name: 'shin_L', parent: 15, pos: [0, -0.11, 0] },        // 16 (Y=0.11)
    { name: 'foot_L', parent: 16, pos: [0, -0.08, 0.03] },     // 17 (Y=0.03)
    { name: 'thigh_R', parent: 1, pos: [-0.10, -0.04, 0] },    // 18
    { name: 'shin_R', parent: 18, pos: [0, -0.11, 0] },        // 19
    { name: 'foot_R', parent: 19, pos: [0, -0.08, 0.03] }      // 20
  ];

  const bones = boneDefs.map((def) => {
    const b = new THREE.Bone();
    b.name = def.name;
    b.position.set(def.pos[0], def.pos[1], def.pos[2]);
    b.scale.set(1, 1, 1);
    return b;
  });

  boneDefs.forEach((def, idx) => {
    if (def.parent === -1) {
      rigGroup.add(bones[idx]);
    } else {
      bones[def.parent].add(bones[idx]);
    }
  });

  // Attach the 3 contract sockets (with minimal hidden/tiny anchor stability and scale=[1,1,1])
  const handRSocket = new THREE.Object3D();
  handRSocket.name = 'hand_r_socket';
  handRSocket.position.set(0.0, -0.02, 0.07);
  bones[14].add(handRSocket); // parent: hand_R

  const carrySocket = new THREE.Object3D();
  carrySocket.name = 'carry_socket';
  carrySocket.position.set(0.0, 0.10, 0.32);
  bones[3].add(carrySocket); // parent: chest

  const hatPivot = new THREE.Object3D();
  hatPivot.name = 'hat_pivot';
  hatPivot.position.set(0.0, 0.40, 0.0);
  bones[5].add(hatPivot); // parent: head

  // Note: GLTFExporter prunes empty leaf Object3Ds ONLY if nothing references them?
  // Let's attach a tiny invisible/zero-area or micro-anchor userData OR child node check:
  // Actually GLTFExporter exports all Object3D nodes in the hierarchy! We also verify via GLTFLoader roundtrip below.

  rigGroup.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);

  // --- Shared Base Geometry (Hat, Head, Face, Apron, Trousers, Clogs, Mitten Hands) ---
  const sharedParts = [];

  // Clogs (feet 17, 20): Y = 0.00..0.09
  const clogL = new THREE.BoxGeometry(0.13, 0.08, 0.21);
  clogL.translate(0.10, 0.04, 0.03);
  sharedParts.push(paintGeometry(clogL, '#543624', 17, 1.0));

  const clogR = new THREE.BoxGeometry(0.13, 0.08, 0.21);
  clogR.translate(-0.10, 0.04, 0.03);
  sharedParts.push(paintGeometry(clogR, '#543624', 20, 1.0));

  // Trousers (thighs/shins 15,16,18,19): Y = 0.08..0.28
  const legL = new THREE.CylinderGeometry(0.075, 0.065, 0.19, 12);
  legL.translate(0.10, 0.17, 0.0);
  sharedParts.push(paintGeometry(legL, '#1E2638', 15, 0.6, 16, 0.4));

  const legR = new THREE.CylinderGeometry(0.075, 0.065, 0.19, 12);
  legR.translate(-0.10, 0.17, 0.0);
  sharedParts.push(paintGeometry(legR, '#1E2638', 18, 0.6, 19, 0.4));

  const pelvisShorts = new THREE.CylinderGeometry(0.185, 0.175, 0.10, 16);
  pelvisShorts.translate(0, 0.27, 0);
  sharedParts.push(paintGeometry(pelvisShorts, '#1E2638', 1, 1.0));

  // White Waist Apron + belt wrap (pelvis/spine): Y = 0.20..0.41
  const apronBelt = new THREE.CylinderGeometry(0.202, 0.202, 0.035, 18);
  apronBelt.translate(0, 0.39, 0);
  sharedParts.push(paintGeometry(apronBelt, '#F0EEE9', 2, 1.0));

  const apronFront = new THREE.BoxGeometry(0.29, 0.19, 0.04);
  apronFront.translate(0, 0.29, 0.185);
  sharedParts.push(paintGeometry(apronFront, '#F4F3EF', 1, 0.7, 2, 0.3));

  // Head (bone 5): Y = 0.63..1.05 (radius ~0.22)
  const headSphere = new THREE.SphereGeometry(0.22, 20, 16);
  headSphere.scale(1.04, 0.96, 0.96);
  headSphere.translate(0, 0.84, 0.01);
  sharedParts.push(paintGeometry(headSphere, '#F0B895', 5, 1.0));

  // Ears
  const earL = new THREE.SphereGeometry(0.048, 10, 8);
  earL.translate(0.225, 0.83, 0.0);
  sharedParts.push(paintGeometry(earL, '#E8A882', 5, 1.0));
  const earR = new THREE.SphereGeometry(0.048, 10, 8);
  earR.translate(-0.225, 0.83, 0.0);
  sharedParts.push(paintGeometry(earR, '#E8A882', 5, 1.0));

  // Cute Nose & Eyes (+Z forward face!)
  const nose = new THREE.SphereGeometry(0.036, 10, 8);
  nose.translate(0, 0.82, 0.225);
  sharedParts.push(paintGeometry(nose, '#E59872', 5, 1.0));

  const eyeL = new THREE.SphereGeometry(0.024, 8, 8);
  eyeL.scale(0.85, 1.25, 0.6);
  eyeL.translate(0.075, 0.86, 0.208);
  sharedParts.push(paintGeometry(eyeL, '#261811', 5, 1.0));

  const eyeR = new THREE.SphereGeometry(0.024, 8, 8);
  eyeR.scale(0.85, 1.25, 0.6);
  eyeR.translate(-0.075, 0.86, 0.208);
  sharedParts.push(paintGeometry(eyeR, '#261811', 5, 1.0));

  // Hair cap on back/sides of head
  const hairBack = new THREE.SphereGeometry(0.224, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
  hairBack.rotateX(-0.35);
  hairBack.translate(0, 0.855, -0.015);
  sharedParts.push(paintGeometry(hairBack, '#4A2E20', 5, 1.0));

  // Toque Chef Hat (weighted to hat_bone = 6, tilted 8 deg backward per D02!)
  const hatGroupGeomParts = [];
  const hatBand = new THREE.CylinderGeometry(0.195, 0.185, 0.085, 20);
  hatBand.translate(0, 1.07, 0);
  hatGroupGeomParts.push(hatBand);

  const hatCrown = new THREE.SphereGeometry(0.235, 20, 14);
  hatCrown.scale(1.02, 0.72, 0.98);
  hatCrown.rotateX(THREE.MathUtils.degToRad(-8));
  hatCrown.translate(0, 1.19, -0.02);
  hatGroupGeomParts.push(hatCrown);

  for (const hg of hatGroupGeomParts) {
    sharedParts.push(paintGeometry(hg, '#F7F6F2', 6, 1.0));
  }

  // Oversized Mitten Hands (hand_L = 10, hand_R = 14, diameter 0.16u)
  const handPalmL = new THREE.SphereGeometry(0.078, 12, 10);
  handPalmL.translate(0.33, 0.36, 0.06);
  sharedParts.push(paintGeometry(handPalmL, '#F0B895', 10, 1.0));

  const thumbL = new THREE.SphereGeometry(0.036, 8, 8);
  thumbL.translate(0.28, 0.38, 0.11);
  sharedParts.push(paintGeometry(thumbL, '#F0B895', 10, 1.0));

  const handPalmR = new THREE.SphereGeometry(0.078, 12, 10);
  handPalmR.translate(-0.33, 0.36, 0.06);
  sharedParts.push(paintGeometry(handPalmR, '#F0B895', 14, 1.0));

  const thumbR = new THREE.SphereGeometry(0.036, 8, 8);
  thumbR.translate(-0.28, 0.38, 0.11);
  sharedParts.push(paintGeometry(thumbR, '#F0B895', 14, 1.0));

  const sharedGeom = mergeGeometries(sharedParts, false);
  const sharedMat = new THREE.MeshStandardMaterial({
    name: 'mat_chef_shared_base',
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.0
  });
  const sharedSkinnedMesh = new THREE.SkinnedMesh(sharedGeom, sharedMat);
  sharedSkinnedMesh.name = 'ChefSharedMesh';
  sharedSkinnedMesh.castShadow = true;
  sharedSkinnedMesh.receiveShadow = true;
  rigGroup.add(sharedSkinnedMesh);
  sharedSkinnedMesh.bind(skeleton);

  // --- Team Tint Jacket & Sleeves Mesh (`mat_chef_cloth_tint`, pure uniform color so per-chef tinting works cleanly!) ---
  const tintParts = [];

  const jacketTorso = new THREE.CylinderGeometry(0.175, 0.198, 0.25, 18);
  jacketTorso.translate(0, 0.50, 0);
  tintParts.push(skinnedPart(jacketTorso, 3));

  const jacketCollar = new THREE.CylinderGeometry(0.135, 0.155, 0.05, 16);
  jacketCollar.translate(0, 0.625, 0);
  tintParts.push(skinnedPart(jacketCollar, 3));

  // Double-breasted buttons (2x2)
  for (const bx of [-0.045, 0.045]) {
    for (const by of [0.47, 0.55]) {
      const btn = new THREE.SphereGeometry(0.016, 8, 6);
      btn.translate(bx, by, 0.188);
      tintParts.push(skinnedPart(btn, 3));
    }
  }

  // Left & Right Sleeves
  const upperArmGeomL = new THREE.CapsuleGeometry(0.058, 0.10, 6, 10);
  upperArmGeomL.rotateZ(THREE.MathUtils.degToRad(-36));
  upperArmGeomL.translate(0.23, 0.52, 0.01);
  tintParts.push(skinnedPart(upperArmGeomL, 8));

  const forearmGeomL = new THREE.CapsuleGeometry(0.055, 0.08, 6, 10);
  forearmGeomL.rotateZ(THREE.MathUtils.degToRad(-24));
  forearmGeomL.rotateX(THREE.MathUtils.degToRad(18));
  forearmGeomL.translate(0.295, 0.43, 0.035);
  tintParts.push(skinnedPart(forearmGeomL, 9));

  const upperArmGeomR = new THREE.CapsuleGeometry(0.058, 0.10, 6, 10);
  upperArmGeomR.rotateZ(THREE.MathUtils.degToRad(36));
  upperArmGeomR.translate(-0.23, 0.52, 0.01);
  tintParts.push(skinnedPart(upperArmGeomR, 12));

  const forearmGeomR = new THREE.CapsuleGeometry(0.055, 0.08, 6, 10);
  forearmGeomR.rotateZ(THREE.MathUtils.degToRad(24));
  forearmGeomR.rotateX(THREE.MathUtils.degToRad(18));
  forearmGeomR.translate(-0.295, 0.43, 0.035);
  tintParts.push(skinnedPart(forearmGeomR, 13));

  const tintGeom = mergeGeometries(tintParts, false);
  const tintMat = new THREE.MeshStandardMaterial({
    name: 'mat_chef_cloth_tint',
    color: new THREE.Color('#2B6CB0'),
    roughness: 0.85,
    metalness: 0.0
  });
  const tintSkinnedMesh = new THREE.SkinnedMesh(tintGeom, tintMat);
  tintSkinnedMesh.name = 'ChefJacketTintMesh';
  tintSkinnedMesh.castShadow = true;
  tintSkinnedMesh.receiveShadow = true;
  rigGroup.add(tintSkinnedMesh);
  tintSkinnedMesh.bind(skeleton);

  // Forward direction indicator (+Z arrow on ground for T04/T06/V01 orientation verification)
  const arrowShaft = new THREE.BoxGeometry(0.04, 0.015, 0.22);
  arrowShaft.translate(0, 0.01, 0.26);
  const arrowHead = new THREE.ConeGeometry(0.065, 0.12, 4);
  arrowHead.rotateX(Math.PI / 2);
  arrowHead.translate(0, 0.01, 0.41);
  const arrowGeom = mergeGeometries([arrowShaft.toNonIndexed(), arrowHead.toNonIndexed()], false);
  const arrowMat = new THREE.MeshStandardMaterial({ name: 'mat_forward_arrow', color: '#38BDF8', roughness: 0.5 });
  const forwardArrow = new THREE.Mesh(arrowGeom, arrowMat);
  forwardArrow.name = 'forward_arrow_gizmo';
  rigGroup.add(forwardArrow);

  // --- 8 Baked In-Place AnimationClips (zero ActorRoot translation!) ---
  const animations = [];

  // 1) idle (1.50s loop)
  animations.push(new THREE.AnimationClip('idle', 1.50, [
    buildPosTrack('pelvis', [0, 0.75, 1.50], [
      [0, 0.26, 0],
      [0, 0.274, 0],
      [0, 0.26, 0]
    ]),
    buildQuatTrack('chest', [0, 0.75, 1.50], [
      [0, 0, 0],
      [-3, 2, 0],
      [0, 0, 0]
    ]),
    buildQuatTrack('head', [0, 0.5, 1.0, 1.50], [
      [0, 0, 0],
      [2, 4, 0],
      [1, -4, 0],
      [0, 0, 0]
    ]),
    buildQuatTrack('upper_arm_L', [0, 0.75, 1.50], [[0, 0, 0], [4, 0, -4], [0, 0, 0]]),
    buildQuatTrack('upper_arm_R', [0, 0.75, 1.50], [[0, 0, 0], [4, 0, 4], [0, 0, 0]])
  ]));

  // 2) walk (0.60s loop)
  animations.push(new THREE.AnimationClip('walk', 0.60, [
    buildPosTrack('pelvis', [0, 0.15, 0.30, 0.45, 0.60], [
      [0, 0.26, 0],
      [0, 0.295, 0],
      [0, 0.26, 0],
      [0, 0.295, 0],
      [0, 0.26, 0]
    ]),
    buildQuatTrack('chest', [0, 0.15, 0.30, 0.45, 0.60], [
      [7, -6, -2],
      [9, 0, 0],
      [7, 6, 2],
      [9, 0, 0],
      [7, -6, -2]
    ]),
    buildQuatTrack('thigh_L', [0, 0.15, 0.30, 0.45, 0.60], [
      [-34, 0, 0], [0, 0, 0], [32, 0, 0], [0, 0, 0], [-34, 0, 0]
    ]),
    buildQuatTrack('thigh_R', [0, 0.15, 0.30, 0.45, 0.60], [
      [32, 0, 0], [0, 0, 0], [-34, 0, 0], [0, 0, 0], [32, 0, 0]
    ]),
    buildQuatTrack('shin_L', [0, 0.15, 0.30, 0.45, 0.60], [
      [12, 0, 0], [28, 0, 0], [8, 0, 0], [4, 0, 0], [12, 0, 0]
    ]),
    buildQuatTrack('shin_R', [0, 0.15, 0.30, 0.45, 0.60], [
      [8, 0, 0], [4, 0, 0], [12, 0, 0], [28, 0, 0], [8, 0, 0]
    ]),
    buildQuatTrack('upper_arm_L', [0, 0.30, 0.60], [
      [28, 0, 0], [-28, 0, 0], [28, 0, 0]
    ]),
    buildQuatTrack('upper_arm_R', [0, 0.30, 0.60], [
      [-28, 0, 0], [28, 0, 0], [-28, 0, 0]
    ])
  ]));

  // 3) carry_idle (1.50s loop — both hands cupping carry_socket at [0, 0.60, 0.32])
  animations.push(new THREE.AnimationClip('carry_idle', 1.50, [
    buildPosTrack('pelvis', [0, 0.75, 1.50], [
      [0, 0.26, 0],
      [0, 0.27, 0],
      [0, 0.26, 0]
    ]),
    buildQuatTrack('upper_arm_L', [0, 0.75, 1.50], [
      [-65, -32, -28], [-63, -32, -28], [-65, -32, -28]
    ]),
    buildQuatTrack('forearm_L', [0, 0.75, 1.50], [
      [-24, -22, -12], [-22, -22, -12], [-24, -22, -12]
    ]),
    buildQuatTrack('upper_arm_R', [0, 0.75, 1.50], [
      [-65, 32, 28], [-63, 32, 28], [-65, 32, 28]
    ]),
    buildQuatTrack('forearm_R', [0, 0.75, 1.50], [
      [-24, 22, 12], [-22, 22, 12], [-24, 22, 12]
    ])
  ]));

  // 4) carry_walk (0.64s loop — brisk legs + stabilized carry arms)
  animations.push(new THREE.AnimationClip('carry_walk', 0.64, [
    buildPosTrack('pelvis', [0, 0.16, 0.32, 0.48, 0.64], [
      [0, 0.26, 0],
      [0, 0.282, 0],
      [0, 0.26, 0],
      [0, 0.282, 0],
      [0, 0.26, 0]
    ]),
    buildQuatTrack('chest', [0, 0.32, 0.64], [
      [2, -2, 0], [2, 2, 0], [2, -2, 0]
    ]),
    buildQuatTrack('thigh_L', [0, 0.16, 0.32, 0.48, 0.64], [
      [-30, 0, 0], [0, 0, 0], [30, 0, 0], [0, 0, 0], [-30, 0, 0]
    ]),
    buildQuatTrack('thigh_R', [0, 0.16, 0.32, 0.48, 0.64], [
      [30, 0, 0], [0, 0, 0], [-30, 0, 0], [0, 0, 0], [30, 0, 0]
    ]),
    buildQuatTrack('upper_arm_L', [0, 0.32, 0.64], [
      [-66, -32, -28], [-64, -32, -28], [-66, -32, -28]
    ]),
    buildQuatTrack('forearm_L', [0, 0.64], [[-24, -22, -12], [-24, -22, -12]]),
    buildQuatTrack('upper_arm_R', [0, 0.32, 0.64], [
      [-66, 32, 28], [-64, 32, 28], [-66, 32, 28]
    ]),
    buildQuatTrack('forearm_R', [0, 0.64], [[-24, 22, 12], [-24, 22, 12]])
  ]));

  // 5) pickup (0.24s one-shot; grip at u=0.45 -> t=0.108s reaching counter height Y~0.72)
  animations.push(new THREE.AnimationClip('pickup', 0.24, [
    buildPosTrack('pelvis', [0, 0.108, 0.24], [
      [0, 0.26, 0], [0, 0.30, 0.04], [0, 0.26, 0]
    ]),
    buildQuatTrack('spine', [0, 0.108, 0.24], [
      [0, 0, 0], [-8, 0, 0], [0, 0, 0]
    ]),
    buildQuatTrack('upper_arm_L', [0, 0.108, 0.24], [
      [0, 0, 0], [-95, -28, -26], [-65, -32, -28]
    ]),
    buildQuatTrack('upper_arm_R', [0, 0.108, 0.24], [
      [0, 0, 0], [-95, 28, 26], [-65, 32, 28]
    ]),
    buildQuatTrack('forearm_L', [0, 0.108, 0.24], [
      [0, 0, 0], [-18, -20, -10], [-24, -22, -12]
    ]),
    buildQuatTrack('forearm_R', [0, 0.108, 0.24], [
      [0, 0, 0], [-18, 20, 10], [-24, 22, 12]
    ])
  ]));

  // 6) putdown (0.24s one-shot; release at u=0.45 -> t=0.108s onto counter height Y~0.72)
  animations.push(new THREE.AnimationClip('putdown', 0.24, [
    buildPosTrack('pelvis', [0, 0.108, 0.24], [
      [0, 0.26, 0], [0, 0.30, 0.04], [0, 0.26, 0]
    ]),
    buildQuatTrack('spine', [0, 0.108, 0.24], [
      [0, 0, 0], [-8, 0, 0], [0, 0, 0]
    ]),
    buildQuatTrack('upper_arm_L', [0, 0.108, 0.24], [
      [-65, -32, -28], [-95, -28, -26], [0, 0, 0]
    ]),
    buildQuatTrack('upper_arm_R', [0, 0.108, 0.24], [
      [-65, 32, 28], [-95, 28, 26], [0, 0, 0]
    ]),
    buildQuatTrack('forearm_L', [0, 0.108, 0.24], [
      [-24, -22, -12], [-18, -20, -10], [0, 0, 0]
    ]),
    buildQuatTrack('forearm_R', [0, 0.108, 0.24], [
      [-24, 22, 12], [-18, 20, 10], [0, 0, 0]
    ])
  ]));

  // 7) chop (0.32s loop; high raise at 0.09s -> crisp downward cleave at u=0.55 / 0.176s)
  animations.push(new THREE.AnimationClip('chop', 0.32, [
    buildQuatTrack('chest', [0, 0.09, 0.176, 0.32], [
      [0, 4, 0], [-8, -6, 0], [6, 8, 0], [0, 4, 0]
    ]),
    buildQuatTrack('upper_arm_R', [0, 0.09, 0.176, 0.32], [
      [-95, 26, 22], [-142, 18, 16], [-78, 30, 26], [-95, 26, 22]
    ]),
    buildQuatTrack('forearm_R', [0, 0.09, 0.176, 0.32], [
      [-20, 16, 8], [-35, 10, 4], [-6, 18, 10], [-20, 16, 8]
    ]),
    buildQuatTrack('upper_arm_L', [0, 0.176, 0.32], [
      [-75, -28, -24], [-78, -28, -24], [-75, -28, -24]
    ])
  ]));

  // 8) throw (0.30s one-shot; windup -> forward launch release at u=0.50 / 0.15s)
  animations.push(new THREE.AnimationClip('throw', 0.30, [
    buildQuatTrack('spine', [0, 0.075, 0.15, 0.30], [
      [0, 0, 0], [-16, 0, 0], [8, 0, 0], [0, 0, 0]
    ]),
    buildQuatTrack('upper_arm_L', [0, 0.075, 0.15, 0.30], [
      [-65, -32, -28], [-40, -20, -15], [-105, -24, -22], [0, 0, 0]
    ]),
    buildQuatTrack('upper_arm_R', [0, 0.075, 0.15, 0.30], [
      [-65, 32, 28], [-40, 20, 15], [-105, 24, 22], [0, 0, 0]
    ])
  ]));

  const rigSignature = sha256Hex(
    Buffer.from(JSON.stringify(boneDefs.map((b) => ({ name: b.name, parent: b.parent, pos: b.pos }))))
  );
  const socketSignature = sha256Hex(
    Buffer.from(
      JSON.stringify([
        { name: 'hand_r_socket', parent: 'hand_R', pos: [0, -0.02, 0.07] },
        { name: 'carry_socket', parent: 'chest', pos: [0, 0.02, 0.34] },
        { name: 'hat_pivot', parent: 'head', pos: [0, 0.40, 0] }
      ])
    )
  );
  const geometryHash = sha256Hex(
    Buffer.from(
      `${sharedGeom.attributes.position.count}:${tintGeom.attributes.position.count}:chef-proxy-v0.1`
    )
  );

  return { scene, animations, rigSignature, socketSignature, geometryHash };
}

/**
 * 2. Build Test Kitchen A GLB (`10 x 8` grid matching `design/map/layout-proposal.json`)
 */
function createKitchenAsset() {
  const scene = new THREE.Scene();
  scene.name = 'TestKitchenAScene';
  const root = new THREE.Group();
  root.name = 'KitchenRoot';
  scene.add(root);

  const matTileLight = new THREE.MeshStandardMaterial({ name: 'mat_floor_tile_light', color: '#C8BFB2', roughness: 0.78 });
  const matTileDark = new THREE.MeshStandardMaterial({ name: 'mat_floor_tile_dark', color: '#B9B0A2', roughness: 0.78 });
  const matSlab = new THREE.MeshStandardMaterial({ name: 'mat_floor_slab', color: '#6E665C', roughness: 0.85 });
  const matWall = new THREE.MeshStandardMaterial({ name: 'mat_wall_plaster', color: '#E5DFD3', roughness: 0.82 });
  const matCurb = new THREE.MeshStandardMaterial({ name: 'mat_curb', color: '#7A7267', roughness: 0.80 });
  const matCounterTop = new THREE.MeshStandardMaterial({ name: 'mat_wood_counter_top', color: '#D7B38C', roughness: 0.58 });
  const matCounterBody = new THREE.MeshStandardMaterial({ name: 'mat_wood_counter_body', color: '#8F6543', roughness: 0.65 });
  const matCrate = new THREE.MeshStandardMaterial({ name: 'mat_crate_wood', color: '#9E6B40', roughness: 0.66 });
  const matMetal = new THREE.MeshStandardMaterial({ name: 'mat_metal_brushed', color: '#C4CBD0', roughness: 0.32, metalness: 0.80 });
  const matBurner = new THREE.MeshStandardMaterial({ name: 'mat_burner_dark', color: '#272E38', roughness: 0.45, metalness: 0.5 });

  // Base slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.16, 8.4), matSlab);
  slab.position.set(0, -0.08, 0);
  slab.receiveShadow = true;
  root.add(slab);

  // 10x8 checkered tiles
  const lightTiles = [];
  const darkTiles = [];
  for (let col = 0; col < 10; col++) {
    for (let row = 0; row < 8; row++) {
      const x = -4.5 + col;
      const z = -3.5 + row;
      const g = new THREE.BoxGeometry(0.985, 0.02, 0.985);
      g.translate(x, -0.005, z);
      if ((col + row) % 2 === 0) lightTiles.push(g.toNonIndexed());
      else darkTiles.push(g.toNonIndexed());
    }
  }
  const meshLightTiles = new THREE.Mesh(mergeGeometries(lightTiles, false), matTileLight);
  meshLightTiles.receiveShadow = true;
  const meshDarkTiles = new THREE.Mesh(mergeGeometries(darkTiles, false), matTileDark);
  meshDarkTiles.receiveShadow = true;
  root.add(meshLightTiles, meshDarkTiles);

  // Perimeter: North & West half-walls (1.10u), South & East non-occluding curbs (0.15u)
  const wallN = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.10, 0.18), matWall);
  wallN.position.set(-0.1, 0.55, -4.09);
  wallN.castShadow = true;
  wallN.receiveShadow = true;

  const wallW = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.10, 8.0), matWall);
  wallW.position.set(-5.09, 0.55, 0.0);
  wallW.castShadow = true;
  wallW.receiveShadow = true;

  const curbS = new THREE.Mesh(new THREE.BoxGeometry(10.36, 0.15, 0.18), matCurb);
  curbS.position.set(0, 0.075, 4.09);
  curbS.receiveShadow = true;

  const curbE = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 8.18), matCurb);
  curbE.position.set(5.09, 0.075, -0.09);
  curbE.receiveShadow = true;
  root.add(wallN, wallW, curbS, curbE);

  function addStandardCounter(id, x, z) {
    const grp = new THREE.Group();
    grp.name = id;
    grp.position.set(x, 0, z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.72, 0.94), matCounterBody);
    body.position.set(0, 0.36, 0);
    body.castShadow = true;
    body.receiveShadow = true;

    const top = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.08, 0.99), matCounterTop);
    top.position.set(0, 0.76, 0);
    top.castShadow = true;
    top.receiveShadow = true;

    const surfaceAnchor = new THREE.Object3D();
    surfaceAnchor.name = `counter_surface__${id}`;
    surfaceAnchor.position.set(0, 0.80, 0);

    grp.add(body, top, surfaceAnchor);
    root.add(grp);
    return grp;
  }

  // North Row (col 0..9, row 0 -> z = -3.5)
  addStandardCounter('N0_corner_NW', -4.5, -3.5);
  addStandardCounter('N1_counter_aux_L', -3.5, -3.5);

  // N2 Stove
  {
    const grp = new THREE.Group();
    grp.name = 'N2_stove_pot';
    grp.position.set(-2.5, 0, -3.5);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.76, 0.96), matMetal);
    body.position.set(0, 0.38, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    const hob = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 16), matBurner);
    hob.position.set(0, 0.79, 0);
    const surf = new THREE.Object3D();
    surf.name = 'counter_surface__N2_stove_pot';
    surf.position.set(0, 0.80, 0);
    grp.add(body, hob, surf);
    root.add(grp);
  }

  addStandardCounter('N3_counter_prep', -1.5, -3.5);

  // N4-N5 Double Sink (x = 0.0, z = -3.5, width = 1.98)
  {
    const grp = new THREE.Group();
    grp.name = 'N4_N5_sink_double';
    grp.position.set(0.0, 0, -3.5);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.72, 0.94), matCounterBody);
    body.position.set(0, 0.36, 0);
    body.castShadow = true;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.08, 0.98), matMetal);
    rim.position.set(0, 0.76, 0);
    const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 8), matMetal);
    faucet.position.set(0, 0.92, -0.32);
    grp.add(body, rim, faucet);
    root.add(grp);
  }

  // N6, N7, N8 Ingredient Crates
  const crateSpecs = [
    { id: 'N6_crate_tomato', x: 1.5, color: '#E03C31' },
    { id: 'N7_crate_lettuce', x: 2.5, color: '#5BB344' },
    { id: 'N8_crate_mushroom', x: 3.5, color: '#C89F78' }
  ];
  for (const cs of crateSpecs) {
    const grp = new THREE.Group();
    grp.name = cs.id;
    grp.position.set(cs.x, 0, -3.5);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.78, 0.94), matCrate);
    box.position.set(0, 0.39, 0);
    box.castShadow = true;
    box.receiveShadow = true;
    const itemMat = new THREE.MeshStandardMaterial({ color: cs.color, roughness: 0.65 });
    for (const [ox, oz] of [[-0.2, -0.18], [0.2, -0.18], [-0.18, 0.18], [0.2, 0.18], [0, 0]]) {
      const item = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), itemMat);
      item.position.set(ox, 0.80, oz);
      grp.add(item);
    }
    const surf = new THREE.Object3D();
    surf.name = `counter_surface__${cs.id}`;
    surf.position.set(0, 0.80, 0);
    grp.add(box, surf);
    root.add(grp);
  }

  addStandardCounter('N9_corner_NE', 4.5, -3.5);

  // Center-Left Island (CL1 -2.5,-0.5 and CL2 -1.5,-0.5 chop station)
  addStandardCounter('CL1_counter_staging', -2.5, -0.5);
  {
    const chopCounter = addStandardCounter('CL2_chop_station', -1.5, -0.5);
    const boardMat = new THREE.MeshStandardMaterial({ name: 'mat_cutting_board', color: '#C69363', roughness: 0.60 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.52), boardMat);
    board.position.set(0, 0.82, 0.06);
    board.castShadow = true;
    board.receiveShadow = true;

    const workPoint = new THREE.Object3D();
    workPoint.name = 'work_point__CL2_chop_station';
    workPoint.position.set(0, 0.84, 0.08);
    chopCounter.add(board, workPoint);
  }

  // Center-Right Island (CR1 +1.5,-0.5 empty target and CR2 +2.5,-0.5 plate station)
  addStandardCounter('CR1_counter_empty_target', 1.5, -0.5);
  addStandardCounter('CR2_counter_plates', 2.5, -0.5);

  return { scene };
}

/**
 * 3. Build Props GLB (`knife`, `pot`, `plate`, and 3 whole + 3 chopped ingredients with `gripAnchor` & `restAnchor`)
 */
function createPropsAsset() {
  const scene = new THREE.Scene();
  scene.name = 'PropsLibraryScene';

  const matMetal = new THREE.MeshStandardMaterial({ name: 'mat_prop_metal', color: '#CBD5E1', roughness: 0.30, metalness: 0.82 });
  const matHandle = new THREE.MeshStandardMaterial({ name: 'mat_prop_handle', color: '#4A2E20', roughness: 0.72 });
  const matPlate = new THREE.MeshStandardMaterial({ name: 'mat_prop_plate', color: '#F5F4F0', roughness: 0.25 });
  const matSoup = new THREE.MeshStandardMaterial({ name: 'mat_prop_soup', color: '#F59E0B', roughness: 0.45 });

  function makePropGroup(propId, gripPos, restPos) {
    const g = new THREE.Group();
    g.name = propId;
    const grip = new THREE.Object3D();
    grip.name = 'gripAnchor';
    grip.position.set(...gripPos);
    const rest = new THREE.Object3D();
    rest.name = 'restAnchor';
    rest.position.set(...restPos);
    g.add(grip, rest);
    scene.add(g);
    return g;
  }

  // 1) Knife (1-handed tool: blade forward +Z, handle at origin)
  {
    const g = makePropGroup('knife', [0, 0, 0], [0, -0.02, 0]);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.14), matHandle);
    handle.position.set(0, 0, -0.03);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.24), matMetal);
    blade.position.set(0, 0.02, 0.15);
    blade.castShadow = true;
    g.add(handle, blade);
  }

  // 2) Pot (2-handed carry vessel)
  {
    const g = makePropGroup('pot', [0, 0.14, 0], [0, 0, 0]);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.28, 18), matMetal);
    body.position.set(0, 0.14, 0);
    body.castShadow = true;
    const soup = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 16), matSoup);
    soup.position.set(0, 0.26, 0);
    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.08), matHandle);
    earL.position.set(0.26, 0.22, 0);
    const earR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.08), matHandle);
    earR.position.set(-0.26, 0.22, 0);
    g.add(body, soup, earL, earR);
  }

  // 3) Plate
  {
    const g = makePropGroup('plate', [0, 0.03, 0], [0, 0, 0]);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.045, 20), matPlate);
    rim.position.set(0, 0.0225, 0);
    rim.castShadow = true;
    g.add(rim);
  }

  // 4) Ingredients: 3 Whole + 3 Chopped (matching restAnchor=[0,0,0] for seamless chop swap!)
  const ingDefs = [
    { base: 'tomato', wholeColor: '#E03C31', sliceColor: '#F26457', stemColor: '#2F855A' },
    { base: 'lettuce', wholeColor: '#5BB344', sliceColor: '#9BE077', stemColor: '#38A169' },
    { base: 'mushroom', wholeColor: '#B88B66', sliceColor: '#EDE4D8', stemColor: '#EDE4D8' }
  ];

  for (const ing of ingDefs) {
    const wholeGrp = makePropGroup(`${ing.base}_whole`, [0, 0.11, 0], [0, 0, 0]);
    const matW = new THREE.MeshStandardMaterial({ color: ing.wholeColor, roughness: 0.65 });
    const matS = new THREE.MeshStandardMaterial({ color: ing.stemColor, roughness: 0.70 });

    if (ing.base === 'mushroom') {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.11, 12), matS);
      stem.position.set(0, 0.055, 0);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), matW);
      cap.position.set(0, 0.10, 0);
      cap.castShadow = true;
      wholeGrp.add(stem, cap);
    } else {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), matW);
      ball.position.set(0, 0.13, 0);
      ball.castShadow = true;
      const topLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.08), matS);
      topLeaf.position.set(0, 0.26, 0);
      wholeGrp.add(ball, topLeaf);
    }

    const choppedGrp = makePropGroup(`${ing.base}_chopped`, [0, 0.04, 0], [0, 0, 0]);
    const matC = new THREE.MeshStandardMaterial({ color: ing.sliceColor, roughness: 0.65 });
    for (const [sx, sz, ry] of [[-0.07, -0.04, 0.2], [0.07, -0.03, -0.4], [0.0, 0.06, 0.5], [-0.02, 0.0, 0.0]]) {
      const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.035, 12), matC);
      slice.position.set(sx, 0.022, sz);
      slice.rotation.set(0.12, ry, -0.08);
      slice.castShadow = true;
      choppedGrp.add(slice);
    }
  }

  return { scene };
}

async function exportGlbBuffer(scene, animations = []) {
  const exporter = new GLTFExporter();
  const arrayBuffer = await exporter.parseAsync(scene, {
    binary: true,
    animations,
    onlyVisible: false,
    trs: true
  });
  return Buffer.from(arrayBuffer);
}

async function verifyChefGlbRoundtrip(glbBuffer) {
  const loader = new GLTFLoader();
  const arrayBuffer = glbBuffer.buffer.slice(glbBuffer.byteOffset, glbBuffer.byteOffset + glbBuffer.byteLength);
  const gltf = await loader.parseAsync(arrayBuffer, '');

  const requiredClips = ['idle', 'walk', 'carry_idle', 'carry_walk', 'pickup', 'putdown', 'chop', 'throw'];
  const loadedClipNames = gltf.animations.map((c) => c.name);
  for (const req of requiredClips) {
    if (!loadedClipNames.includes(req)) {
      throw new Error(`Roundtrip verification FAILED: missing clip '${req}' in chef.glb`);
    }
  }

  const requiredSockets = ['hand_r_socket', 'carry_socket', 'hat_pivot'];
  for (const sock of requiredSockets) {
    const obj = gltf.scene.getObjectByName(sock);
    if (!obj) {
      throw new Error(`Roundtrip verification FAILED: missing socket '${sock}' in chef.glb`);
    }
    let cur = obj;
    while (cur) {
      if (
        Math.abs(cur.scale.x - 1) > 1e-4 ||
        Math.abs(cur.scale.y - 1) > 1e-4 ||
        Math.abs(cur.scale.z - 1) > 1e-4
      ) {
        throw new Error(`Roundtrip verification FAILED: non-unit scale on '${cur.name}'`);
      }
      cur = cur.parent;
    }
  }

  return {
    clipCount: gltf.animations.length,
    socketsVerified: requiredSockets
  };
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  const chef = createChefAsset();
  const kitchen = createKitchenAsset();
  const props = createPropsAsset();

  const chefGlb = await exportGlbBuffer(chef.scene, chef.animations);
  const roundtrip = await verifyChefGlbRoundtrip(chefGlb);

  const kitchenGlb = await exportGlbBuffer(kitchen.scene, []);
  const propsGlb = await exportGlbBuffer(props.scene, []);

  const chefPath = path.join(OUT_DIR, 'chef.glb');
  const kitchenPath = path.join(OUT_DIR, 'kitchen.glb');
  const propsPath = path.join(OUT_DIR, 'props.glb');

  await fs.writeFile(chefPath, chefGlb);
  await fs.writeFile(kitchenPath, kitchenGlb);
  await fs.writeFile(propsPath, propsGlb);

  const chefHash = sha256Hex(chefGlb);
  const kitchenHash = sha256Hex(kitchenGlb);
  const propsHash = sha256Hex(propsGlb);

  // Clip Events JSON (E5: stores assetSetId + targetChefGlbSha256)
  const clipEvents = {
    schemaVersion: '1.0',
    assetSetId: OUT_SET_ID,
    targetChefGlbSha256: chefHash,
    referenceStatus: 'PROVISIONAL',
    clips: {
      idle: { loop: true, durationSec: 1.50, events: [] },
      walk: {
        loop: true,
        durationSec: 0.60,
        events: [
          { eventId: 'walk_step_l', kind: 'footstep', normalizedTime: 0.25, fxKind: 'walk_dust' },
          { eventId: 'walk_step_r', kind: 'footstep', normalizedTime: 0.75, fxKind: 'walk_dust' }
        ]
      },
      carry_idle: { loop: true, durationSec: 1.50, events: [] },
      carry_walk: {
        loop: true,
        durationSec: 0.64,
        events: [
          { eventId: 'cwalk_step_l', kind: 'footstep', normalizedTime: 0.25, fxKind: 'walk_dust' },
          { eventId: 'cwalk_step_r', kind: 'footstep', normalizedTime: 0.75, fxKind: 'walk_dust' }
        ]
      },
      pickup: {
        loop: false,
        durationSec: 0.24,
        events: [
          { eventId: 'pickup_grip', kind: 'grip', normalizedTime: 0.45, socketTarget: 'carry_socket' },
          { eventId: 'pickup_finish', kind: 'finish', normalizedTime: 1.0 }
        ]
      },
      putdown: {
        loop: false,
        durationSec: 0.24,
        events: [
          { eventId: 'putdown_release', kind: 'release', normalizedTime: 0.45 },
          { eventId: 'putdown_finish', kind: 'finish', normalizedTime: 1.0 }
        ]
      },
      chop: {
        loop: true,
        durationSec: 0.32,
        events: [
          { eventId: 'chop_impact', kind: 'impact', normalizedTime: 0.55, fxKind: 'chop_chips' }
        ]
      },
      throw: {
        loop: false,
        durationSec: 0.30,
        events: [
          { eventId: 'throw_release', kind: 'release', normalizedTime: 0.50, fxKind: 'throw_trail' },
          { eventId: 'throw_finish', kind: 'finish', normalizedTime: 1.0 }
        ]
      }
    }
  };
  const clipEventsBuf = Buffer.from(JSON.stringify(clipEvents, null, 2), 'utf-8');
  await fs.writeFile(path.join(OUT_DIR, 'clip-events.json'), clipEventsBuf);
  const clipEventsHash = sha256Hex(clipEventsBuf);

  // Proxy Prop Manifest inside W-owned asset set folder
  const propManifest = {
    schemaVersion: '1.0',
    isProxy: true,
    props: [
      { propId: 'knife', category: 'tool', defaultSocket: 'hand_r_socket', gripAnchor: { position: [0, 0, 0], quaternion: [0, 0, 0, 1] }, restAnchor: { position: [0, -0.02, 0], quaternion: [0, 0, 0, 1] } },
      { propId: 'pot', category: 'vessel', defaultSocket: 'carry_socket', gripAnchor: { position: [0, 0.14, 0], quaternion: [0, 0, 0, 1] }, restAnchor: { position: [0, 0, 0], quaternion: [0, 0, 0, 1] } },
      { propId: 'plate', category: 'vessel', defaultSocket: 'carry_socket', gripAnchor: { position: [0, 0.03, 0], quaternion: [0, 0, 0, 1] }, restAnchor: { position: [0, 0, 0], quaternion: [0, 0, 0, 1] } },
      { propId: 'tomato_whole', category: 'ingredient_whole', defaultSocket: 'carry_socket', gripAnchor: { position: [0, 0.11, 0], quaternion: [0, 0, 0, 1] }, restAnchor: { position: [0, 0, 0], quaternion: [0, 0, 0, 1] }, choppedVariantPropId: 'tomato_chopped' },
      { propId: 'tomato_chopped', category: 'ingredient_chopped', defaultSocket: 'carry_socket', gripAnchor: { position: [0, 0.04, 0], quaternion: [0, 0, 0, 1] }, restAnchor: { position: [0, 0, 0], quaternion: [0, 0, 0, 1] } },
      { propId: 'lettuce_whole', category: 'ingredient_whole', defaultSocket: 'carry_socket', gripAnchor: { position: [0, 0.11, 0], quaternion: [0, 0, 0, 1] }, restAnchor: { position: [0, 0, 0], quaternion: [0, 0, 0, 1] }, choppedVariantPropId: 'lettuce_chopped' },
      { propId: 'lettuce_chopped', category: 'ingredient_chopped', defaultSocket: 'carry_socket', gripAnchor: { position: [0, 0.04, 0], quaternion: [0, 0, 0, 1] }, restAnchor: { position: [0, 0, 0], quaternion: [0, 0, 0, 1] } },
      { propId: 'mushroom_whole', category: 'ingredient_whole', defaultSocket: 'carry_socket', gripAnchor: { position: [0, 0.11, 0], quaternion: [0, 0, 0, 1] }, restAnchor: { position: [0, 0, 0], quaternion: [0, 0, 0, 1] }, choppedVariantPropId: 'mushroom_chopped' },
      { propId: 'mushroom_chopped', category: 'ingredient_chopped', defaultSocket: 'carry_socket', gripAnchor: { position: [0, 0.04, 0], quaternion: [0, 0, 0, 1] }, restAnchor: { position: [0, 0, 0], quaternion: [0, 0, 0, 1] } }
    ]
  };
  const propManifestBuf = Buffer.from(JSON.stringify(propManifest, null, 2), 'utf-8');
  await fs.writeFile(path.join(OUT_DIR, 'prop-manifest.json'), propManifestBuf);
  const propManifestHash = sha256Hex(propManifestBuf);

  // Copy layout-proposal.json snapshot into proxy set as environment-manifest.json (W-owned set folder)
  const layoutBuf = await fs.readFile(path.join(ROOT_DIR, 'design', 'map', 'layout-proposal.json'));
  await fs.writeFile(path.join(OUT_DIR, 'environment-manifest.json'), layoutBuf);
  const envManifestHash = sha256Hex(layoutBuf);

  // AssetSetManifest (`asset-set.json` — does NOT include its own hash per E5!)
  const assetSetManifest = {
    assetSetId: OUT_SET_ID,
    schemaVersion: '1.0',
    isProxy: true,
    rigSignature: chef.rigSignature,
    geometryHash: chef.geometryHash,
    socketSignature: chef.socketSignature,
    environmentSpecRev: 'v0.3-provisional-1',
    files: [
      { path: `/assets/sets/${OUT_SET_ID}/chef.glb`, sha256: chefHash, role: 'chef_glb' },
      { path: `/assets/sets/${OUT_SET_ID}/kitchen.glb`, sha256: kitchenHash, role: 'kitchen_glb' },
      { path: `/assets/sets/${OUT_SET_ID}/props.glb`, sha256: propsHash, role: 'props_glb' },
      { path: `/assets/sets/${OUT_SET_ID}/clip-events.json`, sha256: clipEventsHash, role: 'clip_events' },
      { path: `/assets/sets/${OUT_SET_ID}/environment-manifest.json`, sha256: envManifestHash, role: 'environment_manifest' },
      { path: `/assets/sets/${OUT_SET_ID}/prop-manifest.json`, sha256: propManifestHash, role: 'prop_manifest' }
    ]
  };
  await fs.writeFile(
    path.join(OUT_DIR, 'asset-set.json'),
    Buffer.from(JSON.stringify(assetSetManifest, null, 2), 'utf-8')
  );

  // Active set pointer (`public/assets/active-set.json`)
  const activeSetPointer = {
    activeAssetSetId: OUT_SET_ID,
    manifestUrl: `/assets/sets/${OUT_SET_ID}/asset-set.json`,
    isProxy: true,
    updatedAt: '2026-11-16T22:20:00+09:00'
  };
  await fs.writeFile(
    path.join(ROOT_DIR, 'public', 'assets', 'active-set.json'),
    Buffer.from(JSON.stringify(activeSetPointer, null, 2), 'utf-8')
  );

  console.log(JSON.stringify({
    status: 'OK',
    assetSetId: OUT_SET_ID,
    isProxy: true,
    roundtrip,
    sizesBytes: {
      chefGlb: chefGlb.byteLength,
      kitchenGlb: kitchenGlb.byteLength,
      propsGlb: propsGlb.byteLength
    },
    hashes: {
      chefHash,
      kitchenHash,
      propsHash,
      clipEventsHash
    }
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
