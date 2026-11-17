# 구현: 본편 캠페인 레벨 카탈로그

기존 Hermes+OMH 세션. 새 `src/visual/campaign/CampaignLevelCatalog.ts`와 `ops/dispatch/2026-11-17-stage8/hermes-campaign-catalog-result.md`(10줄 이내)만 소유. 다른 워커가 캠페인 선택 화면을 연결한다. 검수 문서가 아닌 실제 TypeScript 데이터/API를 구현한다.

```ts
export interface CampaignLevelEntry {
 readonly id:string; readonly campaign:'base'; readonly kind:'tutorial'|'story'|'kevin';
 readonly world:number|null; readonly number:number; readonly title:string;
 readonly implementation:'available'|'planned'; readonly launchPath:string|null;
}
export function getBaseCampaignLevels():readonly CampaignLevelEntry[];
export function getCampaignLevel(id:string):CampaignLevelEntry|null;
```

- 본편 인덱스: tutorial 1개(id `tutorial`, world:null, number:0), world1..6 각각 story1..6 총36개(id `story-1-1` ... `story-6-6`, world/number는 해당 숫자), Kevin1..8(id `kevin-1` ... `kevin-8`, world:null). 합계45개. 제목은 '튜토리얼', '스토리 1-1', 'Kevin 1' 등.
- 현재 실제 진입 가능한 스토리 맵은 `story-1-6`만 implementation available, launchPath `/fixtures/web/story-1-6/?quality=low`. 나머지는 planned/null. 기존 34종 실험 주방·모닥불 코스는 원작 캠페인 맵 수에 섞지 않는다.
- available은 개발 중 플레이 경로가 있다는 뜻이며 원작 일치/QA 통과/완성 판정이 아니다. 점수·별·해금조건·원작 맵형상/타이밍을 발명하지 않는다. 각맵 구현 시 해당 레코드의 path/status만 확장할 수 있는 구조.
- 반환은 새 배열/객체로 외부 변경이 내부 목록을 바꾸지 못하게 한다. 모르는ID는null. 전역 상태/네트워크/DOM/타이머/새의존성 없음.
- 타입체크/테스트/빌드/검증/코드검토 금지. 구현 완료 / 검증 대기로 짧게 보고 및 worker_done. commit/push는 Astra.
