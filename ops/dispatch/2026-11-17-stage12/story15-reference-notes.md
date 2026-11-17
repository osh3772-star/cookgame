# 다음 본편 맵: 1-5 원작 자료 확보

- 확보 위치: `work/references/r40-v4/extracted/`. 후부키 Google Drive ZIP `1yjGYKwa7zrBFsUN15e3tz7ArrmdRp8Ix`에서 원본 프레임 11장과 SOURCE.md를 내려받았다. 이미지 픽셀은 내부 참고용이며 게임 에셋으로 공개하지 않는다.
- 직접 본 프레임: `evidence/story-r40-v4-dish/loyfiqm6-f6525.png` (108.750s), `loyfiqm6-f7650.png` (127.500s).
- 보이는 구성: 큰 왼쪽 조리 곤돌라와 작은 오른쪽 배식 곤돌라, 토마토 파스타 주문, 큰 쪽의 재료/손질/가열 작업대, 작은 쪽의 싱크/배식/접시 공간. 두 시점의 큰 주방 긴 작업대와 두 화구 작업대 위치가 서로 다르다. 원작 전체 이동 경로/주기와 접안 규칙을 두 장만으로 확정하지 않는다.
- 원작 영상: https://www.gamespot.com/videos/overcooked-2-4-player-co-op-gameplay/2300-6445422/ , native https://cdn.jwplayer.com/videos/loyfiqm6-xYLOcIg0.mp4 . 플랫폼/빌드는 source에 미공개.
- Aside 원본 관찰 세션 `r8Az9vJ3FSMH5P6D`가 90~135초 구간의 작업대 이동/접근 가능 상태를 조사 중이다. 45초 CLI 관찰 만료 후에도 session inspect에서 running과 source 단계 완료/motion 단계 진행을 확인했다. 실패나 중단으로 보지 않고 같은 세션을 이어받는다.
- 세션 상태 읽을 때 `aside session inspect <id> --json` 전체를 출력하지 말고 session.id/status/toolState.todo와 answer만 추출한다(전체 JSON에 무관한 브라우저 설정/메모리가 포함된다).
- 이 메모는 맵 구현 완료가 아니다. 현재 회전섬/Kevin/게임패드 구현을 이 레퍼런스 조사에 묶지 않는다.
