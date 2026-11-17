# 구현 인계: 앱에서 회전섬 셰프 이동·충돌 연결

## 22:35 KST 추가 인계 — Copilot이 이어받음

OpenCode가 실제 Free usage exceeded로 멈췄고 해당 assignment는 stopped 처리, CLI interrupt 후 종료 화면이 확인되었다. 같은 task를 Copilot CLI에 재배정한다. 기존 앱 변경분은 그대로 보존돼 있고 patch도 `work/deferred/opencode-island-app-quota.patch`에 있다. 아래 구현 요구사항을 이어서 끝내되 기존 부분 변경을 원복하지 않는다. 완료 보고를 못 남긴 상태이므로 검증/테스트를 돌리지 말고 남은 연결을 구현하고 결과를 `ops/dispatch/2026-11-17-stage10/copilot-island-app-result.md` 8줄 이내에 작성한다. 아래의 OpenCode 세션/결과파일 문구보다 이 추가 지시를 우선한다. kitchen 파일은 계속 Gemini 소유. 이번 앱 작업은 회전섬 API만 연결하고, 아직 개발 중인 셔틀 공통 API까지 미리 끌어오지 않는다.

Claude가사용한도로멈춰현재OpenCode세션으로앱부분만이어받는다. 새오디오작업금지. 소유 `src/visual/story16/Story16PlayableApp.ts`와 `ops/dispatch/2026-11-17-stage9/opencode-island-app-result.md`10줄이내. kitchen컨트롤러/씬/simulation/패널은Gemini소유, 변경금지. 네가만든IslandRiderTransport도현재작업에서는바꾸지않는다.

`claude-rotating-island-playable.md`/결과서의원목표와현재앱을읽고남은앱연결을구현한다. Gemini가Kitchen34PlayController에제공할API:
```ts
isRotatingIslandCourseActive():boolean;
isCoursePositionWalkable(x:number,z:number):boolean;
consumeIslandRiderPoses():readonly {readonly actorId:string;readonly x:number;readonly z:number;readonly yaw:number}[];
```
기존getCourseObstacles()는회전섬에서그각도의전체작업대collider, setChefPose와tick은기존호출호환유지.

- applyKitchen34Movement에서회전섬일때기본둘레KITCHEN34_BOUNDS.obstacles를중복추가하지않고controller코스collider+비활성셰프충돌만적용한다. 타코스기존동작보존.
- 이동처리전pose보관, 회전섬의새xz가isCoursePositionWalkable false이면이동되돌림/속도0. 바다위로걸어나가지않게하고고정발판과섬은왕복가능. 코드에서맵치수재복사하지말고controller판정사용.
- 매프레임현재2chefPose를controller에전달하는기존stepKitchenChefs유지. controller.tick직후consumeIslandRiderPoses를적용해각slot.transform(x,z,yawRad), actorRoot위치/회전, chefRoster와controller.setChefPose를같이갱신한다. 활성셰프참조를깨지않고 고정발판셰프는목록에없으므로유지. 같은pose배열을두번적용하지않는다.
- 회전으로위치가바뀐뒤movement경계/작업대충돌을갱신하고HUD/상호작용이새위치를쓰게한다. 기존두셰프손·스모어·모드전환·pause/ENDED상태를보존. pause때controller.tick진행시키지않음.
- controller API가아직없으면지정API로코드를작성하고Gemini완료뒤통합한다. 검증을돌려도착여부를추측하지않는다. 프레임루프새로만들지않고기존루프만쓴다.

새참고값/원작타이밍/음악/리깅수정없음. 타입체크/빌드/테스트/린트/코드리뷰/브라우저QA금지. 완료파일/연결API/한계만10줄내보고worker_done. commit/push Astra. context%와계정사용한도혼동금지.
