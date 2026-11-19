import type {
  Story16ClientMessage,
  Story16CommandKey,
  Story16CommandStatus,
  Story16HostControlStatus,
  Story16JoinRejectReason,
  Story16KitchenCommandKind,
  Story16OnlineProtocolVersion,
  Story16ProtocolErrorCode,
  Story16RoomPhase,
  Story16RoomSnapshotDto,
  Story16SeatDto,
  Story16SeatId,
  Story16ServerMessage
} from '../protocol';
import {
  STORY16_ONLINE_LEVEL_ID,
  STORY16_ONLINE_PROTOCOL_VERSION,
  STORY16_ROOM_CODE_ALPHABET,
  STORY16_ROOM_CODE_LENGTH,
  STORY16_ROOM_CODE_PATTERN
} from '../protocol';

export const STORY16_ONLINE_DEFAULT_RULE_MODULE_ID = 'story16_test_rules_v03_evidence' as const;

export type Story16BrowserConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export interface Story16BrowserTransportConnectOptions {
  readonly endpointUrl?: string;
}

/**
 * Pluggable browser client transport contract matching `protocol.ts`.
 * Can be satisfied by the built-in WebSocket implementation or an injected
 * `client-transport.ts` adapter without modifying browser UI/presenter modules.
 */
export interface IStory16BrowserTransport {
  getState(): Story16BrowserConnectionState;
  getEndpointUrl(): string;
  connect(options?: Story16BrowserTransportConnectOptions): Promise<void>;
  disconnect(reason?: string): void;
  send(message: Story16ClientMessage): void;
  onMessage(listener: (message: Story16ServerMessage) => void): () => void;
  onStateChange(
    listener: (state: Story16BrowserConnectionState, detail?: string) => void
  ): () => void;
  dispose(): void;
}

export interface Story16OnlineAssetReadiness {
  readonly activeSetLoaded: boolean;
  readonly stagePackMounted: boolean;
  readonly ready: boolean;
  readonly detail: string;
  readonly error: string | null;
}

export interface Story16OnlineSessionState {
  readonly protocolVersion: Story16OnlineProtocolVersion;
  readonly levelId: typeof STORY16_ONLINE_LEVEL_ID;
  readonly ruleModuleId: string;
  readonly endpointUrl: string;
  readonly connectionState: Story16BrowserConnectionState;
  readonly connectionDetail: string | null;
  readonly roomCode: string | null;
  readonly inviteUrl: string | null;
  readonly seatId: Story16SeatId | null;
  readonly actorId: 'chef_1' | 'chef_2' | null;
  readonly seatToken: string | null;
  readonly reconnected: boolean;
  readonly matchEpoch: number;
  readonly connectionEpoch: number;
  readonly inputStreamEpoch: number;
  readonly serverTick: number;
  readonly tickHz: number;
  readonly roomPhase: Story16RoomPhase;
  readonly seats: readonly Story16SeatDto[];
  readonly pendingCommandCount: number;
  readonly assets: Story16OnlineAssetReadiness;
  readonly snapshot: Story16RoomSnapshotDto | null;
  readonly errorBanner: string | null;
  readonly statusBanner: string | null;
  readonly savedReconnectAvailable: {
    readonly roomCode: string;
    readonly seatToken: string;
  } | null;
}

export interface Story16OnlinePendingCommandRecord {
  readonly key: Story16CommandKey;
  readonly command: Story16KitchenCommandKind;
  readonly sentAtMs: number;
}

export function normalizeStory16RoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidStory16RoomCode(code: string): boolean {
  return STORY16_ROOM_CODE_PATTERN.test(code);
}

export function parseStory16InviteRoomCodeFromUrl(searchOrHref?: string): string | null {
  try {
    let rawSearch = searchOrHref;
    if (rawSearch === undefined) {
      if (typeof window === 'undefined' || !window.location) return null;
      rawSearch = window.location.search;
    }
    if (!rawSearch) return null;
    const params =
      rawSearch.startsWith('http://') || rawSearch.startsWith('https://')
        ? new URL(rawSearch).searchParams
        : new URLSearchParams(rawSearch.startsWith('?') ? rawSearch : `?${rawSearch}`);
    for (const key of ['room', 'invite', 'code'] as const) {
      const candidate = params.get(key);
      if (!candidate) continue;
      const normalized = normalizeStory16RoomCode(candidate);
      if (isValidStory16RoomCode(normalized)) {
        return normalized;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  return (
    normalized === '127.0.0.1' ||
    normalized === 'localhost' ||
    normalized === '::1' ||
    normalized.startsWith('127.')
  );
}

function readViteEnvVar(name: string): string | null {
  const raw = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env?.[name];
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('${')) return null;
  return trimmed;
}

function normalizeWsEndpointString(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('http://')) {
    return `ws://${trimmed.slice('http://'.length)}`;
  }
  if (trimmed.startsWith('https://')) {
    return `wss://${trimmed.slice('https://'.length)}`;
  }
  return trimmed;
}

function isLoopbackEndpointUrl(endpointUrl: string): boolean {
  try {
    const parsed = new URL(normalizeWsEndpointString(endpointUrl), 'http://127.0.0.1');
    return isLoopbackHostname(parsed.hostname);
  } catch {
    return false;
  }
}

export function buildStory16InviteUrl(
  roomCode: string,
  endpointUrl?: string,
  currentHref?: string
): string {
  const normalized = normalizeStory16RoomCode(roomCode);
  const fallbackHref = 'http://127.0.0.1:5173/fixtures/web/story-1-6-online/';
  const baseHref =
    currentHref ??
    (typeof window !== 'undefined' && window.location?.href ? window.location.href : fallbackHref);
  try {
    const url = new URL(baseHref, fallbackHref);

    if (isLoopbackHostname(url.hostname)) {
      const envOrigin = readViteEnvVar('VITE_APP_ORIGIN');
      if (envOrigin) {
        try {
          const originUrl = new URL(envOrigin);
          if (
            (originUrl.protocol === 'http:' || originUrl.protocol === 'https:') &&
            !isLoopbackHostname(originUrl.hostname)
          ) {
            url.protocol = originUrl.protocol;
            url.host = originUrl.host;
          }
        } catch {
          // Ignore invalid VITE_APP_ORIGIN
        }
      }
    }

    url.searchParams.delete('invite');
    url.searchParams.delete('code');
    if (isValidStory16RoomCode(normalized)) {
      url.searchParams.set('room', normalized);
    } else {
      url.searchParams.delete('room');
    }

    const sameOriginWs = `${url.protocol === 'https:' ? 'wss:' : 'ws:'}//${url.host}/ws`;
    const envWsRaw = readViteEnvVar('VITE_APP_WS_ENDPOINT');
    const urlWsRaw = url.searchParams.get('ws')?.trim() ?? '';
    const candidateWs = normalizeWsEndpointString(
      endpointUrl?.trim() || urlWsRaw || envWsRaw || ''
    );

    if (!candidateWs || isLoopbackEndpointUrl(candidateWs)) {
      url.searchParams.delete('ws');
    } else if (url.protocol === 'https:' && candidateWs === sameOriginWs) {
      url.searchParams.delete('ws');
    } else if (candidateWs !== sameOriginWs) {
      url.searchParams.set('ws', candidateWs);
    } else {
      url.searchParams.delete('ws');
    }

    return url.toString();
  } catch {
    return `?room=${normalized}`;
  }
}

export function generateStory16RoomCode(): string {
  const alphabet = STORY16_ROOM_CODE_ALPHABET;
  const chars: string[] = [];
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(STORY16_ROOM_CODE_LENGTH);
    globalThis.crypto.getRandomValues(bytes);
    for (let i = 0; i < STORY16_ROOM_CODE_LENGTH; i++) {
      chars.push(alphabet[bytes[i] % alphabet.length]);
    }
  } else {
    for (let i = 0; i < STORY16_ROOM_CODE_LENGTH; i++) {
      chars.push(alphabet[Math.floor(Math.random() * alphabet.length)]);
    }
  }
  return chars.join('');
}

export function resolveDefaultStory16WsEndpoint(): string {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const wsOverride = params.get('ws');
    if (wsOverride && wsOverride.trim().length > 0) {
      return normalizeWsEndpointString(wsOverride);
    }
  }

  const envEndpoint = readViteEnvVar('VITE_APP_WS_ENDPOINT');
  if (envEndpoint) {
    return normalizeWsEndpointString(envEndpoint);
  }

  if (typeof window !== 'undefined' && window.location) {
    const { protocol, hostname, port, host } = window.location;
    const isViteDevPort = port === '5173' || port === '5174' || port === '4173';
    if (isLoopbackHostname(hostname) && isViteDevPort && protocol === 'http:') {
      return `ws://${hostname}:20001/ws`;
    }
    const proto = protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${host}/ws`;
  }
  return 'ws://127.0.0.1:20001/ws';
}

export function formatJoinRejectReasonKo(reason: Story16JoinRejectReason): string {
  switch (reason) {
    case 'room_full':
      return '방 정원이 가득 찼습니다 (최대 2명: P1·P2). 3번째 참가자는 입장할 수 없습니다.';
    case 'protocol_mismatch':
      return `프로토콜 버전 불일치 (클라이언트: ${STORY16_ONLINE_PROTOCOL_VERSION}).`;
    case 'level_mismatch':
      return `레벨 ID 불일치 (지원 레벨: ${STORY16_ONLINE_LEVEL_ID}).`;
    case 'rule_mismatch':
      return `규칙 모듈 ID 불일치 (기대 규칙: ${STORY16_ONLINE_DEFAULT_RULE_MODULE_ID}).`;
    case 'room_code_mismatch':
      return '방 코드가 올바르지 않거나 존재하지 않습니다.';
    case 'match_in_progress':
      return '이미 라운드가 진행 중인 방이라 새 좌석으로 참가할 수 없습니다.';
    case 'already_seated':
      return '현재 세션은 이미 방 좌석에 배정되어 있습니다.';
    case 'seat_token_invalid':
      return '재접속 좌석 토큰이 유효하지 않거나 만료되었습니다. 새 좌석으로 다시 참가해 주세요.';
    case 'seat_not_reconnectable':
      return '보유 유예 시간이 종료되었거나 재접속 가능한 좌석이 아닙니다.';
  }
}

export function formatCommandStatusKo(status: Story16CommandStatus): string {
  switch (status) {
    case 'executed':
      return '명령 적용됨';
    case 'pending':
      return '명령 대기 중';
    case 'rejected_stale_match':
      return '이전 라운드(matchEpoch) 입력이 무시되었습니다.';
    case 'rejected_stale_connection':
      return '이전 연결(connectionEpoch) 입력이 무시되었습니다.';
    case 'rejected_stale_stream':
      return '이전 입력 스트림(inputStreamEpoch)이 무시되었습니다.';
    case 'rejected_actor_mismatch':
      return '좌석-셰프 식별자 불일치로 명령이 거절되었습니다.';
    case 'rejected_not_seated':
      return '방 좌석이 배정되지 않아 입력을 보낼 수 없습니다.';
    case 'rejected_not_playing':
      return '라운드 진행 중에만 주방 명령을 실행할 수 있습니다.';
    case 'rejected_bad_sequence':
      return '명령 시퀀스 오류가 감지되었습니다.';
    case 'rejected_superseded':
      return '새 입력에 의해 이전 대기 명령이 대체되었습니다.';
    case 'rejected_rate_limited':
      return '명령 전송 속도가 제한되어 잠시 무시되었습니다.';
    case 'not_found':
      return '이전 명령 결과를 서버에서 찾지 못했습니다.';
  }
}

export function formatHostControlStatusKo(status: Story16HostControlStatus): string {
  switch (status) {
    case 'applied':
      return '호스트 제어 적용됨';
    case 'rejected_not_host':
      return '호스트(P1)만 라운드 시작 및 방 제어를 실행할 수 있습니다.';
    case 'rejected_stale_match':
      return '라운드 세대(matchEpoch)가 일치하지 않아 요청이 무시되었습니다.';
    case 'rejected_stale_connection':
      return '연결 세대(connectionEpoch)가 만료되어 요청이 무시되었습니다.';
    case 'rejected_not_ready':
      return 'P1과 P2가 모두 접속·준비 완료되어야 라운드를 시작할 수 있습니다.';
    case 'rejected_wrong_phase':
      return '현재 방 단계에서는 해당 호스트 제어를 실행할 수 없습니다.';
  }
}

export function formatProtocolErrorKo(code: Story16ProtocolErrorCode, detail: string): string {
  const suffix = detail ? ` (${detail})` : '';
  switch (code) {
    case 'malformed_message':
      return `잘못된 메시지 형식입니다${suffix}`;
    case 'unknown_message_type':
      return `지원하지 않는 메시지 유형입니다${suffix}`;
    case 'not_joined':
      return `방에 먼저 참가해야 합니다${suffix}`;
    case 'stale_connection':
      return `만료된 연결입니다. 스냅샷으로 재동기화해 주세요${suffix}`;
  }
}
