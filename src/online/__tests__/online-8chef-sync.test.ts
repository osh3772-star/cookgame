// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest';
import {
  ONLINE_MAP_ID,
  ONLINE_PROTOCOL_VERSION,
  ONLINE_RULE_PROFILES,
  type OnlineJoinRequest,
  type OnlineKitchenCommand,
  type OnlineKitchenCommandKind,
  type OnlineSeatGrant,
} from '../protocol';
import {
  Story16OnlineRoom,
  Story16OnlineRoomDirectory,
} from '../Story16OnlineRoom';
import { OnlineLobbyOverlay } from '../OnlineLobbyOverlay';
import type { ChefAppearanceId } from '../../visual/chef/ChefVisual';

const VALID_JOIN_REQUEST: OnlineJoinRequest = {
  protocolVersion: ONLINE_PROTOCOL_VERSION,
  mapId: ONLINE_MAP_ID,
  ruleProfileId: ONLINE_RULE_PROFILES.test_2p.id,
};

interface MemberHarness {
  readonly sessionId: string;
  grant: OnlineSeatGrant;
  commandSeq: number;
}

function makeCommand(
  member: MemberHarness,
  kind: OnlineKitchenCommandKind,
  overrides: Partial<{
    commandSeq: number;
    ready: boolean;
    chefId: ChefAppearanceId;
  }> = {},
): OnlineKitchenCommand {
  const commandSeq = overrides.commandSeq ?? (member.commandSeq += 1);
  return {
    matchEpoch: member.grant.matchEpoch,
    connectionEpoch: member.grant.connectionEpoch,
    inputStreamEpoch: Math.max(1, member.grant.inputStreamEpoch),
    actorId: member.grant.actorId,
    commandSeq,
    kind,
    ...(overrides.ready !== undefined ? { ready: overrides.ready } : {}),
    ...(overrides.chefId !== undefined ? { chefId: overrides.chefId } : {}),
  };
}

function setupRoomWithTwoPlayers(
  p1Chef?: ChefAppearanceId,
  p2Chef?: ChefAppearanceId,
): {
  directory: Story16OnlineRoomDirectory;
  room: Story16OnlineRoom;
  p1: MemberHarness;
  p2: MemberHarness;
} {
  const directory = new Story16OnlineRoomDirectory();
  const created = directory.createRoom('sess-p1', {
    ...VALID_JOIN_REQUEST,
    ...(p1Chef ? { chefId: p1Chef } : {}),
  });
  expect(created.room).not.toBeNull();
  expect(created.join.ok).toBe(true);
  if (!created.room || !created.join.ok) {
    throw new Error('Failed to create test room');
  }

  const joinP2 = directory.joinRoom(created.room.roomCode, 'sess-p2', {
    ...VALID_JOIN_REQUEST,
    ...(p2Chef ? { chefId: p2Chef } : {}),
  });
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
      commandSeq: 0,
    },
    p2: {
      sessionId: 'sess-p2',
      grant: joinP2.grant,
      commandSeq: 0,
    },
  };
}

describe('Wave 9-D: Online 2-player 8-chef sync & lobby picker tests', () => {
  it('Test 1: Create & Join carry chefId and invalid/missing values default to default', () => {
    const { room } = setupRoomWithTwoPlayers('squirrel', 'panda');
    const snap = room.getFullSnapshot();
    expect(snap.seats.find((s) => s.seat === 'P1')?.chefId).toBe('squirrel');
    expect(snap.seats.find((s) => s.seat === 'P2')?.chefId).toBe('panda');

    const fallback = setupRoomWithTwoPlayers(
      undefined,
      'not_a_real_chef' as unknown as ChefAppearanceId,
    );
    const fbSnap = fallback.room.getFullSnapshot();
    expect(fbSnap.seats.find((s) => s.seat === 'P1')?.chefId).toBe('default');
    expect(fbSnap.seats.find((s) => s.seat === 'P2')?.chefId).toBe('default');
  });

  it('Test 2: set_chef command updates seat in LOBBY and propagates on step', () => {
    const { room, p1, p2 } = setupRoomWithTwoPlayers();

    const q1 = room.submitCommand(
      p1.sessionId,
      makeCommand(p1, 'set_chef', { commandSeq: 1, chefId: 'grandma' }),
    );
    expect(q1.status).toBe('queued');
    const step1 = room.step(0.05);
    const ack1 = step1.acks.find((a) => a.actorId === p1.grant.actorId && a.commandSeq === 1);
    expect(ack1?.status).toBe('applied');
    expect(step1.stateChange?.seats?.find((s) => s.seat === 'P1')?.chefId).toBe('grandma');

    const q2 = room.submitCommand(
      p2.sessionId,
      makeCommand(p2, 'set_chef', { commandSeq: 1, chefId: 'alien' }),
    );
    expect(q2.status).toBe('queued');
    const step2 = room.step(0.05);
    expect(step2.stateChange?.seats?.find((s) => s.seat === 'P2')?.chefId).toBe('alien');

    const snap = room.getFullSnapshot();
    expect(snap.seats.find((s) => s.seat === 'P1')?.chefId).toBe('grandma');
    expect(snap.seats.find((s) => s.seat === 'P2')?.chefId).toBe('alien');
  });

  it('Test 3: Out-of-order set_chef is rejected with STALE_SEQUENCE', () => {
    const { room, p1 } = setupRoomWithTwoPlayers();

    room.submitCommand(
      p1.sessionId,
      makeCommand(p1, 'set_chef', { commandSeq: 5, chefId: 'cat' }),
    );
    const step1 = room.step(0.05);
    expect(step1.acks.find((a) => a.commandSeq === 5)?.status).toBe('applied');

    room.submitCommand(
      p1.sessionId,
      makeCommand(p1, 'set_chef', { commandSeq: 3, chefId: 'glasses' }),
    );
    const step2 = room.step(0.05);
    const staleAck = step2.acks.find((a) => a.commandSeq === 3);
    expect(staleAck?.status).toBe('rejected');
    expect(staleAck?.reason).toBe('STALE_SEQUENCE');
    expect(room.getFullSnapshot().seats.find((s) => s.seat === 'P1')?.chefId).toBe('cat');
  });

  it('Test 4: set_chef is rejected during PLAYING with INVALID_PHASE', () => {
    const { room, p1, p2 } = setupRoomWithTwoPlayers('human_green', 'panda');

    room.submitCommand(p1.sessionId, makeCommand(p1, 'ready', { ready: true }));
    room.submitCommand(p2.sessionId, makeCommand(p2, 'ready', { ready: true }));
    room.step(0.05);
    room.submitCommand(p1.sessionId, makeCommand(p1, 'start'));
    room.step(0.05);
    expect(room.getFullSnapshot().roomPhase).toBe('PLAYING');

    const seq = (p1.commandSeq += 1);
    room.submitCommand(
      p1.sessionId,
      makeCommand(p1, 'set_chef', { commandSeq: seq, chefId: 'grandma' }),
    );
    const step = room.step(0.05);
    const ack = step.acks.find((a) => a.commandSeq === seq);
    expect(ack?.status).toBe('rejected');
    expect(ack?.reason).toBe('INVALID_PHASE');
    expect(room.getFullSnapshot().seats.find((s) => s.seat === 'P1')?.chefId).toBe('human_green');
  });

  it('Test 5: OnlineLobbyOverlay displays remote chef label and cycles all 8 chefs on click', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const onSelectChef = vi.fn();
    const overlay = new OnlineLobbyOverlay(container, { onSelectChef });
    overlay.mount();
    overlay.setState({
      mode: 'lobby',
      visible: true,
      roomCode: 'AB12CD',
      localSeat: 1,
      seats: [
        { seat: 1, occupied: true, isLocal: true, chefId: 'default' },
        { seat: 2, occupied: true, isLocal: false, chefId: 'panda' },
      ],
    });

    const readonlyBadge = container.querySelector<HTMLElement>(
      '.oc2-lobby__chef-name--readonly[data-chef-id="panda"]',
    );
    expect(readonlyBadge?.textContent).toBe('노랑 판다');

    const nextBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="다음 셰프 선택"]',
    );
    expect(nextBtn).not.toBeNull();
    nextBtn!.click();
    expect(onSelectChef).toHaveBeenCalledWith('glasses');

    const prevBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="이전 셰프 선택"]',
    );
    expect(prevBtn).not.toBeNull();
    prevBtn!.click();
    expect(onSelectChef).toHaveBeenCalledWith('grandma');

    overlay.dispose();
    container.remove();
  });
});
