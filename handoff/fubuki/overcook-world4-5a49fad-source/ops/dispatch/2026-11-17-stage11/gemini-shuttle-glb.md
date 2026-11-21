# 구현: Kevin 셔틀에 Astra Blender 후보 반입

기존 Gemini. Kevin 코스 컨트롤러 작업 후 실제 모델 연결을 진행한다. 독점 수정 `src/visual/levels/ShuttlePlatformVisual.ts`, `ShuttleKitchenCourse.ts`, `src/visual/kitchen/Kitchen34InteractiveScene.ts`, 필요하면 새 levels 로더 도우미, 새 `public/assets/astra/kevin-platform-v1.glb`, 결과서 `ops/dispatch/2026-11-17-stage11/gemini-shuttle-glb-result.md`(8줄 이하). **앱/메뉴는 Copilot 소유**. controller·simulation은 이번에는 수정하지 않는다. 잠금·기존 에셋·원본 보호.

원본 후보 `build/submissions/astra-kevin-platform/v1/kevin-platform.glb`와 README/preview를 사용한다. 편집 원본/스크립트는 Astra 소유이므로 변경 금지. 이 후보는 후부키 W23 구성 기반, 원작 실측이나 수락 모델은 아니다. asset commit 16e36bf. 지금 구현한 임시 발판을 이 후보로 교체하되 GLB 로딩 실패는 기존 fallback으로 남는다.

- 해당 GLB를 명시한 public 경로로 복사해 `/assets/astra/kevin-platform-v1.glb`로 비동기 로드한다. 기존 프로젝트 GLTFLoader 사용 패턴을 따른다. 게임으로 가져오는 노드는 `HERO_KevinPlatform`뿐. 파일의 카메라/조명은 추가하지 않는다. 모델 부모는 움직이는 shuttleGroup이며 앵커/동적 음식·용기 렌더는 유지한다.
- 후보에 싱크·벨트2·도마2·받침/발판이 이미 있으므로 로드 성공 뒤 겹치는 fallback geometry 및 기존 이동 장비 모델만 숨긴다. 고정 주방 장비/발판/물/레버는 유지한다. 로딩 전 실패 시 fallback 즉시 사용, dispose 중 늦게 도착한 모델은 부착하지 않고 자원 해제. 기존 외부 라이브러리 공유 재료를 오인 dispose하지 않는다.
- glTF 변환이 이미 되어 있다. 임의의 추가 90도 보정을 하지 않는다. 후보 제작 좌표는 Blender X=가로/Y=깊이/Z=높이였고 export가 Three Y-up으로 변환했다. 표면/작업점과 벨트 progress 경로는 실제 모델 배치에 맞추어 개발 레이아웃 상수를 갱신한다. 원작 규격으로 표기하지 않는다.
- 제작 기준(Blender): 싱크 중심 x=-1.45,y=0, rim 높이 z=.90. 도마 중심 x=1.43,y=±.52, 윗면 z=.79. 벨트 중심 x=±.37,y=0, 전체 길이1.86, 윗면 z≈.83. 왼쪽 벨트 화살표+Y, 오른쪽-Y. 이송 경로는 롤러를 제외한 사용 가능한 벨트 상면에 맞춰 길이/endpoint/작업 높이/방향을 일관되게 조정한다.
- 모델의 물리 콜라이더를 94개 부품 각각에서 만들지 말고 기존 의미별 장비 collider를 사용한다. 작업점·표시 높이·실제 접촉 검수는 후부키에게 넘긴다. 코스 전환/재시작에서 중복 모델 누적 없이 dispose한다. 새 frame loop/timer/audio/패키지 없음.

이는 반입 구현 작업이며 원작 재현/접촉 검증 작업이 아니다. 코드 검사·타입체크·빌드·테스트·브라우저/렌더 QA 금지. worker_done으로 구현 완료 / 검증 대기 및 알려진 한계 보고. commit/push Astra.
