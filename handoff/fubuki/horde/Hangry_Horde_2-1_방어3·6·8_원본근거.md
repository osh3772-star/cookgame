# Overcooked! 2 · Hangry Horde 원본 근거 보강
2026-11-18. 기존 20개 시안에 대한 보강 자료. 구현·게임 실측·원본 데이터 추출이 아니다.

| 맵 / 출처 | 확보한 실제 플레이 정지 화면에서 확인 | 아직 검증하지 않은 것 |
|---|---|---|
| 스토리 2-1: [2인 영상 A](https://www.youtube.com/watch?v=4ovEKgLqAIE) · [정지 화면 A](https://i.ytimg.com/vi/4ovEKgLqAIE/hqdefault.jpg), [2인 영상 B](https://www.youtube.com/watch?v=2Bo9y3zPQPM) · [정지 화면 B](https://i.ytimg.com/vi/2Bo9y3zPQPM/hqdefault.jpg) | 수로 양쪽 주방과 중앙 석재 전달대. 왼쪽 아래 팬, 오른쪽 위 냄비, 오른쪽 아래 싱크. 두 화면은 다른 플레이의 같은 배치. | 레버 전후 같은 영상 프레임, 양쪽 접근 규칙과 전환 시간, 대각 걸침이나 통행 충돌. |
| 방어 3: [PS4 영상](https://www.youtube.com/watch?v=RqTTM46R1vs) · [정지 화면](https://i.ytimg.com/vi/RqTTM46R1vs/hqdefault.jpg) | 3/4 웨이브, 코인 400, 초록색 수로로 좌우 주방 분리. 수로 아래쪽 다리는 이어져 있고 위쪽은 열려 있지 않은 한 상태. | 시작 위상, 반대 위상, 다리 전환 주기 및 충돌. |
| 방어 6: [PS4 영상](https://www.youtube.com/watch?v=xncjgvHjTkU) · [정지 화면](https://i.ytimg.com/vi/xncjgvHjTkU/hqdefault.jpg) | 3/5 웨이브, 코인 482, 중앙 정사각 조리대의 한 방향. 중앙 섬과 외곽 작업대 분리. | 실제 90도 회전 동작과 주기, 세척 정지 시점, 진행도 보존/재개. |
| 방어 8: [PS4 전반](https://www.youtube.com/watch?v=HYvK3R4UchY) · [정지 화면](https://i.ytimg.com/vi/HYvK3R4UchY/hqdefault.jpg), [PS4 후반](https://www.youtube.com/watch?v=iCkkOYPTdow) · [정지 화면](https://i.ytimg.com/vi/iCkkOYPTdow/hqdefault.jpg) | 4/6에 코인 373, 6/6에 코인 949. 둘 다 중앙 작업대와 외곽 돌출 통로를 보여준다. | 오른쪽 아래 문을 사는 순간, 정확한 가격, 첫 통과. 두 코인 수치의 차이는 구매 비용이 아니다. |

## 실제 플레이어 설명과 교차 확인
- 스토리 2-1: [Steam 솔로 플레이어 기록](https://vanigame.com/overcooked2-solo-4stars-dlc3-stage2/)은 중앙 테이블에 물건을 올려두고 레버로 다리를 바꿔 넘기는 순서를 설명한다. 좌측 손질·굽기, 우측 밥·설거지. 사진과 일치하는 배치는 참고하고, 레버 순서는 솔로 글 근거로만 둔다. [별도 2인 플레이](https://www.youtube.com/watch?v=S8YKYodD5yI)의 썸네일은 결과 화면뿐이다.
- 방어 3·6·8: [Steam 솔로 플레이어 기록](https://vanigame.com/overcooked2-solo-4stars-dlc3-horde/)에서 각각 총 4·5·6 웨이브를 명시하며 PS4 HUD 분모와 일치한다. 방어 3의 시간에 따른 다리 변경과 방어 6 중앙 조리대 회전도 해당 기록에 있다. [PS4 방어 6 글](https://coublood.hatenablog.com/entry/2021/03/12/180000)의 90도와 세척 중단, [PS4 방어 8 글](https://coublood.hatenablog.com/entry/2021/03/17/180000)의 우하단 문은 플레이어 설명이지 이번 영상 계측 값이 아니다.

## 다음 촬영 체크
1. 같은 영상에서 입력 또는 전환 직전 → 움직임 종료 → 셰프가 실제 통과하거나 물건을 회수하는 시점 기록. HUD 타이머와 영상 타임코드를 분리.
2. 방어 3 두 위상+전환 두 번, 방어 6 싱크 방향과 세척 진행도, 방어 8 우하단 개방 직전/직후 코인과 첫 통과를 각각 관찰.
3. 초기 상태, 매개변수 및 수치는 확보 전까지 미확인. 플레이어 정지 화면은 참고 링크일 뿐 재사용 에셋이 아니다. 원본 시안 ZIP과 게임 코드는 미변경.

## 추가 대조 · 같은 녹화의 서로 다른 정지 화면
동일한 YouTube 영상의 공개 소형 정지 화면을 비교했다. 썸네일 번호는 영상 타임코드가 아니다.

- **2-1:** 같은 2023년 2인 녹화의 [정지 화면 1](https://i.ytimg.com/vi/4ovEKgLqAIE/1.jpg)과 [정지 화면 2](https://i.ytimg.com/vi/4ovEKgLqAIE/2.jpg)에서 수로 위 목재 발판의 좌우 위치가 다르다. 석재 전달대는 양쪽에서 같은 화면 위치에 남는다. 구현 검수에서는 움직이는 목재 발판과 고정 전달대의 동작을 분리한다. 이미지가 작아 단독 통행 여부나 레버 입력 순간은 확정하지 않는다.
- **방어 3:** 같은 PS4 녹화의 [정지 화면 1](https://i.ytimg.com/vi/RqTTM46R1vs/1.jpg)은 위쪽 연결·아래쪽 틈, [정지 화면 2](https://i.ytimg.com/vi/RqTTM46R1vs/2.jpg)는 아래쪽 연결·위쪽 틈을 보여준다. 시안에서 두 위상을 각각 검수할 근거로 사용한다. 실제 시작 위상과 교대 시간은 여전히 미계측.
- 방어 6·8도 같은 영상의 추가 정지 화면을 확인했으나 세척 진행도나 문 구매 순간을 읽을 수 없어 판정은 유지한다.
