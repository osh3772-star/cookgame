// @vitest-environment jsdom
/**
 * Deterministic UI overlay unit tests for the online 2-player screens
 * (`OnlineLobbyOverlay`, `OnlineHudStatusBanner`). jsdom is used as the test
 * DOM; the tests drive the public API of the two classes and assert on the
 * visible DOM, emitted callbacks and side-effect state. No server, no network.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OnlineLobbyOverlay,
  type OnlineLobbySeatViewModel
} from '../OnlineLobbyOverlay';
import { OnlineHudStatusBanner } from '../OnlineHudStatusBanner';

function makeContainer(): HTMLElement {
  const el = document.createElement('div');
  el.id = 'lobby-host';
  document.body.appendChild(el);
  return el;
}

function cleanupContainer(container: HTMLElement): void {
  container.remove();
}

function findTabButton(container: HTMLElement, label: string): HTMLButtonElement | null {
  const buttons = container.querySelectorAll<HTMLButtonElement>('.oc2-lobby__tab-btn');
  for (const btn of buttons) {
    if (btn.textContent?.trim() === label) {
      return btn;
    }
  }
  return null;
}

describe('OnlineLobbyOverlay', () => {
  let container: HTMLElement;
  let overlay: OnlineLobbyOverlay;
  let onCreateRoom: () => void;
  let onJoinRoom: (code: string) => void;
  let onToggleReady: () => void;
  let onStartMatch: () => void;
  let onCopyCode: (code: string) => void;
  let onLeaveRoom: () => void;

  beforeEach(() => {
    container = makeContainer();
    onCreateRoom = vi.fn();
    onJoinRoom = vi.fn();
    onToggleReady = vi.fn();
    onStartMatch = vi.fn();
    onCopyCode = vi.fn();
    onLeaveRoom = vi.fn();

    overlay = new OnlineLobbyOverlay(container, {
      onCreateRoom,
      onJoinRoom,
      onToggleReady,
      onStartMatch,
      onCopyCode,
      onLeaveRoom,
    });

    overlay.mount();
  });

  afterEach(() => {
    overlay.dispose();
    cleanupContainer(container);
  });

  it('1. idle 모드: 방 만들기 클릭 시 onCreateRoom 호출, 방 코드 입력 후 참가 클릭 시 onJoinRoom(code) 호출', () => {
    overlay.setState({ mode: 'idle', visible: true });

    // 방 만들기
    const createBtn = findTabButton(container, '방 만들기');
    expect(createBtn).not.toBeNull();
    createBtn!.click();
    expect(onCreateRoom).toHaveBeenCalledTimes(1);

    // 방 코드 입력 후 참가
    const codeInput = container.querySelector<HTMLInputElement>('input.oc2-lobby__code-input');
    expect(codeInput).not.toBeNull();
    codeInput!.value = 'abc123';
    codeInput!.dispatchEvent(new Event('input', { bubbles: true }));
    expect(codeInput!.value).toBe('ABC123');

    const joinBtn = findTabButton(container, '방 참가');
    expect(joinBtn).not.toBeNull();
    joinBtn!.click();

    expect(onJoinRoom).toHaveBeenCalledTimes(1);
    expect(onJoinRoom).toHaveBeenCalledWith('ABC123');
  });

  it('2. lobby 모드: 방 코드 표시·복사, P1/P2 슬롯 렌더링, 준비 토글, 요리 시작 활성화, 나가기', () => {
    const seats: OnlineLobbySeatViewModel[] = [
      { seat: 1, occupied: true, isLocal: true, ready: true, connected: true },
      { seat: 2, occupied: true, ready: true, connected: true },
    ];
    overlay.setState({
      mode: 'lobby',
      visible: true,
      roomCode: 'XYZ456',
      isHost: true,
      localSeat: 1,
      localReady: true,
      canStartMatch: true,
      seats,
    });

    // 방 코드 표시 및 복사
    const codeValue = container.querySelector<HTMLElement>('.oc2-lobby__code-value');
    expect(codeValue?.textContent).toBe('XYZ456');

    const copyBtn = container.querySelector<HTMLButtonElement>('.oc2-lobby__copy-btn');
    expect(copyBtn).not.toBeNull();
    copyBtn!.click();
    expect(onCopyCode).toHaveBeenCalledTimes(1);
    expect(onCopyCode).toHaveBeenCalledWith('XYZ456');

    // 슬롯 (P1 로컬, P2 게스트)
    const slotCards = container.querySelectorAll<HTMLElement>('.oc2-lobby__slot');
    expect(slotCards.length).toBe(2);

    const p1Badge = slotCards[0].querySelector<HTMLElement>('.oc2-lobby__ready-badge');
    expect(p1Badge?.textContent).toContain('준비 완료');

    // 준비 토글 (localReady: true 이므로 라벨 '준비 취소')
    const readyBtn = findTabButton(container, '준비 취소');
    expect(readyBtn).not.toBeNull();
    readyBtn!.click();
    expect(onToggleReady).toHaveBeenCalledTimes(1);

    // 요리 시작: P1이고 양측 준비 완료 시 활성화 및 클릭 시 onStartMatch
    const startBtn = findTabButton(container, '요리 시작');
    expect(startBtn).not.toBeNull();
    expect(startBtn?.disabled).toBe(false);
    startBtn!.click();
    expect(onStartMatch).toHaveBeenCalledTimes(1);

    // 나가기
    const leaveBtn = findTabButton(container, '나가기');
    expect(leaveBtn).not.toBeNull();
    leaveBtn!.click();
    expect(onLeaveRoom).toHaveBeenCalledTimes(1);
  });

  it('3. lobby 모드: 준비 불완전 시 요리 시작 버튼 비활성화 및 P2 게스트는 시작 버튼 미노출', () => {
    // P2가 준비되지 않음
    const seats: OnlineLobbySeatViewModel[] = [
      { seat: 1, occupied: true, isLocal: true, ready: true, connected: true },
      { seat: 2, occupied: true, ready: false, connected: true },
    ];
    overlay.setState({
      mode: 'lobby',
      visible: true,
      isHost: true,
      localSeat: 1,
      localReady: true,
      canStartMatch: false,
      seats,
    });

    const startBtn = findTabButton(container, '요리 시작');
    expect(startBtn).not.toBeNull();
    expect(startBtn?.disabled).toBe(true);

    // P2 게스트 화면에서는 P1 전용 '요리 시작' 버튼이 노출되지 않음
    const seatsP2: OnlineLobbySeatViewModel[] = [
      { seat: 1, occupied: true, ready: true, connected: true },
      { seat: 2, occupied: true, isLocal: true, ready: false, connected: true },
    ];
    overlay.setState({
      mode: 'lobby',
      visible: true,
      isHost: false,
      localSeat: 2,
      localReady: false,
      canStartMatch: false,
      seats: seatsP2,
    });
    expect(findTabButton(container, '요리 시작')).toBeNull();
    expect(findTabButton(container, '준비 완료')).not.toBeNull();
  });

  it('4. reconnecting 및 error 모드: 재접속 남은 시간 안내와 오류 메시지 표시', () => {
    // reconnecting
    overlay.setState({
      mode: 'reconnecting',
      visible: true,
      reconnectGraceSeconds: 7.2,
      statusMessage: '재접속 시도 중',
    });
    const grace = container.querySelector<HTMLElement>('.oc2-lobby__grace-timer');
    expect(grace?.textContent).toContain('유예 시간 8초 남음');

    // error
    overlay.setState({
      mode: 'error',
      visible: true,
      errorCode: 'room_full',
      errorMessage: '정원 초과',
    });
    const alert = container.querySelector<HTMLElement>('.oc2-lobby__banner-msg');
    expect(alert?.textContent).toContain('정원 초과');
  });

  it('5. show()/hide()/dispose() 시 DOM 정리 확인', () => {
    overlay.show();
    expect(container.querySelector<HTMLElement>('.oc2-lobby')?.hidden).toBe(false);
    overlay.hide();
    expect(container.querySelector<HTMLElement>('.oc2-lobby')?.hidden).toBe(true);
    overlay.dispose();
    expect(container.querySelector('.oc2-lobby')).toBeNull();
  });
});

describe('OnlineHudStatusBanner', () => {
  let container: HTMLElement;
  let banner: OnlineHudStatusBanner;

  beforeEach(() => {
    container = makeContainer();
    banner = new OnlineHudStatusBanner(container);
    banner.update({ visible: false, localSeat: 1, peerConnectionState: 'connected' });
  });

  afterEach(() => {
    banner.dispose();
    cleanupContainer(container);
  });

  it('6. 방 코드·좌석(P1/P2) 표시, rttMs가 유한 비음수일 때만 RTT 배지 표시', () => {
    banner.update({ roomCode: 'abc123', localSeat: 1, peerConnectionState: 'connected' });
    const code = container.querySelector<HTMLElement>('.oc2-online-banner__code');
    expect(code?.hidden).toBe(false);
    expect(code?.textContent).toBe('ABC123');
    expect(container.querySelector('.oc2-online-banner__seat-label')?.textContent).toBe('P1');

    banner.update({ localSeat: 2, roomCode: 'DEF789', peerConnectionState: 'connected' });
    expect(container.querySelector('.oc2-online-banner__seat-label')?.textContent).toBe('P2');
    expect(container.querySelector('.oc2-online-banner__code')?.textContent).toBe('DEF789');

    // RTT 배지: 유한 비음수 수치일 때만 hidden=false로 표시
    banner.update({ localSeat: 2, peerConnectionState: 'connected', rttMs: 42 });
    const rttEl = container.querySelector<HTMLElement>('.oc2-online-banner__rtt');
    expect(rttEl?.hidden).toBe(false);
    expect(rttEl?.textContent).toBe('42ms');

    banner.update({ localSeat: 2, peerConnectionState: 'connected', rttMs: null });
    expect(container.querySelector<HTMLElement>('.oc2-online-banner__rtt')?.hidden).toBe(true);

    banner.update({ localSeat: 2, peerConnectionState: 'connected', rttMs: undefined });
    expect(container.querySelector<HTMLElement>('.oc2-online-banner__rtt')?.hidden).toBe(true);

    banner.update({ localSeat: 2, peerConnectionState: 'connected', rttMs: Number.NaN });
    expect(container.querySelector<HTMLElement>('.oc2-online-banner__rtt')?.hidden).toBe(true);

    banner.update({ localSeat: 2, peerConnectionState: 'connected', rttMs: -5 });
    expect(container.querySelector<HTMLElement>('.oc2-online-banner__rtt')?.hidden).toBe(true);
  });

  it('7. 정상 연결 시 재접속 안내 스트립 숨김, 끊김/재접속 시에만 노출', () => {
    // 정상 연결: 안내 스트립 hidden=true
    banner.update({ localSeat: 1, localConnectionState: 'connected', peerConnectionState: 'connected' });
    const alert = container.querySelector<HTMLElement>('.oc2-online-banner__alert');
    expect(alert?.hidden).toBe(true);

    // 자기 자신 재접속
    banner.update({
      localSeat: 1,
      localConnectionState: 'reconnecting',
      peerConnectionState: 'connected',
    });
    expect(alert?.hidden).toBe(false);
    expect(alert?.textContent).toContain('연결 복구 중');

    // 상대방 재접속
    banner.update({
      localSeat: 1,
      localConnectionState: 'connected',
      peerConnectionState: 'reconnecting',
      reconnectGraceSeconds: 12,
    });
    expect(alert?.hidden).toBe(false);
    expect(alert?.textContent).toContain('상대방 재접속 대기 중');

    // 상대방 끊김
    banner.update({
      localSeat: 1,
      localConnectionState: 'connected',
      peerConnectionState: 'disconnected',
    });
    expect(alert?.hidden).toBe(false);
    expect(alert?.textContent).toContain('상대방 연결이 끊어졌습니다');
    expect(container.querySelector('.oc2-online-banner__peer-text')?.textContent).toBe('연결 끊김');
  });

  it('8. show()/hide()/dispose() 시 DOM 정리 확인', () => {
    banner.update({ visible: true, localSeat: 1, peerConnectionState: 'connected' });
    expect(container.querySelector<HTMLElement>('.oc2-online-banner')?.hidden).toBe(false);
    banner.hide();
    expect(container.querySelector<HTMLElement>('.oc2-online-banner')?.hidden).toBe(true);
    banner.dispose();
    expect(container.querySelector('.oc2-online-banner')).toBeNull();
  });
});
