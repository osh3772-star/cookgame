# Story 3-6 scene binding

- 구현 완료 / 검증 대기. Astra가 `Kitchen34InteractiveScene.ts`만 수정했으며 검사·테스트·빌드·브라우저 QA는 실행하지 않았다.
- `setStory36CourseActive`, `setStory36Poses(Story36RaftMotionSnapshot)`, `setStory36AtmosphereTime`를 제공한다.
- 세 개의 stable raft root 아래에 공유 Course의 로컬 작업대·상자·장비를 장착한다. 배식대는 공유 2칸 폭으로 맞춘다.
- 동일 snapshot에서 뗏목 이동과 mine/waterfall/river 환경 전환을 반영하며, 재구축 시 최근 pose·환경·대기 애니메이션 시간을 보존한다.
- 공유 red-prop marker의 northKitchen 위치에 소화기를 장착했다. 원본에서 붉은 물체의 정체는 확정되지 않아 소화기 해석은 DEV 정책이다.
- 전용 코스 활성화 시 기본 바닥/장비를 숨기며, 종료 시 씬 소유 holder와 비주얼 소유 리소스를 분리해 정리한다.
- controller/campaign/app 연결은 Gemini 담당이다. 실제 조리·배식·이동·낙하·폭포·코스 전환 검수는 후부키에게 넘긴다.
