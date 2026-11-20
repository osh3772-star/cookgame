// Online two-player Story 1-6: public entry point.
//
// Name collisions are resolved here, not in the modules:
//   - `OnlinePresentationEvent` is the wire event from `protocol.ts`; the client-side sync
//     controller's buffered event is re-exported as `OnlineSyncPresentationEvent`.
//
// Runtime split (import the module directly when only one side is needed):
//   - Browser UI: OnlineLobbyOverlay / OnlineHudStatusBanner import their CSS, so a plain Node
//     process should import `./OnlineHttpSseServer` (and `./Story16OnlineRoom`) directly rather
//     than this index.
//   - Node server: OnlineHttpSseServer uses node:http / node:crypto (namespace imports only, so a
//     browser bundle that reaches this index does not fail at import time; never call it there).
//   - Story16OnlineClientApp is browser-only (Three.js render stack + DOM).

// Wire contract (session / seat / chef / map / rule profile, inputs, snapshots, acks, events).
export * from './protocol';

// Authoritative room around the existing Story16StateEngine + room directory.
export * from './Story16OnlineRoom';

// Client input → movement frames / kitchen commands.
export * from './OnlineInputAdapter';

// Client-side reconciliation of the authoritative version stream.
export { OnlineSyncController } from './OnlineSyncController';
export type {
  OnlineAuthoritativeState,
  OnlineChefPose,
  OnlineDeltaResult,
  OnlineDeltaStatus,
  OnlinePresentationEvent as OnlineSyncPresentationEvent,
  OnlineStateDelta,
  OnlineStateSnapshot,
  OnlineSyncControllerOptions,
  OnlineSyncSink
} from './OnlineSyncController';

// Lobby (room create / join by code / seats / ready) and in-game connection banner.
export * from './OnlineLobbyOverlay';
export * from './OnlineHudStatusBanner';

// Node HTTP + SSE authoritative server.
export * from './OnlineHttpSseServer';

// Replaceable client transports (HTTP + SSE now, WebSocket later).
export * from './OnlineTransport';

// Browser client: lobby → 3D Story 1-6 on the confirmed state from the room server.
export * from './Story16OnlineClientApp';
