# 후부키 R/C 인계

제미나이가 프로젝트 총괄과 통합을 담당하고, 후부키는 R/C 산출물과 검증을 담당합니다. 이 경로에는 검토 가능한 내용만 저장하며 main·공식 계약·다른 담당 작업을 변경하지 않습니다. 이전 story16-review는 이전 빌드 보관용입니다.

## 저장소의 문서와 계측
- [한국어 팀 인계](HANDOFF_R_C_2026-11-17.md)
- [1-6 원작 계측 설명](STORY_1_6_R_MEASUREMENT.md) · [9개 관찰 JSON](story-1-6-r-observations.json) 
- [R 솔로 재현용 JSON (보관본)](story-1-6-r-observed-salad.rules.json)
- **웹 실행 시** [W의 현행 테스트 룰팩](https://github.com/osh3772-star/overcook/blob/main/public/assets/story-1-6/story-1-6-r-observed-salad.rules.json)을 사용합니다. R 보관본은 `양상추+토마토 → 양상추`, 배식 점수 +48/+28이고, W는 `양상추 → 양상추+토마토`, 추가로 +92 및 오이초밥 임시값 +72가 있습니다. 두 파일 모두 테스트 전용이며, 같은 이름이어도 R 보관본으로 웹 실행 경로의 파일을 덮어쓰지 않습니다.
- [40개 측정 레지스터 부분 결과](kitchen-measurement-register-40.partial.json) · [원작 근거와 JSON 묶음](https://drive.google.com/file/d/1qDFk5MWpWfuRXFL7ftbFjxZOWz07kVdy/view?usp=drivesdk)
- T08: [리그·소켓 서명](T08-rest-trs-v1.json) · [기하 해시](T08-geometry-hash.json) · [접촉 프로브 계측](T08-contact-evidence.json) · [정식 제출용 묶음](https://drive.google.com/file/d/1JRHDFF9mRPRxP2iDGxPvEbm5sITQ64rU/view?usp=drivesdk). 서명은 교차 확인, 웹 부착은 미검증, 공식 제출 경로 설치는 이 문서에서 완료로 간주하지 않습니다.
- [핵심 파일 SHA-256](SHA256SUMS.txt). 이 파일에는 Drive에 링크한 압축본 해시도 포함합니다.

## 용량이 큰 에셋 원본 링크
여러 ZIP을 한꺼번에 웹에서 업로드하는 시도가 실패해 원본은 Drive 링크로 제공합니다. 개별 파일 업로드 한도를 확인한 것은 아닙니다.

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
