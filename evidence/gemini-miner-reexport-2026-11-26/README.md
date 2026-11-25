# MinerVisitor.fbx 재익스포트 (2026-11-26, Gemini)

## 원인
- 원본 `public/assets/diners/miner-visitor-v01.glb`는 광산 장면에서 잘라낸 모델이라 감싸는 빈 노드에 장면 배치값이 남아 있었다: 루트 `west_lower_blue_miner` 요(yaw) −43.6°, `west_lower_blue_miner__Guest_Seated_4` 스케일 0.66.
- 그대로 FBX로 나가서 Unity에서 키 0.69m(착석 손님 표준 0.98m의 2/3), 엉덩이 높이 0.12~0.25m(바닥에 주저앉은 자세)로 대각선을 보고 있었다. 메시·스킨·머티리얼 자체는 정상이었다(URP Lit, 불투명, 렌더러 전부 활성).
- 그 결과 4-6에서는 스툴·식탁 천 아래로 묻혔고, 2-4에서는 동쪽 바위 뒤에 가려져 헬멧 끝만 보였다.

## 조치
- `Tools/export_w2_stage_assets.py`: `MinerVisitor.fbx`만 빈 노드 변환(위치·회전·스케일)을 단위값으로 초기화(`DINER_NORMALIZE_ROOT`)했다. QA 미리보기 액션은 제거했다. `-- <출력파일>` 인자를 주면 해당 파일만 익스포트한다.
- 실행: `blender --background --python unity/Overcooked2URP/Tools/export_w2_stage_assets.py -- MinerVisitor.fbx`
- 결과: 586,588B에서 584,652B로 바뀌었다. SHA-256 `5650E106…` → `E81E9047…`. `.meta`(GUID `e144b9f8…`)는 그대로 유지했다.
- Blender 실측: bbox(-0.265,-0.382,0.003)~(0.265,0.193,1.041)이다. 눈 위치 (−0.001,−0.192,0.747)는 SeatedCaramelVisitor와 완전히 같다(높이 차이는 헬멧뿐).
- 백업: `unity/Overcooked2URP/_backup_20261126_gemini_miner/`

## 검증 (본진, Unity 6000.3.29f1 배치)
- 임시 PlayMode 프로브 4/4 통과(프로브 파일은 실행 후 삭제). EditMode 전체 **154/154**.
- `after/story-4-6-*`: 4-6 착석 손님 3명을 광부로 바꿔 넣은 미리보기다. bounds가 캐러멜 손님과 거의 같고(1.065 vs 1.004m), 식탁 뒤 헬멧과 얼굴이 보인다. 이 미리보기에서 `Story46Environment.cs`는 수정하지 않았다.
- `after/story-2-6-main.png`: 광부가 선명하게 보인다.
- `before/`: 재익스포트 전 2-4 캡처.

## 남은 문제 (코드 배치 — Gemini 범위 밖이라 미수정)
- **2-4**: `KitchenCourseBuilder` `SpawnMineDinersAndAbyss(... dinerPos (5.45, 0.04, 0.60))`가 동쪽 담장·바위 뒤 바닥 높이라 모델이 커져도 대부분 가려진다(`after/story-2-4-*`). 벤치 손님(-5.78, 0.41)처럼 보이는 턱 위로 옮겨야 한다.
- **2-5**: dinerPos (2.8, 0.05, 3.65)가 북쪽 벽 뒤라 화면에 보이지 않는다(재익스포트 전부터 같은 위치).
- **크기**: 2-x 코드는 광부에 1.15배를 곱한다. 이제 표준 크기라 화면상 약 1.2m가 되어, MinerWoodBench 안의 광부(0.66 배치 스케일 유지)보다 크다. 맞추려면 2-x 호출부 스케일을 약 0.76으로 낮추는 것을 권장한다.
