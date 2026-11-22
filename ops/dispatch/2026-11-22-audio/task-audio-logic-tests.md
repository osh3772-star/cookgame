# 작업서 — audio-logic 단위 테스트 작성

작성: 2026-11-22, Orca 배정. 대상 워커: Gemini CLI (term_4abdbd39).

## 목표

`src/visual/audio/audio-logic.ts`의 순수 함수 전부에 vitest 단위 테스트를 붙인다.
이 파일은 Web Audio/DOM을 쓰지 않으므로 node 환경에서 그대로 돌아간다.

## 산출물 (1개 파일만 생성)

`src/visual/audio/audio-logic.test.ts`

## 대상 함수와 필수 케이스

`src/visual/audio/audio-logic.ts`를 먼저 읽고 실제 시그니처를 확인한 뒤 작성한다.

1. `dbToLinear` — 0 dB = 1, -6 dB ≈ 0.501, -Infinity/NaN 입력은 1로 폴백.
2. `linearToDb` — 1 = 0, 0.5 ≈ -6.02, 0 이하 및 NaN은 `-Infinity`.
3. `clamp` — 범위 안/밖/NaN(→ min) 3케이스.
4. `hashString` / `hashUnit` — 같은 입력은 항상 같은 값(결정성), 다른 입력은 다른 값,
   `hashUnit`은 0..1 범위. **구체적 기대 숫자를 하드코딩하지 말고 관계만 검증**한다
   (구현이 FNV 상수를 바꿔도 테스트가 깨지지 않도록).
5. `priorityForCue` — 표에 있는 큐는 표 값, 없는 큐는 `AUDIO_DEFAULT_PRIORITY`.
6. `isPitchLockedCue` — 피치 고정 큐 하나는 true, `station.chop_crisp`는 false.
7. `playbackRateForCue` — 피치 고정 큐는 정확히 1, 일반 큐는 0.985..1.015 범위,
   같은 (cueId, seed)는 항상 같은 값, explicit 값은 0.5..2로 클램프.
8. `dedupKeyFor` — eventId 우선, 없으면 correlationId, 둘 다 없으면 null.
9. `cooldownKeyFor` — entityId 있으면 엔티티 스코프, 없으면 `global`.
10. `cooldownMsFor` — `player.step`=90, `ui.*`=45, `station.chop_crisp`=55,
    `station.chop_complete`=120, `wash.scrub`=110, `cook.warning`=700,
    `order.new`=250, `order.deliver_success`=180, `ingredient.pickup`=40, 미지정 큐=60.
11. `nextVariantIndex` — variantCount 1이면 0, cursor를 올리면 매번 다른 인덱스,
    반환값이 항상 0..variantCount-1, 같은 (cueId, seed, cursor)는 결정적.
12. `createDedupCache` + `markDedup` — 첫 호출 false, TTL 안 재호출 true,
    TTL 초과 후 false, `maxEntries` 초과 시 가장 오래된 키 제거.
13. `pickVoiceToSteal` — 빈 배열 null, 낮은 priority 보이스 인덱스 반환,
    같은 priority는 더 이른 startedAt 선택, 우선순위가 같거나 높으면 null(일반 큐),
    incomingPriority ≥ 80이면 동일 priority도 steal.
14. `intensityGain` — undefined=1, 0=0.65, 1=1, 범위 밖은 클램프.
15. `isValidManifestShape` — 정상 객체 true, null/배열/필드 누락/cues가 배열이면 false.

## 규칙

- import는 `import { describe, expect, it } from 'vitest';` 와
  `import { ... } from './audio-logic';` (확장자 없이, 기존 테스트 관례 확인).
- `src/visual/audio/audio-logic.ts`와 `audio-types.ts`는 **수정 금지**. 테스트가 실패하면
  구현이 아니라 테스트 기대값이 틀린 것이므로 테스트를 고친다. 단, 실제 버그로 판단되면
  고치지 말고 보고서에 적는다.
- 다른 파일 생성·수정 금지. 커밋/푸시 금지.
- `npx vitest run src/visual/audio/audio-logic.test.ts` 를 직접 실행해 **통과를 확인**한다.
- `npx tsc --noEmit` 도 실행해 새 테스트가 타입 오류를 만들지 않았는지 확인한다.

## 완료 보고

테스트 개수, vitest 결과(통과/실패 수), tsc 결과를 3줄 이내로 보고한다.
실패가 남아 있으면 숨기지 말고 그대로 적는다.
