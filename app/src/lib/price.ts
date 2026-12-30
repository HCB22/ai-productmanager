// 새 제품 가격을 어디서 가져올지 정함: 사용자가 적은 가격 > AI가 제품 이름으로 추정한 가격 > 모아 둔 온라인 판매 가격 > 품목 평균표
export type PriceSource = "user" | "ai" | "market" | "table";
export interface PriceRange { min: number; max: number; source: PriceSource; note?: string }
// DB market_prices 한 줄: 국가데이터처가 모은 온라인 판매 가격의 가운데 절반 (하루 한 번 자동 수집)
export interface MarketPrice { item: string; price_date: string; products: number; price_min: number; price_max: number }

// "3만", "3만원", "30,000", "3만5천", "35000원" 같은 입력을 원 단위 숫자로 바꿈. 못 읽으면 null
export function parsePrice(raw: string): number | null {
  const s = raw.replace(/[\s,원]/g, "");
  if (!s) return null;
  const m = s.match(/^(?:(\d+(?:\.\d+)?)만)?(?:(\d+)천)?(\d+)?$/);
  if (!m || (!m[1] && !m[2] && !m[3])) return null;
  const won = Math.round((m[1] ? parseFloat(m[1]) * 10000 : 0) + (m[2] ? parseInt(m[2]) * 1000 : 0) + (m[3] ? parseInt(m[3]) : 0));
  return won >= 1000 && won <= 100_000_000 ? won : null;
}

export function pickPrice(
  table: { newPriceMin: number; newPriceMax: number },
  userPrice?: number | null,
  aiGuess?: { min: number; max: number } | null,
  market?: MarketPrice | null,
): PriceRange {
  if (userPrice) return { min: userPrice, max: userPrice, source: "user" };
  // AI 추정값이 품목 평균표와 너무 동떨어지면(1/3 미만, 3배 초과) 쓰지 않음
  if (aiGuess && aiGuess.min > 0 && aiGuess.min <= aiGuess.max &&
      aiGuess.min >= table.newPriceMin / 3 && aiGuess.max <= table.newPriceMax * 3) {
    return { min: aiGuess.min, max: aiGuess.max, source: "ai" };
  }
  // 평균표와 4배 넘게 다르면 다른 상품이 섞인 값일 수 있어 쓰지 않음
  const ratio = market ? (market.price_min + market.price_max) / (table.newPriceMin + table.newPriceMax) : 0;
  if (market && market.price_min > 0 && market.price_max >= market.price_min && ratio >= 1 / 4 && ratio <= 4) {
    const [, m, d] = market.price_date.split("-").map(Number);
    return { min: market.price_min, max: market.price_max, source: "market", note: `${m}월 ${d}일, 상품 ${market.products.toLocaleString("ko-KR")}개` };
  }
  return { min: table.newPriceMin, max: table.newPriceMax, source: "table" };
}

export const PRICE_SOURCE_TEXT: Record<PriceSource, string> = {
  user: "직접 적어 주신 가격",
  ai: "제품 이름으로 AI가 추정한 가격",
  market: "온라인에서 파는 가격 (국가데이터처 자료, 너무 싸거나 비싼 것은 뺌)",
  table: "예시 가격 (공식 가격이 아니에요. 아는 가격을 적으면 그 가격으로 비교해요)",
};

// 결과 화면에서 새 제품 가격 앞에 붙이는 이름. 확인된 가격처럼 보이지 않게 어디서 온 값인지 함께 적음
export const newPriceLabel = (source: PriceSource) => ({ user: "산 값", ai: "새로 사는 값 (AI 추정)", market: "새로 사는 값 (온라인 판매가)", table: "새로 사는 값 (예시 가격)" })[source];
