import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { AssetStore, type BinaryFetcher } from '../assets/AssetStore';
import { inspectCandidateChefScene } from '../assets/CandidateChefInspector';
import {
  canonicalizeQuaternionQ,
  computeGeometryHash,
  computeRigSignature,
  computeSocketSignature,
  quantizeTrsComponent,
} from '../assets/rig-signature';
import { AttachmentSystem } from '../attachments/AttachmentSystem';
import { KitchenCameraRig } from '../camera/KitchenCameraRig';
import { ChefVisual } from '../chef/ChefVisual';
import { ProxyFxFallback } from '../host/ProxyFxFallback';
import { QualityManager } from '../host/QualityManager';
import { KitchenLighting } from '../lighting/KitchenLighting';
import { applyMaterialPresetsToRoot } from '../lighting/MaterialPresetApplier';
import { buildGreyboxKitchenFromFixture } from '../integration/KitchenDemoApp';
import { MovementController, type ActorTransformXZ } from '../movement/MovementController';
import { GateScenarioRunner } from '../preview/GateScenarioRunner';
import { PreviewController } from '../preview/PreviewController';
import { ActionEventDispatcher } from '../timeline/ActionEventDispatcher';
import { TimelineClock } from '../timeline/TimelineClock';
import { TrajectorySystem } from '../trajectories/TrajectorySystem';
import type { ChefColorVariant, ClipName, Vec3Tuple } from '../contracts-bridge';

const PUBLIC_ROOT = path.resolve(process.cwd(), 'public');
const FIXTURES_ROOT = path.resolve(process.cwd(), 'fixtures');

function createNodeDiskFetcher(): BinaryFetcher {
  return async (urlPath: string): Promise<ArrayBuffer> => {
    const cleanRel = urlPath.replace(/^\/+/, '');
    const fullPath = cleanRel.startsWith('fixtures/')
      ? path.join(process.cwd(), cleanRel)
      : path.join(PUBLIC_ROOT, cleanRel);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Disk Asset 404: ${urlPath} (${fullPath})`);
    }
    const buf = fs.readFileSync(fullPath);
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  };
}

function readJsonFixture<T>(relFixturePath: string): T {
  const full = path.join(FIXTURES_ROOT, relFixturePath);
  return JSON.parse(fs.readFileSync(full, 'utf8')) as T;
}

describe('Overcooked2 Web 3D Visual Runtime — Full D+W Verification Suite', () => {
  it('V01 / T05 / E5: loads proxy-v0.1 GLB set with SHA-256 verification and rejects invalid paths or tampered hashes', async () => {
    const fixture = readJsonFixture<{
      validManifestUrl: string;
      invalidManifestUrl: string;
      expectedClips: ClipName[];
      expectedSockets: string[];
    }>('web/loader-smoke.json');

    const store = new AssetStore(createNodeDiskFetcher());
    const proxyBundle = await store.loadSet(fixture.validManifestUrl);

    expect(proxyBundle.manifest.assetSetId).toBe('proxy-v0.1');
    expect(proxyBundle.manifest.isProxy).toBe(true);
    expect(proxyBundle.chefAnimations.map((a) => a.name).sort()).toEqual(
      [...fixture.expectedClips].sort()
    );
    expect(proxyBundle.propSpecs.size).toBe(9);

    const bundle = await store.loadActiveSet('/assets/active-set.json');
    expect(bundle.manifest.isProxy).toBe(true);
    expect(bundle.propSpecs.size).toBe(9);

    const chef1 = store.instantiateChef('chef_1', 'blue');
    for (const sockName of fixture.expectedSockets) {
      const sock = chef1.rigRoot.getObjectByName(sockName);
      expect(sock).toBeDefined();
      let cur: THREE.Object3D | null = sock ?? null;
      while (cur) {
        expect(cur.scale.x).toBeCloseTo(1, 5);
        expect(cur.scale.y).toBeCloseTo(1, 5);
        expect(cur.scale.z).toBeCloseTo(1, 5);
        cur = cur.parent;
      }
    }

    // Missing path must reject explicitly
    const badPathStore = new AssetStore(createNodeDiskFetcher());
    await expect(badPathStore.loadSet(fixture.invalidManifestUrl)).rejects.toThrow(/404/);

    // Tampered binary payload must reject with SHA-256 mismatch
    const baseFetcher = createNodeDiskFetcher();
    const corruptingFetcher: BinaryFetcher = async (urlPath) => {
      const ab = await baseFetcher(urlPath);
      if (urlPath.endsWith('chef.glb')) {
        const copy = ab.slice(0);
        const view = new Uint8Array(copy);
        view[view.length - 1] ^= 0xff;
        return copy;
      }
      return ab;
    };
    const corruptStore = new AssetStore(corruptingFetcher);
    await expect(corruptStore.loadSet(fixture.validManifestUrl)).rejects.toThrow(
      /Asset hash mismatch/
    );

    // T04 / G1 standalone roundtrip GLB inspection mode (requires 'walk', not all 8 clips)
    const roundtripInfo = await store.inspectRoundtripFixtureGlb(
      '/assets/sets/proxy-v0.1/chef.glb'
    );
    expect(roundtripInfo.hasWalkClip).toBe(true);
    expect(roundtripInfo.hasHandRSocket).toBe(true);

    // Real T04-v0.1 C submission roundtrip GLB inspection + SHA-256 verification
    const cRoundtrip = await store.inspectRoundtripFixtureGlb(
      '/fixtures/assets/roundtrip/roundtrip.glb',
      'de4f07a84a4b0ed2133c06b0ac554a554e555919da4b34e33234f128aca992fd'
    );
    expect(cRoundtrip.hasWalkClip).toBe(true);
    expect(cRoundtrip.hasHandRSocket).toBe(true);
    expect(cRoundtrip.hasOneUnitMarker).toBe(true);
    expect(cRoundtrip.hasForwardArrow).toBe(true);
    expect(cRoundtrip.scene.getObjectByName('GripProbe')?.parent?.name).toBe('hand_r_socket');

    store.dispose();
  });

  it('V02 / T07 / T26: keeps all 8 kitchen bounds corners strictly inside safe NDC across PC & Tablet Landscape/Portrait', () => {
    const rig = new KitchenCameraRig();
    const corners: Vec3Tuple[] = [];
    for (const x of [-5.45, 5.45]) {
      for (const y of [-0.2, 1.65]) {
        for (const z of [-4.45, 4.45]) {
          corners.push([x, y, z]);
        }
      }
    }

    const viewports = [
      { name: 'PC Landscape', w: 1280, h: 720, portrait: false },
      { name: 'Tablet Landscape', w: 1024, h: 768, portrait: false },
      { name: 'Tablet Portrait', w: 768, h: 1024, portrait: true },
      { name: 'Compact Portrait', w: 390, h: 844, portrait: true }
    ];

    for (const preset of ['ortho_default', 'persp_comparison_candidate'] as const) {
      rig.setPreset(preset);
      for (const vp of viewports) {
        const state = rig.resize(vp.w, vp.h);
        expect(state.isPortrait).toBe(vp.portrait);

        const cam = rig.getActiveCamera();
        cam.updateMatrixWorld(true);
        const v = new THREE.Vector3();

        for (const c of corners) {
          v.set(c[0], c[1], c[2]).project(cam);
          expect(Math.abs(v.x), `${preset} ${vp.name} X for ${c.join(',')}`).toBeLessThan(0.995);
          expect(v.y, `${preset} ${vp.name} Y top for ${c.join(',')}`).toBeLessThan(0.995);
          if (vp.portrait) {
            // Bottom 26% (NDC y < -0.48) reserved for portrait touch overlay
            expect(v.y, `${preset} ${vp.name} portrait safe bottom`).toBeGreaterThan(-0.495);
          } else {
            expect(v.y, `${preset} ${vp.name} Y bottom`).toBeGreaterThan(-0.995);
          }
        }
      }
    }
    rig.dispose();

    // Card T07 procedural greybox kitchen fixture builder verification
    const grey = buildGreyboxKitchenFromFixture();
    expect(grey.group.getObjectByName('grey_north_bank')).toBeDefined();
    expect(grey.group.getObjectByName('grey_chop_board_marker')).toBeDefined();
    const chopMarker = grey.group.getObjectByName('marker_chop_work_point');
    expect(chopMarker).toBeDefined();
    expect(chopMarker!.position.toArray()).toEqual([-1.5, 0.84, -0.42]);
    grey.dispose();
  });

  it('V03 / T10: moves camera-relatively, turns smoothly without snap-back, and slides along counter AABBs', () => {
    const obstacles = [
      { id: 'left_island', minX: -3.0, maxX: -1.0, minZ: -1.0, maxZ: 0.0 },
      { id: 'north_bank', minX: -4.0, maxX: 4.0, minZ: -4.0, maxZ: -3.0 }
    ];
    const chefRadius = 0.32;
    const mc = new MovementController({
      moveSpeedUnitsPerSec: 4.2,
      carrySpeedUnitsPerSec: 3.6,
      turnSpeedRadPerSec: 12.0,
      chefRadius,
      boundsMinXZ: [-4.68, -2.68],
      boundsMaxXZ: [4.68, 3.68],
      obstacles
    });

    const state: ActorTransformXZ = {
      x: -2.0,
      z: 1.2,
      yawRad: 0,
      speedUnitsPerSec: 0,
      isMoving: false
    };
    const camYaw = THREE.MathUtils.degToRad(35);

    // Move straight toward left_island and diagonally along it for 90 frames
    for (let i = 0; i < 90; i++) {
      mc.step(state, 0.35, 0.95, camYaw, false, 1 / 60);
      // Verify never penetrates left_island AABB by chefRadius
      const cx = Math.max(-3.0, Math.min(state.x, -1.0));
      const cz = Math.max(-1.0, Math.min(state.z, 0.0));
      const dist = Math.hypot(state.x - cx, state.z - cz);
      expect(dist).toBeGreaterThanOrEqual(chefRadius - 1e-4);
      expect(state.x).toBeGreaterThanOrEqual(-4.68 - 1e-5);
      expect(state.x).toBeLessThanOrEqual(4.68 + 1e-5);
      expect(state.z).toBeGreaterThanOrEqual(-2.68 - 1e-5);
      expect(state.z).toBeLessThanOrEqual(3.68 + 1e-5);
    }

    // Stop input -> zero snap-back of position or yaw!
    const stoppedX = state.x;
    const stoppedZ = state.z;
    const stoppedYaw = state.yawRad;
    mc.step(state, 0, 0, camYaw, false, 1 / 60);
    expect(state.x).toBe(stoppedX);
    expect(state.z).toBe(stoppedZ);
    expect(state.yawRad).toBe(stoppedYaw);
    expect(state.isMoving).toBe(false);
  });

  it('V05 & V09 / T09: fires exactly 10 chop impacts across 60fps, 4fps, and multi-cycle spikes, and suppresses stale runId events', async () => {
    const fixture = readJsonFixture<{
      durationSec: number;
      loopCycles: number;
      totalElapsedSec: number;
      expectedEventId: string;
      expectedTotalImpacts: number;
      frameStepProfiles: { name: string; dtSec: number }[];
    }>('events/ten-cycle-chop.json');

    const store = new AssetStore(createNodeDiskFetcher());
    const bundle = await store.loadActiveSet('/assets/active-set.json');

    for (const profile of fixture.frameStepProfiles) {
      const dispatcher = new ActionEventDispatcher();
      const inst = store.instantiateChef(`chef_${profile.name}`, 'blue');
      const visual = new ChefVisual(
        `chef_${profile.name}`,
        inst.actorRoot,
        inst.rigRoot,
        bundle.chefAnimations,
        bundle.clipEvents,
        dispatcher
      );

      visual.playAction('chop', 0);
      const impacts: string[] = [];
      let remaining = fixture.totalElapsedSec;
      while (remaining > 1e-9) {
        const dt = Math.min(profile.dtSec, remaining);
        const events = visual.stepAndEvaluateEvents(dt);
        for (const ev of events) {
          if (ev.event.eventId === fixture.expectedEventId) {
            impacts.push(ev.dedupeKey);
          }
        }
        remaining -= dt;
      }

      expect(impacts.length, `Profile ${profile.name}`).toBe(fixture.expectedTotalImpacts);
      expect(new Set(impacts).size).toBe(fixture.expectedTotalImpacts);
    }

    // Stale runId suppression check: interrupt pickup at 0.05s (before grip at 0.108s) -> 0 grip events!
    const dispatcher = new ActionEventDispatcher();
    const inst = store.instantiateChef('chef_stale_check', 'red');
    const visual = new ChefVisual(
      'chef_stale_check',
      inst.actorRoot,
      inst.rigRoot,
      bundle.chefAnimations,
      bundle.clipEvents,
      dispatcher
    );
    visual.playAction('pickup', 0.05);
    const preEvents = visual.stepAndEvaluateEvents(0.05);
    expect(preEvents.filter((e) => e.event.kind === 'grip').length).toBe(0);

    visual.cancelAction(true, false); // Switches to walk, invalidating pickup runId
    const postEvents = visual.stepAndEvaluateEvents(0.30);
    expect(postEvents.filter((e) => e.event.kind === 'grip').length).toBe(0);

    // Clock pause & playbackRate check
    const clock = new TimelineClock();
    clock.setPlaybackRate(0.5);
    expect(clock.tickLive(0.02)).toBeCloseTo(0.01, 6);
    expect(clock.tickLive(0.50)).toBeCloseTo(0.05, 6); // MAX_LIVE_DT_SEC = 0.10 * 0.5
    clock.setPaused(true);
    expect(clock.tickLive(0.02)).toBe(0);

    store.dispose();
  });

  it('V04, V05 & V07 / T17 & E7: aligns gripAnchor/restAnchor, swaps whole->chopped on 3rd impact, and satisfies all 6 E7 cancellation cases', async () => {
    const cancelFixture = readJsonFixture<{
      propId: string;
      initialWorldPos: Vec3Tuple;
      cases: {
        id: string;
        clip: ClipName;
        stepSecBeforeCancel: number;
        expectedModeAfterCancel?: string;
        expectedModeImmediatelyAfterCancel?: string;
        postCancelStepSecToLand?: number;
        expectedModeAfterLanding?: string;
        targetSurfacePos?: Vec3Tuple;
        targetPos?: Vec3Tuple;
      }[];
    }>('attachments/cancel-matrix.json');

    const store = new AssetStore(createNodeDiskFetcher());
    const bundle = await store.loadActiveSet('/assets/active-set.json');
    const scene = new THREE.Scene();
    const worldPropsRoot = new THREE.Group();
    scene.add(worldPropsRoot);

    const trajectory = new TrajectorySystem();
    const attachments = new AttachmentSystem(worldPropsRoot, trajectory);
    const dispatcher = new ActionEventDispatcher();

    const chefInst = store.instantiateChef('chef_1', 'blue');
    scene.add(chefInst.actorRoot);
    const visual = new ChefVisual(
      'chef_1',
      chefInst.actorRoot,
      chefInst.rigRoot,
      bundle.chefAnimations,
      bundle.clipEvents,
      dispatcher
    );

    const handSocket = visual.getSocket('hand_r_socket')!;
    const carrySocket = visual.getSocket('carry_socket')!;
    attachments.registerActorSockets('chef_1', {
      hand_r_socket: handSocket,
      carry_socket: carrySocket
    });

    const tomatoSpec = bundle.propSpecs.get('tomato_whole')!;
    const wholeMesh = store.instantiatePropMesh('tomato_whole');
    const choppedMesh = store.instantiatePropMesh('tomato_chopped');
    attachments.registerProp(
      'tomato_01',
      tomatoSpec,
      wholeMesh,
      cancelFixture.initialWorldPos,
      [0, 0, 0, 1],
      choppedMesh
    );

    // Check gripAnchor exact alignment with carry_socket world origin
    attachments.grip('chef_1', 'tomato_01', 'carry_socket');
    scene.updateMatrixWorld(true);
    const sockWorld = new THREE.Vector3();
    carrySocket.getWorldPosition(sockWorld);
    const gripWorld = new THREE.Vector3(...tomatoSpec.gripAnchor.position).applyMatrix4(
      wholeMesh.matrixWorld
    );
    expect(gripWorld.distanceTo(sockWorld)).toBeLessThan(1e-4);

    // Check chop swap at work_point [-1.5, 0.84, -0.42] on 3rd impact
    const workPoint: Vec3Tuple = [-1.5, 0.84, -0.42];
    attachments.releaseToWorld('tomato_01', workPoint, [0, 0, 0, 1]);
    expect(attachments.applyChopImpactAt(workPoint, 3).becameChopped).toBe(false);
    expect(attachments.applyChopImpactAt(workPoint, 3).becameChopped).toBe(false);
    const third = attachments.applyChopImpactAt(workPoint, 3);
    expect(third.becameChopped).toBe(true);
    expect(wholeMesh.visible).toBe(false);
    expect(choppedMesh.visible).toBe(true);

    // Reset via snapshot to test all 6 E7 cancellation cases cleanly
    attachments.releaseToWorld('tomato_01', cancelFixture.initialWorldPos, [0, 0, 0, 1]);
    const entry = attachments.getPropEntry('tomato_01')!;
    entry.chopCount = 0;
    entry.isChopped = false;
    wholeMesh.visible = true;
    choppedMesh.visible = false;
    entry.object3d = wholeMesh;
    attachments.saveSnapshot('base');

    for (const c of cancelFixture.cases) {
      attachments.restoreSnapshot('base');
      if (c.clip === 'putdown' || c.clip === 'throw') {
        attachments.grip('chef_1', 'tomato_01', 'carry_socket');
      }

      visual.playAction(c.clip, 0);
      visual.stepAndEvaluateEvents(c.stepSecBeforeCancel, (ev) => {
        if (ev.clipName === 'pickup' && ev.event.kind === 'grip') {
          attachments.grip('chef_1', 'tomato_01', 'carry_socket');
        } else if (ev.clipName === 'putdown' && ev.event.kind === 'release') {
          attachments.releaseToWorld('tomato_01', c.targetSurfacePos ?? [1.5, 0.8, -0.5]);
        } else if (ev.clipName === 'throw' && ev.event.kind === 'release') {
          attachments.releaseToTrajectory({
            propId: 'tomato_01',
            startPosition: ev.worldPosition,
            startQuaternion: ev.worldQuaternion,
            targetPosition: c.targetPos ?? [1.5, 0.8, -0.5],
            targetQuaternion: [0, 0, 0, 1],
            arcHeight: 0.85,
            durationSec: 0.38,
            initialElapsedSec: ev.remainingFrameSec
          });
        }
      });

      const cancelInfo = visual.cancelAction(true, attachments.getHeldPropId('chef_1') !== null);
      attachments.handleActionCancel(
        'chef_1',
        cancelInfo.cancelledClip,
        cancelInfo.gripOccurred,
        cancelInfo.releaseOccurred
      );
      // Step another 0.20s after cancel to ensure cancelled runId never mutates state retroactively
      visual.stepAndEvaluateEvents(0.20);

      if (c.expectedModeImmediatelyAfterCancel) {
        expect(attachments.getPropState('tomato_01'), c.id).toBe(
          c.expectedModeImmediatelyAfterCancel
        );
        const landings = trajectory.update(c.postCancelStepSecToLand ?? 0.5);
        attachments.finalizeTrajectoryLandings(landings);
        expect(attachments.getPropState('tomato_01'), `${c.id} after landing`).toBe(
          c.expectedModeAfterLanding
        );
        expect(attachments.getPropEntry('tomato_01')!.worldSurfacePos).toEqual(c.targetPos);
      } else {
        expect(attachments.getPropState('tomato_01'), c.id).toBe(c.expectedModeAfterCancel);
      }
    }

    store.dispose();
  });

  it('V06 / T20: computes deterministic parabolic trajectories landing accurately on both counter (Y=0.80) and floor (Y=0.00)', () => {
    const fixture = readJsonFixture<{
      targets: {
        id: string;
        startPos: Vec3Tuple;
        endPos: Vec3Tuple;
        apexHeightOffset: number;
        durationSec: number;
      }[];
    }>('trajectories/arc-targets.json');

    for (const tSpec of fixture.targets) {
      const traj1 = new TrajectorySystem();
      const traj2 = new TrajectorySystem();
      const obj1 = new THREE.Group();
      const obj2 = new THREE.Group();

      const params = {
        propId: `prop_${tSpec.id}`,
        startPosition: tSpec.startPos,
        startQuaternion: [0, 0, 0, 1] as const,
        targetPosition: tSpec.endPos,
        targetQuaternion: [0, 0, 0, 1] as const,
        arcHeight: tSpec.apexHeightOffset,
        durationSec: tSpec.durationSec
      };

      traj1.launch(params, obj1, [0, 0, 0]);
      traj2.launch(params, obj2, [0, 0, 0]);

      let maxObservedY = -Infinity;
      let landedCount = 0;
      const dt = 0.02;
      for (let step = 0; step < 30; step++) {
        const l1 = traj1.update(dt);
        traj2.update(dt);
        // Repeatability check
        expect(obj1.position.x).toBeCloseTo(obj2.position.x, 6);
        expect(obj1.position.y).toBeCloseTo(obj2.position.y, 6);
        expect(obj1.position.z).toBeCloseTo(obj2.position.z, 6);

        if (obj1.position.y > maxObservedY) maxObservedY = obj1.position.y;
        if (l1.length > 0) {
          landedCount += l1.length;
          expect(l1[0].landingSurfacePosition).toEqual(tSpec.endPos);
          break;
        }
      }

      expect(landedCount, tSpec.id).toBe(1);
      expect(maxObservedY).toBeGreaterThan(
        Math.max(tSpec.startPos[1], tSpec.endPos[1]) + tSpec.apexHeightOffset * 0.85
      );
      expect(obj1.position.x).toBeCloseTo(tSpec.endPos[0], 4);
      expect(obj1.position.y).toBeCloseTo(tSpec.endPos[1], 4);
      expect(obj1.position.z).toBeCloseTo(tSpec.endPos[2], 4);
    }
  });

  it('V08 & V12 / T11 & E9: isolates 4 chefs, survives single-chef removal, stabilizes resources over 3 rebuilds, and disposes idempotently', async () => {
    const fixture = readJsonFixture<{
      chefs: {
        actorId: string;
        variant: ChefColorVariant;
        initialClip: ClipName;
        spawn: Vec3Tuple;
      }[];
      removeActorTest: {
        targetActorId: string;
        remainingActorIds: string[];
        postRemoveStepSec: number;
      };
    }>('four-chefs/instancing-check.json');

    const peakResourceSnapshots: { geometries: number; materials: number }[] = [];

    for (let cycle = 0; cycle < 3; cycle++) {
      const store = new AssetStore(createNodeDiskFetcher());
      const bundle = await store.loadActiveSet('/assets/active-set.json');
      const dispatcher = new ActionEventDispatcher();

      const visuals = new Map<string, ChefVisual>();
      const tintMaterials = new Set<THREE.MeshStandardMaterial>();
      const tintHexes = new Set<string>();
      const sharedGeomsAcrossChefs = new Set<THREE.BufferGeometry>();

      let firstChefSkinnedCount = 0;
      for (const c of fixture.chefs) {
        const inst = store.instantiateChef(c.actorId, c.variant);
        expect(inst.privateMaterials.length).toBeGreaterThan(0);
        for (const pm of inst.privateMaterials) {
          tintMaterials.add(pm);
          tintHexes.add(pm.color.getHexString());
        }

        let thisChefSkinned = 0;
        inst.rigRoot.traverse((n) => {
          if ((n as THREE.SkinnedMesh).isSkinnedMesh) {
            thisChefSkinned += 1;
            sharedGeomsAcrossChefs.add((n as THREE.SkinnedMesh).geometry);
          }
        });
        if (firstChefSkinnedCount === 0) firstChefSkinnedCount = thisChefSkinned;

        const vis = new ChefVisual(
          c.actorId,
          inst.actorRoot,
          inst.rigRoot,
          bundle.chefAnimations,
          bundle.clipEvents,
          dispatcher
        );
        vis.playAction(c.initialClip, 0);
        visuals.set(c.actorId, vis);
      }

      // 4 distinct tint materials & colors, while all 4 chefs share the exact same SkinnedMesh BufferGeometries!
      expect(tintMaterials.size).toBe(4);
      expect(tintHexes.size).toBe(4);
      expect(firstChefSkinnedCount).toBeGreaterThan(0);
      expect(sharedGeomsAcrossChefs.size).toBe(firstChefSkinnedCount);

      const countsBeforeRemove = store.getSharedResourceCounts();
      expect(countsBeforeRemove.activeChefs).toBe(4);
      peakResourceSnapshots.push({
        geometries: countsBeforeRemove.geometries,
        materials: countsBeforeRemove.materials
      });

      // Remove chef_4 and step remaining 3 chefs -> zero crash, independent clips preserved
      store.releaseChef(fixture.removeActorTest.targetActorId);
      visuals.delete(fixture.removeActorTest.targetActorId);
      expect(store.getActiveChefCount()).toBe(3);

      for (const remId of fixture.removeActorTest.remainingActorIds) {
        const vis = visuals.get(remId)!;
        expect(() =>
          vis.stepAndEvaluateEvents(fixture.removeActorTest.postRemoveStepSec)
        ).not.toThrow();
      }

      // Idempotent dispose() called twice -> zero errors, zero residual tracked resources
      store.dispose();
      expect(() => store.dispose()).not.toThrow();
      expect(store.getSharedResourceCounts()).toEqual({
        geometries: 0,
        materials: 0,
        textures: 0,
        activeChefs: 0
      });
    }

    // Resource counts across 3 rebuild cycles must be completely flat (no leak)
    expect(peakResourceSnapshots[1]).toEqual(peakResourceSnapshots[0]);
    expect(peakResourceSnapshots[2]).toEqual(peakResourceSnapshots[0]);
  });

  it('V09 / E8: PreviewController seek(0.8) -> seek(0.2) -> seek(0.8) reconstructs bit-identical scene, attachment & FX state', async () => {
    const store = new AssetStore(createNodeDiskFetcher());
    const bundle = await store.loadActiveSet('/assets/active-set.json');
    const scene = new THREE.Scene();
    const worldPropsRoot = new THREE.Group();
    scene.add(worldPropsRoot);

    const trajectory = new TrajectorySystem();
    const attachments = new AttachmentSystem(worldPropsRoot, trajectory);
    const fx = new ProxyFxFallback(128);
    scene.add(fx.root);
    const dispatcher = new ActionEventDispatcher();

    const chefInst = store.instantiateChef('chef_1', 'blue');
    scene.add(chefInst.actorRoot);
    const visual = new ChefVisual(
      'chef_1',
      chefInst.actorRoot,
      chefInst.rigRoot,
      bundle.chefAnimations,
      bundle.clipEvents,
      dispatcher
    );

    attachments.registerActorSockets('chef_1', {
      hand_r_socket: visual.getSocket('hand_r_socket')!,
      carry_socket: visual.getSocket('carry_socket')!
    });

    attachments.registerProp(
      'knife_01',
      bundle.propSpecs.get('knife')!,
      store.instantiatePropMesh('knife'),
      [-1.26, 0.84, -0.42]
    );
    attachments.registerProp(
      'tomato_01',
      bundle.propSpecs.get('tomato_whole')!,
      store.instantiatePropMesh('tomato_whole'),
      [-2.5, 0.80, -0.5],
      [0, 0, 0, 1],
      store.instantiatePropMesh('tomato_chopped')
    );
    attachments.registerProp(
      'lettuce_01',
      bundle.propSpecs.get('lettuce_whole')!,
      store.instantiatePropMesh('lettuce_whole'),
      [2.5, 0.80, -3.5],
      [0, 0, 0, 1],
      store.instantiatePropMesh('lettuce_chopped')
    );
    attachments.saveSnapshot('initial_scene');

    const preview = new PreviewController(
      () => visual,
      attachments,
      trajectory,
      fx,
      'initial_scene'
    );
    preview.setActive(true);

    const captureSignature = () => {
      scene.updateMatrixWorld(true);
      const carryWorld = new THREE.Vector3();
      visual.getSocket('carry_socket')!.getWorldPosition(carryWorld);
      const tomatoEntry = attachments.getPropEntry('tomato_01')!;
      const tomatoWorld = new THREE.Vector3();
      tomatoEntry.object3d.getWorldPosition(tomatoWorld);
      return {
        chefPos: visual.actorRoot.position.toArray().map((n) => Number(n.toFixed(5))),
        chefYaw: Number(visual.actorRoot.rotation.y.toFixed(5)),
        carryWorld: carryWorld.toArray().map((n) => Number(n.toFixed(5))),
        tomatoState: tomatoEntry.state,
        tomatoChopped: tomatoEntry.isChopped,
        tomatoWorld: tomatoWorld.toArray().map((n) => Number(n.toFixed(5))),
        activeFxCount: fx.getActiveParticleCount()
      };
    };

    preview.seek(0.8);
    const sigFirst08 = captureSignature();
    expect(sigFirst08.tomatoState).toBe('held');

    preview.seek(0.2);
    const sigAt02 = captureSignature();
    expect(sigAt02.tomatoState).toBe('world');

    preview.seek(0.8);
    const sigSecond08 = captureSignature();
    expect(sigSecond08).toEqual(sigFirst08);

    // Check chop completion at t=3.20s and airborne throw at t=4.82s
    preview.seek(3.2);
    expect(attachments.getPropEntry('tomato_01')!.isChopped).toBe(true);
    expect(attachments.getPropState('tomato_01')).toBe('world');

    preview.seek(4.82);
    expect(attachments.getPropState('tomato_01')).toBe('trajectory');

    fx.dispose();
    store.dispose();
  });

  it('Stage 2 / G1 (rig-signature rest-trs-v1): computes deterministic rig/socket/geometry hashes and enforces canonical rules', async () => {
    expect(quantizeTrsComponent(-0)).toBe(0);
    expect(Object.is(quantizeTrsComponent(-0), 0)).toBe(true);
    expect(quantizeTrsComponent(-1e-9)).toBe(0);
    expect(quantizeTrsComponent(0.1234564)).toBe(123456);
    expect(quantizeTrsComponent(0.1234566)).toBe(123457);

    const qPos = canonicalizeQuaternionQ([0.1, -0.2, 0.3, 0.9]);
    const qNeg = canonicalizeQuaternionQ([-0.1, 0.2, -0.3, -0.9]);
    expect(qNeg).toEqual(qPos);
    expect(() => canonicalizeQuaternionQ([0, 0, 0, 0])).toThrow(/Zero-length quaternion/);

    const store = new AssetStore(createNodeDiskFetcher());
    await store.loadSet('/assets/sets/proxy-v0.1/asset-set.json');
    const chef1 = store.instantiateChef('chef_1', 'blue');

    const rigSigInstanced = await computeRigSignature(chef1.rigRoot);
    const sockSigInstanced = await computeSocketSignature(chef1.rigRoot);
    const geomInstanced = await computeGeometryHash(chef1.rigRoot);

    expect(rigSigInstanced.revision).toBe('rest-trs-v1');
    expect(rigSigInstanced.rigSignature).toMatch(/^[0-9a-f]{64}$/);
    expect(rigSigInstanced.rowCount).toBeGreaterThan(10);
    expect(sockSigInstanced.socketSignature).toMatch(/^[0-9a-f]{64}$/);
    expect(sockSigInstanced.rows.length).toBe(3);
    expect(geomInstanced.geometryHash).toMatch(/^[0-9a-f]{64}$/);
    expect(geomInstanced.triangleCount).toBeGreaterThan(0);

    // Prefixed boundary node ('ChefRig_<id>') must yield identical signature to exact 'ChefRig'
    const innerRig = chef1.rigRoot.getObjectByName('ChefRig')!;
    chef1.rigRoot.name = 'ChefScene_test';
    innerRig.name = 'ChefRig_chef_1';
    const rigSigAliased = await computeRigSignature(chef1.rigRoot);
    const sockSigAliased = await computeSocketSignature(chef1.rigRoot);
    expect(rigSigAliased.rigSignature).toBe(rigSigInstanced.rigSignature);
    expect(sockSigAliased.socketSignature).toBe(sockSigInstanced.socketSignature);

    store.dispose();
  });

  it('Stage 2 / T04+T08 (CandidateChefInspector): diagnoses proxy-v0.1 vs roundtrip.glb and synthesizes missing pilot sockets', async () => {
    const store = new AssetStore(createNodeDiskFetcher());
    const proxyBundle = await store.loadSet('/assets/sets/proxy-v0.1/asset-set.json');
    const chef1 = store.instantiateChef('chef_1', 'red');

    const proxyReport = await inspectCandidateChefScene(chef1.rigRoot, proxyBundle.chefAnimations);
    expect(proxyReport.presentClips.length).toBe(8);
    expect(proxyReport.missingClips).toEqual([]);
    expect(proxyReport.withinTriangleBudget).toBe(true);
    expect(proxyReport.triangleCount).toBeLessThanOrEqual(6000);
    expect(proxyReport.hasTeamTintSlot).toBe(true);
    expect(proxyReport.hasSharedBaseSlot).toBe(true);
    expect(proxyReport.hasCollapsedSingleGreyMaterial).toBe(false);
    expect(proxyReport.presentSockets).toEqual(['hand_r_socket', 'carry_socket', 'hat_pivot']);
    expect(proxyReport.missingSockets).toEqual([]);

    const roundtripPath = path.resolve(process.cwd(), 'fixtures/assets/roundtrip/roundtrip.glb');
    const rtBytes = fs.readFileSync(roundtripPath);
    const rtArrayBuf = rtBytes.buffer.slice(rtBytes.byteOffset, rtBytes.byteOffset + rtBytes.byteLength);
    const loader = new GLTFLoader();
    const rtGltf = await loader.parseAsync(rtArrayBuf, '');

    const rawReport = await inspectCandidateChefScene(rtGltf.scene, rtGltf.animations, {
      synthesizeMissingSockets: false
    });
    expect(rawReport.rigSignature).toMatch(/^[0-9a-f]{64}$/);
    expect(rawReport.withinTriangleBudget).toBe(true);
    expect(rawReport.worldHeightU).toBeGreaterThan(1.0);
    expect(rawReport.presentSockets).toContain('hand_r_socket');
    expect(rawReport.missingSockets).toContain('carry_socket');
    expect(rawReport.missingSockets).toContain('hat_pivot');
    expect(rawReport.hasCollapsedSingleGreyMaterial).toBe(true);

    const adaptedReport = await inspectCandidateChefScene(rtGltf.scene, rtGltf.animations, {
      synthesizeMissingSockets: true
    });
    expect(adaptedReport.synthesizedSockets).toContain('carry_socket');
    expect(adaptedReport.synthesizedSockets).toContain('hat_pivot');
    expect(adaptedReport.missingSockets).toEqual([]);
    expect(adaptedReport.socketSignature).toMatch(/^[0-9a-f]{64}$/);

    store.dispose();
  });

  it('Stage 2 / D04+T21 (MaterialPresetApplier): applies art/materials/material-presets.json PBR attributes by slot name', () => {
    const group = new THREE.Group();
    const geom = new THREE.BoxGeometry(1, 1, 1);

    const woodMat = new THREE.MeshStandardMaterial({ name: 'mat_wood_counter_top', color: 0xffffff, roughness: 0.9, metalness: 0.5 });
    const metalMat = new THREE.MeshStandardMaterial({ name: 'mat_metal_brushed', color: 0xffffff, roughness: 0.9, metalness: 0.0 });
    const unlistedMat = new THREE.MeshStandardMaterial({ name: 'mat_unlisted_custom', color: 0x123456, roughness: 0.5, metalness: 0.1 });

    group.add(new THREE.Mesh(geom, woodMat));
    group.add(new THREE.Mesh(geom, metalMat));
    group.add(new THREE.Mesh(geom, unlistedMat));

    const applied = applyMaterialPresetsToRoot(group);
    expect(applied.appliedCount).toBe(2);
    expect(applied.matchedSlots).toEqual(['mat_wood_counter_top', 'mat_metal_brushed']);

    expect(woodMat.color.getHexString()).toBe('d7b38c');
    expect(woodMat.roughness).toBeCloseTo(0.58, 5);
    expect(woodMat.metalness).toBeCloseTo(0.0, 5);

    expect(metalMat.color.getHexString()).toBe('c4cbd0');
    expect(metalMat.roughness).toBeCloseTo(0.32, 5);
    expect(metalMat.metalness).toBeCloseTo(0.8, 5);

    expect(unlistedMat.color.getHexString()).toBe('123456');

    geom.dispose();
    woodMat.dispose();
    metalMat.dispose();
    unlistedMat.dispose();
  });

  it('Stage 2 / G2+G3 (GateScenarioRunner): passes automated G2 sequence determinism and G3 candidate suite', async () => {
    const store = new AssetStore(createNodeDiskFetcher());
    const bundle = await store.loadSet('/assets/sets/proxy-v0.1/asset-set.json');
    const scene = new THREE.Scene();
    const worldPropsRoot = new THREE.Group();
    scene.add(worldPropsRoot);

    const trajectory = new TrajectorySystem();
    const attachments = new AttachmentSystem(worldPropsRoot, trajectory);
    const fx = new ProxyFxFallback(128);
    scene.add(fx.root);
    const dispatcher = new ActionEventDispatcher();

    const chefInst = store.instantiateChef('chef_1', 'blue');
    scene.add(chefInst.actorRoot);
    const visual = new ChefVisual(
      'chef_1',
      chefInst.actorRoot,
      chefInst.rigRoot,
      bundle.chefAnimations,
      bundle.clipEvents,
      dispatcher
    );

    attachments.registerActorSockets('chef_1', {
      hand_r_socket: visual.getSocket('hand_r_socket')!,
      carry_socket: visual.getSocket('carry_socket')!
    });

    attachments.registerProp(
      'knife_01',
      bundle.propSpecs.get('knife')!,
      store.instantiatePropMesh('knife'),
      [-1.26, 0.84, -0.42]
    );
    attachments.registerProp(
      'tomato_01',
      bundle.propSpecs.get('tomato_whole')!,
      store.instantiatePropMesh('tomato_whole'),
      [-2.5, 0.80, -0.5],
      [0, 0, 0, 1],
      store.instantiatePropMesh('tomato_chopped')
    );
    attachments.registerProp(
      'lettuce_01',
      bundle.propSpecs.get('lettuce_whole')!,
      store.instantiatePropMesh('lettuce_whole'),
      [2.5, 0.80, -3.5],
      [0, 0, 0, 1],
      store.instantiatePropMesh('lettuce_chopped')
    );
    attachments.saveSnapshot('initial_scene');

    const preview = new PreviewController(
      () => visual,
      attachments,
      trajectory,
      fx,
      'initial_scene'
    );

    const captureSignature = () => {
      scene.updateMatrixWorld(true);
      const tomatoEntry = attachments.getPropEntry('tomato_01')!;
      const tomatoWorld = new THREE.Vector3();
      tomatoEntry.object3d.getWorldPosition(tomatoWorld);
      return JSON.stringify({
        pos: visual.actorRoot.position.toArray().map((n) => Number(n.toFixed(5))),
        state: tomatoEntry.state,
        chopped: tomatoEntry.isChopped,
        world: tomatoWorld.toArray().map((n) => Number(n.toFixed(5))),
        fx: fx.getActiveParticleCount()
      });
    };

    const runner = new GateScenarioRunner();
    const g2Report = runner.runG2SequenceCheck(preview, attachments, fx, captureSignature);
    expect(g2Report.gate).toBe('G2');
    expect(g2Report.passed).toBe(true);

    let activeCount: 1 | 4 = 1;
    const g3Report = runner.runG3CandidateCheck(
      preview,
      attachments,
      fx,
      bundle.chefAnimations.map((c) => c.name),
      (count) => {
        activeCount = count;
      },
      () => activeCount
    );
    expect(g3Report.gate).toBe('G3');
    expect(g3Report.passed).toBe(true);

    fx.dispose();
    store.dispose();
  });

  it('Architecture & Ownership Guard: enforces single RAF in SceneHost.ts, official contracts bridge, and QualityManager tiers', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const walk = (dir: string): string[] => {
      const out: string[] = [];
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (e.name === '__tests__') continue;
          out.push(...walk(p));
        } else {
          out.push(p);
        }
      }
      return out;
    };

    const allWSourceFiles = walk(srcRoot).filter((f) => {
      const norm = f.replace(/\\/g, '/');
      return !norm.includes('src/visual/fx/') && !norm.includes('src/visual/frontend/');
    });
    const rafCallers = allWSourceFiles
      .filter((f) => fs.readFileSync(f, 'utf8').includes('requestAnimationFrame'))
      .map((f) => path.relative(process.cwd(), f).replace(/\\/g, '/'));

    expect(rafCallers).toEqual(['src/visual/host/SceneHost.ts']);
    // O's official contract & M's FX implementation are bridged read-only by W
    expect(fs.existsSync(path.resolve(process.cwd(), 'contracts/runtime-contract.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'src/visual/fx/KitchenFxSystem.ts'))).toBe(true);
    expect(
      fs.readFileSync(path.resolve(process.cwd(), 'src/visual/contracts-bridge.ts'), 'utf8')
    ).toContain('../../contracts/runtime-contract');

    const qm = new QualityManager();
    const lighting = new KitchenLighting();
    const fx = new ProxyFxFallback(128);
    qm.applyTier('low', null, lighting, fx, 2.0);
    expect(qm.getTier()).toBe('low');
    expect(lighting.keyLight.shadow.mapSize.x).toBe(512);
    qm.applyTier('high', null, lighting, fx, 2.0);
    expect(qm.getTier()).toBe('high');
    expect(lighting.keyLight.shadow.mapSize.x).toBe(1024);
    lighting.dispose();
    fx.dispose();
  });
});
