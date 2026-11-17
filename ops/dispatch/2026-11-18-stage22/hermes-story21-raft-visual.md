# 구현: Story 2-1 뗏목 visual과 Blender GLB 반입

강 배경 완료 보고 수신. 다음 소유: 새 `src/visual/levels/Story21RiverVisual.ts`, 새 `Story21RiverAsset.ts`, 필요한 기존 `RiverEnvironmentVisual.ts` 연결 보완, 결과서 `ops/dispatch/2026-11-18-stage22/hermes-story21-raft-visual-result.md`(7줄 이하). Course/controller/scene/앱/공유 Story21KitchenLayout.ts/Blender source 수정 금지. commit/push Astra.

공유 Story21KitchenLayout.ts와 story21-reference-notes.md가 준비됐다. Gemini는 게임 연결 중이다. 두 뗏목을 제공하고 상단은 전체 X/Z 변위, 하단은 고정 중심에 둔다. 장비/작업대/접시/셰프는 별도 scene 소유이므로 중복 생성하지 않는다.

계약:
`new Story21RiverVisual(initialPrepPose:{x:number;z:number}, options?:{glbUrl?:string|null})`
public `root`, `prepRaftGroup`, `cookRaftGroup`, `setPrepPose(pose:{x:number;z:number}):void`, `setFlowDistance(distance:number):void`, `getGlbLoadStatus()`, `getGlbLoadError()`, `dispose()`.
status는 'loading'|'loaded'|'failed'|'disposed', error string|null. prepRaftGroup.position=(pose.x,0,pose.z), cook=(0,0,1.75). setPrepPose 유한 값만 받고 현재 전달된 절대 포즈를 적용한다. setFlowDistance는 RiverEnvironmentVisual에 위임한다. 자체 시간 진행은 없다.

즉시 사용 가능한 나무색 fallback shell을 각 그룹의 별도 child에 만든다. prep5.6×2.1, cook6.3×2.8, 바닥Y0. 작은 통나무/줄 묶음/낮은 포스트로 기본 형태를 제공하되 새로운 collision/장비/게임 데이터를 만들지 않는다. 환경은 방금 만든 RiverEnvironmentVisual을 root에 추가한다.

Astra Blender 파일 `/assets/astra/story21-river-rafts-v1.glb`가 곧 도착한다. 공개 roots는 **S21_PrepRaft, S21_CookRaft**이다. 지면Y0, 각각 중앙원점. Blender 프리뷰에서는 각 root에 display translation이 있으므로 **그 root 위치만 0으로 바꾸고 authored rotation/scale/children은 보존**한다. glTF Y-up 변환은 loader가 완료하므로 추가 90도 회전 금지. 카메라/조명/PREVIEW_Water는 사용하지 않는다.

Story15GondolaAsset의 loader/resource 처리 패턴을 재사용하여 두 root를 모두 확보했을 때만 fallback shell을 교체한다. 실패/필수 root 누락은 fallback 유지, 모든 중간 자원 정리. 늦게 로드했을 때 이미 폐기된 visual에 붙이지 않는다. 교체할 때 그룹 자체나 그 안의 Gemini 장비/anchor를 지우지 않는다. 공유 geometry/material/texture 중복 해제 방지, dispose idempotent. 모델 다운로드나 사용자 인증을 기다리지 말고 계약과 fallback까지 구현한다.

코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 및 worker_done.
