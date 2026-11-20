/**
 * Deterministic unit tests for the online client modules (Story 1-6).
 *
 * Verifies the core online 2-player invariants for `OnlineInputAdapter` and
 * `OnlineSyncController`. No DOM / WebGL / third-party app state access; the tests drive the
 * public API only and assert on the returned values.
 *
 * Note: `createCommandPacket` and `pushPoseSample` are private, so commands are produced through
 * `pushLocalSample()` and pose samples through `applyFullSnapshot()` / `applyDelta()`.
 */

import { describe, expect, it } from 'vitest';
import {
  OnlineInputAdapter,
  type OnlineChefCommandKind,
  type OnlineInputSample,
} from '../OnlineInputAdapter';
import {
  OnlineSyncController,
  type OnlineChefPose,
  type OnlinePresentationEvent,
  type OnlineStateDelta,
  type OnlineStateSnapshot,
  type OnlineSyncSink,
} from '../OnlineSyncController';

describe('OnlineInputAdapter — move/command sequence separation', () => {
  it('1. moveSeq and commandSeq are separate and each monotonically increasing', () => {
    const adapter = new OnlineInputAdapter({
      matchEpoch: 1,
      actorId: 'chef_1',
    });

    const sample1: OnlineInputSample = {
      moveX: 1,
      moveY: 0,
      commands: ['interact'],
    };
    const push1 = adapter.pushLocalSample(sample1);
    expect(push1.accepted).toBe(true);
    expect(push1.rejectedBecause).toBeNull();
    expect(push1.move?.moveSeq).toBe(1);
    expect(push1.commands.map((packet) => packet.commandSeq)).toEqual([1]);
    expect(push1.move?.dx).toBe(1);
    expect(push1.move?.dz).toBe(0);

    const commands: readonly OnlineChefCommandKind[] = ['chop', 'interact'];
    const sample2: OnlineInputSample = {
      moveX: 0,
      moveY: 1,
      commands,
    };
    const push2 = adapter.pushLocalSample(sample2);
    expect(push2.accepted).toBe(true);
    expect(push2.move?.moveSeq).toBe(2);
    expect(push2.commands.map((packet) => packet.commandSeq)).toEqual([2, 3]);

    // Move seq and command seq must never alias or reset.
    expect(adapter.moveSeq).toBe(2);
    expect(adapter.commandSeq).toBe(3);
  });
});

describe('OnlineInputAdapter — solo switch block', () => {
  it('2. requestSwitchChef() always blocks in online 2-player mode with the fixed-seat reason', () => {
    const adapter = new OnlineInputAdapter({
      matchEpoch: 1,
      actorId: 'chef_1',
    });

    const blocked = adapter.requestSwitchChef();
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe('online_two_player_fixed_seat');

    // The block reason is surfaced through pushLocalSample so the caller can surface it.
    const sample: OnlineInputSample = { moveX: 0, moveY: 0, switchChef: true };
    const push = adapter.pushLocalSample(sample);
    expect(push.accepted).toBe(true);
    expect(push.switchChef?.allowed).toBe(false);
    expect(push.switchChef?.reason).toBe('online_two_player_fixed_seat');

    // A plain frame reports no switch request at all.
    expect(adapter.pushLocalSample({ moveX: 0, moveY: 0 }).switchChef).toBeNull();
  });
});

describe('OnlineInputAdapter — disconnect transition', () => {
  it('3. handleDisconnect() emits exactly one neutral move frame and drops unsent queue', () => {
    const adapter = new OnlineInputAdapter({
      matchEpoch: 1,
      actorId: 'chef_1',
      connectionEpoch: 3,
      inputStreamEpoch: 5,
    });

    // Push a few moves first (these are unsent, held in the adapter).
    adapter.pushLocalSample({ moveX: 1, moveY: 0 });
    adapter.pushLocalSample({ moveX: 0, moveY: 1, commands: ['chop'] });
    expect(adapter.hasUnsentInput()).toBe(true);
    expect(adapter.isConnected()).toBe(true);

    const neutral = adapter.handleDisconnect();

    // Exactly one transition frame: neutral, with the current epochs.
    expect(neutral).not.toBeNull();
    expect(neutral?.dx).toBe(0);
    expect(neutral?.dz).toBe(0);
    expect(neutral?.dash).toBe(false);
    expect(neutral?.connectionEpoch).toBe(3);
    expect(neutral?.inputStreamEpoch).toBe(5);
    expect(neutral?.moveSeq).toBe(3); // previous moveSeq was 2, this is the 3rd

    // No longer connected; unsent movement/commands were dropped.
    expect(adapter.isConnected()).toBe(false);
    expect(adapter.hasUnsentInput()).toBe(false);
    expect(adapter.takeOutbound()).toEqual({ moves: [], commands: [] });

    // Commands already handed to the transport stay pending for reconnect reconciliation.
    expect(adapter.getPendingCommands().map((packet) => packet.commandSeq)).toEqual([1]);

    // Second call must be idempotent: no second neutral frame.
    expect(adapter.handleDisconnect()).toBeNull();
  });
});

describe('OnlineInputAdapter — reconnect epoch reconciliation', () => {
  it('4. handleReconnect() bumps connectionEpoch; old-epoch acks ignored, current gen acks only removed', () => {
    const adapter = new OnlineInputAdapter({
      matchEpoch: 1,
      actorId: 'chef_1',
      connectionEpoch: 3,
      inputStreamEpoch: 5,
    });

    // Commands produced on connection epoch 3 (pushLocalSample is the public path).
    const firstPush = adapter.pushLocalSample({
      moveX: 0,
      moveY: 0,
      commands: ['interact', 'chop'],
    });
    const cmd1 = firstPush.commands[0];
    const cmd2 = firstPush.commands[1];
    expect(cmd1.commandSeq).toBe(1);
    expect(cmd2.commandSeq).toBe(2);
    expect(cmd1.connectionEpoch).toBe(3);
    expect(adapter.getPendingCommands()).toHaveLength(2);

    // Reconnect bumps connectionEpoch (4) and inputStreamEpoch (5 -> 6) and clears outbound.
    adapter.handleReconnect(4);
    expect(adapter.connectionEpoch).toBe(4);
    expect(adapter.inputStreamEpoch).toBe(6);
    expect(adapter.hasUnsentInput()).toBe(false);
    expect(adapter.isConnected()).toBe(true);

    // Ack from the old generation (epoch 3) must be ignored and must not clear the command.
    const ack1 = adapter.acknowledgeCommand(cmd1.commandSeq, 3);
    expect(ack1.status).toBe('stale-connection');
    expect(ack1.command).toBeNull();
    expect(adapter.getPendingCommands().map((packet) => packet.commandSeq)).toEqual([1, 2]);

    // Ack from the new generation (epoch 4) must be recognized and remove only that command.
    const ack2 = adapter.acknowledgeCommand(cmd2.commandSeq, 4);
    expect(ack2.status).toBe('acked');
    expect(ack2.command).toEqual(cmd2);
    expect(adapter.getPendingCommands().map((packet) => packet.commandSeq)).toEqual([1]);

    // Sequence numbers keep increasing across a reconnect; they are never reset.
    const secondPush = adapter.pushLocalSample({
      moveX: 0,
      moveY: 0,
      commands: ['throw'],
    });
    expect(secondPush.move?.moveSeq).toBe(2);
    expect(secondPush.commands[0].commandSeq).toBe(3);
    expect(secondPush.commands[0].connectionEpoch).toBe(4);
    expect(secondPush.commands[0].inputStreamEpoch).toBe(6);

    // After the room snapshot reconciles the old connection, pending can be cleared.
    adapter.clearPendingCommands();
    expect(adapter.getPendingCommands()).toHaveLength(0);
  });
});

describe('OnlineSyncController — full snapshot', () => {
  it('5. applyFullSnapshot() replaces authoritative state and resets remote interpolation buffers', () => {
    const sink: OnlineSyncSink = { onSnapshot: () => undefined };
    const controller = new OnlineSyncController({ sink, interpolationDelayMs: 100 });

    const firstChefs: readonly OnlineChefPose[] = [
      { actorId: 'chef_1', x: 0, z: 0, yaw: 0 },
      { actorId: 'chef_2', x: -1.0, z: 2.0, yaw: 1.0 },
    ];
    controller.applyFullSnapshot(
      { matchEpoch: 7, version: 10, serverTick: 50, chefs: firstChefs, eventVersion: 3 },
      0
    );

    expect(controller.getConfirmedVersion()).toBe(10);
    expect(controller.getMatchEpoch()).toBe(7);
    expect(controller.getAuthoritativeState()?.chefs).toHaveLength(2);

    // Build extra interpolation samples for chef_1: (0,0) at t=0 -> (5,0) at t=500.
    const delta: OnlineStateDelta = {
      matchEpoch: 7,
      baseVersion: 10,
      version: 11,
      chefs: [{ actorId: 'chef_1', x: 5, z: 0, yaw: 0 }],
    };
    expect(controller.applyDelta(delta, 500).status).toBe('applied');

    // A later full snapshot replaces the chef set and drops the old pose history.
    const snapshot: OnlineStateSnapshot = {
      matchEpoch: 7,
      version: 20,
      serverTick: 60,
      chefs: [{ actorId: 'chef_1', x: 1.5, z: -0.5, yaw: 0.1 }],
      payload: { test: true },
      eventVersion: 4,
    };
    controller.applyFullSnapshot(snapshot, 1000);

    expect(controller.getConfirmedVersion()).toBe(20);
    expect(controller.getMatchEpoch()).toBe(7);
    expect(controller.getAuthoritativeState()?.version).toBe(20);
    expect(controller.getAuthoritativeState()?.serverTick).toBe(60);
    expect(controller.getAuthoritativeState()?.chefs).toHaveLength(1);
    expect(controller.getChefPose('chef_2')).toBeNull();
    expect(controller.getChefPose('chef_1')?.x).toBeCloseTo(1.5);

    // If the old samples survived, renderTime 900 would interpolate towards x=5.
    expect(controller.getInterpolatedPose('chef_1', 1000)?.x).toBeCloseTo(1.5);
    expect(controller.getInterpolationDelayMs()).toBe(100);
  });
});

describe('OnlineSyncController — delta baseVersion gating', () => {
  it('6. applyDelta() rejects baseVersion mismatch (gap) and signals full snapshot', () => {
    const sink: OnlineSyncSink = { onDelta: () => undefined };
    const controller = new OnlineSyncController({ sink });

    const initial: OnlineStateSnapshot = {
      matchEpoch: 1,
      version: 5,
      serverTick: 20,
      chefs: [],
    };
    controller.applyFullSnapshot(initial, 100);

    // A delta claiming baseVersion 2 while confirmed is 5 is a gap.
    const delta: OnlineStateDelta = {
      matchEpoch: 1,
      baseVersion: 2,
      version: 6,
      chefs: [],
    };
    const result = controller.applyDelta(delta, 200);

    expect(result.status).toBe('gap');
    expect(result.requiresFullSnapshot).toBe(true);
    expect(controller.getConfirmedVersion()).toBe(5); // unchanged

    // The exact successor is applied, and re-applying it is reported as a duplicate.
    const chained: OnlineStateDelta = {
      matchEpoch: 1,
      baseVersion: 5,
      version: 6,
      chefs: [],
    };
    expect(controller.applyDelta(chained, 300)).toEqual({
      status: 'applied',
      requiresFullSnapshot: false,
    });
    expect(controller.getConfirmedVersion()).toBe(6);
    expect(controller.applyDelta(chained, 400).status).toBe('duplicate');
    expect(controller.getConfirmedVersion()).toBe(6);
  });

  it('6b. applyDelta() rejects non-matching matchEpoch as wrong-match', () => {
    const sink: OnlineSyncSink = { onDelta: () => undefined };
    const controller = new OnlineSyncController({ sink });
    controller.applyFullSnapshot(
      { matchEpoch: 1, version: 5, serverTick: 20, chefs: [] },
      100
    );

    const delta: OnlineStateDelta = {
      matchEpoch: 99,
      baseVersion: 5,
      version: 6,
      chefs: [],
    };
    const result = controller.applyDelta(delta, 200);

    expect(result.status).toBe('wrong-match');
    expect(result.requiresFullSnapshot).toBe(true);
    expect(controller.getConfirmedVersion()).toBe(5);
  });
});

describe('OnlineSyncController — event enqueue / flush', () => {
  it('7. enqueueEvents/flushEvents replay only confirmed events once, in order', () => {
    const played: string[] = [];
    const sink: OnlineSyncSink = {
      onEvent: (event) => {
        played.push(event.eventId);
      },
    };
    const controller = new OnlineSyncController({ sink });

    controller.applyFullSnapshot(
      { matchEpoch: 1, version: 3, serverTick: 10, chefs: [], eventVersion: 0 },
      100
    );

    // Both events are buffered but neither has reached its confirmed version yet.
    const serve: OnlinePresentationEvent = {
      eventId: 'evt_serve',
      eventSeq: 1,
      confirmedVersion: 5,
      kind: 'serve',
      payload: { orderId: 'ord_1' },
    };
    const chop: OnlinePresentationEvent = {
      eventId: 'evt_chop',
      eventSeq: 2,
      confirmedVersion: 4,
      kind: 'chop',
    };
    expect(controller.enqueueEvents([serve, chop])).toBe(2);
    expect(controller.getPendingEventCount()).toBe(2);

    // Version 3 is still below both: nothing may play.
    expect(controller.flushEvents(300)).toBe(0);
    expect(played).toEqual([]);

    // Reaching version 4 releases only the chop event.
    expect(controller.applyDelta({ matchEpoch: 1, baseVersion: 3, version: 4, chefs: [] }, 400).status).toBe(
      'applied'
    );
    expect(controller.flushEvents(400)).toBe(1);
    expect(played).toEqual(['evt_chop']);
    expect(controller.getPendingEventCount()).toBe(1);

    // Reaching version 5 releases the serve event, after the earlier one.
    expect(controller.applyDelta({ matchEpoch: 1, baseVersion: 4, version: 5, chefs: [] }, 500).status).toBe(
      'applied'
    );
    expect(controller.flushEvents(500)).toBe(1);
    expect(played).toEqual(['evt_chop', 'evt_serve']);

    // Re-enqueueing the same events must not replay them.
    expect(controller.enqueueEvents([serve, chop])).toBe(0);
    expect(controller.flushEvents(600)).toBe(0);
    expect(played).toHaveLength(2);
    expect(controller.getConfirmedVersion()).toBe(5);
  });

  it('7b. enqueueEvents ignores duplicates by eventId and eventSeq', () => {
    const sink: OnlineSyncSink = {
      onEvent: () => undefined,
      onGrip: () => undefined,
      onRelease: () => undefined,
    };
    const controller = new OnlineSyncController({ sink });
    controller.applyFullSnapshot(
      { matchEpoch: 1, version: 5, serverTick: 10, chefs: [], eventVersion: 0 },
      600
    );

    const base: OnlinePresentationEvent = {
      eventId: 'dup_id',
      eventSeq: 9,
      confirmedVersion: 5,
      kind: 'serve',
      payload: { orderId: 'ord_1' },
    };

    expect(controller.enqueueEvents([base])).toBe(1);
    expect(controller.enqueueEvents([base])).toBe(0); // same eventId + eventSeq
    expect(controller.enqueueEvents([{ ...base, eventId: 'other_id' }])).toBe(0); // same seq
    expect(controller.enqueueEvents([{ ...base, eventSeq: 10 }])).toBe(0); // same id
    expect(controller.enqueueEvents([{ ...base, eventId: 'fresh_id', eventSeq: 11 }])).toBe(1);
    expect(controller.getPendingEventCount()).toBe(2);
  });

  it('7c. grip/release only call dedicated callbacks and never change authoritative state', () => {
    const gripEvents: OnlinePresentationEvent[] = [];
    const releaseEvents: OnlinePresentationEvent[] = [];
    const genericEvents: OnlinePresentationEvent[] = [];
    const sink: OnlineSyncSink = {
      onEvent: (event) => {
        genericEvents.push(event);
      },
      onGrip: (event) => {
        gripEvents.push(event);
      },
      onRelease: (event) => {
        releaseEvents.push(event);
      },
    };
    const controller = new OnlineSyncController({ sink });
    controller.applyFullSnapshot(
      {
        matchEpoch: 1,
        version: 5,
        serverTick: 10,
        chefs: [{ actorId: 'chef_1', x: 1, z: 2, yaw: 0.5 }],
        eventVersion: 0,
      },
      600
    );

    const grip: OnlinePresentationEvent = {
      eventId: 'grip_1',
      eventSeq: 1,
      confirmedVersion: 5,
      kind: 'grip',
      actorId: 'chef_1',
      payload: { hand: 'left' },
    };
    const release: OnlinePresentationEvent = {
      eventId: 'rel_1',
      eventSeq: 2,
      confirmedVersion: 5,
      kind: 'release',
      actorId: 'chef_1',
      payload: { hand: 'left' },
    };

    expect(controller.enqueueEvents([grip, release])).toBe(2);
    expect(controller.flushEvents(600)).toBe(2);

    expect(gripEvents).toEqual([grip]);
    expect(releaseEvents).toEqual([release]);
    expect(genericEvents).toHaveLength(0);

    // Hand / socket visuals only: the authoritative version and chefs are untouched.
    expect(controller.getConfirmedVersion()).toBe(5);
    expect(controller.getAuthoritativeState()?.chefs).toEqual([
      { actorId: 'chef_1', x: 1, z: 2, yaw: 0.5 },
    ]);
  });
});

describe('OnlineSyncController — remote chef interpolation', () => {
  it('8. getInterpolatedPose does 100ms delayed interpolation, shortest-arc yaw lerp, teleport snap', () => {
    const sink: OnlineSyncSink = {
      onSnapshot: () => undefined,
      onRemoteChefPose: () => undefined,
    };
    const controller = new OnlineSyncController({
      sink,
      interpolationDelayMs: 100,
      teleportDistance: 3,
    });

    // yaw starts at 3.0 rad and moves to -3.0 rad: the short way is across ±pi, not through 0.
    controller.applyFullSnapshot(
      {
        matchEpoch: 1,
        version: 5,
        serverTick: 10,
        chefs: [{ actorId: 'c1', x: 0, z: 0, yaw: 3.0 }],
        eventVersion: 0,
      },
      0
    );

    // 2 world units is inside the 3 unit teleport threshold, so it interpolates.
    expect(
      controller.applyDelta(
        {
          matchEpoch: 1,
          baseVersion: 5,
          version: 6,
          chefs: [{ actorId: 'c1', x: 2, z: 0, yaw: -3.0 }],
        },
        1000
      ).status
    ).toBe('applied');

    // renderTime = 0 - 100 < first sample: the first sample is used as-is.
    let pose = controller.getInterpolatedPose('c1', 0);
    expect(pose?.x).toBeCloseTo(0);
    expect(pose?.z).toBeCloseTo(0);
    expect(pose?.yaw).toBeCloseTo(3.0);

    // renderTime = 600 - 100 = 500 -> halfway between t=0 and t=1000.
    pose = controller.getInterpolatedPose('c1', 600);
    expect(pose?.x).toBeCloseTo(1.0);
    expect(pose?.z).toBeCloseTo(0);
    // Shortest arc: |yaw| ends up near pi; a raw lerp would land near 0.
    expect(Math.abs(Math.abs(pose?.yaw ?? 0) - Math.PI)).toBeLessThan(1e-6);

    // renderTime = 1100 - 100 = 1000 >= newest sample: clamp to the newest pose.
    pose = controller.getInterpolatedPose('c1', 1100);
    expect(pose?.x).toBeCloseTo(2);
    expect(pose?.yaw).toBeCloseTo(-3.0);

    // A jump far beyond the threshold snaps: the buffer restarts at the new pose.
    expect(
      controller.applyDelta(
        {
          matchEpoch: 1,
          baseVersion: 6,
          version: 7,
          chefs: [{ actorId: 'c1', x: 100, z: 0, yaw: 0 }],
        },
        2000
      ).status
    ).toBe('applied');

    pose = controller.getInterpolatedPose('c1', 2000);
    expect(pose?.x).toBeCloseTo(100);
    expect(pose?.z).toBeCloseTo(0);
    expect(pose?.yaw).toBeCloseTo(0);
  });
});
