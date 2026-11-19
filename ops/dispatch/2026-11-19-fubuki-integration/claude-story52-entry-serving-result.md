# Story 5-2 열기구 버거 주방 진입·서빙 연결 — 구현 완료 / 검증 대기

- 작업 트리: `C:/Users/eric5/orca/workspaces/오버쿡/fubuki-story-integration-1119`
- 기준: HEAD `38e1b3c`(5-1 연결 커밋). 이번 변경은 미커밋입니다.
- 타입 검사, 빌드, 브라우저 QA는 하지 않았습니다.
- 5-2 전용 패치: `C:\Users\eric5\AppData\Local\Temp\overcook-story52-shared-patch\story52-shared-files-38e1b3c.patch` (357줄)
  - 4-6 부리토 변경은 빼고 5-2 블록만 담았습니다.
  - `38e1b3c` 사본에서 `git apply --check` 통과. 패키징 확인일 뿐 코드 검증은 아닙니다.

## 변경 (공용 4파일, 5-2 블록만 추가)
- **`Kitchen34PlayController.ts`**
  - 공용 코스 표에 `'story52'`를 추가했습니다 (작업대·충돌·보행·스폰·경계·2칸 해치/싱크 반경은 코스 파일 값을 그대로 사용).
  - 프리셋 `[STORY52_COURSE_ID]`를 추가했습니다.
  - 동쪽 거치대 소화기를 활성화하고, 씬 포트 `setStory52CourseActive`를 연결했습니다.
  - **주문 순서**
    - 공용 도착 상태는 앞에서부터 2개를 시드합니다.
    - 레시피 순서를 `[cheese, lettuce_tomato, basic, cheese_lettuce]`로 두었습니다. 그래서 03:58의 두 주문 → 다음 basic(03:43) 관찰과 맞습니다.
    - 도착 간격은 공용 DEV 값입니다.
- **`Kitchen34InteractiveScene.ts`**
  - 5-2 코스 그룹에 공용 장비 모델을 붙였습니다. 서쪽 배식 해치와 중앙 싱크는 2칸 크기에 맞췄습니다.
  - 소화기 표시를 추가하고, 독점 레이아웃·소화기 코스 목록에 넣었습니다.
  - 기본 바닥은 유지합니다 (바구니·풍선·화염 환경 모델 없음 → 후부키 항목).
- **`KitchenCampaignRound.ts`**: 5-2 라운드 240초 (관찰: 04:00 → 00:00, GO!부터 즉시 진행)
- **`CampaignLevelCatalog.ts`**
  - 5-2 제목을 등록했습니다.
  - 메뉴는 `STORY52_COURSE_READINESS.fireHazardRuntime`이 `'data_only_not_wired'`가 아닐 때만 `candidate`로 열고 실행 경로를 붙입니다.
  - 지금은 `planned` 상태이고 실행 경로는 `null`입니다. 이 코스의 핵심인 화염 장치가 아직 연결되지 않아서입니다.
  - 그동안은 직접 URL `?mode=kitchen34&course=course_story_5_2_kitchen`으로만 들어갈 수 있습니다.

## 서빙 연결
- 배식(서쪽 해치), 더러운 접시 반환(동쪽), 싱크 세척은 공용 엔진의 `serving_station` / `return_station` / `sink` 경로를 그대로 사용합니다.
- 세척 2틱·반환 4틱(공용 정책 값)은 코스 DEV 값과 같습니다.
- 소고기 팬 조리는 기본 버거 레시피가 요구하는 그대로입니다. 엔진 변경은 없습니다.
- 코스 파일의 `servingRuntime: 'data_only_not_wired'` 표기는 코스 소유자가 갱신해야 합니다. 이 파일은 수정하지 않았습니다.

## 화염·조리 워커에게 넘기는 것
- 화염 런타임을 연결할 때 `CampaignLevelCatalog`의 메뉴 공개 조건에 쓰이는 `STORY52_COURSE_READINESS.fireHazardRuntime` 값을 바꿔 주세요.
- 화염 표시는 5-2 씬 그룹(`Kitchen34Story52BalloonBurgerCourse`)에 붙이면 됩니다.

## 후부키 확인 항목
1. URL로 5-2에 진입 → 240초 라운드, 스폰 위치(서남/동북), 첫 주문이 치즈·양상추토마토인지
2. 소고기 팬 조리 → 접시 조립 → 서쪽 해치로 배식 → 동쪽 반환 → 중앙 싱크 세척 흐름
3. 중앙 버너 구덩이와 2칸 해치/싱크 주변의 충돌, 상호작용 대상 선택
4. 화염 런타임 연결 전에는 메뉴에서 5-2가 열리지 않는지
