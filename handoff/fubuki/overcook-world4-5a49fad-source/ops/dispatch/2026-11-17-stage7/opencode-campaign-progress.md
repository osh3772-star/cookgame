# 설계·구현: 캠페인 진행 저장

현재 OpenCode CLI/모델을 유지한다. 사용자는 전체 원작 게임을 목표로 하며 1-6은 첫 구현 맵이다. 검수 대기와 무관하게 구현한다. 이전 QA 문서 작업은 끝났으므로 이어서 QA 문서를 만들지 않는다.

소유: 새 `src/visual/campaign/CampaignProgressStore.ts`, `src/visual/campaign/campaign-progress-types.ts`, `ops/dispatch/2026-11-17-stage7/opencode-campaign-progress-result.md`(10줄 이내). 다른 게임 파일 수정/commit/push 금지. Opus가 게임 종료 흐름에 연결할 예정.

캠페인의 최고 점수·최고 별·완료 이력·플레이 횟수를 새로고침 뒤에도 유지하는 실제 TypeScript 저장 모듈을 설계하고 구현한다. DOM UI는 만들지 않는다. 원작 해금 조건/별 점수 임계값은 미측정이므로 여기서 발명하지 않는다. 임의 맵 ID(예: story-1-6)를 지원한다.

공개 API:
```ts
export interface CampaignStorage { getItem(key:string):string|null; setItem(key:string,value:string):void; }
export interface CampaignLevelProgress {
 readonly levelId:string; readonly bestScore:number; readonly bestStars:number|null;
 readonly completed:boolean; readonly playCount:number; readonly lastPlayedAt:string;
}
export interface CampaignRunResult {
 readonly levelId:string; readonly score:number; readonly stars:number|null;
 readonly completed:boolean; readonly playedAt:string;
}
export class CampaignProgressStore {
 constructor(storage:CampaignStorage|null, key?:string);
 getLevel(levelId:string):CampaignLevelProgress|null;
 getAll():readonly CampaignLevelProgress[];
 recordResult(result:CampaignRunResult):{readonly progress:CampaignLevelProgress;readonly persisted:boolean};
 getLoadStatus():'empty'|'loaded'|'invalid'|'unavailable';
}
```

- 저장키 기본 `overcook.campaign.v1`, JSON schemaVersion:1 + levels 배열. 생성자에서 1회 로드. 전역 window/localStorage 직접 참조 금지(주입). 읽기/쓰기 storage 예외는 게임을 멈추지 않게 처리한다. null storage는 메모리 전용/unavailable. 잘못된 저장 JSON은 invalid로 보고 빈 메모리로 시작하되 생성자에서 원본을 삭제하거나 덮어쓰지 않는다.
- 유효한 run만 반영: 비어 있지 않은 levelId, finite score>=0, stars는 null 또는 정수0..4, boolean completed, 유효한 ISO시각 playedAt. 잘못된 입력은 Error, 메모리/저장 변경 없음. levelId 문자열을 object key로 합성하지 말고 Map 또는 안전한 배열 사용.
- recordResult는 최고 점수/최고 별(별 null이면 이전 값 유지), completed OR, playCount+1, lastPlayedAt을 반영. 별은 외부 전달값만 저장하며 점수에서 계산하지 않는다. write 실패에도 메모리 상태 유지, persisted=false.
- 반환 객체/배열은 항상 복사. 저장에서 malformed record/중복 levelId 정책을 코드에서 명시적으로 처리한다. 알 수 없는 schemaVersion은 invalid. 파일/네트워크/타이머 없음.
- 설계 판단 2~3줄과 실제 API/수정파일을 결과서에 남긴다. 테스트·타입체크·린트·빌드·브라우저 QA·코드 검증 금지.
- 계정 사용량 한도가 실제 확인 가능한 지표로 약95%면 현재 작업을 저장하고 짧게 인계한다. 화면의 context%는 계정 한도로 간주하지 않는다. 모르는 사용량을 추정하지 않는다.

구현 완료 / 검증 대기로 worker_done. commit/push는 Astra.
