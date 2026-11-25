# 후부키 R/C 인계

Astra가 유일한 프로젝트 총괄과 통합을 담당합니다. 후부키는 Orca 외부에서 R/C 에셋 제작과 검증을 독립 운영하며 Muse·Meta·Pickle을 직접 지휘합니다. Claude와 후부키는 동급입니다. Astra와 구현 워커는 통상적인 코드 검증을 실행하지 않습니다. [최신 운영 구조](../../ops/AI_OPERATING_MODEL.md) · [검수 요청서](../FUBUKI_QA_REQUEST_2026-11-17.md). 이 경로에는 검토 가능한 내용만 저장하며 main·공식 계약·다른 담당 작업을 변경하지 않습니다. 이전 story16-review는 이전 빌드 보관용입니다.

## 저장소의 문서와 계측
- [한국어 팀 인계](HANDOFF_R_C_2026-11-17.md)
- [1-6 원작 계측 설명](STORY_1_6_R_MEASUREMENT.md) · [9개 관찰 JSON](story-1-6-r-observations.json) 
- [R 솔로 재현용 JSON (보관본)](story-1-6-r-observed-salad.rules.json)
- **웹 실행 시** [W의 현행 테스트 룰팩](https://github.com/osh3772-star/overcook/blob/main/public/assets/story-1-6/story-1-6-r-observed-salad.rules.json)을 사용합니다. R 보관본은 `양상추+토마토 → 양상추`, 배식 점수 +48/+28이고, W는 `양상추 → 양상추+토마토`, 추가로 +92 및 오이초밥 임시값 +72가 있습니다. 두 파일 모두 테스트 전용이며, 같은 이름이어도 R 보관본으로 웹 실행 경로의 파일을 덮어쓰지 않습니다.
- [40개 측정 레지스터 v4 교정본](https://github.com/osh3772-star/overcook/blob/046010c3886672d5a71d99a4ac1a69460d339175/handoff/fubuki/kitchen-measurement-register-40.partial.json): 부분 관찰 11 · 미측정 29 · 확정 0. [원작 프레임 묶음](kitchen-measurement-register-40-v4-evidence.zip)은 관찰 근거 보관본이며 요약 수치는 교정 JSON을 기준으로 봅니다.
- T08: [리그·소켓 서명](T08-rest-trs-v1.json) · [기하 해시](T08-geometry-hash.json) · [접촉 프로브 계측](T08-contact-evidence.json) · [정식 제출용 묶음](https://drive.google.com/file/d/1JRHDFF9mRPRxP2iDGxPvEbm5sITQ64rU/view?usp=drivesdk). 서명은 교차 확인, 웹 부착은 미검증, 공식 제출 경로 설치는 이 문서에서 완료로 간주하지 않습니다.
- [핵심 파일 SHA-256](SHA256SUMS.txt). 이 파일에는 Drive에 링크한 압축본 해시도 포함합니다.

## 용량이 큰 에셋 원본 링크
아래 표는 Drive 원본 링크입니다. 개별 GitHub ZIP 확인이 끝난 Surf 레벨은 별도 표를 참고하세요.

| 자료 | 주소 |
|---|---|
| 1-6 원작 프레임 팩 v0.3 | [Drive](https://drive.google.com/file/d/1kJatib0OLA7w0taBX2B-6Jx4zX3g5lvW/view) |
| 기본 식재료·조리기구 10차 | [Drive](https://drive.google.com/file/d/1rNc-rldJ4sY3Chwga3DCXh0d4YGqt08H/view) |
| 피자·케이크·닭고기 11차 | [Drive](https://drive.google.com/file/d/1M8NzzixlK8VpwwXkqfJAhe8sW7uGW5mE/view) |
| 1-6 샐러드 시각 자산 12차 | [Drive](https://drive.google.com/file/d/1__cm1a1jObNU4JKVTXBItjQmKFN0skdp/view) |
| 분리 부품 이미지 13차 | [Drive ZIP](https://drive.google.com/file/d/1eBlhfnlwRz0PJqMXKInF8S1E8mxZdp49/view) · [검증·인계](IMAGE_WAVE_13.md) |
| 전체 맵·이미지 | [Drive 폴더](https://drive.google.com/drive/folders/1XbkhjZOaXDvDkWxhkQzKHTiJE3TivZHJ) |
| 캐릭터 모델 | [Drive 폴더](https://drive.google.com/drive/folders/1Nn3MIyGQDM21175ZwWCj05v9irHqiuAB) |
| Kevin 5 콘셉트 | [Drive](https://drive.google.com/file/d/1wln0jF4BJSHM_N0OSKM0D_8QRid1QEpw/view) |
| Surf ’n’ Turf 1-1~1-4 | [Drive](https://drive.google.com/file/d/1qYxH2JUfa7e_R3T22V8Ju3vRE0Jozcuu/view) |

## Surf ’n’ Turf 이미지 인계
시안은 모델링 참고용입니다. 원작 프레임과 픽셀 대조, 실제 치수·동작, 게임 반입은 별도 검증이 필요합니다. 서버 PC의 `handoff/fubuki`에서 15·17·18·19차 인계 문서는 확인했지만 **이미지 ZIP 저장은 확인되지 않았습니다**.

| 레벨 | 현재 인계 | 이미지 ZIP |
|---|---|---|
| 2-1 케밥·그릴 | 14차 v2 | [GitHub](surf-n-turf-world2-wave14-v2.zip) |
| 2-2 케밥 뗏목 | [17차 문서](IMAGE_WAVE_17.md) | [GitHub](surf-n-turf-2-2-wave17.zip) |
| 2-3 외곽 순환벨트 | [15차 교정 문서](IMAGE_WAVE_15.md) | [GitHub](surf-n-turf-2-3-wave15.zip) |
| 2-4 케이크 좌우 분업 | [18차 교정 문서](IMAGE_WAVE_18.md) | [GitHub](surf-n-turf-2-4-layout-correction-wave18.zip) |
| 3-1 군중 통행 | [19차 문서](IMAGE_WAVE_19.md) | [GitHub](surf-n-turf-3-1-wave19.zip) |

- [16차 상하 배치](IMAGE_WAVE_16.md)는 보관본입니다. 2-4 작업에는 18차 교정본을 사용합니다.
- [PS4 플레이 근거 보강](SURF_PS4_EVIDENCE_NOTES.md)
