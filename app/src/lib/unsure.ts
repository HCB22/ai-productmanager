// AI가 원인을 고르지 못한 까닭. 화면은 "사진에서는 고장이 안 보여요"(물건은 멀쩡해 보임)만 따로 말하고,
// 나머지(다른 물건, 목록에 맞는 원인이 없음, 모름)는 "알아보지 못했어요"로 보여 줘요.
export type UnsureWhy = "looks_ok" | null;

// 사진이 없으면 "사진에서는"이라고 말할 수 없어서 모델이 그렇게 적어도 버림
export function unsureWhy(value: unknown, hasMedia: boolean): UnsureWhy {
  return hasMedia && value === "looks_ok" ? "looks_ok" : null;
}
