# Overcooked! 2: Kevin’s Christmas Cracker (2018) 1-4 벤치 손님 보강

기존 저해상도 원작 컷에서 착석 손님을 식별하지 못했던 `christmas-1-4`를, 별도의 실제 PS4 플레이 화면(1200×675, 04:28, 0점)에서 다시 확인했다. 상단 오른쪽 시장 바깥 식탁의 **가까운 목재 벤치 한 줄**에 착석 인물 2명이 보인다. (1095, 61) 부근은 어두운 머리, 회색 옷과 노란 목 부분, (1133, 95) 부근은 주황색 둥근 머리, 올리브 계열 옷과 푸른 목 부분이다. 픽셀은 벤치 접점 부근의 대략값이다. 식탁 반대편은 일부만 보여 2명 외에 추가 배치하지 않았다. 2019 Winter Wonderland 및 다른 맵은 범위 밖이다.

- [Cou의 PS4 플레이 기록](https://coublood.hatenablog.com/entry/2020/09/24/180000)
- [원본 스크린샷](https://cdn-ak.f.st-hatena.com/images/fotolife/c/coublood/20200914/20200914234522.png), ZIP `evidence/`에 원본 바이트와 4배 비교 크롭 포함.

편집용 Blender에 원작 화면을 패킹하고 기존 `seated_caramel` 16본 프리팹을 두 번 재사용했다. 의상과 머리는 관찰한 범위의 재현용 근사이며, 원작 캐릭터 추출물이 아니다. 원작 좌표가 아니라 스크린샷 투영 위치를 써서 벤치·탁자 상대 관계만 표시했다. 벤치·탁자·바닥은 비교용이고 GLB에는 포함하지 않았다. 1~49프레임 머리 회전은 리깅 QA 테스트다. 실제 원작 애니메이션이나 웹 게임 장착은 검증하지 않았다.

## 파일과 검증
- `.blend`: 두 캐릭터, 각각 16본 리그, 편집용 참고 화면 및 검수용 소품. Blender 4.3.2에서 재열기, 원본 패킹 바이트 일치, 두 리그 스킨과 머리 회전 0°→±5°→∓5°→0° 확인.
- `christmas-1-4_two_seated_diners.glb`: 두 캐릭터를 Blender에 다시 가져와 16본×2, 스킨 메쉬 20+19개, 테스트 애니메이션 2개 확인. QA 소품 제외.
- `christmas-1-4_seat_markers.glb`: 스크린샷 투영 자리 Empty 2개, 메쉬 없음, ID·좌표 재가져오기 일치.
- `seated_caramel_base.glb`: 기존 재사용 원본, 무수정.
- `fixture_preview.png` / `side_by_side.jpg` / `validation.json` / `SHA256SUMS`: 렌더, 비교, 검수 근거 및 체크섬.
