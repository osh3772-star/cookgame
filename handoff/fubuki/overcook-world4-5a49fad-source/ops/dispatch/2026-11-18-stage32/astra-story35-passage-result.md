# Story 3-5 centre passage

- 구현 완료 / 검증 대기. 테스트·타입 검사·빌드·브라우저 QA 미실행.
- `Story35KitchenCourse.ts`: 조리 뗏목 북쪽과 튀김 뗏목 남쪽 중앙 통로를 확보. 양측 재료 상자·도마 배치를 조정하고 옆면 중간 통로도 확보했다.
- `Story35KitchenLayout.ts`: 최종 원본 자료와 실제 접시 이동 근거를 메타데이터에 기록.
- 근거: Voxel Voice 원본 https://www.youtube.com/watch?v=1zjTtHgDhoA, 프레임03(9.993316초), 04(32.999633초), 05(33.683650초), `mechanism-clarification.md`.
- 중앙 통로의 존재·운반 상태로 통과하는 동작은 관찰됨. 3칸/2.1 단위 통로 폭 및 좌표는 DEV 조정값으로 원작 실측이 아니다.
- 후부키: 두 뗏목 결합 중 빈손/접시를 든 이동, 양방향 이동, 분리 직전 통로 위 요리사와 상자 충돌을 확인 요청.
