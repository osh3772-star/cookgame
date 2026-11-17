# 구현: 실제로 들고 사용하는 소화기

1-2 주방 완료 보고 수신. 그 맵에 배치된 소화기를 실제 조작 가능한 도구로 연결한다. 복잡한 엔진 작업은 Claude 한도 복귀 전 Gemini가 계속 담당한다.

소유: `src/visual/kitchen/Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, 필요한 새 `KitchenExtinguisherState.ts` 또는 관련 전용 모듈, `Story12KitchenCourse.ts`/`Story12KitchenVisual.ts` 중 소화기 연결 부분, 필요 시 기존 work hold/손 표현 연결 범위의 `Story16PlayableApp.ts`. simulation/Fx 라이브러리는 꼭 필요한 API 확장만(새 파일 우선). 결과서 `ops/dispatch/2026-11-17-stage19/gemini-carry-extinguisher-result.md` 8줄 이하. Copilot CampaignHud/ProgressStore, OMH Story11Visual/RestaurantEnvironmentAsset 수정 금지. 기존1-6/잠금/수락 파일 보호. commit/push Astra.

근거: 본편1-2 원본00:14 좌상단 소화기 배치, 기존 DLC GLB `fire_extinguisher`는 hand/carry grip과 nozzle 보유, KitchenApplianceFx ExtinguisherSpray, KitchenWorkClips extinguish 동작 존재. 현재 controller는 탄 냄비 앞 C로 도구 없이 즉시 소화하는 개발동작이며 1-2 prop은 decorative_only다. 이 맵을 실제 도구 흐름으로 만든다. 분사 거리/각도/지속시간은 영상 측정 전 `_DEV`로 명시한다.

- 1-2 초기 소화기 1개를 실제 고유 entity/owner 상태로 등록. Space 빈손으로 좌상 받침에서 집기, 들고 이동/대시/셰프 전환, 빈 작업대 또는 안전한 바닥에 내려놓기, 다시 집기를 구현한다. 두 셰프가 각자 도구/음식을 가진 상태를 구분하되 한 셰프 한 손 소유권이 겹치지 않게 한다. 같은 소화기 복제/이중 소유 금지. 음식이 든 손은 소화기 집기 거절, 소화기 손은 음식/접시 집기 거절. 도구는 재료 투척·조리·담기·쓰레기 처리 대상이 아니다.
- 들고 있는 셰프의 기존 작업 입력(C/패드X/터치chop 의미)에 소화 분사를 연결. 지속 입력을 기존 work session/프레임 dt와 연결해 일시정지·놓기·전환·입력해제·메뉴에서 중단한다. 무한 setTimeout/별도RAF 없음. 입력 반복/edge 정책은 기존 chop/wash 파이프라인에 맞춘다.
- 1-2에서는 소화기를 실제 들고 목표 화구를 향해야 소화 가능. 거리/방향 검사와 DEV 누적 분사시간 후 해당 불만 진압. 이미 탄 음식은 되살리지 않고 ruined 유지, 빈손 C 즉시소화는 이 맵에서 거절. 기존 테스트/개발 코스의 레거시 즉시소화는 이번 범위 밖이므로 보존한다. 이번에 신규 화재 확산/물리 엔진을 만들지는 않는다.
- scene에서 같은 GLB 인스턴스를 받침/바닥/셰프 carry socket 사이 이동. DLC 라이브러리 미로드 시 작은 procedural fallback을 사용하고 late-load 교체/공유자원해제 정책 유지. 기존 decorative prop과 중복 표시하지 않는다. 분사 FX는 실제 들고 있는 소화기의 nozzle 기준, 기존 StationFireLoop는 진압 상태와 연결. 위치/hand anchor 없을 때 잘못된 위치 분사보다 명시적거절/안전한fallback.
- retry/reset/course change/dispose 시 소유권/분사/진압누적 초기화, 소화기 원래 자리1개 복원. snapshot의 extinguisherPropStatus를 실제 지원 상태로 바꾸고 결과서에 정확한 API/연결 제한 보고. 움직이는 맵의 소화기 배치는 이번에 억지 확장하지 않는다.

실제 구현 완료까지 진행하되 측정되지 않은 수치를 원작 값이라고 하지 않는다. 코드 검증/테스트/타입체크/린트/빌드/브라우저 QA/리뷰 루프 금지. 후부키가 소유권·동작·접촉·타이밍 검수. 구현 완료 / 검증 대기 및 worker_done.
