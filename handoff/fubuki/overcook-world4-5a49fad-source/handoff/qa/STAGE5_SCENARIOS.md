# W-Stage 5 후부키 실행 검수 시나리오

- 작성: OpenCode (Astra 배정 보조 문서 워커)
- 작성 시각: 2026-11-17 (KST)
- 기준 구현 보고: `ops/dispatch/2026-11-17-stage5/claude-opus-result.md` — `구현 완료 / 검증 대기`
- 상태: **시나리오 작성 완료 / 실행·판정 전**
- Astra 인계 갱신: 코드 기준은 `ff997f4`. Gemini 로더 API 구현 완료. C/T08 후보 ZIP은 미니 PC `handoff/candidates/T08/c-t08-submission-candidate.zip`에 다운로드 완료했으며 압축 해제·내용·해시 검수는 미실행이다. 아래의 후보 부재 조건은 해당 검수 환경에서 파일이 없을 때만 적용한다.
- 적용 범위: Stage 4 잔여 항목, DLC 기구·재료 31종×5상태, DLC 코스 4개, R40 readiness, 폴백·로딩 수 실측, Stage 4 잠금 보존

> 이 문서는 검수 결과가 아니다. 모든 시나리오의 초기 상태는 `NOT_RUN`이다. 실행 증거 없이 `PASS`를 추론하지 않는다. 구현 보고서도 미검증 상태이며, 아래 기대값은 검수 대상 명세이지 수락 선언이 아니다.

## 0. 공통 원칙

### 0.1 역할과 쓰기 경계
- 실행·판정: Fubuki 팀. 코드 검수는 Muse/Meta, 이미지 검수는 Pickle이 담당한다.
- OpenCode는 이 문서와 결과서만 작성했다. 제품 소스·에셋·계약·fixtures·기존 인계서·`ops/project-state.json`·`ops/runs/**`를 수정하지 않는다.
- QA가 부족한 검사를 보강할 때는 `handoff/qa/` 또는 temp에 스크립트/증거를 두고, `verify-incoming-packs.mjs` 같은 기존 QA 검증기는 Fubuki가 보강할 수 있다. 제품 코드·에셋·계약·fixtures는 수정하지 않는다.
- `git commit`, `git push`, `git reset`, `git clean`을 실행하지 않는다. 수락 원장을 QA 결과로 갱신하지 않는다.

### 0.2 상태와 판정
- 실행 상태: `NOT_RUN` → `PASS` / `FAIL` / `BLOCKED` / `INCONCLUSIVE`.
- 코드 검수와 이미지 검수를 분리해 기록한다. 둘 다 필요한 시나리오는 양쪽이 모두 `PASS`여야 최종 `PASS`다.
- 코드만 통과하고 이미지 근거가 없으면 `INCONCLUSIVE`; 이미지만 통과하면 코드/동작 `PASS`가 아니다.
- 기대값과 실제값을 반드시 함께 적는다. `PASS`에는 증거 파일 경로와 해시가 있어야 한다.
- 실패를 기존 기준의 통과로 덮지 않는다. Stage 4의 86/86 테스트, 과거 번들, JSON 상수는 Stage 5 PASS 근거가 아니다.

### 0.3 빌드 고정과 서버
1. `claude-opus-result.md`와 Gemini 인계/납품 문서를 읽고 QA 시작 직전의 작업 트리 상태를 기록한다.
2. 새로 빌드한 뒤 `build/assets/story-1-6/web`의 `index.html`, JS/CSS 번들명과 SHA-256을 고정한다. 기존 `index-BVcFQiRQ.js`는 과거 기준이므로 사용하지 않는다.
3. 정적 산출물은 preview 서버로, 개발자 도구/음성 대조가 필요한 항목은 dev 서버로 검수한다. 같은 포트에 이전 서버가 남아 있으면 종료하고 어느 빌드를 서빙했는지 기록한다.

예시 명령(실행은 Fubuki):
```powershell
node node_modules/vite/bin/vite.js build --config fixtures/web/story-1-6.config.mjs
node node_modules/vite/bin/vite.js preview --config fixtures/web/story-1-6.config.mjs --host 127.0.0.1 --port 4176
```

개발 서버가 필요한 시나리오는 위 preview와 별도로 `node node_modules/vite/bin/vite.js --config fixtures/web/story-1-6.config.mjs`를 사용한다. 빌드·서버 실행·검증은 후부키 팀이 수행한다.

- dev: `http://127.0.0.1:5176`
- preview: `http://127.0.0.1:4176`
- Story 1-6 진입점: `fixtures/web/story-1-6/index.html`
- 기본 Story: `http://127.0.0.1:5176/?fubuki=1`
- Kitchen34: `http://127.0.0.1:5176/?fubuki=1&mode=kitchen34`
- 코스 직접 진입: `.../?fubuki=1&mode=kitchen34&course=<courseId>`
- R40: `.../?fubuki=1&measurements=/assets/story-1-6/kitchen-measurement-register-40.partial.json`
- rules 지연: `.../?fubuki=1&rules=/assets/story-1-6/story-1-6-r-observed-salad.rules.json`

### 0.4 공통 증거
`<run-id>`는 `YYYYMMDD-HHmm` KST로 만들고 `handoff/qa/evidence/<run-id>/`에 모은다. Fubuki가 다른 증거 위치를 쓰면 이 문서와 결과서에 실제 경로를 적는다.

- git HEAD, `git status --short`, QA 시작/종료 시 잠금 파일 해시
- 빌드 번들명·SHA-256·파일 크기, Story16 GLB/JSON 해시
- 브라우저 종류/버전, OS, 해상도/DPR, dev/preview 포트
- 각 URL, 실행 시각, 콘솔 오류, 네트워크 실패/404, WebGL 컨텍스트 손실
- 스크린샷/영상, DOM/JSON 원문, QA 리포트 원문
- 서버 종료 확인
- 비밀번호·쿠키·개인 토큰은 증거에 넣지 않는다.

### 0.5 공통 기대값
- Base22 22종: `fish, shrimp, rice, nori, lettuce, tomato, cucumber, pasta, beef, chicken, mushroom, potato, burger_bun, cheese, tortilla, pizza_dough, pepperoni, flour, egg, chocolate, honey, carrot`.
- DLC31 31종: `milk, cream, marshmallow, mixed_fruit, strawberry, banana, watermelon, pineapple, orange, peach, grape, noodles, bok_choy, graham_cracker, bacon, sausage, beans, blueberry, olive, onion, broccoli, leek, pork, apple, blackberry, cherry, hotdog_bun, raspberry, corn, ice, vanilla`.
- 재료 상태 5종: `whole, prepared, cooking, warning, ruined`.
- 총 재료 53종 = Base22 22 + DLC31 31. Base22 110루트, DLC31 155루트.
- 기존 Base34 마운트: 조리대 12종, 용기 9종, 절차 폴백 0.
- DLC 기구: 상호작용 스테이션 4개, 기구 타입 5종(`trash_bin` 포함), 소품 6종.
- DLC 재료 GLB 정상: 31 IDs, 155 roots, 155 loaded, 0 fallback, 31 fully loaded, fallback names `[]`.
- DLC 앵커 정상: 4 stations placed, 11 GLB anchors bound, 0 fallback.
- 진행 중 구현/에셋 제약: 컵과 그릴 랙 GLB 루트는 현재 팩에 없어 절차 폴백으로 표시된다. 이는 DLC 재료 31×5의 폴백과 구분한다.
- DLC 시간·용량은 `development-playable` 개발값이다. 원작 실측값으로 판정하지 않는다.
- 그릴 연료/풀무는 이번 범위에서 시뮬레이션하지 않는다. 장작·풀무·연료통은 전시 소품이며 가열 상태는 상시다.
- 세트 트레이 슬롯, 튀긴 양파 핫도그, 스모어·아침 식사·훠궈는 이번 검수 범위 밖이다. W12·Wave 15~20 이미지는 레퍼런스이며 R40 계측 PASS 근거가 아니다.

### 0.6 코스 기준
기존 5개:
`course_sashimi_sushi_steam`, `course_salad_burger_fried`, `course_pasta_burrito_pizza`, `course_dumpling_pancake_cake`, `course_all_34_freeplay`.

구현 보고 기준 DLC 4개(최종 명칭은 구현 보고서를 우선):
- `course_dlc_blender_smoothie` — `surf.smoothie.strawberry`, `banana`, `watermelon`, `banana_pineapple`, `tropical`
- `course_dlc_grill_skewer` — `surf.skewer.pineapple_mushroom_tomato`, `pineapple_mushroom_beef`, `tomato_chicken_beef`, `tomato_chicken`
- `course_dlc_carnival_hotdog_drink` — `carnival.hotdog.plain`, `ketchup`, `mustard`, `ketchup_mustard`, `carnival.drink.soda_red`, `soda_yellow`, `soda_green`
- `course_dlc_summer_float` — `summer.float.vanilla_orange`, `vanilla_cherry`, `chocolate_orange`, `chocolate_cherry`

DLC 코스는 선택 옵션에 표시되고, 전환 시 DLC 후보·시간·용량 미실측 안내가 보여야 한다. 정확한 한국어 라벨/추가 코스 개수는 구현 보고와 화면을 대조해 기록한다.

### 0.7 DLC 스테이션과 조작
| stationId | 기구 | 접근 지점 | 주요 확인 |
|---|---|---|---|
| `k34_dlc_sauce` | `sauce_dispenser` | `(-2.6, -2.2)` | ketchup/mustard 선택, 출구 2개, 소스 1회 제한 |
| `k34_dlc_grill` | `grill` | `(2.55, -2.2)` | `grill_workPoint`, 경고→탄→소화, 랙 |
| `k34_dlc_blender` | `blender` | `(-2.55, 2.1)` | `blender_pitcher_dock`, 피처 도킹/들기, 4재료·5번째 거부 |
| `k34_dlc_drink` | `drink_dispenser` | `(2.6, 2.1)` | 탄산 5색, 컵당 1종 제한 |

- `Space`: 빈 손/기계 슬롯 상태에 따라 안내 또는 컵 집기; 접시·컵을 들고 있으면 선택된 소스·음료 적용.
- `C`: 기계 앞에서 선택값 순환(revision 증가). 칼질 클립을 재생하지 않아야 한다.
- 블렌더·그릴은 기존 냄비 흐름과 동일하게 재료 투입 → 공정 → 컵/접시로 옮겨 담기(4A/4B)를 따른다.
- 좌표는 구현 보고서 기준이며, 화면에서는 반드시 패널의 `nearestStation` ID로 대상이 맞는지 확인한다. 좌표만으로 대상을 단정하지 않는다.

## 1. 시나리오 목록

| ID | 검수 내용 | 주 담당 | 초기 상태 |
|---|---|---|---|
| S5-01 | 빌드·타입·기존 테스트·정적 반입 게이트 | Muse/Meta | NOT_RUN |
| S5-02 | Stage 4 잠금·고정 입력·수락 원장 보존 | Muse/Meta | NOT_RUN |
| S5-03 | Base22+DLC31 265루트 정규화 | Meta | NOT_RUN |
| S5-04 | 31종×5상태 포함 265상태 시각 매트릭스 | Pickle | NOT_RUN |
| S5-05 | Base22 유지·53종 선택·Base34 회귀 | Muse/Meta + Pickle | NOT_RUN |
| S5-06 | 블렌더·블렌더 피처·4재료/용량 | Muse + Pickle | NOT_RUN |
| S5-07 | 그릴·경고/탄/소화·소품 6종 | Muse + Pickle | NOT_RUN |
| S5-08 | 소스 기계·2색 출구·1회 제한 | Muse + Pickle | NOT_RUN |
| S5-09 | 음료 기계·5색 출구·컵 제한 | Muse + Pickle | NOT_RUN |
| S5-10 | 기존 5+DLC 4 코스 전환·자원 정리 | Muse/Meta + Pickle | NOT_RUN |
| S5-11 | Kitchen34 진입/해제/재진입·중복/누수 | Muse/Meta | NOT_RUN |
| S5-12 | R40 readiness·11/29·strict/development | Meta + Pickle | NOT_RUN |
| S5-13 | 실제 로딩/폴백 수·음성 대조 | Meta + Pickle | NOT_RUN |
| S5-14 | rules 지연·Enter 경쟁·외부 룰 적용 | Muse/Meta | NOT_RUN |
| S5-15 | QA 원클릭 JSON·DLC 필드·실렌더 분리 | Muse/Meta + Pickle | NOT_RUN |
| S5-16 | C/T08 경계·W12 레퍼런스 경계 | Meta + Pickle | NOT_RUN |

## 2. 시나리오 상세

### S5-01 빌드·타입·기존 테스트·정적 반입 게이트

- 유형: 자동/정적.
- 선행: QA 시작 트리와 빌드 고정. 구현 보고 이후 변경이 있으면 새 빌드로 다시 시작.
- 입력: 고정된 작업 트리, `public/assets/story-1-6/*`, `build/submissions/kitchen-dlc/1/*`.
- 조작:
  1. `npm run typecheck`를 실행한다.
  2. `npm test`를 실행한다.
  3. Story16 설정으로 빌드한다: `node node_modules/vite/bin/vite.js build --config fixtures/web/story-1-6.config.mjs`.
  4. `build/assets/story-1-6/verify-incoming-packs.mjs`를 Base34 GLB, DLC GLB, R40 measurement로 실행한다.
  5. `build/assets/story-1-6/verify-story16-handoff.mjs`를 실행한다.
  6. `fixtures/scenarios/kitchen34/verify-heat-steps.ts`를 프로젝트의 TS 실행 방식으로 실행한다. 불가능하면 동등한 기존 테스트로 대체하고 사유를 적는다.
  7. `fixtures/scenarios/t04/verify-candidate.mjs`를 후보 디렉터리와 `--require-acceptance`로 실행한다.
  8. 빌드 `index.html`이 참조하는 JS/CSS 번들명·SHA를 기록한다.
- 기대:
  - 타입 검사와 테스트가 모두 정상 종료한다. Stage 4의 `86/86` 수치는 새 실행 결과로 대체하며, 과거 통과를 인용하지 않는다.
  - Story16 빌드가 성공하고 `build/assets/story-1-6/web/index.html`이 생성된다.
  - `verify-incoming-packs`가 Base34 21/21, DLC 기구 11/11, R40 스키마를 통과한다. DLC 재료 31×5가 이 검증기의 기본 범위가 아니면 S5-03/S5-13에서 별도로 확인하고, Fubuki가 보강 옵션을 추가한 경우 그 결과도 기록한다.
  - `verify-story16-handoff`: `handoff_verified: true`, `single_raf_violations: []`, 고정 입력 3파일 보존.
  - T04: 후보 fingerprint `06603f8351faeea451bd5f2e5eb8f767bf169790e00ae27feeded2e2cb19b562`, Stage2 `a10d525c7c5015552c404b638185d9f51887fbdc9d16f752bed059abfe2132ed`, source 38파일, Stage2 5파일, 정상 종료 0.
  - 기존 `index-BVcFQiRQ.js`를 사용하지 않는다.
- 증거: 명령 원문·종료 코드·stdout/stderr, 테스트 요약, 번들 SHA, verifier JSON, `index.html` 사본.
- 상태: `NOT_RUN`

### S5-02 Stage 4 잠금·고정 입력·수락 원장 보존

- 유형: 자동/정적.
- 선행: S5-01과 같은 고정 트리. QA 시작 직전 기준 스냅샷을 만든다.
- 조작:
  1. T04/T05 38파일, Stage 2 5파일, 고정 입력 3파일의 해시를 기록한다.
  2. `verify-candidate`와 `verify-story16-handoff`의 잠금 출력을 확인한다.
  3. `ops/project-state.json`과 `ops/runs/**`의 트리 해시/mtime을 QA 시작·종료에 비교한다.
  4. QA가 잠금 경로를 수정하지 않았는지 `git status --short -- <잠금 경로>`로 확인한다.
  5. `requestAnimationFrame` 신규 사용이 없는지 verifier 출력을 확인한다.
- 기대:
  - T04/T05 38파일, Stage2 5파일, 고정 입력 3파일이 모두 보존된다.
  - 고정 입력 SHA 접두: `ops/domains/W/story-1-6-handoff-contracts.json` `29ee2a1b...`, `ops/domains/D/story-1-6-visual-spec.md` `25952862...`, `design/palette.json` `cdd03150...` (정확한 전체 값은 검증기 출력으로 기록).
  - `ops/project-state.json`, `ops/runs/**`는 QA로 변경되지 않는다. 수락 원장에 Stage 5 결과를 임의 기록하지 않는다.
  - `verify-candidate` 38/5, 수락 요건 충족, `verify-story16-handoff` 단일 RAF 위반 0.
- 증거: 해시 목록, verifier JSON, 전후 트리 스냅샷, 잠금 경로 `git status`/diff(빈 출력 포함).
- 상태: `NOT_RUN`

### S5-03 Base22+DLC31 265루트 정규화

- 유형: 자동/정적.
- 선행: Base22/DLC31 매니페스트와 GLB 경로가 고정되어 있어야 한다.
- 입력:
  - Base34: `build/submissions/kitchen34/1/manifest.json`
  - DLC: `build/submissions/kitchen-dlc/1/manifest.json`
  - 재료: `build/submissions/kitchen-dlc/1/ingredients-manifest.json`, `build/submissions/kitchen-dlc/1/dlc-ingredients.glb`
  - 공개 사본: `public/assets/story-1-6/dlc-ingredients.glb`
- 조작:
  1. 매니페스트에서 Base22 22 IDs, 각 5상태 = 110루트; DLC31 31 IDs, 각 5상태 = 155루트를 추출한다.
  2. GLTFLoader로 두 GLB의 노드 이름을 열거하고 required 265개가 모두 존재하는지, required 이름의 중복이 없는지 확인한다.
  3. Base22와 DLC31 ID 교집합이 0인지 확인한다.
  4. 각 ID의 5상태 루트가 모두 매핑되는지 확인한다. 여분 노드는 별도 기록하고 required 누락과 구분한다.
  5. `KitchenDlcIngredientLibrary.createIngredient(id, state)`를 155회 호출해 예외/빈 결과가 없는지 확인한다.
  6. 공개 GLB와 번들 GLB의 SHA/크기를 비교하고, 로더가 우선 사용하는 source를 기록한다.
- 기대:
  - 22 IDs/110 Base roots, 31 IDs/155 DLC roots, required missing 0, required duplicate 0, ID overlap 0.
  - DLC 155 호출 모두 성공하고 5상태가 빠짐없이 생성된다.
  - 정상 로드 시 fallback root names `[]`; 컵·그릴 랙 GLB 부재와 DLC 재료 루트 부재를 혼동하지 않는다.
- 증거: 루트 목록 JSON, ID/상태 매트릭스, GLB SHA/크기, 155 호출 결과, 예외 로그.
- 상태: `NOT_RUN`

### S5-04 31종×5상태 포함 265상태 시각 매트릭스

- 유형: 이미지.
- 선행: S5-03에서 265루트 정규화가 완료되어야 한다. 정규화 실패 시 이미지 판정은 `BLOCKED`.
- 조작:
  1. QA 하네스에서 Base22 110상태와 DLC31 155상태를 각각 격자에 배치하고 라벨을 붙인다.
  2. 각 항목의 bounding box가 비어 있지 않은지, 재질이 검정/투명/플레이스홀더가 아닌지 기록한다.
  3. `base22-5states.png`와 `dlc31-5states.png`를 고해상도로 촬영하고, 필요한 DLC 항목은 클로즈업을 추가한다.
  4. Pickle이 5상태가 시각적으로 구분되는지, DLC 재료가 원작/레퍼런스와 대체로 일치하는지, Base22가 이전보다 나빠지지 않았는지 검토한다.
  5. `whole/prepared/cooking/warning/ruined`의 순서와 라벨을 이미지에 표기한다.
- 기대:
  - 265개 상태가 모두 렌더되고 빈 화면/검정 화면/누락이 0.
  - DLC 155상태에서 최소 5상태가 서로 구분된다. 정확한 형태·색의 원작 일치는 별도 이미지 판정이며, 데이터/렌더 존재와 혼합하지 않는다.
  - Base22 110상태에 회귀가 없다.
- 증거: 두 매트릭스 PNG, 클로즈업, 상태별 렌더 JSON, 픽셀/바운드 검사 로그.
- 상태: `NOT_RUN`

### S5-05 Base22 유지·53종 선택·Base34 회귀

- 유형: 코드+이미지.
- 선행: S5-03/S5-04. DLC 재료 라이브러리가 로드된 K34 세션.
- 조작:
  1. `?fubuki=1&mode=kitchen34`를 연다.
  2. 패널을 펼치고 `#select-kitchen34-crate-ing` 옵션을 덤프한다. 옵션 수, `value`, 그룹 라벨을 기록한다.
  3. Base22 22개를 하나씩 선택하고 `#select-kitchen34-crate-ing` change 이벤트 후 상자 1번 표시/스냅샷을 확인한다.
  4. DLC31 31개를 하나씩 선택하고 오류 없이 상자 1번에 표시되는지 확인한다. 최소 5종(밀크·딸기·바나나·핫도그번·소시지 등)은 눈으로 GLB 형태를 확인한다.
  5. 53개 전체에 대해 선택 후 `heldEntity`/재료 라벨/콘솔 오류를 기록한다.
  6. `?sandbox=base34`를 열어 `window.__BASE34_SANDBOX_REPORT__`를 수집한다.
  7. Base22 110상태는 S5-04 매트릭스와 대조한다.
- 기대:
  - 옵션 총 53개(22+31), Base22와 DLC31의 value가 정확히 일치하고 중복/누락이 없다.
  - 각 선택이 `k34_crate_1`에 반영되고 Base22 동작이 유지된다.
  - Base34 리포트: `base34MatchedStations=12`, `base34MatchedContainers=9`, `base34ProceduralFallbacks=0`, J1~J5 통과, FX 큐 5종.
  - 53개 중 하나라도 선택 불가/오류/절차 박스 오표시가 있으면 해당 항목을 실패로 기록한다.
- 증거: 옵션 DOM 덤프, 53개 선택 결과 JSON, 상자 스크린샷/영상, Base34 리포트.
- 상태: `NOT_RUN`

### S5-06 블렌더·블렌더 피처·4재료/용량

- 유형: 코드+이미지.
- 선행: `course_dlc_blender_smoothie` 접근 가능. DLC 재료 라이브러리 로드.
- 조작:
  1. `?fubuki=1&mode=kitchen34&course=course_dlc_blender_smoothie`를 연다.
  2. 패널에서 딸기/바나나를 선택해 상자 1번에 넣고, 상자에서 집는다.
  3. 블렌더 접근 지점으로 이동해 패널 `nearestStation`이 `k34_dlc_blender`인지 확인한다.
  4. Space로 재료를 투입하고 C로 공정을 진행한다. `blender_pitcher_dock`과 `blender_pitcher` 피처의 위치를 확인한다.
  5. 피처를 들 때 도킹 소품이 숨고, 내려놓을 때 다시 보이는지 확인한다.
  6. 4재료 스무디를 만들고, 5번째 재료에서 `CONTAINER_FULL` 거부가 나는지 확인한다.
  7. 완성품을 컵/접시로 옮겨 담고 배식 가능 상태까지 확인한다.
- 기대:
  - 루프가 `blender_pitcher_dock`에 붙고, 피처 이중 표시/유령 표시가 없다.
  - 4재료는 허용, 5번째는 명시적 거부. 개발값(blend 3틱, 피처 용량 4)은 원작 실측으로 표기하지 않는다.
  - DLC 재료가 GLB로 보이고, 누락 시에만 폴백 사유가 기록된다.
- 증거: 전후 스냅샷, `nearestStation`, 피처/도킹 상태, 4/5재료 결과, 영상, 콘솔.
- 상태: `NOT_RUN`

### S5-07 그릴·경고/탄/소화·소품 6종

- 유형: 코드+이미지.
- 선행: `course_dlc_grill_skewer`. DLC 기구·소품 라이브러리 로드.
- 조작:
  1. 코스로 진입해 파인애플/버섯/토마토/소고기/닭고기를 상자에서 집는다.
  2. `k34_dlc_grill` 접근 지점에서 Space로 투입하고 C로 조리한다.
  3. `grill_workPoint` 루프 위치, `grill_rack_1`, 장작·연료통·풀무·소화기 배치를 확인한다.
  4. 경고→탄 상태를 유지하고, C 소화로 `StationFireLoop`가 종료되는지 확인한다.
  5. 꼬치를 접시로 옮겨 배식 가능 상태까지 확인한다.
- 기대:
  - 그릴 루프가 `grill_workPoint`에 있고, 경고→탄→소화가 순서대로 관측된다.
  - 소품 6종이 보이며, 연료/풀무는 전시 소품이고 시뮬레이션되지 않는다는 구현 보고와 일치한다.
  - 그릴 랙 GLB 부재로 절차 폴백이 보이면 그 사실을 기록하되, DLC 재료 155루트 폴백과 혼동하지 않는다.
- 증거: 루프 위치 스크린샷, 경고/탄/소화 영상, 소품 6종 스크린샷, `nearestStation`, 스냅샷.
- 상태: `NOT_RUN`

### S5-08 소스 기계·2색 출구·1회 제한

- 유형: 코드+이미지.
- 선행: `course_dlc_carnival_hotdog_drink` 또는 소스가 필요한 코스. 접시/핫도그 준비.
- 조작:
  1. `k34_dlc_sauce` 접근 지점에서 패널 `nearestStation`을 확인한다.
  2. C를 눌러 케첩→머스터드 순환과 `dispensers`의 `revision` 증가를 기록한다.
  3. 핫도그가 담긴 접시를 들고 Space로 케첩을 적용한다.
  4. 같은 접시에 케첩을 다시 적용해 거부되는지 확인한다.
  5. 머스터드로 전환해 같은 접시에 적용하고, 케첩+머스터드 핫도그가 배식 가능한지 확인한다.
  6. 각 분사 시 `getDispenserOutletObject`에 해당하는 `sauce_dispenser_ketchup`/`sauce_dispenser_mustard` 출구와 `CondimentSquirt`를 확인한다.
- 기대:
  - 케첩은 `#c9433d`, 머스터드는 `#e7b543`. 출구별 FX 위치가 맞고, 두 출구가 서로 바뀌지 않는다.
  - 소스는 종류별 1회, 음식이 담긴 그릇에만 적용된다. 두 번째 동일 소스는 거부된다.
  - C는 선택만 하고 칼질 클립을 재생하지 않는다.
- 증거: 선택 순환 JSON, 출구 이름/월드 좌표, 분사 스크린샷 2장, 거부 메시지, 배식 결과.
- 상태: `NOT_RUN`

### S5-09 음료 기계·5색 출구·컵 제한

- 유형: 코드+이미지.
- 선행: `course_dlc_carnival_hotdog_drink`/`course_dlc_summer_float`. 빈 컵 준비.
- 조작:
  1. `k34_dlc_drink` 접근 지점에서 C로 `soda_red → yellow → green → orange → cherry`를 순환한다.
  2. 각 선택에서 빈 컵을 들고 Space로 적용하고 `PourDrinkStream` 색/출구를 기록한다.
  3. 같은 컵에 두 번째 음료를 적용해 거부되는지 확인한다.
  4. 플로트 코스에서 블렌더 결과를 컵에 옮긴 뒤 탄산을 추가해 배식 가능 상태까지 확인한다.
- 기대:
  - 5개 출구 `drink_dispenser_soda_red/yellow/green/orange/cherry`의 색이 `#c9433d`, `#e7b543`, `#79a751`, `#ed8743`, `#944162`로 맞는다.
  - 컵당 음료 1종, 두 번째는 명시적 거부; FX 위치가 해당 출구에 붙는다.
  - 음료는 `cup`에만 적용되고 일반 접시에는 적용되지 않는다.
- 증거: 5색 분사 스크린샷, 출구 이름/좌표, 선택 순환 JSON, 거부/플로트 결과.
- 상태: `NOT_RUN`

### S5-10 기존 5+DLC 4 코스 전환·자원 정리

- 유형: 코드+이미지.
- 선행: S5-01/S5-06/S5-07/S5-08/S5-09.
- 조작:
  1. 기존 5개 코스와 DLC 4개 코스를 패널에서 순서대로 선택한다.
  2. 각 코스에서 `activeCourseId`, `activeCourseLabelKo`, `orders`, `crateIngredients`, `score`를 스냅샷한다.
  3. 블렌더/그릴/팬 공정을 하나씩 시작한 뒤 코스를 전환해 잔여 루프·엔티티·FX가 남는지 확인한다.
  4. DLC 코스에서 기존 코스로 돌아와 Base22 상자/용기/조리대가 정상인지 확인한다.
  5. `?course=<invalid>`를 열어 알 수 없는 값이 무시되고 기본/현재 코스가 유지되는지 확인한다.
- 기대:
  - 9개 코스가 모두 선택되고, 각 코스의 주문/상자/점수 초기화가 구현 보고와 일치한다.
  - 전환 후 이전 코스의 조리 루프/표시 엔티티가 남지 않는다.
  - 알 수 없는 `course` 값은 앱을 깨뜨리지 않고 무시된다.
  - DLC 라이브러리는 재사용되고, 전환 후에도 마운트 수가 안정적이다.
- 증거: 9개 스냅샷 JSON, 전환 영상, 루트/루프 잔여 검사, invalid URL 결과.
- 상태: `NOT_RUN`

### S5-11 Kitchen34 진입/해제/재진입·중복/누수

- 유형: 코드+이미지.
- 선행: Story 기본 세션과 DLC 로드.
- 조작:
  1. Story 모드에서 시작해 패널 모드 버튼 또는 `?mode=kitchen34`로 진입한다.
  2. 모드 버튼으로 Story로 복귀한다.
  3. 진입/복귀를 5회 반복한다.
  4. 매회 DOM의 패널 수, `Kitchen34DlcAppliances`/`k34_dlc_*` 그룹 수, DLC 마운트 요약, 콘솔 오류를 기록한다.
  5. 5회 후 새로고침/재진입해 공유 GLB가 이미 해제된 상태를 참조하는 오류가 없는지 확인한다.
  6. 가능하면 5회 전후 WebGL resource/메모리 스냅샷을 기록한다. 정확한 임계값을 선정하지 말고 추세만 기록한다.
- 기대:
  - 진입/복귀가 안정적이고 패널·DLC 그룹·기구가 중복 생성되지 않는다.
  - 복귀 시 Kitchen34 루트/패널이 숨겨지고 Story HUD가 복원된다.
  - 공유 DLC 재료 라이브러리 해제 후 사용 오류, WebGL 경고, 예외가 없다.
  - 5회 반복 후에도 마운트 12/9/0, DLC 5/6, 재료 31/155/155/0이 유지된다.
- 증거: 5회 전후 DOM/씬 그래프 덤프, 콘솔 로그, 영상, 메모리 추세, 마운트 요약.
- 상태: `NOT_RUN`

### S5-12 R40 readiness·11/29·strict/development

- 유형: 코드+이미지.
- 선행: R40 원본/공개 사본 고정.
- 조작:
  1. `handoff/fubuki/kitchen-measurement-register-40.partial.json`과 `public/assets/story-1-6/kitchen-measurement-register-40.partial.json`의 SHA/크기를 비교한다.
  2. 두 파일의 `rows`, `statusCounts`, `contractReady`, `schemaVersion`을 확인한다.
  3. `?fubuki=1&measurements=/assets/story-1-6/kitchen-measurement-register-40.partial.json`을 열고 `window.__MEASUREMENT_READINESS__`를 수집한다.
  4. 패널의 R40 문구/QA 리포트의 `measurementTotal`, `measurementPartial`, `measurementStrictReady`를 확인한다.
  5. `measurementLedger`의 `source`, `loadError`, `totalRows`, `statusCounts`, `declaredStatusCounts`, `declaredContractReady`, `dlcRows`를 확인한다.
- 기대:
  - 원본/공개 사본이 동일하고 40행이다. 조사 시점 SHA는 `f4b59580646493F337403D8E6A9FAFF0467BA46F7D6A70FEC1140CB340CEED31`, 28,313 bytes였으며, QA 시점 값을 다시 기록한다.
  - `totalRequiredCount=40`, `partialObservationCount=11`, `measuredCount=0`, `blockingIds` 40개, `conflictIds=[]`, `canPromoteToReferenceStrict=false`, `recommendedProfile='development-playable'`.
  - `contractReady=false`, `PARTIAL_OBSERVATION=11`, `NOT_RUN=29`; 9/31을 강제하지 않는다.
  - `loadError=null`; 로드 실패 시 숫자를 PASS로 해석하지 않고 `FAIL`.
- 증거: 두 파일 해시/사본, readiness JSON, QA 장부 JSON, 화면 문구 스크린샷.
- 상태: `NOT_RUN`

### S5-13 실제 로딩/폴백 수·음성 대조

- 유형: 코드+이미지.
- 선행: dev 서버, DLC GLB 정상 로드.
- 조작:
  1. K34 진입 후 `window.__KITCHEN34_INTERACTIVE__.getSnapshot()`과 `sceneView.getDlcIngredientMountSummary()`, `getDlcInteractiveAnchorSummary()`를 수집한다.
  2. `mountSummary`에서 Base34 12/9/0, DLC 5/6, DLC 재료 31/155/155/0/31/[]를 확인한다.
  3. `dlcAnchors`에서 4/11/0/[]를 확인하고 앵커 이름 11개를 기록한다.
  4. 네트워크에서 dlc-ingredients.glb가 200으로 로드됐는지, source가 공개 사본인지 번들 경로인지 기록한다.
  5. 격리 검수용 결손 라이브러리를 준비해 지정 루트를 attach 전에 제거하고, 해당 라이브러리를 뷰에 연결한다. 이미 연결된 인스턴스를 변경했다면 다시 attach한 뒤 getDlcIngredientMountSummary()를 수집한다. 정상 attach 시점 값과 비교해 rootsLoaded 감소, rootsFallback 증가, fallbackRootNames를 기록한다. getAvailability()의 실시간 루트 상태는 별도 필드로 수집하며 attach 시점 캐시와 동일한 조회라고 가정하지 않는다.
  6. 상자에 누락 ID를 넣고 하나 배치해 `liveProceduralDlcEntities`가 1 이상이 되는지 확인한다. 확인 후 새로고침으로 복원한다.
  7. 가능하면 Base34 라이브러리에서도 동일한 음성 대조를 수행해 `proceduralFallbackCount`가 실제로 증가하는지 확인한다.
- 기대:
  - 정상 로드 수치는 실제 GLB/매니페스트와 일치하고, 하드코딩된 0이 아니다.
  - 음성 대조에서 폴백 수/이름이 실제로 변한다.
  - 정상 상태의 DLC 재료 폴백은 0이고, 음성 대조는 의도적으로 만든 일시 상태다.
  - 컵/그릴 랙 절차 폴백과 DLC 재료 31×5 폴백을 구분해 기록한다.
- 증거: 정상/음성 대조 JSON, 전후 스크린샷, GLB 요청 로그, 루트 삭제/복원 기록.
- 상태: `NOT_RUN`

### S5-14 rules 지연·Enter 경쟁·외부 룰 적용

- 유형: 자동/브라우저.
- 선행: Playwright/Chrome DevTools에서 rules JSON 응답을 지연할 수 있어야 한다.
- 조작:
  1. `?fubuki=1&rules=/assets/story-1-6/story-1-6-r-observed-salad.rules.json`으로 이동한다.
  2. rules 응답을 약 6초 지연시킨다.
  3. 응답 전 1초에 Enter를 눌러 카운트다운을 시작하고, 전/중/후 스냅샷을 기록한다.
  4. `ruleModuleId`, `phase`, `remainingSeconds`, `formattedTime`, `orderQueue`, `score`, `heldItem`, `lastActionMessage`를 수집한다.
  5. 콘솔 오류와 외부 룰 적용 후 UI를 확인한다.
- 기대:
  - 응답 후 `ruleModuleId: story-1-6-r-observed-salad`, 250초, 0점, 주문 `salad_lettuce`/`salad_lettuce_tomato`가 혼합·중복 없이 적용된다.
  - `preserveActiveSession:false`로 타이머/주문/점수는 초기화되지만, phase·deliveredHistory·heldItem은 보존될 수 있으므로 실제 값과 구현 보고를 함께 기록한다.
  - Enter 경쟁으로 크래시/이중 시작/외부 룰 미적용이 발생하지 않는다.
- 증거: 3시점 JSON, 타임스탬프 스크린샷, 네트워크 타이밍, 콘솔, Playwright trace.
- 상태: `NOT_RUN`

### S5-15 QA 원클릭 JSON·DLC 필드·실렌더 분리

- 유형: 코드+이미지.
- 선행: K34 모드, 패널, R40 로드, DLC GLB 로드.
- 조작:
  1. 패널에서 `#btn-fubuki-run-qa`를 클릭한다.
  2. `#fubuki-qa-output` 원문과 `onRunFullQaReport()` 반환 JSON을 저장한다.
  3. 기존 필드와 신규 필드를 아래 표와 대조한다.
  4. 동일 세션에서 S5-13의 마운트 요약/실제 GLB 요청과 교차 확인한다.
  5. DLC 재료가 실제 화면에 렌더되는 장면을 별도 스크린샷으로 남긴다.
- 기대:
  - `k052Passed=true`, `j1ToJ5Passed=true`.
  - `base34MatchedStations=12`, `base34MatchedContainers=9`, `base34ProceduralFallbacks=0`.
  - `dlcMatchedStations=5`, `dlcMatchedProps=6`.
  - `dlcIngredientLibraryLoaded=true`, `dlcIngredientIdsExpected=31`, `dlcIngredientIdsFullyLoaded=31`, `dlcIngredientRootsExpected=155`, `dlcIngredientRootsLoaded=155`, `dlcIngredientRootsFallback=0`, `dlcIngredientFallbackRootNames=[]`.
  - `dlcInteractiveStationsPlaced=4`, `dlcInteractiveGlbAnchors=11`, `dlcInteractiveFallbackAnchors=0`, `dlcInteractiveFallbackAnchorNames=[]`.
  - `dlcIngredientSource`가 공개 사본 또는 번들 경로 중 실제 사용 경로와 일치하고, `dlcIngredientLoadError=null`.
  - `dlcIngredientAvailability`/`dlcEquipmentAvailability`는 Gemini API가 있으면 호출 결과, 없으면 `null`; `null`을 실패로 단정하지 않고 구현 보고와 대조한다.
  - `measurementTotal=40`, `measurementPartial=11`, `measurementStrictReady=false`.
  - `measurementLedger.totalRows=40`, `statusCounts` 11/29, `declaredContractReady=false`, `loadError=null`.
  - `base34CuesTriggered`에 5종(`PreparationImpact`, `ProcessWarning`, `FoodRuined`, `DishReturned`, `WashCompleted`)이 포함된다.
  - `t08CarrySocketDecomposition`: `socketWorldY=0.52`, `counterSurfaceY=0.8`, `verticalDeltaY=0.28`, `forwardOffsetZ=0.082`, `euclideanDistance3D=0.291760175`.
  - `interactiveKitchen34`가 K34 세션에서 non-null이고, `mountSummary`/`dlcIngredients`/`dlcAnchors`/`dispensers`를 포함한다.
  - JSON 값만으로 PASS하지 않는다. 같은 세션의 실제 DLC 렌더 스크린샷과 GLB 네트워크를 교차 확인한다.
- 증거: QA JSON 원문, DOM pre 텍스트, 화면 스크린샷, 실제 DLC 렌더 PNG, 네트워크 로그.
- 상태: `NOT_RUN`

### S5-16 C/T08 경계·W12 레퍼런스 경계

- 유형: 코드+이미지.
- 선행: T08 후보 ZIP과 `T08-rest-trs-v1.json`, `T08-geometry-hash.json`, `T08-contact-evidence.json`이 로컬에 있어야 한다. 없으면 내부 동작 검수만 하고 접촉 판정은 `BLOCKED`.
- 조작:
  1. 기본 Story 셰프가 T04 `pilot-e-m-v0.1/chef.glb` SHA-256 `4bff807e95218de85d782bc1de804afabe15134d1d0bf289c80193a50ecbe87a`인지 확인한다.
  2. T08 후보 ZIP의 SHA `027e5e96e186fe849f2cb9e7c20b232dd3efbb4bf1f7748b6073b5f25a072dc7`, 4,976 tris, 일반 관절 20개, 소켓 3개를 확인한다.
  3. 후보를 로드할 수 있는 공식 경로가 있는지 확인한다. 현재 `?chefGlb=` 같은 공식 경로가 없으면 앱 밖 QA 하네스로만 로드하고, 공식 통합 판정은 `BLOCKED`로 남긴다.
  4. 손 소켓과 카운터 접촉을 손/테이블/칼/설거지/그립 장면에서 촬영한다. 수치 `0.28Y/0.082Z/0.2923D`는 참고 표시이며, 원작 접촉 증거로 대체하지 않는다.
  5. W12 9개 소품은 시각 레퍼런스로만 확인한다. Kitchen34 기존 모델 교체·충돌·트레이 슬롯 검수로 확장하지 않는다.
- 기대:
  - T04 기본 경로와 잠금이 유지된다.
  - T08 후보가 주어지면 검증 수치와 실제 로딩/접촉이 일치한다.
  - 후보가 없거나 공식 통합 경로가 없으면 `PASS`가 아니라 `BLOCKED`/`INCONCLUSIVE`로 기록한다.
  - W12/Wave 이미지로 R40 계측이나 원작 접촉 PASS를 주장하지 않는다.
- 증거: T04/T08 SHA, 후보 파일 목록, 로딩 경로, 5장면 스크린샷/영상, 수치, 블로커 사유.
- 상태: `NOT_RUN`

## 3. 결과 기록 형식

각 시나리오/단계에 아래를 채운다.

```text
시나리오:
실행 시각(KST):
빌드/번들 SHA:
URL/포트:
코드 검수: PASS | FAIL | BLOCKED | INCONCLUSIVE | NOT_RUN
이미지 검수: PASS | FAIL | BLOCKED | INCONCLUSIVE | NOT_RUN | N/A
기대값:
실제값:
증거 경로:
콘솔/네트워크 오류:
비고/구현 보고와 다른 점:
최종:
```

- `PASS`는 코드와 이미지가 모두 필요한 경우 양쪽 통과 + 증거 존재를 뜻한다.
- `BLOCKED`는 후보 에셋/공식 경로/필수 입력 부재다. 구현 실패로 자동 변환하지 않는다.
- `INCONCLUSIVE`는 검수 미완료/증거 부족이다. PASS로 쓰지 않는다.

## 4. 구현 보고 후 확정할 항목

- DLC 4개 코스의 최종 표시 라벨, 선택 옵션 수, 추가 코스가 더 있는지.
- `dlcIngredientAvailability`/`dlcEquipmentAvailability`의 실제 스키마와 null 여부.
- `nearestStation` 표시, DLC 기구 접근 반경/바라보기 판정의 최종 UI 문구.
- 컵/그릴 랙 절차 폴백이 정상 상태에서 허용되는 범위.
- T08 후보의 공식 로딩 경로와 W12 9개 소품의 최종 목록.
- R40 `dlcRows`/`appliedPackIds`의 실제 값.
- QA suite가 `runFubukiFullQaSuite()`를 호출하는 공식 경로(패널 버튼 외 API).

## 5. 후부키 ff997f4 1차 결과 수신 (2026-11-17)

### 5.1 수신 개요

- 기준 코드: `ff997f4d9832d858f89f45a158f88e724434a77a`
- 시나리오 문서 blob: `591721e9be2369ff161d30c1d184a4c7e83bc0dc`
- 종합 **FAIL**. 후속 풀무·용기·FX 변경은 이번 검수 범위 밖.
- 후부키 실행/정적 관찰 결과이며 Astra의 재검수 결과가 아님.

### 5.2 수신 결과 구분

| 구분 | 결과 | 의미 |
|---|---|---|
| 종합 | **FAIL** | 실행/정적 관찰에서 FAIL |
| 타입 | **TS2345 두 건** | Kitchen34InteractiveScene.ts의 기본 장비 조회·앵커 Map/Object3D 타입 불일치 |
| G1 계약 잠금 | **불일치** | contracts/runtime-contract.ts 기대 `2f489c5f…` vs LF 실제 `311afd93…` vs Windows `a01302a7…` |
| 핵심60/60 | **부분PASS** | Story16 8 + kitchen-spec 52 = 60/60, 2파일 PASS |
| 전체 회귀 | **LF81/86, Windows78/86** | LF 아카이브 81/86(pilot 환경 매니페스트 5건), Windows 78/86(clip-events 줄바꿈 8건) |
| Story16 인계 | **PASS** | LF 아카이브에서 PASS, Windows 고정 입력 3개 차이는 LF에서 해소 |

### 5.3 PASS/FAIL로 추정하지 않는 항목

- 브라우저·이미지·실제 접촉, 지연된 룰 응답 중 Enter, 5회 재진입 메모리 추세, 정적 웹 번들 재빌드는 실행 전이므로 판정하지 않는다.
- 실행·관찰된 항목은 위 수신 결과대로 기록한다. 브라우저 부분 및 개별 결과가 없는 항목은 NOT_RUN을 유지하며 추정하지 않는다.
- 기존 `ff997f4` 결과와 추가 `0fc3deb` 결과를 구분. 본 FAIL을 후속 후보 검증으로 소급 삭제하지 않는다.

### 5.4 S5-13 음성대조 5단계 절차 교정 (과거 절차 수정)

| 기존 절차 | 교정 절차 |
|---|---|
| attach → 원본 루트 삭제 → 요약 재조회 → 증가 기대 | 결손 fixture 준비/재attach → mountSummary 읽기 → getAvailability 실시간 조회값과 구분 기록 |
| attach 시점 캐시 반환 getDlcIngredientMountSummary에 대해 attach 후 루트 삭제 + 요약 재조회만으로 증가를 기대하지 않는다. | 결손 fixture를 attach 전에 준비하거나 재attach한 뒤 mountSummary를 읽고, getAvailability의 실시간 조회값과 구분해 기록한다. |

### 5.5 S5-12 R40 이진 버전 구분

- 공개 사본: `11/29/0`, blob `eb4f918b357caaf0f47b1d0ac128cd1c35531ce0` (ff997f4 고정)
- 인계 사본: `9/31`, blob `b586350ccdcabed7a566497becfdf77cc9257be9`
- 현행 H255 작업폴더 사본의 일치와 구분한다. 실제 R40 JSON은 수정/복사/검사하지 않는다.

### 5.6 texture 해제 부재

- 후부키의 정적 관찰일 뿐 누수 확정이 아님.
- T08 해시만 일치, 정식 반입·접촉 미실행. W21은 참고시안 유지.

### 5.7 재검증 요청 틀

- Astra가 타입·G1·전체 회귀 수정 후보를 `f009c9e`로 고정했다. 상세 요청은 `STAGE5_RECHECK_f009c9e.md`를 따른다. R40 동기화는 별도 자료 작업으로 이 후보에 포함하지 않았다.
- 원장/해시 수정 또는 FAIL 삭제 없이 수정 후보에서 다시 판정할 수 있도록 기록한다.
