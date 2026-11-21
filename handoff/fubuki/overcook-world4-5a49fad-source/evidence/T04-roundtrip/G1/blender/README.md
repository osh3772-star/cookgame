# T04 Blender 왕복 검수

Blender 5.3.0에서 후부키의 원본을 열고 같은 제출본의 GLB를 빈 장면에 가져왔다. 30 FPS의 0~18프레임에서 기술 검증 18개가 모두 통과했다. 이 문서는 Q의 Blender 측 관찰을 기록한다.

| 측정 | 결과 |
|---|---|
| 1u 표식, 정면, 원점 | 두 장면 모두 표식 높이 1m, 화살표는 Blender −Y 방향이다. 기본 자세에서 발바닥은 높이 0이고 root는 걷는 동안 원점에 있다. |
| 제자리 걷기 | 0.60초, 19개 포즈. 스킨 정점이 첫 포즈에서 최대 0.301724u 움직였다. 첫·끝 포즈의 정점 차이는 0이었다. |
| 스킨 내보내기 | 재정렬된 정점까지 비교하기 위해 두 정점 집합 사이의 양방향 최근접 거리를 측정했다. 전체 프레임에서 최대 차이 0.000000378u. |
| 오른손과 소품 | 소켓의 원본·재수입 간 최대 위치 차이 0.000000305u. 재수입 후 소켓 좌표계에서 손에 붙인 큐브 정점의 최대 이동량 0.000000121u. |

걷기 도중 발바닥 최저점은 두 파일 모두 약 0.01086u 아래로 내려간다. 최종 동작을 제작할 때 지지발의 바닥 접촉을 다시 확인해야 한다.

원본 뷰포트에는 서로 다른 여섯 재질 색이 있다. GLB의 여섯 재질에 기록된 PBR 기본색은 모두 RGB (0.8, 0.8, 0.8)이다. 아래 이미지는 같은 프레임 6과 같은 정사영 카메라에서 촬영했다.

| 방향 | Blender 원본 | GLB 재수입 |
|---|---|---|
| 정면 | ![원본 정면](source-front.png) | ![재수입 정면](reimport-front.png) |
| 측면 | ![원본 측면](source-side.png) | ![재수입 측면](reimport-side.png) |

프로젝트 루트에서 아래 명령으로 재현한다. 입력 파일의 해시와 프레임별 측정값은 [검수 데이터](measurements.json)에 있다.

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --factory-startup --background --disable-autoexec --python-exit-code 1 --python 'fixtures/scenarios/t04-blender/check.py'
```
