# 구현: Story 2-4 광산 부리토 코스 데이터와 바닥/충돌 함수

2-3은5ba53ed로main에반영했고중앙controller/scene은Claude소유다. 이번에는 독립 데이터 모듈을 실제 작성한다. 소유: 새 src/visual/levels/Story24KitchenCourse.ts와 필요 새 Story24FloorGeometry.ts, 결과서 ops/dispatch/2026-11-18-stage25/gemini-story24-course-data-result.md(7줄). **Kitchen34PlayController.ts/InteractiveScene.ts/앱/engine/visual/asset/캠페인/Story24KitchenLayout.ts 수정금지.** 중앙 연결은 Opus가 후속담당. git commit/push Astra.

story24-reference-notes.md와 최종capture_manifest 및12초/90초PNG, shared Layout, 기존 Story23KitchenCourse/Story13KitchenCourse의 배치 데이터 타입만 필요한 만큼 읽고 바로 코드를 작성한다. 기존 controller 전반/에셋라이브러리/검증 스크립트 조사로 범위를 넓히지 않는다. 코스ID course_story_2_4_mine_burrito, recipes base.burrito.beef/mushroom.

공유 DEV 좌우바닥 center x±2.8,z0,각3.5x6.3. 아래다리 center(0,2.8),2.1x.7. world 좌표를 가진 **STORY24_STATIONS**(readonly Kitchen34StationPlacement[])를 export한다. 전용 zone 필드를 중앙 타입에 새로추가하지 않고 모든 placement/workPoint를 world 좌표로 만든다. 장비 .7, 싱크/배식은 적절한2타일폭1.4와rotation. 모델충돌은 현재정의된기존station필드/StaticBoxXZ만 사용한다.

실제 상대배치의 DEV 제안:
- 좌측 북쪽 z-2.8 가로줄 x=-4.2,-3.5,-2.8,-2.1,-1.4. 가운데두칸냄비(pot_1/2), 나머지corner/counter.
- 좌측 외벽 x-4.2: z-2.1 버섯, -1.4 또르띠야, -.7 빈칸, 0 접시1, .7 plate_return, 1.75 세로2칸 배식, 2.8 끝빈칸. 배식/return 작업영역을겹치지않게한다.
- 좌측 안쪽 x-1.4: z-2.1 접시2, -1.4 빈칸, -.7 접시3.
- 우측 외벽 x4.2: z-2.8 소화기stand, -1.75 두칸싱크/건조대, -.7 빈칸,0 팬1,.7 팬2,1.4 고기,2.1 쌀,2.8 휴지통.
- 우측 안쪽 x1.4: z.7 도마1,1.4 도마2,2.1 접시4. 원본14초/90초전체비율과공유floor내부동선을보존하도록세부target/작업높이/rotation을기존타입에맞춘다.

**STORY24_COLLISION_BOXES**(station 기반 StaticBoxXZ[]), **isStory24PositionWalkable(x,z,radius?)**, **getStory24SpawnForIndex(index)**를 export. walkability는 두ledge+아래bridge의 union, 낭떠러지/상단배경레일은제외. 각rect를개별shrink해bridge접합부에가짜gap을만들지말고 actor footprint가union안에있는지판정한다. 기본2명스폰은영상READY둘다왼쪽: 제안(-2.8,-.35),(-2.8,1.05). 3/4명은DEV로오른쪽(2.8,-.35)/(2.8,1.05), station/서로겹치지않음. 정확원작3/4스폰이라고주장하지않는다.

코스metadata(제목/recipe IDs/plateReturnId/standId/standworldpose, requiresWashOnReturn:true, returnDelayTicks기존DEV)를읽기쉬운export로제공. 소화기stand는sharedID, world(4.2,-2.8). 중앙실행이나renderer를초기화하지않는순수데이터/함수모듈. extra 기능(포털/다리붕괴/새fall physics/움직임)은관찰근거없어추가하지않는다. 실제중앙연결은후속작업이라는점을보고에명시하되 이모듈구현완료즉시보고.

일반코드검증/타입체크/테스트/린트/빌드/브라우저QA금지. 보호/수락/오디오변경금지. 구현완료/검증대기 및 worker_done.
