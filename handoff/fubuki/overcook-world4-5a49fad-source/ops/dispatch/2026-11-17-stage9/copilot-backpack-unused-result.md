`KitchenBackpackSupply.ts`에서 사용하지 않는 private `infinite` 필드와 대입을 제거했습니다.
무한 재고 판정은 기존 `stock === null` 로직 그대로입니다.
코드 검증은 요청에 따라 실행하지 않았습니다.
구현 완료 / 검증 대기.
