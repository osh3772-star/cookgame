# Gemini W · Stage 4 QA 인계

대상: `main e045b20`, `index-BVcFQiRQ.js`  
번들 SHA-256: `19b0ab2d3806b38267b37cb6b07e0f33d55ff8ddc56d4d3506f65f5e5e48dcd6`

## 확인 완료
- 서버에서 `npm run typecheck` 종료 0, `npm test` **7파일 86/86 통과**. `initialOrders`의 이전 TS2322는 수정본에서 재현되지 않음.
- 반입 검사 종료 0: Base34 **21/21 ID**, DLC **11/11 ID**, R40 스키마 통과. 이 검사의 셰프 기본 입력은 T04임.
- Stage 4 브라우저 세 경로의 로드 확인. 기본 Story 1-6은 READY 04:10·0점, Base34는 조리대 12·용기 9·폴백 0·J1~J5 통과·FX 큐 5종, 통합 모드는 DLC 기구 5종·소품 6종 매칭과 Y 0.280u/Z 0.082u 표시를 확인한 결과가 있음.

## 인계할 수정·검증 항목
1. **룰팩 지연 재현:** `?rules=` 응답 전에 Enter 입력 → 응답 후 규칙 ID·주문·타이머를 전후로 기록. 위 기본 화면 확인과는 별개.
2. **원클릭 QA 및 실물:** `btn-fubuki-run-qa` 실행 결과의 `k052Passed`, `j1ToJ5Passed`, `dlcMatchedStations`, `dlcMatchedProps`, `t08CarrySocketDecomposition`을 저장하고, DLC 실제 렌더와 DLC 폴백 0을 별도로 확인.
3. **C/T08:** [제출 후보 ZIP](c-t08-submission-candidate.zip)은 4,976 tris·일반 관절 20개·소켓 3개 확인. **공식 반입·실제 접촉은 미확인**. 후보 모델 로드부터 확인하고 손잡이와 조리대 간격, 칼질·세척·그립을 재현할 것. **0.280u는 Y, 0.082u는 Z, 0.292u는 3D 거리**이며, 표시값만으로 접촉을 판정하지 않음. [W12 소품 GLB](w12-salad-props-glb-v1.zip)는 ID 9개의 시각 후보이며 기존 Kitchen34 모델 교체나 충돌 판정 대상이 아님.
4. **R40 v3:** [인계 JSON](kitchen-measurement-register-40.partial.json) / [원작 프레임 ZIP](https://drive.google.com/file/d/1INPRJ1YKlIPuI7lMwWBaUu1vLPu5skAt/view). 본편 1-5 파스타 한 표본의 화면상 가열→완료 **12.20~12.30초**, 완료→경고 **3.35~3.55초**를 추가했음. 다른 재료·탄 시점·엔진 타이머는 미확정이라 **9 PARTIAL / 31 NOT_RUN / 0 MEASURED** 유지. W에 반영할 때 공개 측정 JSON을 v3로 갱신 후 `__MEASUREMENT_READINESS__`를 별도 확인할 것. DLC 소품 6종은 계측 수치와 무관함.
