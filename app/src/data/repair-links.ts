// 수리처 연결 목록 (AI가 주소·번호를 만들지 않도록 고정 목록만 사용)
// ⚠️ 링크·전화번호는 2026-12-16 기준 팀 확인 필요
import type { Category } from "./faults.ts";

export type Brand = "samsung" | "lg" | "apple" | "dyson" | "other";
export type RepairRoute = "service_center" | "local_shop" | "diy";

export const BRANDS: { id: Brand; name: string }[] = [
  { id: "samsung", name: "삼성" },
  { id: "lg", name: "LG" },
  { id: "apple", name: "애플" },
  { id: "dyson", name: "다이슨" },
  { id: "other", name: "기타·모름" },
];

export const SERVICE_CENTERS: Record<Exclude<Brand, "other">, { name: string; url: string; tel?: string }> = {
  samsung: { name: "삼성전자서비스", url: "https://www.samsungsvc.co.kr", tel: "1588-3366" },
  lg: { name: "LG전자 고객지원", url: "https://www.lge.co.kr/support", tel: "1544-7777" },
  apple: { name: "Apple 지원", url: "https://support.apple.com/ko-kr", tel: "080-333-4000" },
  dyson: { name: "다이슨 고객지원", url: "https://www.dyson.co.kr/support" },
};

export const E_WASTE_PICKUP = { label: "폐가전 무상 방문수거 예약", url: "https://www.15990903.or.kr", tel: "1599-0903" };

// 옷·신발·가방을 바꿀 때: 버리지 말고 기부하거나 의류수거함으로
export const CLOTHING_DONATION: Link[] = [
  { label: "아름다운가게 물품 기증 (방문수거 가능)", url: "https://www.beautifulstore.org" },
  { label: "굿윌스토어 물품 기증", url: "https://www.goodwillstore.org" },
  { label: "옷캔 헌옷 기부 (택배·방문수거)", url: "https://www.otcan.org" },
];

const SHOP_QUERY: Record<string, string> = {
  earbuds: "이어폰 수리",
  kettle: "소형가전 수리",
  microwave: "전자레인지 수리",
  hairdryer: "소형가전 수리",
  vacuum: "청소기 수리",
  padding: "옷 수선",
  jeans: "옷 수선",
  shirt: "옷 수선",
  sneakers: "구두 수선",
  bag: "가방 수선",
};

export interface Link {
  label: string;
  url: string;
  tel?: string;
}

export function mapLinks(itemId: string): Link[] {
  const q = encodeURIComponent(`내 주변 ${SHOP_QUERY[itemId] ?? "수리점"}`);
  return [
    { label: `카카오맵에서 "${SHOP_QUERY[itemId] ?? "수리점"}" 찾기`, url: `https://map.kakao.com/?q=${q}` },
    { label: `네이버 지도에서 "${SHOP_QUERY[itemId] ?? "수리점"}" 찾기`, url: `https://map.naver.com/p/search/${q}` },
  ];
}

export function shoppingLinks(query: string): Link[] {
  const q = encodeURIComponent(query);
  return [
    { label: "네이버쇼핑", url: `https://search.shopping.naver.com/search/all?query=${q}` },
    { label: "쿠팡", url: `https://www.coupang.com/np/search?q=${q}` },
  ];
}

// AI가 고른 수리처 종류가 없거나 이상하면 코드 규칙으로 정함
export function fallbackRoute(category: Category, diy: string, hasSafety: boolean): RepairRoute {
  if (diy === "easy" && !hasSafety) return "diy";
  if (category === "clothing") return "local_shop";
  return "service_center";
}

// 바꾸기 결론일 때 연결처: 가전은 폐가전 수거, 옷·신발·가방은 기부·의류수거함
export function replaceLinks(category: Category): Link[] {
  if (category === "appliance") return [E_WASTE_PICKUP];
  const q = encodeURIComponent("내 주변 의류수거함");
  return [
    ...CLOTHING_DONATION,
    { label: `카카오맵에서 "의류수거함" 찾기`, url: `https://map.kakao.com/?q=${q}` },
    { label: `네이버 지도에서 "의류수거함" 찾기`, url: `https://map.naver.com/p/search/${q}` },
  ];
}

export const REPLACE_NOTE: Record<Category, string> = {
  appliance: "쓰던 가전은 무료로 가져가요.",
  clothing: "버리지 말고 기부해 주세요. 깨끗하면 다시 입을 분께 가고, 기부금 영수증도 받을 수 있어요. 많이 낡았으면 의류수거함에 넣어 주세요.",
};

export function repairLinks(route: RepairRoute, brand: Brand, itemId: string, category: Category): Link[] {
  if (route === "service_center" && category === "appliance" && brand !== "other") {
    const c = SERVICE_CENTERS[brand];
    return [{ label: `${c.name} 홈페이지`, url: c.url, tel: c.tel }, ...mapLinks(itemId)];
  }
  return mapLinks(itemId);
}
