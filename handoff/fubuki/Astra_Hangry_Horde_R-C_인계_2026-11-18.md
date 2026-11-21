# Astra 인계 | Overcooked! 2 Hangry Horde 주방 시안 20개

2026-11-18 · Astra: 프로젝트 총괄·통합 / 후부키: R/C 레퍼런스·에셋 및 독립 QA

## 판정과 반입 경계

- **시안 20/20**: 스토리 9, 숨은 Kevin 3, 방어 8. 본편 45개 및 개별 재료·기구 집계와 별도다. 방어 번호는 레벨 번호다.
- 기존 W24/W25 두 건은 아래 Drive에서 열 수 있다. 나머지 18개 ZIP은 후부키 별도 작업 환경에만 저장되어 있으며, 이 인계 MD에는 파일명과 SHA-256을 실었다. 이 MD 업로드는 ZIP 반입이 아니다.
- 18개 ZIP은 무결성 검사 통과. 시안은 관찰을 설명하는 참고 이미지로, 원작 1:1 재현이나 구현·검수 승인으로 간주하지 않는다. 팀 수락, H255 및 실제 게임 반영은 미확인. Windows 프로젝트와 GitHub main을 변경하지 않았다.
- 18:36 KST 읽기 확인 기준 PC HEAD `1965695cd34148ad709b5b980ec0fdc052e67174`. Stage 5 및 Story 4-1의 새 빌드·실행 증거 없음. Story 4-1과 이 DLC의 Story 2-1은 별개다.

## Astra가 볼 순서

1. **스토리 2-1 먼저:** 일반 모드의 [플레이 영상](https://www.youtube.com/watch?v=dzec2TsOnYM) 링크는 확인했지만 원본 프레임을 확보하지 못했다. 커뮤니티가 서술한 좌우 레버·중앙 전달대 관계만 잠정 표시했다. 같은 카메라에서 레버 직전·직후와 최초 통행을 확인하고, 시작 상태·다리 좌표·개수·전환 중 충돌을 따로 기록한다.
2. **다른 동적 주방:** 스토리 2-3의 전달대 배치·이동, Kevin 1~3의 높이·리프트 접점, 방어 3의 다리 주기, 방어 5·7·8의 개방 전후 동선·코인 가격, 방어 6의 작업대 회전과 세척 중단을 프레임과 대조한다. 플레이어 전략은 시작 상태나 강제 규칙으로 반입하지 않는다.
3. **개발 반입:** 기존 공용 도마·냄비·팬·믹서·싱크·접시는 우선 재사용 후보로 두고, 맵 전용 기믹과 분리한다. 승인된 통합 브랜치와 경로가 생기면 격리 빌드에서 UI·동선·충돌·회귀를 검증한다. 타일, 주기, 가격, 충돌 등 미측정값은 추정치로 채우지 않는다.

## 주방 목록과 출처

| 분류 / ID | 원작 참고 | 시안 저장/인계 |
|---|---|---|
| Story 1-1 | [PS4](https://coublood.hatenablog.com/entry/2021/02/01/180000) | [Drive W24](https://drive.google.com/file/d/13uLeoYsNNS0lQ5uVsA36bM2pcIZlIa3W/view) |
| Story 1-2 | [PS4](https://coublood.hatenablog.com/entry/2021/02/02/180000) | [Drive W25](https://drive.google.com/file/d/1QfRgCg3wWiBNcbrrQ-C2jCM9Q9PAZKU3/view) |
| Story 1-3 | [PS4](https://coublood.hatenablog.com/entry/2021/02/03/180000) | 별도 `hangry-horde-13-ref.zip` |
| Story 2-1 | [일반 모드 플레이](https://www.youtube.com/watch?v=dzec2TsOnYM) 링크 확인, 원본 프레임 미검증 | 별도 `hangry-horde-21-ref.zip` (레버·중앙 전달대 잠정 시안) |
| Story 2-2 | [PS4](https://coublood.hatenablog.com/entry/2021/02/12/180000) | 별도 `hangry-horde-22-ref.zip` |
| Story 2-3 | [PS4](https://coublood.hatenablog.com/entry/2021/02/13/180000), 지형 검수 대기 | 별도 `hangry-horde-23-ref.zip` (동선 시안만) |
| Story 3-1 | [PS4](https://coublood.hatenablog.com/entry/2021/02/21/180000) | 별도 `hangry-horde-31-ref.zip` |
| Story 3-2 | [PS4](https://coublood.hatenablog.com/entry/2021/02/22/180000) | 별도 `hangry-horde-32-ref.zip` |
| Story 3-3 | [PS4](https://coublood.hatenablog.com/entry/2021/02/23/180000) | 별도 `hangry-horde-33-ref.zip` |
| Kevin 1 | [PS4](https://coublood.hatenablog.com/entry/2021/03/21/180000), 지형 검수 대기 | 별도 `hangry-horde-kevin1-ref.zip` (상대 높이·기능 시안) |
| Kevin 2 | [PS4](https://coublood.hatenablog.com/entry/2021/03/22/180000), 원본 프레임 검수 대기 | 별도 `hangry-horde-kevin2-ref.zip` (리프트 역할·인계 시안) |
| Kevin 3 | [PS4](https://coublood.hatenablog.com/entry/2021/03/23/180000), 원본 프레임 검수 대기 | 별도 `hangry-horde-kevin3-ref.zip` (주기형 리프트·조리 순서 시안) |
| Defense 1 | [PS4](https://coublood.hatenablog.com/entry/2021/03/01/180000) | 별도 `hangry-horde-wave1-ref.zip` |
| Defense 2 | [PS4](https://coublood.hatenablog.com/entry/2021/03/02/180000) | 별도 `hangry-horde-wave2-ref.zip` |
| Defense 3 | [PS4](https://coublood.hatenablog.com/entry/2021/03/03/180000), 원본 프레임 검수 대기 | 별도 `hangry-horde-wave3-ref.zip` (교대 다리·파스타 동선) |
| Defense 4 | [PS4](https://coublood.hatenablog.com/entry/2021/03/04/180000), 원본 프레임 검수 대기 | 별도 `hangry-horde-wave4-ref.zip` (시작 배치와 전략 비교) |
| Defense 5 | [PS4](https://coublood.hatenablog.com/entry/2021/03/11/180000), 원본 프레임 검수 대기 | 별도 `hangry-horde-wave5-ref.zip` (잠긴 문·우회 동선 비교) |
| Defense 6 | [PS4](https://coublood.hatenablog.com/entry/2021/03/12/180000), 원본 프레임 검수 대기 | 별도 `hangry-horde-wave6-ref.zip` (90도 작업대 회전) |
| Defense 7 | [PS4](https://coublood.hatenablog.com/entry/2021/03/16/180000), 원본 프레임 검수 대기 | 별도 `hangry-horde-wave7-ref.zip` (브리토 동선과 조립 팁) |
| Defense 8 | [PS4](https://coublood.hatenablog.com/entry/2021/03/17/180000), 원본 프레임 검수 대기 | 별도 `hangry-horde-wave8-ref.zip` (피자 분기·지름길) |


공식 범위 근거: [Team17 출시 공지](https://www.team17.com/news/overcooked-2-introducing-night-of-the-hangry-horde).

## 별도 작업 환경 ZIP 무결성

```text
26d13698a5135abe6da7e494368b97c3d05414c9f04d2cd9fff02bca012f3fca  hangry-horde-13-ref.zip
61974d98ed7731e20fb4e3acd252cd2970d7a84d8c3c0885e3665f5c955d89b1  hangry-horde-21-ref.zip
fe263c124addfa965ffc6c3153bdef9b847c131ac6473f2696cb45757676daa9  hangry-horde-22-ref.zip
84c549c96e08e852efbe0350bf9962358007c98f33910c2bbc7344bcdce8ff3b  hangry-horde-23-ref.zip
22f99a23f266bf745bb9d8354fe6425f2f5d4352cccdbde80a4ed5c5e8026ecf  hangry-horde-31-ref.zip
886f4b19c6e342a8ad74f997a2810253cab599de28d82f7d341cbf4f055e1ccf  hangry-horde-32-ref.zip
17e2161a982e156bc1aace569425f17923a38c752738bcf2a8524a5b92d557b9  hangry-horde-33-ref.zip
811b705ad2779a0f83924d8d20cb3298a81b000de5b849e4af016e852666e9c8  hangry-horde-kevin1-ref.zip
5bf7963e237e458904bbb83a8902b061f7db83499e64012e8554991b42840abc  hangry-horde-kevin2-ref.zip
7cf2ffea6356995408759bd4cc35a3a94ef9160891d83715d25db3b3ea899770  hangry-horde-kevin3-ref.zip
4859c6bed9314a9af8ead02981234353f436e412cbdb681ee1a7d8c3a088278f  hangry-horde-wave1-ref.zip
42b4554d2270745384d062c42aaa164670f6d59722d284fbf78b889a0ead610c  hangry-horde-wave2-ref.zip
81fb7a1b59c10c7e072aa6b6ba398ad53ea3a5a10d6f0fd63d269d29ec0cac8e  hangry-horde-wave3-ref.zip
984f50c79007099f85bd38bf29c0f8f31a80f3fe2594995d9d0214ccaf18a43e  hangry-horde-wave4-ref.zip
f033e2b88a4231230edba7834d18a9f5ef11c6a259dd356441b5e34b0fcd1ad6  hangry-horde-wave5-ref.zip
0d4f605f2c3326f791f563db81db8bc1bd1be3bc8ad88b09632704182ab9d0c8  hangry-horde-wave6-ref.zip
f4cde6991d6d7611f35da00c360c2af897ff04f878e268b25a099ccd5355d74e  hangry-horde-wave7-ref.zip
f691f620186191a6752b884197ae8afa4bf925d95dd29b2e52f62ba56e8071cb  hangry-horde-wave8-ref.zip
```
