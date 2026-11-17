# R · 본편 스토리 1-6 계측 v0.1
기준: W `story-1-6-handoff-contracts.json` schema 1.0 / T03-v0.1. 영상 경과시간과 HUD 남은 시간은 다른 시간축이다. 스토리보드는 2초 간격 샘플이며 엔진 프레임이 아니다. 원작 스탠드얼론만 대상으로 했다.

| 계약 키 | 판정 | 확인한 사실 / 남은 한계 |
|---|---|---|
| initialCountdownTrigger | 부분 계측 | READY 04:10·0점. 독립 캡처 04:09에도 0점, 솔로 영상도 첫 배식 전 감소. 첫 배식 시작 규칙은 배제. GO·입력 활성·첫 틱의 정확한 프레임은 미측정. |
| automaticCrashTriggerSeconds | 부분 계측 | 같은 PS4 캡처 시퀀스 HUD 02:11 폭풍, 02:08 낙하 및 새 초밥 주문, 02:03 착지. 독립 Team17 캡처에서 02:02 착지 후 확인. 별도 2인 영상의 미디어 시간 표는 원본 폴더 README 참조. 고정 HUD 초수인지, 어느 사건을 엔진 트리거로 삼는지 확정하지 않음. |
| orderIntervalSeconds | 부분 관찰 | 열기구 초반 카드 2장, 낙하/식당 시점 5장까지 확인. 배식 전후 카드 교체는 보이지만 신규 생성 이벤트와 성공/만료가 분리된 기록 없음. 15초 솔로·10초 멀티설은 독립 가설이지 이 화면에서 직접 재현한 공식이 아님. |
| orderRngRule | 미측정 | PS4 04:10 좌→우 양상추·양상추+토마토; Team17 04:09 두 셰프 영상 좌→우 양상추+토마토·양상추+토마토+오이. 모드 차이와 플레이 차이를 분리하지 못했으므로 시드·가중치·중복 제약은 미확정. |
| fishSushiCardStatus | **원본 HUD 직접 확인** | Team17 제공 플레이 캡처 1920×1080, 착지 후 02:02/408점. 오른쪽 초밥 카드 하단 김·밥(냄비 표식)·파란 생선. 기존 샐러드 동시 표시. PS4 02:08의 오이 초밥과 서로 다른 카드. 현재 W 어댑터에서 `sushi_fish` 입력은 거부되므로 실행 JSON에는 넣지 않음. |
| scoringFormula | 부분 계측 | 솔로 별도 배식 총점 +48(양상추+토마토), +28(양상추). 별도 2인 영상 표지의 02:11 삼종 샐러드 +92, 그중 팁 +32, 차이 60. 보편 점수 공식으로 하드코딩하지 않음. |
| tipFormula | 부분 계측 | 같은 02:11 캡처에 +32 TIP 및 Tip ×4가 함께 보임. 기본 팁 8×4와 일치하는 한 사례이며 정확한 잔여 주문시간 구간·반올림은 미측정. |
| comboMultiplierRule | 부분 계측 | Team17은 접수 순서대로 연속 배식하면 배수가 오른다고 설명. 서로 다른 원작 캡처 Tip ×2, Tip ×4 확인. 몇 번째 배식부터 실제 적용되는지와 리셋 조건 및 일반 상한은 미측정. |
| penaltyFormula | 미측정 | 1-6에서 동일 주문의 만료 전후 또는 잘못된 배식 전후 점수 쌍 없음. 문헌의 -30을 이 팩에 주입하지 않음. |

## 즉시 사용 가능한 범위
`story-1-6-r-observed-salad.rules.json`은 **샐러드 2회만 재현하는 테스트 설정**이다. 순서도 해당 솔로 관찰 재현용이며 원작 RNG가 아니다. 기존 초기화와 섞이지 않는 격리된 환경에서 사용한다. 따로 팀 후보가 소유한 서버의 확인된 정적 경로에 두고 해당 URL을 URL 인코딩해 `?rules=<url>`로 전달한다. Drive 뷰어 URL을 직접 JSON 엔드포인트로 쓰지 않는다.

**현재 W 구현의 한계:** `?rules=`로 모듈은 교체되나 이미 만든 초기 주문·점수·시간은 자동으로 다시 초기화되지 않는다. W의 기본 테스트 리셋을 명시적으로 적용한 뒤 READY 04:10/0점 + 두 주문인지 확인하거나, 규칙을 초기화 전에 넣도록 W에서 조정해야 한다. `null`/누락된 활성 레시피 점수가 0으로 간주되는 점 때문에 미측정 레시피는 이 팩의 주문 목록에 넣지 않았다. `appendOnCrashOrDescent=[]`. 별도 디버그 초밥 버튼은 사용하지 않는다. JSON 구조는 실제 어댑터 검사 기준으로 정적 대조했고 브라우저 실행은 아직 하지 않았다.

나머지 증거 JSON은 사람이 검토하는 계측 원장으로, `?rules=` 입력이 아니다. 어댑터에는 자동 추락·RNG·팁/벌점 수식을 주입하는 필드가 아직 없다. 근거를 코드로 옮기는 건 W 범위. 팀 파일과 수락 게이트는 수정하지 않았다. 확인 시점에 O/G1 NOT_EVALUATED, D/T07 WAITING으로 C/T08 미착수.

## 출처
- [Cou PS4 본편 1-6](https://coublood.hatenablog.com/entry/2020/06/26/180000): HUD 04:10·02:11·02:08·02:03.
- [Gamepur 본편 1-6 갤러리, Team17 크레딧](https://www.gamepur.com/guides/overcooked-2-levels), [생선 카드 캡처 원본](https://dotesports-media.nyc3.cdn.digitaloceanspaces.com/article/6c15a206-ef49-46ac-b783-32d195548ebb.png).
- [샐러드 솔로 영상](https://www.youtube.com/watch?v=cMO2Pji1-bo), [독립 2인 영상](https://www.youtube.com/watch?v=MtUW3PyADwY), [해당 영상 공개 표지 원본](https://i.ytimg.com/vi/MtUW3PyADwY/maxresdefault.jpg).
- [Team17 A–Z](https://www.team17.com/news/the-a-z-of-overcooked-2): 순차 배식과 배수. [JAIST 논문 §6.3](https://dspace.jaist.ac.jp/dspace/bitstream/10119/19393/2/paper.pdf): 별도 레벨의 예시 및 커뮤니티 수치 인용으로, 이 레벨의 직접 계측이 아니다.
