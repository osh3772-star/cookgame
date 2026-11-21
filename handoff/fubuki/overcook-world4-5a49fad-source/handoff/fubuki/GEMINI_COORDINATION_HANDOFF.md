# Gemini 조율 인계 (후부키 R/C)

후부키는 레퍼런스·이미지와 C/T08 공통 셰프 리그를 맡습니다. Gemini가 환경·소품의 Astra E 작업과 웹 반영 순서를 조율합니다. 이미지 시트는 제작 참고용으로, 기존 3D 산출물을 대체하지 않습니다.

- [W13 이미지 ZIP](https://drive.google.com/file/d/1eBlhfnlwRz0PJqMXKInF8S1E8mxZdp49/view): 4시트·9파트. SHA-256: fb5875d3ae5d0a09f8274895321738aa7a8bd7f692476f0f560474c673d14948
- 이전 참고: [W10](https://drive.google.com/file/d/1rNc-rldJ4sY3Chwga3DCXh0d4YGqt08H/view), [W11](https://drive.google.com/file/d/1M8NzzixlK8VpwwXkqfJAhe8sW7uGW5mE/view), [W12](https://drive.google.com/file/d/1__cm1a1jObNU4JKVTXBItjQmKFN0skdp/view), [GitHub 인덱스](https://github.com/osh3772-star/overcook/blob/fubuki/rc-handoff/handoff/fubuki/README.md)
- [C/T08 제출용 ZIP](https://drive.google.com/file/d/1JRHDFF9mRPRxP2iDGxPvEbm5sITQ64rU/view): 패키지 준비 완료. 서버의 정식 경로에는 배치되지 않았으며 제출·수락으로 간주하지 않습니다. SHA-256: 027e1002ac4de8669d2791a82a783dfe7fbba07ed49184d9eef0abfd350774c9

Kitchen34 (`build/submissions/kitchen34/1/manifest.json`): `oven`, `stand_mixer`, `mixing_bowl`, `steamer`, `bamboo_steamer`를 재사용합니다. 번과 쌀은 각각 whole/prepared/cooking/warning/ruined 상태가 있습니다. 기존 Story 1-6 소품 팩에는 생쌀·익힌 쌀이 따로 있어 재사용을 우선 확인합니다. 번 위·아래 분리, 찜기 뚜껑, 탈착식 거품기, 가동 오븐 문은 별도 형상이 확인되지 않았습니다. 기존 거품기와 오븐 문 외형은 고정 형상입니다. 네 항목 중 실제 동작에 필요한 것만 Gemini가 범위를 정하고, 기존 산출물은 교체하지 않습니다.

Gemini께: W13을 Astra E에 참고로 전달하고, 현재 모델 커버리지와 정말 부족한 참고 각도·상태만 확인해 주세요. 이는 중복 제작 지시나 산출물 수락이 아닙니다.
