# W 분야 2단계 설계서 (`G1 → G2 → G3` 통합·검증 파이프라인, `T03-v0.1`)

- **문서 소유:** `W — 웹 실행 리드` (Gemini / Antigravity)
- **기반 계약:** `contracts/rig-contract.json`, `contracts/socket-contract.json`, `contracts/clip-contract.json`, `contracts/runtime-contract.ts`
- **목적:** `G1` 이후 합류할 `C`(`T08`/`T12`), `E`(`T13`/`T14`), `M`(`T15`/`T16`/`T19`/`T22`/`T23`) 정식 산출물을 웹 런타임과 패키저가 오차 없이 수용·검수하고 `G2`·`G3` 자동 시나리오 및 실시간 세트 전환을 수행하도록 4개의 2단계 모듈을 설계한다.

---

## 1. 정식 `rest-trs-v1` 리그·소켓 서명 산출기 (`src/visual/assets/rig-signature.ts`)

`contracts/rig-contract.json` (`signatureFormat`) 및 `contracts/socket-contract.json`의 바이트 규격을 그대로 구현한다.

1. **스칼라 양자화 (`quantizeTrsComponent(v)`):**
   - `Number.isFinite(v)`가 아니면 오류 발생.
   - `const q = Math.sign(v) * Math.floor(Math.abs(v) * 1_000_000 + 0.5);`
   - `q === 0 ? 0 : q` 로 `-0`을 `0`으로 정규화한다.
2. **쿼터니언 정규화 및 부호 표준화 (`canonicalizeQuaternionQ([x, y, z, w])`):**
   - 길이 `len = hypot(x, y, z, w)`가 0이면 오류 발생, 단위화 `qNorm = [x/len, y/len, z/len, w/len]`.
   - `(w, x, y, z)` 순서로 양자화 값을 검사해 첫 번째 0이 아닌 성분이 음수이면 4성분 모두 `-qNorm`으로 반전한다 (`q`와 `-q` 등가성 확보).
   - 최종 출력 순서는 glTF 규격 `[qx, qy, qz, qw]` 정수 4-튜플이다.
3. **바운드 집합 수집 및 직렬화 (`computeRigSignature`, `computeSocketSignature`, `computeGeometryHash`):**
   - `computeRigSignature(root)`: `ChefRig`(또는 루트 후보), 모든 `SkinnedMesh.skeleton.bones`, 그리고 그 사이의 모든 중간 노드(`parent`)를 중복 없이 모아 `ChefRig`의 부모는 `null`로 끊는다. 노드 이름 오름차순(Unicode code point `a < b ? -1 : a > b ? 1 : 0`)으로 정렬하고 `[name, parentNameOrNull, translationQ, rotationQ, scaleQ]` 배열을 공백·개행 없는 UTF-8 JSON으로 직렬화한 뒤 SHA-256 소문자 16진 해시를 계산한다.
   - `computeSocketSignature(root)`: `hand_r_socket`, `carry_socket`, `hat_pivot` 3개 소켓 행을 동일 `rest-trs-v1` 규격으로 직렬화해 SHA-256을 계산한다.
   - `computeGeometryHash(root)`: 모든 메시의 `position`/`normal`/`index` 버퍼 요약, 삼각형 수, 정점 수를 오름차순 노드 순으로 해시해 `geometryHash`를 산출한다.
   - `build/assets/publish-asset-set.mjs`의 `--verify`에서도 동일 알고리즘(Node 순수 glTF 파서 기반)을 실행해 매니페스트 서명과 실물 `.glb` 서명을 대조할 수 있게 한다.

---

## 2. `C/M` 입고 셰프 검사기 및 파일럿 소켓 합성기 (`src/visual/assets/CandidateChefInspector.ts`)

`evidence/T04-roundtrip/G1/result.json`과 `evidence/chef-scale/model-readiness.json`에서 확인된 파일럿 모델의 차이점(예: 16본 vs 21본, 소켓 누락, 6개 뷰포트 색이 1개 회색 PBR로 뭉침, `>6000` 삼각형)을 조기 탐지하기 위해 아래 진단기를 둔다:

- `inspectCandidateChefScene(scene, animations, { synthesizeMissingSockets })`:
  1. `rigSignature`, `socketSignature`, `geometryHash` 계산.
  2. `triangleCount` 합산 및 `withinTriangleBudget = triangleCount <= 6000`.
  3. 바운딩 박스 기준 `worldHeightU`, `soleY`, `1280×720` 직교 투영 높이 기준 배율(`matchedScaleFor1280x720`) 산출.
  4. `presentClips` / `missingClips` (8클립 대비).
  5. `presentSockets` / `synthesizedSockets`: `synthesizeMissingSockets: true`일 때 누락된 소켓(`hand_r_socket` ← `hand_R`/`hand.R`, `carry_socket` ← `chest`, `hat_pivot` ← `head`)을 `socket-contract.json` 오프셋으로 임시 부착해 사전 테스트 가능(정식 배포에서는 `presentSockets === 3` 필수).
  6. PBR 재질 `color` 다양성 검사: 고유 hex 목록 `distinctBaseColorHexes`와 `hasCollapsedSingleGreyMaterial` (`<= 1`) 보고.

---

## 3. `G2`·`G3` 자동 시나리오 러너 및 실시간 세트 전환 (`GateScenarioRunner.ts`, `KitchenDemoApp.ts`)

- **`GateScenarioRunner` (`src/visual/preview/GateScenarioRunner.ts`):**
  - `fixtures/integration-G2/g2-proxy-sequence.json` (`durationSec = 4.2s`, `seekDeterminismCheck = [0.8, 0.2, 0.8]`):
    - 각 phase(`walk`, `pickup -> held@0.8`, `carry_walk`, `carry_idle`, `putdown -> world@[1.5,0.8,-0.5]`, `walk`)를 `PreviewController.seek()`로 순회·검증하고 `0.8 → 0.2 → 0.8s` 비트 동일성까지 확인한다.
  - `fixtures/integration-G3/g3-candidate-sequence.json` (`8`개 클립, `5`종 효과 종류, `1명 / 4명 / Seek` 모드):
    - 1명 ↔ 4명 전환, 8클립 보유 확인, `0.8s`·`3.2s`(chopped 스왑)·`4.82s`(비행 중 `trajectory`) 상태 전이를 일괄 검증해 요약을 반환한다.
- **실시간 에셋 세트 전환 (`KitchenDemoApp.switchAssetSet(manifestUrl)`):**
  - URL `?set=proxy-v0.1` / `?set=pilot-e-m-v0.1` 또는 개발 패널 `세트전환 (Pilot↔Proxy)` 버튼으로 장면을 안전 해제(`disposeSceneGraphObjects`) → 새 번들 `loadSet()` → 재구축한다 (`V12` 누수 없음 invariant 유지).
