# 코드 전수 조사 보고서 — 오버쿡 (2026-11-18)

## 최종 상태 (2026-11-18 20:53, 전수 수정 완료)
- **tsc --noEmit: 0개 오류 (exit 0).** 155개 전부 수정 완료.
- **esbuild 변환 검사: 209/209 통과.**
- **스토리 1-6 게임 정상 로딩 확인** (Playwright 실측: 앱 객체 존재, 캔버스 1개, Vite 오류 없음, 페이지 오류 없음).

## 결론부터
- **스토리 1-6은 플레이 가능.** 게임 페이지가 뜨고 3D 캔버스가 렌더링됨을
  Playwright(실제 Chromium)로 확인. 콘솔에 페이지 오류 없음.
- **전수 조사 + 전수 수정 완료: tsc 오류 155개 → 0개.**
- esbuild 변환 검사(src 209개 파일): **0개 실패** — 문법/변환 오류 없음.

## 이번에 고친 것 (런타임 차단 오류, 5개 파일)
| 파일 | 문제 | 수정 |
|---|---|---|
| `src/visual/levels/Story33KitchenCourse.ts` | export 중복 선언 2개 | 오래된 앞쪽 중복 삭제. 백업 `.bak-20261118` |
| `src/visual/levels/Story13KitchenVisual.ts` | 같은 메서드 안 `const plantMat` 중복 | 안 쓰는 앞쪽 선언 삭제 |
| `src/visual/levels/Story24MineShellAssetLoader.ts` | `return {` 누락 (문법 오류) | `return {` 삽입 |
| `src/visual/levels/Story24MineShellAssetLoader.ts` | `loadStatus`/`loadError` 선언 누락 (미정의 변수 사용) | 모듈 레벨 `let loadStatus = false; let loadError: string \| null = null;` 추가 |
| `src/visual/levels/Story35KitchenCourse.ts` | `STORY35_INITIAL_WATER_GAP_DEV` import 누락 → ReferenceError (게임 부트스트랩 중단의 직접 원인) | import 목록에 추가 |

## 검증
- esbuild 전수 검사: 209/209 통과.
- Playwright Chromium 실측: `window.__STORY_1_6__` 존재, canvas 1개, Vite 오류 오버레이 없음,
  페이지 오류 없음. (WebGL ReadPixels 성능 경고만 있음 — 무해.)

## 전수 수정 내역 (155개 → 0개, 4개 팀 병렬 작업)

| 팀 | 파일 | 수정한 오류 |
|---|---|---|
| 주방 코어 | Kitchen34PlayController.ts 외 2개 | 22개 — PeriodicAxisMotionConfig import 누락, 크레이트 재료 튜플 길이, 소화기 스냅샷 null 가드 + owner 필드 수정, Map 타입 확장, mapEventToFx default 반환 |
| 하늘/광산 | Story22SkyVisual.ts 외 3개 | 53개 — STORY22_*_DECK_DEV import, _createFallbackShells/_createSkyBackground 메서드 복원, deck 그룹 씬 연결 복구, static 접근 수정, null 가드 |
| 강/스토리 1-1 등 | RiverEnvironmentVisual.ts 외 5개 | 46개 — 중복 함수/식별자 삭제, dispose 배열 처리, RestaurantEnvironmentPart import, 미정의 이름 import |
| 기타 | ChefPlayerBadge.ts 외 15개 | 34개 — readonly 제거, trash_bin → dlc_appliance, TS2367 상태 비교 수정, 미사용 변수 정리 |

- `@ts-ignore` / `any` 캐스팅 사용 없음. 전부 제대로 고침.
- 수정한 모든 파일에 `.bak-20261118` 백업 있음.
- 작업 중 ChefPlayerBadge.ts에 문법 오류가 한 번 생겼으나 백업에서 복원 후 올바르게 다시 수정함.

## 검증 (최종)
- `npx tsc --noEmit`: exit 0, 오류 0개.
- esbuild 전수 검사: 209/209 통과.
- Playwright Chromium 실측: `window.__STORY_1_6__` 존재, canvas 1개, Vite 오류 오버레이 없음,
  페이지 오류 없음. (WebGL ReadPixels 성능 경고만 있음 — 무해.)

## 다음 조치 (오케스트레이터/작업자용)
1. **커밋 전 `npm run typecheck`를 돌릴 것.** 지금처럼 155개가 쌓이기 전에 잡아야 한다.
   Vite 개발 서버는 타입 오류를 보여주지 않으므로, 타입체크 없이는 이런 오류가 숨어든다.
2. **결과 보고는 `구현 완료 / 검증 대기`로.** 검증되지 않은 결과를 PASS로 쓰지 말 것.

## 참고
- 상세 전체 목록: `tsc-out3.txt` (이 조사 시점의 `npx tsc --noEmit` 전체 출력, 155개).
- 이전 주의 파일: `DUPLICATE_DECLARATION_CAUTION_2026-11-18.md` (handoff 폴더).
