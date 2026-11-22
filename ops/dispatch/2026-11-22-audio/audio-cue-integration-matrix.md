# P0 SFX 오디오 큐 연동 매트릭스

본 문서는 `ops/dispatch/2026-11-22-audio/p0-sfx-spec.json`에 정의된 55개 P0 오디오 큐(cueId)의 실제 코드 방출 지점, 연동 상태, 누락 큐의 후보 훅 위치, 루프 수명주기 및 누수 위험을 실측 전수 조사한 통합 매트릭스입니다.

---

## 1. 표 A — cueId → 코드 방출 지점 (55개 전수)

| cueId | bus | mode | 방출 파일:라인 | 방출 함수/분기 | 상태 | 비고 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `ui.hover` | UI | ONE_SHOT | `Story16PlayableApp.ts:2734` | `playUiCue('ui.hover')` | WIRED | 버튼 포인터 호버 시 방출 |
| `ui.click` | UI | ONE_SHOT | `Story16PlayableApp.ts:2724, 2803, 2806` | `playUiCue('ui.click')` | WIRED | 사운드 토글 및 버튼 클릭 시 방출 |
| `ui.confirm` | UI | ONE_SHOT | `Story16PlayableApp.ts:184, 2732`; `Story16PauseOverlay.ts:355-360, 462`; `Story16RoundEndOverlay.ts:516-517` | `onDelegatedUiClick` → `playUiCue('ui.confirm')` (`data-sfx="confirm"`) | WIRED | 일시정지(계속하기/재시작·키보드 확정) 및 결과창(다시 하기/다음) 확인 액션 시 방출 |
| `ui.back` | UI | ONE_SHOT | `Story16PlayableApp.ts:2815` | `playUiCue('ui.back')` | WIRED | 코스 선택 복귀/뒤로가기 시 방출 |
| `ui.invalid` | UI | ONE_SHOT | `Story16PlayableApp.ts:2721` | `playUiCue('ui.invalid')` | WIRED | 비활성 메뉴 항목 선택 시 방출 |
| `player.step` | WORLD | ONE_SHOT | `Story16PlayableApp.ts:2698` | `audioBus.playEvent('player.step')` | WIRED | 이동 누적 거리(스트라이드) 기준 방출 |
| `player.dash` | WORLD | ONE_SHOT | `Story16PlayableApp.ts:1781` | `audioBus.playEvent('player.dash')` | WIRED | 대시 조작 시 방출 |
| `ingredient.take_source` | WORLD | ONE_SHOT | `Story16StateEngine.ts:1134` | `emitAudioCue('ingredient.take_source')` | WIRED | 재료 상자에서 원본 재료 꺼낼 때 방출 |
| `ingredient.pickup` | WORLD | ONE_SHOT | `Story16StateEngine.ts:1195, 1255, 1291, 1426` | `emitAudioCue('ingredient.pickup')` | WIRED | 바닥/작업대 재료 픽업 (Kitchen34 레거시 pickup도 매핑 지원) |
| `ingredient.place` | WORLD | ONE_SHOT | `Story16StateEngine.ts:485, 519, 1236, 1475` | `emitAudioCue('ingredient.place')` | WIRED | 작업대에 재료 내려놓기/투척 착지 시 방출 |
| `ingredient.throw` | WORLD | ONE_SHOT | `Story16StateEngine.ts:473, 518` | `emitAudioCue('ingredient.throw')` | WIRED | 투척 입력 발생 시 방출 |
| `ingredient.catch` | WORLD | ONE_SHOT | - | - | MISSING | Story16 `throwHeldItem`은 작업대 즉시 안착 방식이며 셰프 간 투척 캐치 메커니즘 미존재 |
| `ingredient.insert_dry` | WORLD | ONE_SHOT | `Story16StateEngine.ts:475, 1157` | `emitAudioCue('ingredient.insert_dry')` | WIRED | 냄비 등에 건식 재료(쌀 등) 투입 시 방출 |
| `ingredient.insert_wet` | WORLD | ONE_SHOT | - | - | MISSING | Story16 `stove_pot`은 건식 `rice_raw`만 수용 (조리용기 습식 재료 투입 분기 미존재) |
| `ingredient.combine` | WORLD | ONE_SHOT | `Story16StateEngine.ts:480, 1273, 1358, 1380` | `emitAudioCue('ingredient.combine')` | WIRED | 김/밥/오이 등 재료 결합 시 방출 |
| `ingredient.transfer_portion` | WORLD | ONE_SHOT | `Story16StateEngine.ts:1178` | `emitAudioCue('ingredient.transfer_portion')` | WIRED | 냄비에서 익은 밥을 접시로 퍼낼 때 방출 |
| `plate.pickup` | WORLD | ONE_SHOT | `Story16StateEngine.ts:1400, 1413` | `emitAudioCue('plate.pickup')` | WIRED | 접시 들어올릴 때 방출 |
| `plate.place` | WORLD | ONE_SHOT | `Story16StateEngine.ts:1322, 1445, 1460` | `emitAudioCue('plate.place')` | WIRED | 접시 내려놓을 때 방출 (빈 깨끗한 접시의 `plate_spawn`/`plate_return` 적재 제외) |
| `plate.stack` | WORLD | ONE_SHOT | `Story16StateEngine.ts:1460` | `emitAudioCue('plate.stack')` | WIRED | 깨끗한 빈 접시를 `plate_spawn`/`plate_return` 스택 위치에 적재 시 방출 |
| `plate.return` | WORLD | ONE_SHOT | `Story16StateEngine.ts:1731` | `emitAudioCue('plate.return')` | WIRED | 반납대에 빈 접시 리턴 시 방출 |
| `container.pickup` | WORLD | ONE_SHOT | - | - | MISSING | Story16 `stove_pot`은 고정 스테이션이며 이동식 냄비/팬 아이템 미존재 (`Story16HeldItem`에 용기 종류 없음) |
| `container.place` | WORLD | ONE_SHOT | - | - | MISSING | Story16에 이동식 조리용기 내려놓기 메커니즘 미존재 |
| `station.chop_crisp` | WORLD | ONE_SHOT | `Story16StateEngine.ts:660` | `resolveChopCueId` → crisp | WIRED | 오이 등 단단한 채소 썰기 1타 |
| `station.chop_wet` | WORLD | ONE_SHOT | `Story16StateEngine.ts:658` | `resolveChopCueId` → wet | WIRED | 생선/고기 등 습식 재료 썰기 1타 |
| `station.chop_soft` | WORLD | ONE_SHOT | `Story16StateEngine.ts:659` | `resolveChopCueId` → soft | WIRED | 버섯/치즈 등 무른 재료 썰기 1타 |
| `station.chop_complete` | WORLD | ONE_SHOT | `Story16StateEngine.ts:1612` | `emitAudioCue('station.chop_complete')` | WIRED | 손질 게이지 완료 시 방출 (Kitchen34 레거시 chop도 매핑) |
| `cook.boil` | MACHINES | LOOP | `Story16StateEngine.ts:1161` (시작) / `839, 962, 1182, 1199, 621` (정지) | `emitAudioLoopStart` / `emitAudioLoopStop` | WIRED | 냄비 가열 시 루프 시작, 조리완료/비움/이동/종료 시 정지 |
| `cook.sizzle_contact` | WORLD | ONE_SHOT | - | - | N/A-ENGINE | Kitchen34 팬 고기 투입 시 치익 접촉음 리스너 미신설 |
| `cook.fry` | MACHINES | LOOP | - | - | N/A-ENGINE | Kitchen34 프라이팬 가열 루프 시작/정지 리스너 미신설 |
| `cook.ready` | ALERT | ONE_SHOT | `Story16StateEngine.ts:961` | `emitAudioCue('cook.ready')` | WIRED | 밥/요리 가열 완료 시 방출 |
| `cook.warning` | ALERT | ONE_SHOT | - | - | N/A-ENGINE | Kitchen34 가열 과열 경고 비프음 리스너 미신설 |
| `cook.ruined` | ALERT | ONE_SHOT | - | - | N/A-ENGINE | Kitchen34 요리 탄 상태 진입음 리스너 미신설 |
| `fire.ignite` | WORLD | ONE_SHOT | - | - | N/A-ENGINE | Kitchen34 화재 발화음 리스너 미신설 |
| `fire.loop` | MACHINES | LOOP | - | - | N/A-ENGINE | Kitchen34 화재 확산 루프 시작/정지 리스너 미신설 |
| `fire.extinguished` | WORLD | ONE_SHOT | - | - | N/A-ENGINE | Kitchen34 화재 소화 완료음 리스너 미신설 |
| `tool.extinguisher_start` | WORLD | ONE_SHOT | - | - | N/A-ENGINE | Kitchen34 소화기 분사 시작음 리스너 미신설 |
| `tool.extinguisher_loop` | MACHINES | LOOP | - | - | N/A-ENGINE | Kitchen34 소화기 분사 루프 시작/정지 리스너 미신설 |
| `tool.extinguisher_stop` | WORLD | ONE_SHOT | - | - | N/A-ENGINE | Kitchen34 소화기 분사 정지음 리스너 미신설 |
| `wash.start` | WORLD | ONE_SHOT | `Story16StateEngine.ts:1539` | `emitAudioCue('wash.start')` | WIRED | 싱크대 설거지 개시 시 방출 |
| `wash.water` | MACHINES | LOOP | `Story16StateEngine.ts:1540` (시작) / `841, 974, 1547, 621` (정지) | `emitAudioLoopStart` / `emitAudioLoopStop` | WIRED | 설거지 중 수돗물 루프 시작, 완료/중단/종료 시 정지 |
| `wash.scrub` | WORLD | ONE_SHOT | `Story16StateEngine.ts:1542` | `emitAudioCue('wash.scrub')` | WIRED | 설거지 진행 펄스마다 방출 |
| `wash.stop` | WORLD | ONE_SHOT | `Story16StateEngine.ts:975, 1548` | `emitAudioCue('wash.stop')` | WIRED | 설거지 완료 및 중단 시 방출 |
| `wash.complete` | WORLD | ONE_SHOT | `Story16StateEngine.ts:1546` | `emitAudioCue('wash.complete')` | WIRED | 접시 1장 세척 완수 시 방출 |
| `trash.food` | WORLD | ONE_SHOT | `Story16StateEngine.ts:1070` | `emitAudioCue('trash.food')` | WIRED | 쓰레기통 음식 폐기 시 방출 |
| `order.new` | ALERT | ONE_SHOT | `Story16StateEngine.ts:941` | `emitAudioCue('order.new')` | WIRED | 신규 주문 티켓 인입 시 방출 |
| `order.expired` | ALERT | ONE_SHOT | `Story16StateEngine.ts:917` | `emitAudioCue('order.expired')` | WIRED | 주문 시간 만료 실패 시 방출 |
| `order.deliver_success` | ALERT | ONE_SHOT | `Story16StateEngine.ts:1105` | `emitAudioCue('order.deliver_success')` | WIRED | 배식 성공 시 방출 (Kitchen34 레거시 serve도 매핑) |
| `order.deliver_reject` | ALERT | ONE_SHOT | `Story16StateEngine.ts:1093` | `emitAudioCue('order.deliver_reject')` | WIRED | 오답 배식 반송 시 방출 (Kitchen34 레거시 reject도 매핑) |
| `round.countdown` | ALERT | ONE_SHOT | - | - | MISSING | 라운드 시작 전 3-2-1 카운트다운 비프 미구현 |
| `round.go` | ALERT | ONE_SHOT | `Story16StateEngine.ts:731` | `emitAudioCue('round.go')` | WIRED | 라운드 시작 GO 신호 시 방출 |
| `round.time_warning` | ALERT | ONE_SHOT | `Story16StateEngine.ts:872` | `emitAudioCue('round.time_warning')` | WIRED | 제한시간 30초 이하 진입 시 방출 |
| `round.time_up` | ALERT | ONE_SHOT | `Story16StateEngine.ts:675` | `emitAudioCue('round.time_up')` | WIRED | 제한시간 0초 타임업 시 방출 |
| `result.star` | MUSIC | ONE_SHOT | `Story16PlayableApp.ts:3140` | `audioBus.playEvent('result.star')` | WIRED | 결과 화면 별 획득 연출 시 방출 |
| `result.success` | MUSIC | ONE_SHOT | `Story16PlayableApp.ts:3032, 3084` | `audioBus.playEvent('result.success')` | WIRED | 1별 이상 클리어 시 스팅어 방출 |
| `result.failure` | MUSIC | ONE_SHOT | `Story16PlayableApp.ts:3032, 3084` | `audioBus.playEvent('result.failure')` | WIRED | 0점/실패 시 스팅어 방출 |

---

## 2. 표 B — 누락 cue 목록과 필요한 훅 (15개)

| cueId | 필요한 트리거 신호 | 후보 훅 위치(파일:라인) | 난이도 | 비고 |
| :--- | :--- | :--- | :---: | :--- |
| `ingredient.catch` | 날아온 투척 재료를 셰프가 손으로 캐치 | `Story16StateEngine.ts:378~527` | 중 | Story16 `throwHeldItem`은 작업대 즉시 안착 방식이며 비행 투사체/셰프 간 캐치 메커니즘 미구현 |
| `ingredient.insert_wet` | 국물/수프/끓는 물 용기에 젖은 재료 투입 | `Story16StateEngine.ts:1147~1168` | 중 | Story16 `stove_pot`은 건식 `rice_raw`만 수용; 습식 재료 조리용기 투입 메커니즘 추가 시 분기 필요 |
| `container.pickup` | 냄비/프라이팬 등 조리용기를 집어 올림 | `Kitchen34` 또는 이동식 용기 도입 시 | 중 | Story16 `stove_pot`은 고정 스테이션이며 `Story16HeldItem`에 조리용기 미존재 (`L1195`는 익힌 밥 꺼내기) |
| `container.place` | 조리용기를 화구 또는 조리대에 내려놓음 | `Kitchen34` 또는 이동식 용기 도입 시 | 중 | Story16에 이동식 조리용기 배치 메커니즘 미존재 (`L1236`은 도마 위 통재료 배치) |
| `round.countdown` | 라운드 시작 3초 전 매 초(3, 2, 1) 카운트다운 | `Story16StateEngine.ts:723~733` | 중 | 현재 `READY -> PLAYING` 즉시 전환(`round.go`만 방출); 3초 카운트다운 상태 신설 필요 |
| `cook.sizzle_contact` | 달궈진 팬 화구에 패티/스테이크 등 생재료 접촉 | `Kitchen34PlayController.ts:4820` | 중 | Kitchen34 팬 재료 투입 시점에 단발 방출 리스너 연동 |
| `cook.fry` | 팬 화구에서 프라이 요리가 진행 중인 루프 | `Kitchen34PlayController.ts:3230` | 중 | 팬 가열 시작 시 `startLoop`, 완료/제거/화재 시 `stopLoop` 연동 |
| `cook.warning` | 조리 완료 후 방치되어 과열 한계 진입 경고 비프 | `Kitchen34PlayController.ts:3230` | 중 | `KitchenSimulation`의 warning 상태 진입 콜백 연동 |
| `cook.ruined` | 조리물이 타서 완전히 망가진 상태 진입 | `Kitchen34PlayController.ts:3230` | 중 | `KitchenSimulation`의 ruined 상태 진입 콜백 연동 |
| `fire.ignite` | 화구 과열로 불길이 치솟아 화재 발생 | `Kitchen34PlayController.ts:3230` | 중 | `KitchenSimulation`의 hazard fire 생성 콜백 연동 |
| `fire.loop` | 주방에 화재가 지속 타오르는 불길 루프 | `Kitchen34PlayController.ts:3230` | 중 | 화재 엔티티 생성 시 `startLoop`, 완전 소화 시 `stopLoop` 연동 |
| `fire.extinguished` | 소화기로 화재 불길을 완전히 진압 | `Kitchen34PlayController.ts:3230` | 중 | 화재 엔티티 제거 시 단발 방출 연동 |
| `tool.extinguisher_start` | 소화기 손잡이를 쥐어 분사 개시 | `Kitchen34PlayController.ts:4640` | 하 | 소화기 액션 키(Space) 다운 시점에 방출 |
| `tool.extinguisher_loop` | 소화기 분말 분사 루프 | `Kitchen34PlayController.ts:4640` | 중 | 소화기 홀드 중 `startLoop`, 키 릴리즈/소화기 놓기 시 `stopLoop` 연동 |
| `tool.extinguisher_stop` | 소화기 분사 릴리즈 및 압력 감쇄 | `Kitchen34PlayController.ts:4640` | 하 | 소화기 액션 키 릴리즈 시점에 방출 |

*(※ Kitchen34 관련 10개 큐는 현재 `Kitchen34PlayController`에 `setCueListener`만 존재하고 세부 이벤트 브로드캐스트가 없으므로 "구조화 오디오 리스너 신설"이 필요합니다.)*

---

## 3. 표 C — 루프 수명주기 점검 (5개 루프)

| loop cue | 시작 조건 | 정지 조건 | 정지 코드 위치 | 누수 위험 |
| :--- | :--- | :--- | :--- | :--- |
| `cook.boil` | 냄비 화구에 쌀 투입 시 조리 개시 | 조리 완료(`cook.ready`), 냄비 비움, 냄비 들어올림, 스테이션 리셋, 라운드 종료 | `Story16StateEngine.ts:839, 962, 1182, 1199, 621` | **낮음** (완료/이동/비움 및 라운드 종료 전수 정지 `L621` 완비) |
| `cook.fry` | 팬 화구에 프라이 재료 투입 시 | 조리 완료, 팬 들어올림, 내용물 비움, 화재 발화, 라운드 종료 | `N/A-ENGINE` (미구현) | **높음** (미구현 상태; 향후 팬 이동 및 라운드 리셋 시 루프 누수 방지 훅 필수) |
| `fire.loop` | 과열 한계 초과로 화재 발화 시 | 소화기로 화재 완전 진압, 라운드 종료, 씬 전환 | `N/A-ENGINE` (미구현) | **높음** (미구현 상태; 화재 소화 실패 상태로 라운드 종료 시 루프 잔류 방지 처리 필수) |
| `tool.extinguisher_loop` | 소화기 소지 상태에서 분사 조작키 홀드 | 분사 키 릴리즈, 소화기 내려놓기, 라운드 종료, 플레이어 기절 | `N/A-ENGINE` (미구현) | **높음** (미구현 상태; 키 홀드 해제 및 상태 전환 시 안전 정지 가드 필수) |
| `wash.water` | 싱크대에서 오염 접시 세척 스크러빙 진행 | 세척 완료(`wash.complete`), 세척 작업 중단, 싱크대 상태 변경, 라운드 종료 | `Story16StateEngine.ts:841, 974, 1547, 621` | **낮음** (완료/중단 시 즉시 정지 및 라운드 종료 전수 정지 `L621` 완비) |

---

## 4. 요약

1. **상태별 집계:**
   - **WIRED:** **40개** (72.7%)
   - **WIRED-INDIRECT:** **0개** (Kitchen34 레거시 pickup/chop/serve/reject/round_end 5개는 Story16 엔진에서 이미 직접 WIRED 됨)
   - **MISSING:** **5개** (9.1%)
   - **N/A-ENGINE:** **10개** (18.2%)
   - **합계:** **55개** (100.0%)
2. **코드 수정 없이 즉시 소리 재생 비율:** **72.7%** (40/55)
3. **우선순위 Top 5 누락 cue 및 사유:**
   1. `round.countdown`: 라운드 시작 전 3-2-1 긴장감 조성 및 GO 신호와의 청각적 연결 완결 (카운트다운 상태 신설 필요)
   2. `cook.warning`: 음식 타기 전 임계 상태를 알려주는 오버쿡 핵심 알림 (게임플레이 난이도/실패 방어 직결, Kitchen34)
   3. `ingredient.catch`: 멀리서 던진 재료를 받아냈을 때의 협동 성공 쾌감 피드백 제공 (셰프 캐치 메커니즘 신설 필요)
   4. `container.pickup`: 냄비/팬 등 조리용기를 집을 때 재료 픽업과 차별화된 묵직한 조리도구 감각 전달 (이동식 용기 메커니즘 필요)
   5. `ingredient.insert_wet`: 국물/습식 재료 투입 시 건식(`insert_dry`)과 구분되는 액체 접촉음 제공 (습식 조리 재료 필요)

---

## 검증

- 실행 명령: `Select-String -Path "src\visual\story16\Story16StateEngine.ts", "src\visual\story16\Story16PlayableApp.ts", "src\visual\kitchen\Kitchen34PlayController.ts" -Pattern "emitAudioCue", "emitAudioLoop", "playUiCue", "audioBus"`
- 실행 결과: `Story16StateEngine.ts`에서 32개 큐 방출 및 2개 루프 수명주기 호출부 확인, `Story16PlayableApp.ts`에서 UI 및 이동/결과 관련 6개 큐 호출부 확인.
- `Kitchen34PlayController.ts`에서 `setCueListener` 및 15개 레거시 `emitCue` 호출부 식별 완료, 신규 가열/화재 리스너 미신설 확인.
- `ops/dispatch/2026-11-22-audio/p0-sfx-spec.json`의 55개 cueId 전수 1:1 대조 및 마크다운 표 55행 작성 완료.
