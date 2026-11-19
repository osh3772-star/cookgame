# Story 5-3 손질·조리·접시·서빙 — 미연결분만 구현 / 검증 대기

- 작업 트리: `C:/Users/eric5/orca/workspaces/오버쿡/fubuki-story-integration-1119`, 미커밋
- 타입 검사, 빌드, 브라우저 QA는 하지 않았습니다.
- **증분 패치**
  - 경로: `C:\Users\eric5\AppData\Local\Temp\overcook-story53-rules-patch\story53-rules-incremental.patch` (345줄)
  - 기존 `story53-platform-deba170.patch` 바로 위에 이어서 적용합니다. 4-6 변경과 4-6 옛 ID 정규화는 빠져 있습니다.
  - `deba170` + 플랫폼 패치를 적용한 사본에서 `git apply --check` 통과. 패키징 확인일 뿐 코드 검증은 아닙니다.
- `Story53KitchenCourse.ts`(OpenCode)는 수정하지 않았습니다.

## 근거
- 레시피: 공용 base 카탈로그 `base.burrito.{beef,chicken,mushroom}` = `assembly(tortilla, boil(rice), pan(prepared protein))`. `STORY53_RECIPE_IDS`로 걸러서 씁니다.
- 주문 관찰: 03:56 첫 주문 바 [소고기, 버섯] → 이후 닭고기. 이미 5-3 플랫폼 패치의 주문 순서에 반영되어 있습니다.

## 기존 경로로 이미 지원 — 중복 구현하지 않음
| 동작 | 실제 경로 |
|---|---|
| 손질 (소고기·닭고기·버섯) | `Kitchen34PlayController.workAt` 도마 분기 → `KitchenSimulation.workOnBoard` (손질 3틱 DEV) |
| 냄비 밥·팬 볶음, 탐/망침 | `insertHeldIngredientIntoContainer` → 공정 배치 (`resolvedProcessTicks`, 과조리) |
| 손질 안 된 재료를 접시에 올림 | 엔진 `validateContainerInsertion`이 `WRONG_PREP`으로 거부 |
| 냄비·팬 → 접시 | 4A/4B → `transferContainerContentsToPlate` |
| 배식 | "3. Serving pass" → `serveHeldDish` → `serveAtomic` + `chooseMatchingOrder`. `NO_MATCHING_ORDER`, `WRONG_VESSEL`, 더러운·망친·미완성 접시는 거부. 동쪽 배식구는 하나뿐입니다. |
| 세척·반환 | 공용 싱크·반환대 (세척 2틱, 반환 4틱 DEV) |
| 첫 주문 순서 | 5-3 플랫폼 패치 `STORY53_ORDER_CYCLE_RECIPE_IDS` |

## 실제 미연결분 — 이번 구현
- 새 파일 `src/visual/levels/Story53KitchenRules.ts`는 통합 측 소유입니다. 순수 함수이고, 위 레시피 구조에서 규칙을 자동으로 만듭니다.
- 컨트롤러는 `world4.key === 'story53'` 분기 안에서만 이 규칙을 호출합니다.

1. **냄비·팬 투입** — `evaluateStory53CookInput`
   - 엔진은 재료와 조리 방식이 맞는지 보지 않고, 냄비·팬 용량 제한도 없습니다. 그래서 날소고기→팬, 쌀→팬, 토르티야→냄비, 팬에 단백질 2개 같은 경우 어떤 주문과도 맞지 않는 음식이 만들어집니다.
   - 규칙: 해당 조리 단계의 레시피 입력 하나만 허용합니다 (냄비 ← 쌀, 팬 ← 손질된 소고기·닭고기·버섯). 이미 재료가 들어 있으면 거부합니다.
   - 거부 사유: 손질 필요, 다른 용기, 5-3 재료 아님, 용기에 이미 재료 있음
2. **접시 구성** — `evaluateStory53PlateAdd`
   - 엔진은 날쌀이나 손질된 단백질을 그대로 접시에 올리는 것과 중복(토르티야 2장, 팬 요리 2개)을 받아들입니다.
   - 규칙: 추가한 뒤 접시의 최상위 구성이 부리토 하나의 부분집합이어야 합니다. 직접 재료 투입, 4A, 4B 담기에 모두 적용합니다.
3. **완성 배치를 다른 냄비·팬에 붓기 (4C)**
   - 5-3 레시피에는 조리 단계가 겹치지 않으므로 같은 투입 규칙으로 거부합니다.

## 완료 파일
- `src/visual/levels/Story53KitchenRules.ts` (신규)
- `src/visual/kitchen/Kitchen34PlayController.ts` (5-3 분기: 4A/4B/4C/5)
- `ops/dispatch/2026-11-19-fubuki-integration/claude-story53-kitchen-rules-result.md` (이 문서)

## 미확인 (DEV)
- 원작의 냄비·팬 용량. 레시피 구조상 1개로 가정했습니다.
- 정확한 손질·조리·과조리 틱은 공용 DEV 값입니다.

## 후부키 확인 항목
1. 날소고기→팬 거부("도마에서 먼저 손질"), 쌀→팬 거부("냄비"), 토르티야→냄비 거부, 팬에 두 번째 단백질 거부
2. 날쌀·손질된 단백질을 접시에 직접 올리면 거부("익힌 뒤"). 토르티야 + 밥 + 팬 요리는 어떤 순서로 담아도 허용, 같은 구성 중복은 거부
3. 완성된 부리토 배식 성공 → 반환 → 세척 흐름. 주문에 없는 부리토는 엔진이 거부
4. 다른 맵(4-6 부리토 등)의 냄비·팬·접시 동작에 변화가 없는지
