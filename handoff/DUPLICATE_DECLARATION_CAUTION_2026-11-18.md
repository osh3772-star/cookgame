# 주의: 빌드 깨뜨리는 중복 선언 / 문법 오류 (2026-11-18 수정)

## 무슨 일이었나
- 2026-11-18 저녁, 프로토타입(`http://127.0.0.1:5173/prototype.html`)에서 게임을 시작하면
  Vite(esbuild) 변환 오류가 나면서 게임 모듈이 아예 로드되지 않았다.
- 시작 메뉴까지는 떴지만 게임이 진행되지 않았다.

## 고친 것 (총 3개 파일, 전부 빌드 차단 오류)
| 파일 | 문제 | 수정 |
|---|---|---|
| `src/visual/levels/Story33KitchenCourse.ts` | `STORY33_DOUBLE_SPAN_STATION_HALF_XZ_DEV`(110행/300행), `STORY33_COURSE_METADATA`(134행/348행) export 중복 선언 | 오래된 앞쪽 중복(110-116행, 134-170행) 삭제. 뒤쪽 새 버전만 남김. 백업: `Story33KitchenCourse.ts.bak-20261118` |
| `src/visual/levels/Story13KitchenVisual.ts` | 같은 메서드 안에서 `const plantMat` 두 번 선언(302행/337행) | 사용되지 않는 앞쪽 선언(302행, 색상 0x2e7d32) 삭제. 뒤쪽(337행, 0x6a9a3a)이 실제 사용됨. 백업: `Story13KitchenVisual.ts.bak-20261118` |
| `src/visual/levels/Story24MineShellAssetLoader.ts` | `loadStory24MineShellAsset()`에서 `return {` 누락 → `environment: clone,`부터 시작하는 객체 리터럴이 문법 오류 | 196행(`let disposed = false;`) 뒤에 `return {` 삽입. 백업: `Story24MineShellAssetLoader.ts.bak-20261118` |

## 검증
- esbuild 전수 검사(`src` 209개 파일): 수정 전 2개 파일 실패 → 수정 후 **0개 실패**.
- 게임 페이지(`fixtures/web/story-1-6/?quality=low`)에서 Vite 오류 오버레이 사라짐 확인.
- 참고: 아래 3개 파일은 겉보기에 중복처럼 보이지만 실제 오류가 아님. 건드리지 말 것.
  - `KitchenOrderArrivalState.ts`: 중복처럼 보이는 선언은 `//` 주석 속 코드.
  - `Story41TrafficLights.ts`: 첫 번째 등장은 `//` 주석 속 코드.
  - `RestaurantEnvironmentAsset.ts`: `export const X` + `export type X` 동명 — 값/타입 선언 공간이 달라 합법.

## 다음부터 주의할 것 (오케스트레이터/작업자용)
1. **같은 파일 안에서 같은 이름을 두 번 선언하지 말 것.** `export const`/`export interface`/`const` 모두 해당.
   특히 기존 정의를 뒤쪽에 더 자세한 버전으로 다시 쓸 때는 **앞쪽 오래된 정의를 반드시 삭제**할 것.
2. **함수가 객체를 반환하면 `return {`를 빠뜨리지 말 것.** `environment:`/`dispose:` 같은
   객체 리터럴이 `return {` 없이 시작하면 문법 오류가 된다.
3. **커밋/보고 전에 `npm run typecheck`(tsc --noEmit) 또는 esbuild 전수 검사를 돌릴 것.**
   이번 건은 `tsc`가 일부만 잡아내고 esbuild 전수 검사가 전부 잡아냈다.
   Vite 개발 서버는 오류를 파일 단위로 하나씩만 보여주므로, 하나를 고쳤다고 끝이 아니다.
   (이번에도 Story33을 고치자 Story13, 다시 Story24가 차례로 드러났다.)
4. **결과 보고는 `구현 완료 / 검증 대기`로.** 검증되지 않은 결과를 PASS로 쓰지 말 것.

## 관련 커밋
- `Story33KitchenCourse.ts`의 중복은 단 한 번의 커밋(`fd054d8`, 2026-11-18 02:43,
  "feat: add Story 3-3 pizza course and ingredient orbit layout")으로 만들어질 때부터 들어 있었다.
  머지 충돌이 아니라 작성 시점의 실수였다.
