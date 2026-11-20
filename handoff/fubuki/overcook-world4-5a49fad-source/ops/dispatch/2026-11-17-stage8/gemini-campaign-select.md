# 구현: 캠페인 선택·저장 기록 화면

기존 Gemini CLI/모델 유지. 소유: 새 `fixtures/web/campaign/index.html`, `fixtures/web/campaign/main.ts`, `src/visual/campaign/CampaignSelectApp.ts`, 기존 `public/prototype.html`의 진입 링크 1개, `ops/dispatch/2026-11-17-stage8/gemini-campaign-select-result.md`(10줄 이내). 다른 game/app/engine/카탈로그/저장 모듈 수정 금지.

사용자가 본편 캠페인 구조와 실제 플레이 가능 맵, 저장된 기록을 볼 수 있는 실행 화면을 구현한다. 기존 prototype.html의 색조·한글 글꼴·키보드 포커스 구성을 재사용한다. 별도 라이브러리/프레임워크/설정 변경은 범위 밖이다.

- 진입 `/fixtures/web/campaign/`. main.ts에서 mount. TypeScript가 DOM을 생성하고 HTML은 필요한 진입점을 제공한다. root Vite에서 동작한다.
- Hermes 소유 `CampaignLevelCatalog.ts` API `getBaseCampaignLevels()`와 `getCampaignLevel(id)` 사용. 레코드 `{id,campaign:'base',kind:'tutorial'|'story'|'kevin',world:number|null,number:number,title,implementation:'available'|'planned',launchPath:string|null}`. tutorial+36story+8kevin=45, 현재 story-1-6만 available. 다른 맵은 제작 예정이며 플레이/QA 완료로 표현하지 않는다.
- 주 영역에는 실행 가능한 1-6과 저장 기록을 우선 표시. 세계1..6/튜토리얼/Kevin별 전체 맵 목록도 접어서 볼 수 있게 한다. planned는 '제작 예정' 비활성 상태, 가짜 실행 링크 없음. 별이나 해금 규칙을 임의 생성하지 않는다.
- 이미 완료된 CampaignProgressStore/campaign-progress-types를 읽어 getLevel(id)/getAll()로 최고점·플레이 횟수·최근 플레이를 표시한다. storage 접근 실패는 메모리 모드로 처리하고 맵 진입을 막지 않는다. 기록 없으면 '기록 없음'. 별null이면 미확정이라 별 그림을 표시하지 않는다. 개발 점수와 원작 공식 점수는 혼동하지 않게 작은 문구.
- low/high 품질 선택으로 launchPath의 quality만 변경해 이동. 기본low. 기존 1-6/34종/모닥불 시작 링크는 public/prototype.html에 유지하고 '캠페인 선택' 링크만 추가한다. 캠페인 화면에도 시작 화면 돌아가기 링크.
- 접근 가능한 button/link, 의미있는제목, focus-visible, 작은화면넘침 방지. DOM 문자열은 textContent, 저장/URL 문자열을 innerHTML로삽입하지 않는다. 새 이미지는 필요없다.
- catalog가 아직 없으면 지정API로 구현을 먼저 진행하고 도착 후 연결. 별도 네트워크/타이머/RAF 없음. 클래스 dispose는 자기리스너/DOM만 정리.

테스트/빌드/타입체크/브라우저 QA/검증 금지. 구현 완료 / 검증 대기로 짧게 보고 worker_done. commit/push는 Astra.
