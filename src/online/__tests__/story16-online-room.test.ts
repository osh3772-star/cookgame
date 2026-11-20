import { describe, expect, it } from 'vitest';
import {
  ONLINE_MAP_ID,
  ONLINE_PROTOCOL_VERSION,
  ONLINE_RECONNECT_GRACE_SECONDS_DEFAULT,
  ONLINE_RULE_PROFILES,
  type OnlineCommandAck,
  type OnlineJoinRequest,
  type OnlineKitchenCommandKind,
  type OnlinePresentationEvent,
  type OnlineSeatGrant,
  type OnlineStateChange,
  type OnlineStepOutput
} from '../protocol';
import {
  Story16OnlineRoom,
  Story16OnlineRoomDirectory
} from '../Story16OnlineRoom';
import { BALLOON_STATIONS } from '../../visual/story16/story-1-6-config';

const VALID_JOIN_REQUEST: OnlineJoinRequest = {
  protocolVersion: ONLINE_PROTOCOL_VERSION,
  mapId: ONLINE_MAP_ID,
  ruleProfileId: ONLINE_RULE_PROFILES.test_2p.id
};

interface ClientHarness {
  readonly sessionId: string;
  grant: OnlineSeatGrant;
  moveSeq: number;
  commandSeq: number;
}

function makeCommand(
  client: ClientHarness,
  kind: OnlineKitchenCommandKind,
  overrides: Partial<{
    matchEpoch: number;
    connectionEpoch: number;
    inputStreamEpoch: number;
    actorId: string;
    commandSeq: number;
    ready: boolean;
    moveSeqFence: number;
  }> = {}
) {
  const commandSeq = overrides.commandSeq ?? (client.commandSeq += 1);
  return {
    type: 'command' as const,
    matchEpoch: overrides.matchEpoch ?? client.grant.matchEpoch,
    connectionEpoch: overrides.connectionEpoch ?? client.grant.connectionEpoch,
    inputStreamEpoch: overrides.inputStreamEpoch ?? Math.max(1, client.grant.inputStreamEpoch),
    actorId: overrides.actorId ?? client.grant.actorId,
    commandSeq,
    kind,
    ...(overrides.ready !== undefined ? { ready: overrides.ready } : {}),
    ...(overrides.moveSeqFence !== undefined ? { moveSeqFence: overrides.moveSeqFence } : {})
  };
}

function makeMove(
  client: ClientHarness,
  dx: number,
  dz: number,
  overrides: Partial<{
    matchEpoch: number;
    connectionEpoch: number;
    inputStreamEpoch: number;
    moveSeq: number;
    dash: boolean;
  }> = {}
) {
  const moveSeq = overrides.moveSeq ?? (client.moveSeq += 1);
  return {
    type: 'move' as const,
    matchEpoch: overrides.matchEpoch ?? client.grant.matchEpoch,
    connectionEpoch: overrides.connectionEpoch ?? client.grant.connectionEpoch,
    inputStreamEpoch: overrides.inputStreamEpoch ?? Math.max(1, client.grant.inputStreamEpoch),
    moveSeq,
    dx,
    dz,
    dash: overrides.dash ?? false
  };
}

function setupRoomWithTwoPlayers(
  options: { reconnectGraceSeconds?: number } = {}
): {
  directory: Story16OnlineRoomDirectory;
  room: Story16OnlineRoom;
  p1: ClientHarness;
  p2: ClientHarness;
} {
  const directory = new Story16OnlineRoomDirectory({
    roomDefaults: options.reconnectGraceSeconds !== undefined
      ? { reconnectGraceSeconds: options.reconnectGraceSeconds }
      : undefined
  });
  const created = directory.createRoom('sess-p1', VALID_JOIN_REQUEST);
  expect(created.room).not.toBeNull();
  expect(created.join.ok).toBe(true);
  if (!created.room || !created.join.ok) {
    throw new Error('Failed to create test room');
  }

  const joinP2 = directory.joinRoom(created.room.roomCode, 'sess-p2', VALID_JOIN_REQUEST);
  expect(joinP2.ok).toBe(true);
  if (!joinP2.ok) {
    throw new Error('Failed to join P2');
  }

  return {
    directory,
    room: created.room,
    p1: {
      sessionId: 'sess-p1',
      grant: created.join.grant,
      moveSeq: 0,
      commandSeq: 0
    },
    p2: {
      sessionId: 'sess-p2',
      grant: joinP2.grant,
      moveSeq: 0,
      commandSeq: 0
    }
  };
}

function startPlayingRoom(
  options: { reconnectGraceSeconds?: number } = {}
): {
  directory: Story16OnlineRoomDirectory;
  room: Story16OnlineRoom;
  p1: ClientHarness;
  p2: ClientHarness;
  startStep: OnlineStepOutput;
} {
  const ctx = setupRoomWithTwoPlayers(options);
  ctx.room.submitCommand(ctx.p1.sessionId, makeCommand(ctx.p1, 'ready', { ready: true }));
  ctx.room.submitCommand(ctx.p2.sessionId, makeCommand(ctx.p2, 'ready', { ready: true }));
  ctx.room.step(0.05);

  ctx.room.submitCommand(ctx.p1.sessionId, makeCommand(ctx.p1, 'start'));
  const startStep = ctx.room.step(0.05);
  expect(ctx.room.getRoomPhase()).toBe('PLAYING');
  return { ...ctx, startStep };
}

function moveClientAlongWaypoints(
  room: Story16OnlineRoom,
  client: ClientHarness,
  waypoints: readonly (readonly [number, number])[],
  dt = 0.05
): void {
  for (const [targetX, targetZ] of waypoints) {
    for (let tick = 0; tick < 120; tick += 1) {
      const actor = room
        .getFullSnapshot()
        .actors.find((a) => a.actorId === client.grant.actorId)!;
      const dx = targetX - actor.x;
      const dz = targetZ - actor.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.14) break;
      const inv = 1 / dist;
      const ack = room.submitMovement(
        client.sessionId,
        makeMove(client, dx * inv, dz * inv)
      );
      expect(ack.accepted).toBe(true);
      room.step(dt);
    }
    const stopAck = room.submitMovement(client.sessionId, makeMove(client, 0, 0));
    expect(stopAck.accepted).toBe(true);
    room.step(dt);

    const settledActor = room
      .getFullSnapshot()
      .actors.find((a) => a.actorId === client.grant.actorId)!;
    expect(Math.hypot(targetX - settledActor.x, targetZ - settledActor.z)).toBeLessThan(0.25);
  }
}

function runCommandAndStep(
  room: Story16OnlineRoom,
  client: ClientHarness,
  kind: OnlineKitchenCommandKind,
  dt = 0.05
): OnlineCommandAck {
  const submitAck = room.submitCommand(client.sessionId, makeCommand(client, kind));
  expect(submitAck.status).toBe('queued');
  const step = room.step(dt);
  const finalAck = step.acks.find(
    (a) => a.actorId === client.grant.actorId && a.commandSeq === client.commandSeq
  );
  expect(finalAck).toBeDefined();
  return finalAck!;
}

function stationStandPoint(stationId: string): readonly [number, number] {
  const spec = BALLOON_STATIONS.find((s) => s.stationId === stationId);
  if (!spec) throw new Error(`Missing station spec: ${stationId}`);
  return spec.standPointXZ;
}

describe('Story16OnlineRoom deterministic online two-player suite (MP001-MP020)', () => {
  it('MP001: createRoom issues room code and assigns P1 / chef_1 to host session', () => {
    const directory = new Story16OnlineRoomDirectory();
    const { room, join } = directory.createRoom('host-session-1', VALID_JOIN_REQUEST);

    expect(room).not.toBeNull();
    expect(join.ok).toBe(true);
    if (!room || !join.ok) return;

    expect(join.grant.roomCode).toBe(room.roomCode);
    expect(room.roomCode.length).toBeGreaterThan(0);
    expect(join.grant.seat).toBe('P1');
    expect(join.grant.actorId).toBe('chef_1');
    expect(join.grant.reconnected).toBe(false);
    expect(room.getSeatOf('host-session-1')).toBe('P1');
    expect(room.getRoomPhase()).toBe('LOBBY');
  });

  it('MP002: joinRoom by room code assigns P2 / chef_2 to second session', () => {
    const directory = new Story16OnlineRoomDirectory();
    const created = directory.createRoom('host-session-1', VALID_JOIN_REQUEST);
    expect(created.room).not.toBeNull();
    if (!created.room) return;

    const join2 = directory.joinRoom(created.room.roomCode, 'guest-session-2', VALID_JOIN_REQUEST);
    expect(join2.ok).toBe(true);
    if (!join2.ok) return;

    expect(join2.grant.seat).toBe('P2');
    expect(join2.grant.actorId).toBe('chef_2');
    expect(join2.grant.roomCode).toBe(created.room.roomCode);
    expect(created.room.getSeatOf('guest-session-2')).toBe('P2');
    expect(join2.snapshot.seats.every((seat) => seat.occupied && seat.connection === 'connected')).toBe(
      true
    );
  });

  it('MP003: rejects a third distinct session with ROOM_FULL', () => {
    const { directory, room } = setupRoomWithTwoPlayers();
    const join3 = directory.joinRoom(room.roomCode, 'sess-p3', VALID_JOIN_REQUEST);

    expect(join3.ok).toBe(false);
    if (join3.ok) return;
    expect(join3.reason).toBe('ROOM_FULL');
    expect(room.getSeatOf('sess-p3')).toBeNull();
  });

  it('MP004: rejects mismatched protocolVersion, mapId, or ruleProfileId', () => {
    const directory = new Story16OnlineRoomDirectory();
    const badProto = directory.createRoom('s1', {
      ...VALID_JOIN_REQUEST,
      protocolVersion: ONLINE_PROTOCOL_VERSION + 1
    });
    expect(badProto.room).toBeNull();
    expect(badProto.join.ok).toBe(false);
    if (!badProto.join.ok) expect(badProto.join.reason).toBe('PROTOCOL_MISMATCH');

    const created = directory.createRoom('s-host', VALID_JOIN_REQUEST);
    expect(created.room).not.toBeNull();
    if (!created.room) return;

    const badMap = directory.joinRoom(created.room.roomCode, 's2', {
      ...VALID_JOIN_REQUEST,
      mapId: 'story-5-1'
    });
    expect(badMap.ok).toBe(false);
    if (!badMap.ok) expect(badMap.reason).toBe('MAP_MISMATCH');

    const badProfile = directory.joinRoom(created.room.roomCode, 's3', {
      ...VALID_JOIN_REQUEST,
      ruleProfileId: 'unmeasured_4p'
    });
    expect(badProfile.ok).toBe(false);
    if (!badProfile.ok) expect(badProfile.reason).toBe('PROFILE_MISMATCH');
  });

  it('MP005: rejoining with the same authenticated session resumes seat without duplicating seats', () => {
    const { directory, room, p2 } = setupRoomWithTwoPlayers();
    const rejoin = directory.joinRoom(room.roomCode, p2.sessionId, VALID_JOIN_REQUEST);

    expect(rejoin.ok).toBe(true);
    if (!rejoin.ok) return;

    expect(rejoin.grant.seat).toBe('P2');
    expect(rejoin.grant.actorId).toBe('chef_2');
    expect(rejoin.grant.reconnected).toBe(true);
    expect(rejoin.grant.connectionEpoch).toBeGreaterThan(p2.grant.connectionEpoch);
    expect(rejoin.snapshot.seats).toHaveLength(2);
    expect(room.getSeatOf(p2.sessionId)).toBe('P2');
  });

  it('MP006: rejects forged actorId commands with SEAT_SPOOF_REJECTED', () => {
    const { room, p1, p2 } = setupRoomWithTwoPlayers();

    const p1Spoof = room.submitCommand(
      p1.sessionId,
      makeCommand(p1, 'ready', { actorId: 'chef_2' })
    );
    expect(p1Spoof.status).toBe('rejected');
    expect(p1Spoof.reason).toBe('SEAT_SPOOF_REJECTED');

    const p2Spoof = room.submitCommand(
      p2.sessionId,
      makeCommand(p2, 'ready', { actorId: 'chef_1' })
    );
    expect(p2Spoof.status).toBe('rejected');
    expect(p2Spoof.reason).toBe('SEAT_SPOOF_REJECTED');
  });

  it('MP007: always rejects solo switch_chef command with SOLO_SWITCH_FORBIDDEN', () => {
    const { room, p1 } = startPlayingRoom();

    const ack = room.submitCommand(p1.sessionId, makeCommand(p1, 'switch_chef'));
    expect(ack.status).toBe('rejected');
    expect(ack.reason).toBe('SOLO_SWITCH_FORBIDDEN');

    const step = room.step(0.05);
    expect(
      step.events.some(
        (ev) => ev.kind === 'reject' && ev.detail.reason === 'SOLO_SWITCH_FORBIDDEN'
      )
    ).toBe(true);
  });

  it('MP008: rejects start before both ready (NOT_ALL_READY) and start by P2 (NOT_HOST)', () => {
    const { room, p1, p2 } = setupRoomWithTwoPlayers();

    room.submitCommand(p1.sessionId, makeCommand(p1, 'ready', { ready: true }));
    room.step(0.05);

    const notAllReadyAck = runCommandAndStep(room, p1, 'start');
    expect(notAllReadyAck.status).toBe('rejected');
    expect(notAllReadyAck.reason).toBe('NOT_ALL_READY');
    expect(room.getRoomPhase()).toBe('LOBBY');

    room.submitCommand(p2.sessionId, makeCommand(p2, 'ready', { ready: true }));
    room.step(0.05);

    const notHostAck = runCommandAndStep(room, p2, 'start');
    expect(notHostAck.status).toBe('rejected');
    expect(notHostAck.reason).toBe('NOT_HOST');
    expect(room.getRoomPhase()).toBe('LOBBY');
  });

  it('MP009: duplicate or resent start starts round and countdown exactly once', () => {
    const { room, p1, p2 } = setupRoomWithTwoPlayers();
    room.submitCommand(p1.sessionId, makeCommand(p1, 'ready', { ready: true }));
    room.submitCommand(p2.sessionId, makeCommand(p2, 'ready', { ready: true }));
    room.step(0.05);

    const startCmd = makeCommand(p1, 'start');
    const q1 = room.submitCommand(p1.sessionId, startCmd);
    const qDup = room.submitCommand(p1.sessionId, startCmd);
    const qSecond = room.submitCommand(p1.sessionId, makeCommand(p1, 'start'));

    expect(q1.status).toBe('queued');
    expect(q1.duplicate).toBe(false);
    expect(qDup.status).toBe('queued');
    expect(qDup.duplicate).toBe(true);
    expect(qSecond.status).toBe('queued');

    const startStep = room.step(0.05);
    const appliedStart = startStep.acks.find((a) => a.commandSeq === startCmd.commandSeq);
    const rejectedSecond = startStep.acks.find((a) => a.commandSeq === p1.commandSeq);
    expect(appliedStart?.status).toBe('applied');
    expect(rejectedSecond?.status).toBe('rejected');
    expect(rejectedSecond?.reason).toBe('ALREADY_STARTED');

    const beforeRemaining = room.getFullSnapshot().engineSnapshot.remainingSeconds;
    for (let i = 0; i < 10; i += 1) room.step(0.1);
    const afterRemaining = room.getFullSnapshot().engineSnapshot.remainingSeconds;
    expect(beforeRemaining - afterRemaining).toBeCloseTo(1.0, 5);
  });

  it('MP010: P1 chops lettuce and P2 plates & serves for +28 TEST score once and -1 order', () => {
    const { room, p1, p2 } = startPlayingRoom();
    const initialOrders = room.getFullSnapshot().engineSnapshot.orderQueue.length;

    // P2 walks south past spawn to plate_south_1, picks up a plate, then clears left lane
    const plateSouth1 = stationStandPoint('balloon_plate_south_1');
    moveClientAlongWaypoints(room, p2, [[0.9, 1.7], [0.1, 1.7], plateSouth1]);
    const pickupPlate = runCommandAndStep(room, p2, 'interact');
    expect(pickupPlate.status).toBe('applied');
    expect(pickupPlate.outcome?.action).toBe('pickup_plate');
    moveClientAlongWaypoints(room, p2, [[-1.35, 1.65], [-1.35, -0.4]]);

    // P1 walks right corridor to lettuce crate, picks up lettuce, moves to north chopping board
    const lettuceCrate = stationStandPoint('balloon_crate_lettuce');
    const chopTop = stationStandPoint('balloon_chop_top');
    moveClientAlongWaypoints(room, p1, [[1.45, 1.1], lettuceCrate]);
    const pickupLettuce = runCommandAndStep(room, p1, 'interact');
    expect(pickupLettuce.status).toBe('applied');
    expect(pickupLettuce.outcome?.action).toBe('pickup_ingredient');

    moveClientAlongWaypoints(room, p1, [[1.35, -1.35], [-1.35, -1.35], chopTop]);
    const placeOnBoard = runCommandAndStep(room, p1, 'interact');
    expect(placeOnBoard.status).toBe('applied');
    expect(placeOnBoard.outcome?.action).toBe('place_on_board');

    for (let c = 0; c < 3; c += 1) {
      const chopAck = runCommandAndStep(room, p1, 'chop');
      expect(chopAck.status).toBe('applied');
      expect(chopAck.outcome?.action).toBe('chop');
    }
    // P1 steps east out of board stand point so P2 can approach
    moveClientAlongWaypoints(room, p1, [[-0.9, -1.35]]);

    // P2 picks chopped lettuce onto held plate and serves at north service pass
    const servicePass = stationStandPoint('balloon_service_pass');
    moveClientAlongWaypoints(room, p2, [[-1.35, -1.5], chopTop]);
    const addToPlate = runCommandAndStep(room, p2, 'interact');
    expect(addToPlate.status).toBe('applied');
    expect(addToPlate.outcome?.action).toBe('add_to_plate');

    moveClientAlongWaypoints(room, p2, [[-1.35, -2.35], servicePass]);
    const serveAck = runCommandAndStep(room, p2, 'interact');
    expect(serveAck.status).toBe('applied');
    expect(serveAck.outcome?.action).toBe('served_order');
    expect(serveAck.outcome?.scoreDelta).toBe(28);

    const snapshot = room.getFullSnapshot();
    expect(snapshot.engineSnapshot.score).toBe(28);
    expect(snapshot.engineSnapshot.orderQueue.length).toBe(initialOrders - 1);
  });

  it('MP011: resending identical commandSeq returns duplicate cached ack without mutating score/orders/items', () => {
    const { room, p1 } = startPlayingRoom();
    const lettuceCrate = stationStandPoint('balloon_crate_lettuce');
    const chopTop = stationStandPoint('balloon_chop_top');
    const plateSouth1 = stationStandPoint('balloon_plate_south_1');
    const servicePass = stationStandPoint('balloon_service_pass');

    moveClientAlongWaypoints(room, p1, [[0.0, 1.7], [1.45, 1.7], lettuceCrate]);
    const pickCmd = makeCommand(p1, 'interact');
    room.submitCommand(p1.sessionId, pickCmd);
    room.step(0.05);

    moveClientAlongWaypoints(room, p1, [[1.35, -1.35], [-1.35, -1.35], chopTop]);
    runCommandAndStep(room, p1, 'interact');
    for (let c = 0; c < 3; c += 1) runCommandAndStep(room, p1, 'chop');
    moveClientAlongWaypoints(room, p1, [[-1.35, 1.65], plateSouth1]);
    runCommandAndStep(room, p1, 'interact');
    moveClientAlongWaypoints(room, p1, [[-1.35, 1.65], [-1.35, -1.5], chopTop]);
    runCommandAndStep(room, p1, 'interact');
    moveClientAlongWaypoints(room, p1, [[-1.35, -2.35], servicePass]);

    const serveCmd = makeCommand(p1, 'interact');
    const queued = room.submitCommand(p1.sessionId, serveCmd);
    expect(queued.status).toBe('queued');
    const serveStep = room.step(0.05);
    const settled = serveStep.acks.find((a) => a.commandSeq === serveCmd.commandSeq);
    expect(settled?.outcome?.action).toBe('served_order');
    expect(settled?.outcome?.scoreDelta).toBe(28);

    const snapBefore = room.getFullSnapshot();
    const duplicateAck = room.submitCommand(p1.sessionId, serveCmd);
    const extraStep = room.step(0.05);
    const cachedResult = room.getCommandResult(
      p1.sessionId,
      p1.grant.matchEpoch,
      serveCmd.commandSeq
    );

    expect(duplicateAck.duplicate).toBe(true);
    expect(duplicateAck.status).toBe('applied');
    expect(duplicateAck.outcome?.scoreDelta).toBe(28);
    expect(cachedResult?.duplicate).toBe(true);
    expect(extraStep.acks).toHaveLength(0);

    const snapAfter = room.getFullSnapshot();
    expect(snapAfter.engineSnapshot.score).toBe(snapBefore.engineSnapshot.score);
    expect(snapAfter.engineSnapshot.orderQueue.length).toBe(snapBefore.engineSnapshot.orderQueue.length);
    expect(snapAfter.engineSnapshot.deliveredHistory.length).toBe(
      snapBefore.engineSnapshot.deliveredHistory.length
    );
    expect(snapAfter.actors).toEqual(snapBefore.actors);
  });

  it('MP012: same-tick pickup race between both chefs succeeds for only one (zero duplication)', () => {
    const { room, p1, p2 } = startPlayingRoom();
    const lettuceCrate = stationStandPoint('balloon_crate_lettuce');
    const chopTop = stationStandPoint('balloon_chop_top');

    // Move P2 out of the way to north-west of chop_top within 1.65m of chop_top (and far from other stations)
    moveClientAlongWaypoints(room, p2, [[0.9, 1.65], [-1.35, 1.65], [-1.35, -2.2], [-1.55, -2.2]]);

    // P1 prepares chopped lettuce onto balloon_chop_top, leaving hand empty
    moveClientAlongWaypoints(room, p1, [[1.45, 1.1], lettuceCrate]);
    runCommandAndStep(room, p1, 'interact');
    moveClientAlongWaypoints(room, p1, [[1.35, -1.35], [-1.35, -1.35], chopTop]);
    runCommandAndStep(room, p1, 'interact');
    for (let c = 0; c < 3; c += 1) runCommandAndStep(room, p1, 'chop');

    // Both P1 (empty hand) and P2 (empty hand) submit interact in the same tick
    const p1Race = makeCommand(p1, 'interact');
    const p2Race = makeCommand(p2, 'interact');
    room.submitCommand(p1.sessionId, p1Race);
    room.submitCommand(p2.sessionId, p2Race);

    const raceStep = room.step(0.05);
    const ack1 = raceStep.acks.find((a) => a.actorId === 'chef_1' && a.commandSeq === p1Race.commandSeq);
    const ack2 = raceStep.acks.find((a) => a.actorId === 'chef_2' && a.commandSeq === p2Race.commandSeq);

    expect(ack1?.status).toBe('applied');
    expect(ack1?.outcome?.action).toBe('pickup_ingredient');
    expect(ack2?.status).toBe('rejected');
    expect(ack2?.reason).toBe('ACTION_FAILED');

    const snapshot = room.getFullSnapshot();
    const heldCount = snapshot.actors.filter((a) => a.heldItem !== null).length;
    const boardState = snapshot.engineSnapshot.stations.find(
      (s) => s.stationId === 'balloon_chop_top'
    );
    expect(heldCount).toBe(1);
    expect(boardState?.itemOnSurface).toBeNull();
  });

  it('MP013: rejects old matchEpoch, stale connectionEpoch, and lower inputStreamEpoch with STALE_EPOCH', () => {
    const { room, p1 } = startPlayingRoom();
    const initialConnectionEpoch = p1.grant.connectionEpoch;

    const wrongMatchCmd = room.submitCommand(
      p1.sessionId,
      makeCommand(p1, 'interact', { matchEpoch: p1.grant.matchEpoch - 1 })
    );
    expect(wrongMatchCmd.status).toBe('rejected');
    expect(wrongMatchCmd.reason).toBe('STALE_EPOCH');

    // Adopt higher inputStreamEpoch = 3 via movement frame, then send lower = 2
    const adoptAck = room.submitMovement(
      p1.sessionId,
      makeMove(p1, 0, 0, { inputStreamEpoch: 3, moveSeq: 1 })
    );
    expect(adoptAck.accepted).toBe(true);
    expect(adoptAck.inputStreamEpoch).toBe(3);

    const staleStreamMove = room.submitMovement(
      p1.sessionId,
      makeMove(p1, 1, 0, { inputStreamEpoch: 2, moveSeq: 1 })
    );
    expect(staleStreamMove.accepted).toBe(false);
    expect(staleStreamMove.reason).toBe('STALE_EPOCH');

    const staleStreamCmd = room.submitCommand(
      p1.sessionId,
      makeCommand(p1, 'interact', { inputStreamEpoch: 2 })
    );
    expect(staleStreamCmd.status).toBe('rejected');
    expect(staleStreamCmd.reason).toBe('STALE_EPOCH');

    // Disconnect and reconnect to bump connectionEpoch, then reject packet carrying previous connectionEpoch
    room.handleDisconnect(p1.sessionId);
    const reconnected = room.handleReconnect(p1.sessionId);
    expect(reconnected.ok).toBe(true);
    if (!reconnected.ok) return;
    p1.grant = reconnected.result.grant;
    expect(p1.grant.connectionEpoch).toBeGreaterThan(initialConnectionEpoch);

    const oldConnCmd = room.submitCommand(
      p1.sessionId,
      makeCommand(p1, 'interact', {
        connectionEpoch: initialConnectionEpoch,
        inputStreamEpoch: p1.grant.inputStreamEpoch
      })
    );
    expect(oldConnCmd.status).toBe('rejected');
    expect(oldConnCmd.reason).toBe('STALE_EPOCH');

    const oldConnMove = room.submitMovement(
      p1.sessionId,
      makeMove(p1, 1, 0, {
        connectionEpoch: initialConnectionEpoch,
        inputStreamEpoch: p1.grant.inputStreamEpoch,
        moveSeq: 1
      })
    );
    expect(oldConnMove.accepted).toBe(false);
    expect(oldConnMove.reason).toBe('STALE_EPOCH');
  });

  it('MP014: rejects lower moveSeq with STALE_SEQUENCE and delays fenced command until moveSeqFence arrives', () => {
    const { room, p1 } = startPlayingRoom();

    const m1 = room.submitMovement(p1.sessionId, makeMove(p1, 1, 0, { moveSeq: 5 }));
    p1.moveSeq = 5;
    expect(m1.accepted).toBe(true);
    expect(m1.lastAppliedMoveSeq).toBe(5);

    const staleMove = room.submitMovement(p1.sessionId, makeMove(p1, -1, 0, { moveSeq: 4 }));
    expect(staleMove.accepted).toBe(false);
    expect(staleMove.reason).toBe('STALE_SEQUENCE');

    // Place P1 adjacent to south plate station, but require moveSeqFence = 6 before executing
    const plateSouth1 = stationStandPoint('balloon_plate_south_1');
    moveClientAlongWaypoints(room, p1, [[0.0, 1.5], plateSouth1]);

    const nextMoveSeq = p1.moveSeq + 1;
    const fencedCmd = makeCommand(p1, 'interact', { moveSeqFence: nextMoveSeq });
    const queuedAck = room.submitCommand(p1.sessionId, fencedCmd);
    expect(queuedAck.status).toBe('queued');

    // Step before fenced moveSeq arrives -> held in queue, not settled yet
    const waitStep1 = room.step(0.05);
    expect(waitStep1.acks).toHaveLength(0);
    const waitStep2 = room.step(0.05);
    expect(waitStep2.acks).toHaveLength(0);

    // Send fenced movement frame -> executes on next step
    const fenceMoveAck = room.submitMovement(
      p1.sessionId,
      makeMove(p1, 0, 0, { moveSeq: nextMoveSeq })
    );
    expect(fenceMoveAck.accepted).toBe(true);

    const execStep = room.step(0.05);
    const settled = execStep.acks.find((a) => a.commandSeq === fencedCmd.commandSeq);
    expect(settled?.status).toBe('applied');
    expect(settled?.outcome?.action).toBe('pickup_plate');
  });

  it('MP015: handleDisconnect immediately neutralises movement and settles queued commands as CONNECTION_LOST', () => {
    const { room, p1 } = startPlayingRoom();

    // Start moving + dashing and queue a command behind a moveSeqFence
    room.submitMovement(
      p1.sessionId,
      makeMove(p1, 1, 0, { moveSeq: 1, dash: true })
    );
    room.step(0.05);

    const pendingCmd = makeCommand(p1, 'interact', { moveSeqFence: 99 });
    const queued = room.submitCommand(p1.sessionId, pendingCmd);
    expect(queued.status).toBe('queued');

    const posAtDisconnect = room.getFullSnapshot().actors.find((a) => a.actorId === 'chef_1')!;
    expect(room.handleDisconnect(p1.sessionId)).toBe(true);

    const stepAfter = room.step(0.1);
    const lostAck = stepAfter.acks.find((a) => a.commandSeq === pendingCmd.commandSeq);
    expect(lostAck?.status).toBe('rejected');
    expect(lostAck?.reason).toBe('CONNECTION_LOST');

    const actorAfter = room.getFullSnapshot().actors.find((a) => a.actorId === 'chef_1')!;
    expect(actorAfter.connection).toBe('grace');
    expect(actorAfter.speedUnitsPerSec).toBe(0);
    expect(actorAfter.isMoving).toBe(false);
    expect(actorAfter.dashing).toBe(false);
    expect(actorAfter.x).toBe(posAtDisconnect.x);
    expect(actorAfter.z).toBe(posAtDisconnect.z);
  });

  it('MP016: reconnecting within 15s grace issues new connectionEpoch, full snapshot, held item, and settledCommands', () => {
    const { room, p1 } = startPlayingRoom({
      reconnectGraceSeconds: ONLINE_RECONNECT_GRACE_SECONDS_DEFAULT
    });
    const lettuceCrate = stationStandPoint('balloon_crate_lettuce');
    moveClientAlongWaypoints(room, p1, [[0.0, 1.7], [1.45, 1.7], lettuceCrate]);
    const pickupAck = runCommandAndStep(room, p1, 'interact');
    expect(pickupAck.status).toBe('applied');

    // Queue a fenced command that will be settled as CONNECTION_LOST on disconnect
    const lostCmd = makeCommand(p1, 'chop', { moveSeqFence: p1.moveSeq + 10 });
    room.submitCommand(p1.sessionId, lostCmd);
    const oldConnEpoch = p1.grant.connectionEpoch;

    expect(room.handleDisconnect(p1.sessionId)).toBe(true);
    // Advance 10 seconds (< 15s grace)
    for (let i = 0; i < 100; i += 1) room.step(0.1);

    const reconnect = room.handleReconnect(p1.sessionId);
    expect(reconnect.ok).toBe(true);
    if (!reconnect.ok) return;

    const { grant, snapshot, settledCommands } = reconnect.result;
    expect(grant.reconnected).toBe(true);
    expect(grant.connectionEpoch).toBeGreaterThan(oldConnEpoch);
    expect(snapshot.type).toBe('full_snapshot');
    expect(snapshot.roomPhase).toBe('PLAYING');

    const p1State = snapshot.actors.find((a) => a.actorId === 'chef_1');
    expect(p1State?.connection).toBe('connected');
    expect(p1State?.heldItem).toEqual({ kind: 'raw', ingredient: 'lettuce_whole' });

    const cachedPickup = settledCommands.find((c) => c.commandSeq === pickupAck.commandSeq);
    const settledLost = settledCommands.find((c) => c.commandSeq === lostCmd.commandSeq);
    expect(cachedPickup?.status).toBe('applied');
    expect(cachedPickup?.duplicate).toBe(true);
    expect(settledLost?.status).toBe('rejected');
    expect(settledLost?.reason).toBe('CONNECTION_LOST');
    expect(settledLost?.duplicate).toBe(true);
  });

  it('MP017: grace expiry returns held item exactly once to a free safe station without loss or duplication', () => {
    const { room, p2 } = startPlayingRoom({
      reconnectGraceSeconds: ONLINE_RECONNECT_GRACE_SECONDS_DEFAULT
    });
    const lettuceCrate = stationStandPoint('balloon_crate_lettuce');
    moveClientAlongWaypoints(room, p2, [[1.35, 1.1], lettuceCrate]);
    const pickupAck = runCommandAndStep(room, p2, 'interact');
    expect(pickupAck.status).toBe('applied');

    expect(room.handleDisconnect(p2.sessionId)).toBe(true);

    const collectedEvents: OnlinePresentationEvent[] = [];
    // Advance slightly past 15s grace (152 * 0.1s = 15.2s)
    for (let i = 0; i < 152; i += 1) {
      const out = room.step(0.1);
      collectedEvents.push(...out.events);
    }

    const expiredEvents = collectedEvents.filter((e) => e.kind === 'seat_expired');
    const returnedEvents = collectedEvents.filter((e) => e.kind === 'items_returned');
    expect(expiredEvents).toHaveLength(1);
    expect(returnedEvents).toHaveLength(1);
    expect(returnedEvents[0].actorId).toBe('chef_2');
    expect(returnedEvents[0].detail.returned).toBe(true);

    const targetStationId = returnedEvents[0].stationId;
    expect(targetStationId).toBeTruthy();

    // Stepping further must never emit a duplicate items_returned event
    for (let i = 0; i < 20; i += 1) {
      const extra = room.step(0.1);
      expect(extra.events.some((e) => e.kind === 'items_returned')).toBe(false);
    }

    const snapshot = room.getFullSnapshot();
    const p2State = snapshot.actors.find((a) => a.actorId === 'chef_2');
    expect(p2State?.connection).toBe('expired');
    expect(p2State?.heldItem).toBeNull();

    const safeSurfaceItems = snapshot.engineSnapshot.stations.filter(
      (s) => s.itemOnSurface !== null && s.itemOnSurface.kind === 'raw'
    );
    expect(safeSurfaceItems).toHaveLength(1);
    expect(safeSurfaceItems[0].stationId).toBe(targetStationId);
    expect(safeSurfaceItems[0].itemOnSurface).toEqual({
      kind: 'raw',
      ingredient: 'lettuce_whole',
      chopCount: 0
    });
  });

  it('MP018: reconnecting after grace expiry fails with RECONNECT_GRACE_EXPIRED', () => {
    const { room, p2 } = startPlayingRoom({
      reconnectGraceSeconds: ONLINE_RECONNECT_GRACE_SECONDS_DEFAULT
    });

    expect(room.handleDisconnect(p2.sessionId)).toBe(true);
    for (let i = 0; i < 152; i += 1) room.step(0.1);

    const lateReconnect = room.handleReconnect(p2.sessionId);
    expect(lateReconnect.ok).toBe(false);
    if (lateReconnect.ok) return;
    expect(lateReconnect.reason).toBe('RECONNECT_GRACE_EXPIRED');
  });

  it('MP019: state_change chains baseVersion strictly, eventVersion increases monotonically without duplicates, and grip/release do not alter score or duplicate items', () => {
    const { room, p1, startStep } = startPlayingRoom();
    const allChanges: OnlineStateChange[] = [];
    const allEvents: OnlinePresentationEvent[] = [];

    let expectedPrevVersion = startStep.stateChange?.baseVersion ?? 1;
    let lastEventVersion = 0;

    const recordStep = (out: OnlineStepOutput): void => {
      if (out.stateChange) {
        expect(out.stateChange.baseVersion).toBe(expectedPrevVersion);
        expect(out.stateChange.version).toBe(expectedPrevVersion + 1);
        expectedPrevVersion = out.stateChange.version;
        allChanges.push(out.stateChange);
      }
      for (const ev of out.events) {
        expect(ev.eventVersion).toBeGreaterThan(lastEventVersion);
        lastEventVersion = ev.eventVersion;
        allEvents.push(ev);
      }
    };

    recordStep(startStep);

    // Move to lettuce crate and grip
    const lettuceCrate = stationStandPoint('balloon_crate_lettuce');
    const chopTop = stationStandPoint('balloon_chop_top');

    const walkStep = (tx: number, tz: number) => {
      for (let tick = 0; tick < 120; tick += 1) {
        const actor = room.getFullSnapshot().actors.find((a) => a.actorId === 'chef_1')!;
        const dx = tx - actor.x;
        const dz = tz - actor.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.14) break;
        room.submitMovement(p1.sessionId, makeMove(p1, dx / dist, dz / dist));
        recordStep(room.step(0.05));
      }
      room.submitMovement(p1.sessionId, makeMove(p1, 0, 0));
      recordStep(room.step(0.05));
    };

    walkStep(0.0, 1.7);
    walkStep(1.45, 1.7);
    walkStep(lettuceCrate[0], lettuceCrate[1]);
    room.submitCommand(p1.sessionId, makeCommand(p1, 'interact'));
    const gripStep = room.step(0.05);
    recordStep(gripStep);

    expect(gripStep.events.some((e) => e.kind === 'grip')).toBe(true);
    expect(room.getFullSnapshot().engineSnapshot.score).toBe(0);

    walkStep(1.35, -1.35);
    walkStep(-1.35, -1.35);
    walkStep(chopTop[0], chopTop[1]);
    room.submitCommand(p1.sessionId, makeCommand(p1, 'interact'));
    const releaseStep = room.step(0.05);
    recordStep(releaseStep);

    expect(releaseStep.events.some((e) => e.kind === 'release')).toBe(true);
    const finalSnap = room.getFullSnapshot();
    expect(finalSnap.engineSnapshot.score).toBe(0);
    expect(finalSnap.actors.every((a) => a.heldItem === null)).toBe(true);
    const rawCountOnStations = finalSnap.engineSnapshot.stations.filter(
      (s) => s.itemOnSurface?.kind === 'raw'
    ).length;
    expect(rawCountOnStations).toBe(1);

    const uniqueEventVersions = new Set(allEvents.map((e) => e.eventVersion));
    expect(uniqueEventVersions.size).toBe(allEvents.length);
    expect(allChanges.length).toBeGreaterThan(0);

    const tailEvents = room.getEventsSince(allEvents[0].eventVersion);
    expect(tailEvents.map((e) => e.eventVersion)).toEqual(
      allEvents.slice(1).map((e) => e.eventVersion)
    );
  });

  it('MP020: ENDED -> P1 restart increments matchEpoch, rejects old-epoch commands, and resets seat ready state', () => {
    const { room, p1, p2 } = startPlayingRoom();
    const epochBefore = room.getMatchEpoch();
    expect(epochBefore).toBe(1);

    // Exhaust 250s round timer cleanly via fixed 0.1s steps
    for (let i = 0; i < 2510; i += 1) {
      room.step(0.1);
      if (room.getRoomPhase() === 'ENDED') break;
    }
    expect(room.getRoomPhase()).toBe('ENDED');

    // P2 cannot restart
    const p2Restart = runCommandAndStep(room, p2, 'restart');
    expect(p2Restart.status).toBe('rejected');
    expect(p2Restart.reason).toBe('NOT_HOST');

    // P1 restarts round
    const p1Restart = runCommandAndStep(room, p1, 'restart');
    expect(p1Restart.status).toBe('applied');
    expect(p1Restart.outcome?.action).toBe('restart');
    expect(room.getMatchEpoch()).toBe(epochBefore + 1);
    expect(room.getRoomPhase()).toBe('LOBBY');

    const snapshot = room.getFullSnapshot();
    expect(snapshot.matchEpoch).toBe(2);
    expect(snapshot.engineSnapshot.score).toBe(0);
    expect(snapshot.engineSnapshot.remainingSeconds).toBe(250);
    expect(snapshot.seats.every((s) => s.ready === false)).toBe(true);

    // Commands tagged with previous matchEpoch = 1 are rejected with STALE_EPOCH
    const staleEpochReady = room.submitCommand(
      p1.sessionId,
      makeCommand(p1, 'ready', { matchEpoch: epochBefore, ready: true })
    );
    expect(staleEpochReady.status).toBe('rejected');
    expect(staleEpochReady.reason).toBe('STALE_EPOCH');

    // Update grants to matchEpoch = 2 and verify next round can start
    p1.grant = { ...p1.grant, matchEpoch: 2 };
    p2.grant = { ...p2.grant, matchEpoch: 2 };
    expect(runCommandAndStep(room, p1, 'ready').status).toBe('applied');
    expect(runCommandAndStep(room, p2, 'ready').status).toBe('applied');
    expect(runCommandAndStep(room, p1, 'start').status).toBe('applied');
    expect(room.getRoomPhase()).toBe('PLAYING');
  });
});
