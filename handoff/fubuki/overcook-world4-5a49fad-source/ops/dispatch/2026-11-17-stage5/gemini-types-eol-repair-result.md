# Gemini 작업 결과 보고: 씬 타입 오류 2건 수정 및 아카이브 원시 바이트(EOL) 보존

- **작업자**: Gemini (Orca 보조 구현 워커)
- **태스크 ID**: `task_25acfa3431ca` / `task_f5f84ebab064` / `task_57a3646147ff` (`msg_d5e817d6bffd`: 방안 B 원시 바이트 아카이브 보존 확정)
- **상태**: `구현 완료 / 검증 대기`
  - *참고: 지침에 따라 테스트(`vitest`), 타입 검사(`tsc --noEmit`), 린트, 빌드, 해시 게이트/검증 스크립트(`publish-asset-set.mjs --verify`, `verify-story16-handoff.mjs`), 브라우저 QA는 실행하지 않았습니다. `git add --renormalize` 및 커밋/푸시는 Astra가 수행하며, 최종 검증은 후부키(Fubuki) 팀이 담당합니다.*

---

## 1. 변경 및 정리 파일

1. `src/visual/kitchen/Kitchen34InteractiveScene.ts` — TS2345 타입 오류 2건 수정 (`b85a047` 이후 컵·그릴 랙 및 `KitchenBellowsFx`·`syncBellowsVisual` 3인수 보존)
2. `.gitattributes` — 전역 와일드카드 규칙 없이 해시 고정 파일의 `-text`(8+2경로) 및 `text eol=lf` 핀 규칙 정의
3. `scripts/materialize-hash-pinned-text.mjs` — **삭제 완료** (순수 `git archive`가 원시 바이트를 직접 보존하는 방안 B 채택에 따라 미추적 임시 스크립트 제거)
4. `ops/dispatch/2026-11-17-stage5/gemini-types-eol-repair-result.md` — 본 최종 결과 보고서

*(원본 `contracts/runtime-contract.ts`, `ops/proposals/T03-v0.1/runtime-contract.ts`, 8개 pilot manifest, 매니페스트 기대 해시, 원장, 검사 코드는 일절 수정·재저장·정규화하지 않았습니다.)*

---

## 2. 최종 확정 정책 및 구현 내역

### 2.1 `src/visual/kitchen/Kitchen34InteractiveScene.ts` 타입 오류 2건 수정

1. **기본 장비 조회 `TS2345` 수정 (L66-L84, L283, L861)**
   - `EquipmentKey`에서 `'dlc_appliance'`를 제외한 `BaseEquipmentKey` 유니온을 분리하고 `UNIQUE_STATION_TYPES`를 `readonly BaseEquipmentKey[]`로 정의했습니다.
   - 타입 가드 `isBaseEquipmentKey(key: EquipmentKey): key is BaseEquipmentKey` (`return key !== 'dlc_appliance'`)로 `this.library.createEquipment(s.equipmentKey)` 호출 전에 실제 타입을 좁혔습니다 (`any`, `@ts-ignore`, `as` 강제 단언 미사용).
2. **앵커 맵 `TS2345` 수정 (L547, L999)**
   - `private readonly stationAnchors`를 `Map<string, THREE.Group>`에서 소비자와 `bind()` 반환 타입이 공유하는 `Map<string, THREE.Object3D>`로 변경했습니다.

### 2.2 아카이브·체크아웃 원시 바이트 보존 정책 (방안 B)

`.gitattributes`에 전역 `*` 규칙 없이 두 그룹을 정확히 분리해 순수 `git archive`와 `git checkout`/`git worktree` 모두에서 기대 바이트가 일치하도록 구성했습니다.

1. **원시 바이트(`-text`) 보존 대상 — 정확한 8 + 2 = 10개 경로**:
   - **승인 G1 혼합 EOL 계약 2개 (`w/mixed`, SHA-256 `2f489c5f2f5a61e0...` · 5/6행만 CRLF, 절대 재저장 금지)**:
     1. `contracts/runtime-contract.ts`
     2. `ops/proposals/T03-v0.1/runtime-contract.ts`
   - **Pilot CRLF 기대 환경/소품 매니페스트 8개 (`w/crlf`, 내용·키·값·기대해시 변경 없이 작업 폴더 CRLF 바이트 유지)**:
     3. `public/assets/sets/pilot-e-m-v0.1/environment-manifest.json` (`b6c58691...`)
     4. `public/assets/sets/pilot-e-m-v0.1/prop-manifest.json` (`97a80baf...`)
     5. `build/assets/pilot-e-m-v0.1/environment-manifest.json` (`b6c58691...`)
     6. `build/assets/pilot-e-m-v0.1/prop-manifest.json` (`97a80baf...`)
     7. `build/assets/story-1-6/web/assets/sets/pilot-e-m-v0.1/environment-manifest.json` (`b6c58691...`)
     8. `build/assets/story-1-6/web/assets/sets/pilot-e-m-v0.1/prop-manifest.json` (`97a80baf...`)
     9. `data/environment-manifest.json` (`b6c58691...`)
     10. `data/prop-manifest.json` (`97a80baf...`)
   - **사전 확인**: `git ls-files --eol` 기준 위 10개 파일 모두 `.gitattributes`의 `attr/-text`가 적용되며 작업 폴더에 각각 `w/mixed`(2개) 및 `w/crlf`(8개) 원시 바이트가 그대로 보존되어 있습니다(현재 인덱스는 아직 `i/lf`).
2. **LF 고정(`text eol=lf`) 대상**:
   - `public/assets/sets/proxy-v0.1/*.json`, `pilot-e-m-v0.1/{asset-set,clip-events,fx-presets}.json` (3개 복사본 경로), `data/fx-presets.json`, Story 1-6 고정 입력·스크립트(`story-1-6-handoff-contracts.json`, `story-1-6-visual-spec.md`, `palette.json`, `build_story16.py`, `Story16StagePack.ts`, `Story16StageFx.ts`, `fixtures/scenarios/story16/assets.test.ts`).
   - 이미 Git 인덱스가 `i/lf`이므로 `git archive`에서도 LF가 유지되며, `text eol=lf`로 Windows `core.autocrlf=true` 체크아웃 시 CRLF 변환을 차단합니다.

---

## 3. Astra 커밋 반영 요청 (명시적 10개 파일 재스테이징)

워커는 커밋/스테이징을 수행하지 않으므로, Astra가 현재 작업 폴더 바이트를 그대로 보존한 채 아래 명시적 명령으로 반영해야 합니다(편집기 재저장/정규화 금지).

```sh
git add .gitattributes src/visual/kitchen/Kitchen34InteractiveScene.ts ops/dispatch/2026-11-17-stage5/gemini-types-eol-repair-result.md
git add --renormalize \
  contracts/runtime-contract.ts \
  ops/proposals/T03-v0.1/runtime-contract.ts \
  public/assets/sets/pilot-e-m-v0.1/environment-manifest.json \
  public/assets/sets/pilot-e-m-v0.1/prop-manifest.json \
  build/assets/pilot-e-m-v0.1/environment-manifest.json \
  build/assets/pilot-e-m-v0.1/prop-manifest.json \
  build/assets/story-1-6/web/assets/sets/pilot-e-m-v0.1/environment-manifest.json \
  build/assets/story-1-6/web/assets/sets/pilot-e-m-v0.1/prop-manifest.json \
  data/environment-manifest.json \
  data/prop-manifest.json
```

---

## 4. 후부키(Fubuki) 팀 남은 재검증 항목

Astra 커밋 고정 후 격리 아카이브·체크아웃 환경에서 아래 항목을 재검증합니다.

1. **Git 인덱스 및 순수 아카이브 원시 바이트 검증**:
   - `git ls-files --eol`에서 2개 계약 파일이 `i/mixed ... attr/-text`, 8개 pilot 매니페스트가 `i/crlf ... attr/-text`, LF 고정 파일이 `i/lf ... attr/text eol=lf`인지 확인.
   - Windows 기본 아카이브 및 LF 아카이브 양쪽에서:
     - `contracts/runtime-contract.ts`·`ops/proposals/T03-v0.1/runtime-contract.ts` SHA-256 = `2f489c5f...` (G1 게이트 PASS 여부).
     - `pilot-e-m-v0.1/{environment-manifest,prop-manifest}.json` 및 `data/` 사본 SHA-256 = `b6c58691...` / `97a80baf...`.
     - `proxy-v0.1/*.json`, `pilot-e-m-v0.1/{clip-events,fx-presets}.json`, Story 1-6 고정 입력 3파일 SHA-256 일치.
2. **타입 검사 및 전체 회귀 재검증**:
   - `npx tsc --noEmit` (`Kitchen34InteractiveScene.ts` TS2345 2건 해소 및 `KitchenBellowsFx`·컵/그릴 랙 타입 무결성)
   - `npx vitest run` (86/86 전체 통과 여부)
   - `node build/assets/publish-asset-set.mjs --verify public/assets/sets/proxy-v0.1`
   - `node build/assets/publish-asset-set.mjs --verify public/assets/sets/pilot-e-m-v0.1`
   - `node build/assets/story-1-6/verify-story16-handoff.mjs`
3. **무변조 확인**: 승인 원장·기대 SHA-256·해시 검사 로직이 변경되지 않았는지 및 `scripts/materialize-hash-pinned-text.mjs`가 제거되었는지 확인.
