# 구현 인계: 앱에서 회전섬 셰프 이동·충돌 연결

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
