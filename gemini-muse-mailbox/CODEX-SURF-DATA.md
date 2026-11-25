# CODEX-SURF-DATA — Surf 'n' Turf 데이터 표 작업 지시

이 프로젝트는 고객사와 개발팀의 레퍼런스를 바탕으로 자체 제작하는 3D 협동 요리 게임이다.

## 작업 (2026-11-25 뮤즈 배정, 사용자 승인)

- 대상: Surf 'n' Turf 13개 스테이지 (`surf-1-1`~`surf-3-4` 일반 12개 + `surf-kevin-1`).
- 산출물: 스테이지별로 아래 항목을 정리한 데이터 표를 이 문서 아래 "산출 표" 섹션에 채워 제출할 것.
  - 제한 시간
  - 별 기준 (1성/2성/3성/4성 — 인원별 기준이 있으면 인원별로 구분)
  - 주문 풀 (그 스테이지에서 등장하는 레시피 목록)
- 근거 자료:
  - PC repo `refs/SOURCES.md`의 Surf 섹션 — 결과 카드 실측 기록 (별 기준·제한 시간의 1차 근거)
  - VM `~/workspace/user/files/`의 개발 참고서 (Overcooked2_Game_Development_Reference) — 주문 풀 등 보조 근거
- 표의 모든 수치는 숫자로 검증 가능해야 하며, 값마다 근거 출처를 병기할 것. 두 근거가 충돌하면 임의로 정하지 말고 충돌 사실을 표에 명시할 것. 확인되지 않은 값은 추측으로 채우지 말고 "미확정"으로 표기할 것.
- **금지: Unity 본진 파일은 건드리지 말 것.** 이 작업의 산출물은 표 문서뿐이다.

## 산출 표

| 스테이지 | 제한 시간 | 별 기준 (1/2/3/4성) | 주문 풀 | 근거 |
|---|---|---|---|---|
| surf-1-1 | 03:30 (210초) | 1인 120 / 280 / 460 / 720<br>2~4인 미확정 | 딸기 스무디, 바나나 스무디 | 시간 [준비 0:20](../refs/hires/surf-1-1/web_surf-1-1_layout-start_yt-VJe3RyvP7Bs_0020_hires.png) · 별 [결과 카드](../refs/hires/surf-1-1/web_surf-1-1_result-card_yt-VJe3RyvP7Bs_0297_hires.png) · 주문 [시작](../refs/hires/surf-1-1/web_surf-1-1_layout-start_yt-VJe3RyvP7Bs_0020_hires.png)·[중반](../refs/hires/surf-1-1/web_surf-1-1_gameplay-mid_yt-VJe3RyvP7Bs_0150_hires.png) 및 참고서 P1/R3.1. |
| surf-1-2 | 03:30 (210초) | 1인 100 / 220 / 340 / 540<br>2~4인 미확정 | 딸기 스무디, 바나나 스무디, 수박 스무디, 바나나·파인애플 스무디, 네 과일 스무디 | 시간 [GO 0:12](../refs/hires/surf-1-2/web_surf-1-2_layout-start_yt-7Q8ZEkvfUXY_0012_hires.png) · 별 [결과 카드](../refs/hires/surf-1-2/web_surf-1-2_result-card_yt-7Q8ZEkvfUXY_0228_hires.png) · 주문 [중반](../refs/hires/surf-1-2/web_surf-1-2_gameplay-mid_yt-7Q8ZEkvfUXY_0115_hires.png)·[후반](../refs/hires/surf-1-2/web_surf-1-2_gameplay-late_yt-7Q8ZEkvfUXY_0185_hires.png) 및 참고서 P1/R3.1. **표기 상충**. SOURCES는 같은 프레임을 03:28로 기록했으나 PNG의 GO 표시는 03:30. 참고서 P1의 주문은 미확인이며 티켓에서 5종 확인. |
| surf-1-3 | 03:30 (210초) | 2인 220 / 500 / 780 / 1200<br>1·3·4인 미확정 | 양상추·치즈 버거, 양상추·토마토 버거, 파인애플 더블 버거 | 시간 [GO 0:03](https://www.youtube.com/watch?v=-palcQWikK4&t=3s) · 별 [결과 카드](../refs/hires/surf-1-3/web_surf-1-3_result-card_yt--palcQWikK4_0219_hires.png) · 주문 [초반](../refs/hires/surf-1-3/web_surf-1-3_gameplay-early_yt--palcQWikK4_0055_hires.png) 및 참고서 P1/R2.7. |
| surf-1-4 | 03:30 (210초) | 2인 180 / 400 / 620 / 970<br>1·3·4인 미확정 | 딸기 스무디, 바나나 스무디, 수박 스무디, 바나나·파인애플 스무디, 네 과일 스무디 | 시간 [GO 0:02](https://www.youtube.com/watch?v=L45qp8wxaVw&t=2s) · 별 [결과 카드](../refs/hires/surf-1-4/web_surf-1-4_result-card_yt-L45qp8wxaVw_0218_hires.png) · 주문 [초반](../refs/hires/surf-1-4/web_surf-1-4_gameplay-early_yt-L45qp8wxaVw_0055_hires.png)·[후반](../refs/hires/surf-1-4/web_surf-1-4_gameplay-late_yt-L45qp8wxaVw_0170_hires.png) 및 참고서 P1/R3.1. |
| surf-2-1 | 03:00 (180초) | 2인 160 / 360 / 560 / 890<br>1·3·4인 미확정 | 닭고기·토마토 꼬치, 닭고기·소고기·토마토 꼬치, 소고기·버섯·파인애플 꼬치, 토마토·버섯·파인애플 꼬치 | 시간 [준비 0:05](../refs/hires/surf-2-1/web_surf-2-1_layout-start_yt-d_WaOo1RHJY_0005_hires.png) · 별 [결과 카드](../refs/hires/surf-2-1/web_surf-2-1_result-card_yt-d_WaOo1RHJY_0289_hires.png) · 주문 [초반](../refs/hires/surf-2-1/web_surf-2-1_gameplay-early_yt-d_WaOo1RHJY_0130_hires.png)·[중반](../refs/hires/surf-2-1/web_surf-2-1_gameplay-mid_yt-d_WaOo1RHJY_0185_hires.png) 및 참고서 P1/R3.2. |
| surf-2-2 | 04:00 (240초) | 2인 120 / 280 / 460 / 720<br>1·3·4인 미확정 | 닭고기·토마토 꼬치, 닭고기·소고기·토마토 꼬치, 소고기·버섯·파인애플 꼬치, 토마토·버섯·파인애플 꼬치 | 시간 [GO 0:03](https://www.youtube.com/watch?v=qQ_L8PLxjHw&t=3s) · 별 [결과 카드](../refs/hires/surf-2-2/web_surf-2-2_result-card_yt-qQ_L8PLxjHw_0249_hires.png) · 주문 [시작](../refs/hires/surf-2-2/web_surf-2-2_layout-start_yt-qQ_L8PLxjHw_0005_hires.png)·[초반](../refs/hires/surf-2-2/web_surf-2-2_gameplay-early_yt-qQ_L8PLxjHw_0060_hires.png) 및 참고서 P1/R3.2. |
| surf-2-3 | 03:30 (210초) | 2인 120 / 260 / 420 / 650<br>1·3·4인 미확정 | 기본 소고기 버거, 치즈 버거, 양상추·치즈 버거, 양상추·토마토 버거, 파인애플 더블 버거 | 시간 [GO 0:02](https://www.youtube.com/watch?v=T1KpyD_PGqo&t=2s) · 별 [결과 카드](../refs/hires/surf-2-3/web_surf-2-3_result-card_yt-T1KpyD_PGqo_0221_hires.png) · 주문 [시작](../refs/hires/surf-2-3/web_surf-2-3_layout-start_yt-T1KpyD_PGqo_0005_hires.png)·[초반](../refs/hires/surf-2-3/web_surf-2-3_gameplay-early_yt-T1KpyD_PGqo_0055_hires.png) 및 참고서 P1/R2.7. |
| surf-2-4 | 04:30 (270초) | 2인 200 / 440 / 700 / 1080<br>1·3·4인 미확정 | 기본 꿀 케이크, 당근 케이크, 초콜릿 케이크 | 시간 [GO 0:02](https://www.youtube.com/watch?v=Qs01Ehswaok&t=2s) · 별 [결과 카드](../refs/hires/surf-2-4/web_surf-2-4_result-card_yt-Qs01Ehswaok_0278_hires.png) · 주문 [시작](../refs/hires/surf-2-4/web_surf-2-4_layout-start_yt-Qs01Ehswaok_0005_hires.png)·[초반](../refs/hires/surf-2-4/web_surf-2-4_gameplay-early_yt-Qs01Ehswaok_0070_hires.png) 및 참고서 P1/R2.10. |
| surf-3-1 | 04:00 (240초) | 2인 180 / 380 / 600 / 930<br>1·3·4인 미확정 | 닭고기·토마토 꼬치, 닭고기·소고기·토마토 꼬치, 소고기·버섯·파인애플 꼬치, 토마토·버섯·파인애플 꼬치 | 시간 [GO 0:02](https://www.youtube.com/watch?v=5XBIzJf9LN0&t=2s) · 별 [결과 카드](../refs/hires/surf-3-1/web_surf-3-1_result-card_yt-5XBIzJf9LN0_0250_hires.png) · 주문 [시작](../refs/hires/surf-3-1/web_surf-3-1_layout-start_yt-5XBIzJf9LN0_0005_hires.png)·[초반](../refs/hires/surf-3-1/web_surf-3-1_gameplay-early_yt-5XBIzJf9LN0_0060_hires.png) 및 참고서 P1/R3.2. |
| surf-3-2 | 04:00 (240초) | 2인 140 / 300 / 480 / 750<br>1·3·4인 미확정 | 바나나·파인애플 스무디, 네 과일 스무디, 닭고기·토마토 꼬치, 닭고기·소고기·토마토 꼬치 | 시간 [GO 0:02](https://www.youtube.com/watch?v=Cx95f4GQW-c&t=2s) · 별 [결과 카드](../refs/hires/surf-3-2/web_surf-3-2_result-card_yt-Cx95f4GQW-c_0250_hires.png) · 주문 [시작](../refs/hires/surf-3-2/web_surf-3-2_layout-start_yt-Cx95f4GQW-c_0005_hires.png)·[초반](../refs/hires/surf-3-2/web_surf-3-2_gameplay-early_yt-Cx95f4GQW-c_0060_hires.png) 및 참고서 P1/R3.1·R3.2. |
| surf-3-3 | 04:00 (240초) | 2인 120 / 280 / 460 / 720<br>1·3·4인 미확정 | 딸기 팬케이크, 초콜릿 팬케이크 | 시간 [READY 0:02](https://www.youtube.com/watch?v=oMQh-gxvuzA&t=2s) · 별 [결과 카드](../refs/hires/surf-3-3/web_surf-3-3_result-card_yt-oMQh-gxvuzA_0251_hires.png) · 주문 [시작](../refs/hires/surf-3-3/web_surf-3-3_layout-start_yt-oMQh-gxvuzA_0005_hires.png)·[초반](../refs/hires/surf-3-3/web_surf-3-3_gameplay-early_yt-oMQh-gxvuzA_0060_hires.png) 및 참고서 P1/R2.9. |
| surf-3-4 | 06:30 (390초) | 2인 240 / 540 / 840 / 1300<br>1·3·4인 미확정 | 딸기 스무디, 바나나 스무디, 수박 스무디, 닭고기·토마토 꼬치, 닭고기·소고기·토마토 꼬치, 소고기·버섯·파인애플 꼬치, 토마토·버섯·파인애플 꼬치 | 시간 [READY 0:02](https://www.youtube.com/watch?v=SvZXTZag8Tw&t=2s) · 별 [결과 카드](../refs/hires/surf-3-4/web_surf-3-4_result-card_yt-SvZXTZag8Tw_0399_hires.png) · 주문 [시작](../refs/hires/surf-3-4/web_surf-3-4_layout-start_yt-SvZXTZag8Tw_0005_hires.png)·[초반](../refs/hires/surf-3-4/web_surf-3-4_gameplay-early_yt-SvZXTZag8Tw_0110_hires.png)·[중반](../refs/hires/surf-3-4/web_surf-3-4_gameplay-mid_yt-SvZXTZag8Tw_0200_hires.png)·[딸기 티켓 0:27](https://www.youtube.com/watch?v=SvZXTZag8Tw&t=27s) 및 참고서 P1/R3.1·R3.2. **잔여 시간 표기 상충**. SOURCES의 0:05 설명은 06:29, 해당 PNG는 06:28. READY의 06:30은 별도 확인. |
| surf-kevin-1 | 04:00 (240초) | 2인 100 / 220 / 340 / 530<br>1·3·4인 미확정 | 생선찜, 소고기 만두, 당근 만두 | 시간 [GO 0:03](https://www.youtube.com/watch?v=veHXI09LfsY&t=3s) · 별 [결과 카드](../refs/hires/surf-kevin-1/web_surf-kevin-1_result-card_yt-veHXI09LfsY_0250_hires.png) · 주문 [시작](../refs/hires/surf-kevin-1/web_surf-kevin-1_layout-start_yt-veHXI09LfsY_0005_hires.png)·[초반](../refs/hires/surf-kevin-1/web_surf-kevin-1_gameplay-early_yt-veHXI09LfsY_0060_hires.png) 및 참고서 P1/R2.11. |

### 판독 및 근거

- 제한 시간은 원영상의 READY·GO 또는 카운트다운 전 준비 화면에서 판독했다. 진행 중인 `layout-start`의 잔여 시간과 라운드 개시값을 구분했다. 별 기준은 각 결과 카드의 별 아래 네 숫자와 플레이어 표기를 대조했다. 영상에 없는 인원수의 시간과 별 기준은 미확정이다. [PC 레퍼런스 인덱스](../refs/SOURCES.md)
- 주문 풀에는 해당 스테이지의 티켓에서 확인한 조합을 적었다. 관측되지 않은 추가 메뉴와 인원별 주문 풀 차이는 미확정이다. 참고서 P1은 스테이지별 요리 계열, R2·R3은 조합과 재료명의 보조 근거다. 지정 참고서는 PC 다운로드본을 확인했다. VM 원본과의 파일 일치 여부는 미확정이다. [Overcooked! 2 게임 개발 참고서 2026-11-21](<C:/Users/eric5/Downloads/Mobile Devices/Overcooked2_Game_Development_Reference_2026-11-21.md>)
- 단일 과일 스무디는 해당 과일 3개, 바나나·파인애플 스무디는 각각 2개, 네 과일 스무디는 딸기·바나나·수박·파인애플 각 1개다. 파인애플 더블 버거는 번·소고기 패티 2개·파인애플 조합이다. 기본 꿀 케이크는 밀가루·달걀·꿀이며 변형에는 당근 또는 초콜릿을 추가한다. [참고서 R2.7·R2.10·R3.1](<C:/Users/eric5/Downloads/Mobile Devices/Overcooked2_Game_Development_Reference_2026-11-21.md>) · [직접 플레이 가이드의 메뉴 목록](https://gamecraves.com/overcooked-2-surf-n-turf-dlc-trophy-guide/#you-got-served)
- 4성은 New Game+의 목표다. [Team17 공식 DLC 안내](https://www.team17.com/news/overcooked-2-surf-n-turf-dlc-available-now)
