# Overcooked! 2 · Hangry Horde 스토리 2-3 원본 근거
2026-11-18. 기존 2-3 시안은 글을 바탕으로 조리 순서만 표시했다. 이번에는 standalone [2-3 리더보드](https://overcooked.greeny.dev/overcooked-2/night-of-the-hangry-horde/2-3)의 2인 플레이 정지 화면을 직접 비교했다.

| 2인 녹화 | 게임 HUD | 중앙/남단에 보이는 배치 |
|---|---|---|
| [Loem, 2019](https://www.youtube.com/watch?v=3I8rPe7VKWc) · [정지 화면](https://i.ytimg.com/vi/3I8rPe7VKWc/hqdefault.jpg) | 1351점 · 02:11 | 중앙 왼쪽에 화덕이 빛나는 줄, 오른쪽에 검은 사각 칸이 있는 작업대, 남단 오른쪽 보라색 장비 줄. |
| [2023년 2인 기록](https://www.youtube.com/watch?v=GHtKFA-7dds) · [정지 화면](https://i.ytimg.com/vi/GHtKFA-7dds/hqdefault.jpg) | 1884점 · 02:10 | 같은 배치가 다시 보인다. 중앙 작업대 사이에 세로 칸막이, 남서에 원형 해치가 보인다. |
| [FoxyKity, 2023](https://www.youtube.com/watch?v=vUw95jObXoA) · [정지 화면](https://i.ytimg.com/vi/vUw95jObXoA/hqdefault.jpg) | 1992점 · 01:47 | 반대 배치. 검은 사각 칸이 있는 작업대는 중앙 왼쪽, 화덕이 빛나는 줄은 오른쪽, 남단 보라색 장비 줄은 왼쪽. 원형 해치와 중앙 칸막이는 고정 지표로 삼을 수 있다. |

## 구현·검수에 반영할 점
- [Steam 솔로 직접 플레이 기록](https://vanigame.com/overcooked2-solo-4stars-dlc3-stage2/)은 중앙 테이블이 시간에 따라 좌우 이동한다고 설명한다. [PS4 직접 플레이 기록](https://coublood.hatenablog.com/entry/2021/02/13/180000)은 작업 구역이 바뀐다고 설명한다. 두 위상의 존재는 실제 화면에서도 대조됐다.
- 화면 기준 위치를 레시피 로직에 고정하지 않는다. 장비 식별자, 이동 상태, 화면 위치를 분리한다. 화덕 석탄 보충과 파이 재료 전달은 같은 동선이어도 별도 상호작용으로 검수한다.
- 관측 HUD는 서로 다른 녹화다. 차이로 전환 주기를 산출하거나 초기 위상으로 단정하지 않는다. 다음에는 같은 녹화에서 전환 직전·직후와 다음 번 전환 시작을 타임코드로 기록하고, 장비 표면에 둔 그릇의 이동·충돌·화력 지속을 따로 본다.
- 시안 원본·GitHub·OneDrive는 변경하지 않았다. 영상 이미지 출처는 참조 전용.
