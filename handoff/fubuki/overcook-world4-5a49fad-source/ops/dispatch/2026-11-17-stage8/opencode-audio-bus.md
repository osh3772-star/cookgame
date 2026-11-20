# 설계·구현: 게임 행동 오디오 버스

현재 OpenCode CLI/모델 유지. 소유 새 `src/visual/audio/KitchenAudioBus.ts`, `ops/dispatch/2026-11-17-stage8/opencode-audio-bus-result.md`(10줄 이내). 이전 캠페인 저장 작업 완료 후 실제 구현을 이어간다. 기존game/app파일 수정금지.

외부 음원 없이 Web Audio로 짧은 개발용 게임행동음을 만드는 모듈을 설계·구현한다. 원작 음원 복제/원작사운드 일치라고 주장하지 않는다. 이후 정식 에셋으로 교체할 수 있도록 호출 API를 분리한다.

```ts
export type KitchenAudioCue='pickup'|'chop'|'serve'|'reject'|'round_end';
export class KitchenAudioBus {
 constructor();
 unlock():Promise<void>;
 setMuted(value:boolean):void;
 setVolume(value:number):void;
 play(cue:KitchenAudioCue):boolean;
 dispose():void;
}
```

- constructor는 AudioContext를 만들거나 소리를 내지 않는다. unlock은 클릭/키입력 같은 사용자 제스처 안에서 호출될 API로 AudioContext를 지연생성/resume하며 미지원/거부는 예외전파 없이 resolve. 전역 document/window 리스너를 자체설치하지 않는다.
- unlock 이전/미지원/뮤트/볼륨0/disposed일 때 play는 false이며 소리없음. 정상 큐만true. 볼륨0..1클램프, NaN은0. 기본 볼륨은 작은0.25. 각큐는 짧고 과도하지 않게, 다른고도·길이/envelope로 구별한다. 여러음이 필요한 cue도 WebAudio audio time으로만스케줄한다.
- 동시발음 최대8voice, 초과는 가장오래된voice를정리하거나새재생거절하는명확한정책. gain envelope로 클릭음억제, node.onended에서 연결해제/참조정리. mute나dispose하면 활성음을 중지하고 연결해제한다. 자원해제 중 이미stop된node 예외는안전처리.
- Promise unlock 중복호출과 dispose경합이 누수/재생을만들지않게 한다. 새 setTimeout/setInterval/RAF 금지. localStorage/네트워크/파일/외부샘플/새의존성 없음.
- 설계판단과 API/제약을결과서10줄이내. 검수/테스트/타입체크/빌드/브라우저재생검증금지. 사용자가 실제확인가능한 계정한도95%근처일때정리하라고했으므로 context%와혼동하지않는다.

구현 완료 / 검증 대기로 worker_done. Opus가후속게임이벤트에연결하며 commit/push는Astra.
