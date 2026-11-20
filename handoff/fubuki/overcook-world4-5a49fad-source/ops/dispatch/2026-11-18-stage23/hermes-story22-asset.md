# 구현: Story 2-2 Blender shell loader

2-2 visual 완료 보고 수신. 다음 소유 Story22SkyVisual.ts, 새 Story22SkyAsset.ts, 결과서 ops/dispatch/2026-11-18-stage23/hermes-story22-asset-result.md(6줄 이하). shared Layout/course/controller/scene/앱/입력/Blender source 금지. commit/push Astra. 기존 구현 파일도 함께 완료 보고 목록에 넣는다.

Astra가 별도 Blender scene 36d62b38-1ba8-45f7-8aa3-7d0ba9716867에서 shell3개를 제작한다. URL /assets/astra/story22-sky-gondolas-v1.glb. 필수 roots S22_ServeDeck(2.8x2.8), S22_PrepDeck(2.8x2.8), S22_CookDeck(4.9x4.9). 바닥Y0, 각 모델local 중앙원점. GLB 안 root presentation translation만 0으로 초기화하고 rotation/scale/children은 그대로. glTFYup 이미 변환되므로 추가90도회전 금지. 카메라/조명/preview배경 제외, 위3roots와 그 하위만 사용.

Story21RiverAsset.ts의 처리 패턴을 재사용한다. 기존 생성자 new Story22SkyVisual(initialPoses)를 그대로 지원하고 optional options?:{glbUrl?:string|null} 추가. 기본 URL 위값, null이면 명시적으로 로드 생략/기존fallback. 공개 getGlbLoadStatus/getGlbLoadError 추가(기존River 타입참고). 3root가 모두 준비된 뒤 각 deckGroup의 shell child만 교체하며 Gemini의 station/anchor 및 world pose는 유지. 부분성공/누락/실패는 fallback3개 유지. late load/disposed 처리, share resources 중복dispose 방지, 완전폐기. 자체 타이머/QA/다운로드 대기 금지. root와 외곽난간은 걷는 seam을 막지 않는 모델이다.

모델 자체는 아직 제작 중이므로 로더/fallback 경로를 먼저 완성하고 보고한다. 코드 검증/타입 검사/테스트/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 및 worker_done(sender=term_c26dd0d5-6ecd-4ec0-956a-42806701c881).
