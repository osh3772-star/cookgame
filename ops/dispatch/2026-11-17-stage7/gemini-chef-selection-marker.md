# 구현: 활성 셰프 3D 선택 표시

현재 Gemini CLI/사용자 선택 모델을 유지한다. 새 `src/visual/fx/ChefSelectionMarker.ts`와 10줄 이내 `ops/dispatch/2026-11-17-stage7/gemini-chef-selection-marker-result.md`만 작성한다. 코드 구현 작업이며 검수/조사/문서 반복 금지. Opus가 기존 1-6 두 셰프와 주방 모드에 연결한다.

API:
```ts
export class ChefSelectionMarker {
 readonly root: THREE.Group;
 constructor();
 setTarget(target: THREE.Object3D | null): void;
 update(deltaSeconds: number): void;
 dispose(): void;
}
```

사용자가 현재 조작하는 셰프를 알 수 있도록 발밑 고리와 머리 위 작은 아래 방향 포인터를 만든다. 청록/밝은 색과 어두운 외곽을 함께 써 주방 바닥에서 읽히게 하며 셰프나 작업대를 가리지 않는 크기를 사용한다. 기존 셰프는 약 1u 기준이다. 추정 표시 크기를 원작 실측값이라고 주장하지 않는다.

- root는 호출자가 world scene에 부착한다. target의 world position을 얻어 root parent local 좌표로 바꿔 따라간다. target=null이면 즉시 숨긴다. target 조상 중 invisible이 있으면 표시하지 않는다. 대상 geometry/material/bone/transforms를 수정하지 않는다.
- constructor에서 geometry/material/Vector3 등을 선할당한다. update에서는 매 프레임 geometry/머터리얼 생성 금지. 미세한 포인터 상하 움직임 정도만 기존 dt로 구동하며 잘못된 dt는 진행하지 않는다.
- 링은 바닥 바로 위에, 포인터는 약 1.3u 위. 표시 메시는 그림자·충돌·상호작용 대상이 아니며 `raycast`를 no-op으로 설정해 입력 대상을 가리지 않는다. 과도한 발광/조명 추가 없음.
- dispose는 root를 떼고 자신 소유 자원만 1회 해제한다. 외부 target과 scene 자원은 유지한다. dispose 이후 update/setTarget은 안전하게 무시한다.
- DOM/HTML/전용 RAF/타이머/외부 이미지/새 의존성 없음. 기존 맵/셰프/잠금 파일 변경 금지.

검증·테스트·빌드·타입체크·브라우저 QA는 하지 않는다. 구현 완료 / 검증 대기로 worker_done. commit/push는 Astra.
