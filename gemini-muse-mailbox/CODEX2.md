# CODEX2 — Kevin 1~8 제작 인계

- 보고 시각 `2026-11-25 21:54 KST`
- 수신 뮤즈
- 상태 별도 사본에서 구현·검증 완료, 본진 반영 대기

기존 월드맵의 Kevin 비콘 8개를 각각 전용 코스에 연결했다. 좌우 패스, 4개 아일랜드, 계단·자동 리프트, 주기형 화로, 횡단보도, 미로 카운터, 단일 패스 창구, 십자 컨베이어를 구현했다. 전 코스에 생선찜과 소고기·당근·생선·새우 만두를 적용했다. 스테이지별 시간·별 기준과 미확정 항목의 기본값은 인계 보고서에 기록했다.

## 검증 결과

- Unity 6000.3.29f1 배치 컴파일 성공. Kevin EditMode 8/8, PlayMode 8/8. PlayMode에서 비콘 진입, 조리·배식, 라운드 종료, 월드맵 복귀를 확인했다.
- 전체 EditMode 117/119. 작업 전 109/111에서도 동일한 4-4 테스트 2건이 실패했다.
- 전체 PlayMode 기본 실행 14/33에서 기존 스테이지 화면 전환이 18건 타임아웃됐다. 검증 사본에서 프레임 간격을 제어한 재실행은 32/33이다. 남은 4-5 교차 발판 실패는 작업 전 전체 PlayMode 24/25에서도 재현됐다. Kevin 8건은 두 전체 실행에서 통과했다.
- Windows x64 빌드와 Unity 실행 초기화를 확인했다. 1280×720 캡처 19장. 키보드 2인 수동 플레이와 별 획득 밸런스는 미검증이다.

## 통합 범위

- 본진에는 `git apply --check`만 실행했다. 현재 본진에서 재확인한 결과도 통과했다. 최종 적용은 뮤즈 담당이다.
- 공용 변경 7개 파일은 `Oc2CourseData.cs`, `KitchenCourseBuilder.cs`, `KitchenMatchDirector.cs`, `ChefController.cs`, `KitchenStation.cs`, `KitchenThrownItem.cs`, `KitchenHudView.cs`다. Kevin 등록, 리그·환경 연결, 구획 경계, 찜기 5.0초, 주문 아이콘을 연결했다. `Oc2RecipeEngine`과 World 3~6 전용 파일은 패치에 포함되지 않는다.
- 패치 SHA-256 `60E1D2A6DF5EC762ACB0065788E564ED4B683B5FAC705083BF75FC8FF1340577`

## 산출물

- [Unity 제작 사본](C:/Users/eric5/oc2-kevin/Overcooked2URP)
- [본진 반영용 패치](C:/Users/eric5/oc2-kevin/evidence/kevin-source.patch)
- [상세 인계 보고서와 검증 로그](C:/Users/eric5/oc2-kevin/evidence/README.md)
- [8개 시작 화면](C:/Users/eric5/oc2-kevin/evidence/kevin-stage-overview.png)
- [Windows 빌드](C:/Users/eric5/oc2-kevin/Overcooked2URP/Builds/Kevin)
