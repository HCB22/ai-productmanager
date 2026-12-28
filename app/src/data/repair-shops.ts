// 동네 수리점 (제휴) 자리
// 국내에는 동네 수리점을 모은 공식 목록이 없어서, 지금은 지도 검색·출장 기사 앱으로 연결함.
// 로드맵: 수리점 모으기 → 기준을 세워 제휴업체 선정 → 여기 등록하면 "근처 수리점" 맨 위에 보임 (추천 수수료)
import type { Category } from "./faults.ts";
import type { Link } from "./repair-links.ts";

export interface PartnerShop {
  name: string;
  area: string; // 예: "대구 남구" (지금은 지역 표시만, 거리순 정렬은 나중에)
  tel: string; // 제휴 계약 때 업체가 직접 확인해 준 번호
  url?: string;
  categories: Category[];
  itemIds?: string[]; // 비우면 그 종류 전부
  checkedAt: string; // 마지막 확인 날짜 (YYYY-MM-DD)
}

// 지금은 제휴 업체 없음
export const PARTNER_SHOPS: PartnerShop[] = [];

export function partnerLinks(category: Category, itemId: string, shops: PartnerShop[] = PARTNER_SHOPS): Link[] {
  return shops
    .filter((s) => s.categories.includes(category) && (!s.itemIds?.length || s.itemIds.includes(itemId)))
    .map((s) => ({ label: `[제휴] ${s.name} (${s.area})`, url: s.url ?? `tel:${s.tel}`, tel: s.tel }));
}

// 집으로 와 주는 수리 기사 찾기 (무거운 물건·거동이 불편한 분께 먼저)
export const HOME_VISIT: Link[] = [
  { label: "숨고에서 출장 수리 기사 찾기", url: "https://soomgo.com" },
  { label: "당근 '동네업체'에서 수리 업체 찾기", url: "https://www.daangn.com" },
];
export const HEAVY_ITEMS = new Set(["microwave", "vacuum", "washer", "fridge"]);
