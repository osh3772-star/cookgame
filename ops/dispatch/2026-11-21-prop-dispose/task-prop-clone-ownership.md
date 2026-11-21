# 공유 GLB 프롭 리소스 이중 해제 수정

작업 범위: `src/visual/assets/AssetStore.ts` **한 파일만**. 다른 파일은 읽기만 한다.

## 결함

`AssetStore.instantiatePropMesh()`(현재 295~309행)는 `propsTemplate`에서 노드를 `clone(true)`로 복제해 돌려준다. three.js의 `Object3D.clone()` / `Mesh.copy()`는 **geometry와 material을 복제하지 않고 참조만 공유**한다. 즉 반환된 프롭 메시의 `geometry`/`material`은 `propsTemplate` 원본과 같은 객체다.

그런데 이 메시를 받는 쪽은 자기 것이라고 가정하고 해제한다.

- `src/visual/story16/Story16StageSceneBuilder.ts`의 `clearGroup()`(942~958행)은 그룹에서 자식을 떼면서 `m.geometry?.dispose()`와 `mat?.dispose()`를 호출한다.
- `clearGroup`은 스테이지 전환(`disposeStageChildren`)뿐 아니라 **손에 든 물건이 바뀔 때마다**(918행 `this.clearGroup(slot.root)`) 호출된다.

결과: 플레이어가 물건을 집거나 내려놓을 때마다, 스테이지가 바뀔 때마다 `propsTemplate` 원본의 geometry와 material이 dispose된다. 이후 같은 프롭을 다시 인스턴스화하면 이미 dispose된 리소스를 다시 올리느라 매번 GPU 버퍼 재업로드·셰이더 재컴파일이 일어나고, 같은 material을 쓰는 다른 인스턴스의 프로그램도 함께 무효화된다. 미니 PC에서 집기/놓기 반복 시 끊김이 생기는 원인이다.

## 수정

`instantiatePropMesh()`가 **소유권이 분리된 사본**을 돌려주게 한다. 같은 파일의 `Story16StageSceneBuilder.cloneExternalTemplate()`이 이미 쓰는 방식과 동일하게 맞춘다.

- 복제한 트리를 순회하며 `isMesh`인 노드에 대해
  - `geometry`가 있으면 `geometry.clone()`
  - `material`이 배열이면 각 원소를 `clone()`, 단일이면 `clone()`
- 기존의 `castShadow`/`receiveShadow = true` 설정은 유지한다.
- 원본 `propsTemplate`은 절대 건드리지 않는다.

주의:
- material clone은 텍스처 참조를 공유한다(three.js 기본 동작). 텍스처까지 복제하지 마라. 텍스처는 원본이 계속 소유하고 dispose 대상이 아니다.
- `SkinnedMesh`가 프롭에 섞여 있어도 동작이 깨지지 않아야 한다. `isMesh` 검사만으로 충분한지 확인하고, 스키닝 본인 `skeleton`은 공유해도 되는지 판단해 주석으로 남겨라.
- `instantiatePropMesh`의 반환 타입과 호출부는 바꾸지 않는다.

## 하지 말 것

- `Story16StageSceneBuilder.ts` 수정 금지(다른 워커가 동시에 본다). `clearGroup`의 dispose 동작은 그대로 둔다 — 이제 각 인스턴스가 자기 리소스를 소유하므로 그 dispose가 올바른 동작이 된다.
- `instantiateChef`, `disposeInstanceOnly`, 번들 로딩 경로 수정 금지
- 새 에셋·이미지 추가 금지
- 커밋·푸시 금지

## 보고

`구현 완료 / 검증 대기`로 보고한다. 바꾼 함수, diff 요약, 스키닝 프롭 처리 판단과 근거를 적어라. 실행한 검증이 있으면 명령과 결과를 적고, 없으면 없다고 적어라.
