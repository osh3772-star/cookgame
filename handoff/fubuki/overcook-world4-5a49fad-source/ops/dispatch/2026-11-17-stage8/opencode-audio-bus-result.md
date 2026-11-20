# Stage 8 게임 행동 오디오 버스 — OpenCode 결과
- 상태: 구현 완료 / 검증 대기 (테스트·타입체크·린트·빌드·브라우저 재생 검증 미실행).
- API: `KitchenAudioCue`, `KitchenAudioBus` (`unlock`, `setMuted`, `setVolume`, `play`, `dispose`).
- 설계: 기본 볼륨 0.25·NaN/범위 클램프, 생성자는 무음·무컨텍스트, `unlock`에서만 AudioContext 생성/resume; 미지원/실패/중복/dispose 경합은 예외 없이 처리.
- 설계: WebAudio oscillator+gain envelope로 5개 큐를 구별하고 오디오 시각만 사용하며, voice 최대 8개 초과 시 가장 오래된 voice를 정리.
- 설계: mute/dispose 시 active voice stop/disconnect, `onended` 정리, `play` 실패는 false; 외부 음원·전역 리스너·타이머·저장소 없음.
- 수정: `src/visual/audio/KitchenAudioBus.ts` (신규).
- 수정: `ops/dispatch/2026-11-17-stage8/opencode-audio-bus-result.md` (이 문서).
- 인계: 정식 음원 교체와 게임 이벤트 연결은 Opus, commit/push는 Astra.
