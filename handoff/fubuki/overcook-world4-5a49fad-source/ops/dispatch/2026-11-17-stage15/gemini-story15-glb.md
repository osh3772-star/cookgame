# 구현: 1-5 Blender 곤돌라 외형 반입

기존 Gemini. 1-5 코스 9dacc9e main 반영 완료. Astra가 별도 Blender 외형을 제작 중이며 이 작업은 파일 도착을 기다리지 말고 고정 계약으로 로더/교체 경로를 구현한다. 독점 수정 `src/visual/levels/Story15GondolaVisual.ts`, 새 `Story15GondolaAsset.ts`, 필요 시 `src/visual/kitchen/Kitchen34InteractiveScene.ts`의 모델 상태 전달, 결과서 `ops/dispatch/2026-11-17-stage15/gemini-story15-glb-result.md`(7줄 이하). controller/앱/기존 GLB/후부키 파일은 수정 금지. 소스 asset 및 public 파일 복사는 Astra가 담당한다.

로딩 URL `/assets/astra/story15-gondola-v1.glb`. GLTFLoader 사용, 실패 시 기존 Three fallback 보존. 가져올 노드는 세 개: `S15_MainDeck`, `S15_ServingDeck`, `S15_PrepBench`. 각 node local origin(0,0,0), 배율1. 좌표는 glTF Y-up 변환 완료. 추가90도 보정 금지. geometry 안에 global x 배치가 이미 들어 있고 serving/prep의 기본 local z=0이다. 기존 mainDeckGroup/servingDeckGroup/prepBenchGroup에 각각 부착하여 기존 group.position.z가 이동을 지휘한다. 부모 transform까지 필요 시 로드된 scene의 world matrix를 먼저 반영하되 세 root는 identity 계약이다.

- Main: x[-3.9,1.05],z[-3.4,3.4]. Serving: x[1.15,3.85],local z[-1.58,1.58]. 바닥 상면 y0.
- Prep: x[-3.72,-1.56],local z[-.27,.27], carrier top y.72. 상단 장비는 기존 것 사용.
- 새 GLB는 바닥/바스켓 외벽/로프/깃발/준비대 하부만 포함. **도마·화구·싱크·상자·배식·음식·용기·앵커는 포함하지 않는다.** 카메라/조명은 게임에 부착하지 않는다.
- fallback deck/rail/track/carrier geometry만 별도 subgroup으로 모으고 세 root가 모두 정상 로드된 뒤 한 번에 교체. sky/clouds와 brazier(중앙 장식) 및 동적 station anchors/장비는 유지한다. 중복 바닥/난간 방지. 세 root 중 누락 시 전체 fallback 유지, 불완전 모델은 해제.
- 비동기 로딩 중 dispose 시 늦게 도착한 자원 폐기, 반복 코스 전환 시 모델 중복/잔류 금지. GLB 전용 geometry/material/texture만 해제하며 공유 asset library 자원은 건드리지 않는다. 실패 로그는 필요 최소, 타이머/자동 무한 재시도 없음.
- 공개 상태 getGlbLoadStatus(): 'loading'|'loaded'|'failed'|'disposed' 정도로 반환 가능. 모델 도착/실기 검증 없이 loaded 또는 수락 완료라고 보고하지 않는다.

기존 코드 스타일 유지, 새패키지/RAF/오디오 없음. 코드 검증/테스트/타입체크/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기와 worker_done. commit/push Astra.
