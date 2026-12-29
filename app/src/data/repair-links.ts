// 수리처 연결 목록 (AI가 주소·번호를 만들지 않도록 고정 목록만 사용)
// ⚠️ 링크·전화번호는 2026-12-16 기준 팀 확인 필요
import { VISIT_FEE, type Category } from "./faults.ts";

// 제조사 A/S 표. 번호·링크는 각 회사 공식 홈페이지에서 2026-12-17에 확인함.
// verified: false 인 항목은 공식 페이지에서 번호를 직접 확인하지 못해 화면에 "확인 필요"로 표시함.
// AI는 번호를 만들지 않음: 화면의 전화번호는 이 표(또는 카카오 장소 검색 결과)에서만 나옴.
export type Brand =
  | "samsung" | "lg" | "cuckoo" | "dyson" | "cuchen" | "skmagic"
  | "coway" | "winia" | "xiaomi" | "philips" | "apple" | "other";
export type RepairRoute = "service_center" | "local_shop" | "diy";

export interface Maker {
  id: Exclude<Brand, "other">;
  name: string; // 회사 이름 (칩·화면 표시)
  center: string; // 서비스 이름
  aliases: string[]; // 사진에서 읽은 제품명·사용자가 적은 이름과 맞춰 볼 낱말 (소문자)
  tel?: string;
  telNote?: string; // 상담 시간 등
  onlineUrl: string; // 온라인 접수·지원 첫 화면
  visitUrl?: string; // 출장(방문) 수리 접수
  centerFindUrl?: string; // 센터 찾기·방문 예약
  centerQuery: string; // 가까운 센터 검색어 (카카오 장소 검색)
  visitFee?: string; // 출장비 (공식 요금 안내에서 2026-12-29에 확인). 삼성·LG는 VISIT_FEE 문장에 있음
  verified: boolean;
  source: string; // 확인한 공식 페이지
}

export const MAKERS: Maker[] = [
  { id: "samsung", name: "삼성", center: "삼성전자서비스", aliases: ["삼성", "samsung", "비스포크", "bespoke", "갤럭시", "galaxy"],
    tel: "1588-3366", telNote: "평일 9~18시, 토 9~13시", onlineUrl: "https://www.samsungsvc.co.kr",
    visitUrl: "https://www.samsungsvc.co.kr/reserve/reserveEngineer", centerFindUrl: "https://www.samsung.com/sec/digitalplaza/centerMain/?centerYn=Y",
    centerQuery: "삼성전자서비스", verified: true, source: "https://www.samsung.com/sec/support/product-repair/" },
  { id: "lg", name: "LG", center: "LG전자 서비스", aliases: ["lg", "엘지", "오브제", "objet", "퓨리케어", "트롬", "디오스", "코드제로", "그램"],
    tel: "1544-7777", telNote: "평일 9~18시 (긴급 고장 24시간)", onlineUrl: "https://www.lge.co.kr/support",
    visitUrl: "https://www.lge.co.kr/support/service-engineer-reservation", centerFindUrl: "https://www.lge.co.kr/support/visit-center-reservation",
    centerQuery: "LG전자 서비스센터", verified: true, source: "https://www.lge.co.kr/support" },
  { id: "cuckoo", name: "쿠쿠", center: "쿠쿠 고객센터", aliases: ["쿠쿠", "cuckoo"],
    tel: "1588-8899", telNote: "구매 제품 (렌탈 제품은 1577-0010)", onlineUrl: "https://www.cuckoo.co.kr",
    visitUrl: "https://www.cuckoo.co.kr/mycuckoo/bizTripAsWrite", centerFindUrl: "https://www.cuckoo.co.kr/customer/customerServiceCenterFind",
    visitFee: "쿠쿠 출장비는 2.7만원이고, 여름(6~8월)에는 3만원이에요.",
    centerQuery: "쿠쿠 서비스센터", verified: true, source: "https://www.cuckoo.co.kr" },
  { id: "dyson", name: "다이슨", center: "다이슨 고객지원", aliases: ["다이슨", "dyson", "에어랩", "airwrap", "슈퍼소닉", "supersonic"],
    tel: "1588-4253", telNote: "평일 9~18시 (수신자 부담 080-300-4253)", onlineUrl: "https://support.kr.dyson.com/supporthome.aspx",
    centerQuery: "다이슨 서비스센터", verified: true, source: "https://www.dyson.co.kr" },
  { id: "cuchen", name: "쿠첸", center: "쿠첸 고객지원", aliases: ["쿠첸", "cuchen"],
    tel: "1577-2797", onlineUrl: "https://www.cuchen.com", visitUrl: "https://www.cuchenmall.co.kr/shop/apply.php",
    visitFee: "쿠첸 출장비는 2.3만원이에요.",
    centerQuery: "쿠첸 서비스센터", verified: true, source: "https://www.cuchen.com" },
  { id: "skmagic", name: "SK매직", center: "SK매직 고객센터", aliases: ["sk매직", "skmagic", "sk magic", "에스케이매직"],
    tel: "1600-6446", onlineUrl: "https://www.skmagic.com", visitUrl: "https://www.skintellixservice.com",
    visitFee: "SK매직 출장비는 2.8만원이고, 저녁과 휴일에는 3.2만원이에요.",
    centerQuery: "SK매직 서비스센터", verified: true, source: "https://www.skmagic.com" },
  { id: "xiaomi", name: "샤오미", center: "샤오미 서비스센터", aliases: ["샤오미", "xiaomi", "미지아", "mijia", "redmi", "레드미"],
    tel: "070-8015-1154", telNote: "평일 9~18시", onlineUrl: "https://www.mi.com/kr/support/", centerFindUrl: "https://www.mi.com/kr/support/service-centre/",
    centerQuery: "샤오미 서비스센터", verified: true, source: "https://www.mi.com/kr/support/service-centre/" },
  { id: "apple", name: "애플", center: "Apple 지원", aliases: ["애플", "apple", "아이폰", "iphone", "에어팟", "airpods", "아이패드", "ipad", "맥북", "macbook"],
    tel: "080-333-4000", onlineUrl: "https://support.apple.com/ko-kr/repair", centerFindUrl: "https://getsupport.apple.com",
    centerQuery: "애플 공인 서비스센터", verified: true, source: "https://support.apple.com/ko-kr/106932" },
  { id: "coway", name: "코웨이", center: "코웨이 고객센터", aliases: ["코웨이", "coway"],
    onlineUrl: "https://www.coway.com", visitFee: "코웨이 출장비는 2.8만원이고, 휴일에는 3.3만원이에요.", centerQuery: "코웨이 서비스센터", verified: false, source: "공식 홈페이지에서 번호를 찾지 못함" },
  { id: "winia", name: "위니아", center: "위니아 고객센터", aliases: ["위니아", "winia", "딤채"],
    onlineUrl: "https://www.winia.com", visitFee: "위니아 수리를 맡는 큐에이드의 출장비는 2.8만원부터이고, 저녁·휴일과 여름에는 더 비싸요.", centerQuery: "위니아 서비스센터", verified: false, source: "공식 홈페이지에서 번호를 확인하지 못함" },
  { id: "philips", name: "필립스", center: "필립스 고객지원", aliases: ["필립스", "philips"],
    onlineUrl: "https://www.philips.co.kr/c-s/support/contact", centerQuery: "필립스 서비스센터", verified: false, source: "문의 페이지에 전화번호 없음" },
];

const MAKER_BY_ID = new Map(MAKERS.map((m) => [m.id, m]));
// 회사를 알면 그 회사 출장비를, 모르면 삼성·LG 기준을 알려 줌
export const visitFeeText = (id: Brand) => { const fee = makerById(id)?.visitFee; return fee ? `출장비가 따로 붙을 수 있어요. ${fee}` : VISIT_FEE; };
export const makerById = (id: Brand) => (id === "other" ? undefined : MAKER_BY_ID.get(id));

// 칩에는 자주 쓰는 회사만. 나머지는 사진·제품 이름으로 알아봄
export const BRANDS: { id: Brand; name: string }[] = [
  ...["samsung", "lg", "cuckoo", "dyson", "cuchen", "skmagic"].map((id) => ({ id: id as Brand, name: MAKER_BY_ID.get(id as Maker["id"])!.name })),
  { id: "other", name: "다른 회사·모름" },
];

// 애플은 휴대폰·이어폰에서만 보여 줌 (수리비가 크게 달라서 직접 고를 수 있어야 함)
export const brandsFor = (itemId: string): typeof BRANDS =>
  itemId === "smartphone" || itemId === "earbuds" ? [...BRANDS.slice(0, -1), { id: "apple", name: MAKER_BY_ID.get("apple")!.name }, BRANDS.at(-1)!] : BRANDS;

// 글(제품 이름, AI가 사진에서 읽은 제품) 속 회사 이름 찾기
export function matchBrand(text: string | undefined | null): Brand {
  const t = (text ?? "").toLowerCase();
  if (!t.trim()) return "other";
  for (const m of MAKERS) if (m.aliases.some((a) => t.includes(a))) return m.id;
  return "other";
}

// 회사 정하는 순서: 사용자가 고른 칩 > 사용자가 적은 제품 이름 > 사진에서 읽은 것(라벨 제조원·AI 제품 추정)
export function resolveBrand(chip: Brand, productName?: string, photoText?: string): { brand: Brand; from: "chip" | "name" | "photo" | "none" } {
  if (chip !== "other") return { brand: chip, from: "chip" };
  const n = matchBrand(productName);
  if (n !== "other") return { brand: n, from: "name" };
  const g = matchBrand(photoText);
  if (g !== "other") return { brand: g, from: "photo" };
  return { brand: "other", from: "none" };
}

export const CONSUMER_CENTER: Link = { label: "1372 소비자상담센터 (상담·피해구제)", url: "https://www.ccn.go.kr", tel: "1372" };

// 제조사 서비스 연결: 전화 · 출장 접수 · 센터 찾기
export function makerLinks(brand: Brand): Link[] {
  const m = makerById(brand);
  if (!m) return [];
  const check = m.verified ? "" : " (번호 확인 필요)";
  const out: Link[] = [{ label: `${m.center} 온라인 접수·안내${check}`, url: m.onlineUrl, tel: m.tel }];
  if (m.visitUrl) out.push({ label: `${m.center} 출장 수리 접수`, url: m.visitUrl });
  if (m.centerFindUrl) out.push({ label: `${m.center} 센터 찾기·방문 예약`, url: m.centerFindUrl });
  return out;
}

// 카카오맵 검색 링크 (카카오 키가 없거나 위치를 못 받을 때)
export function centerMapLink(brand: Brand): Link {
  const q = makerById(brand)?.centerQuery ?? "가전 수리";
  return { label: `카카오맵에서 "${q}" 찾기`, url: `https://map.kakao.com/?q=${encodeURIComponent(`내 주변 ${q}`)}` };
}

export const E_WASTE_PICKUP = { label: "폐가전 무상 방문수거 예약 (평일 8~18시)", url: "https://www.15990903.or.kr", tel: "1599-0903" };

// 폐가전 무상 방문수거 규칙 (출처: 강동구청 안내, 2026-12-17 확인. 지역마다 다를 수 있음)
export const E_WASTE_SOURCE = { label: "출처: 강동구청 폐가전 무상 방문수거 안내", url: "https://gangdong.go.kr/web/newportal/contents/gdp_005_004_010_004_002" };
// 높이 1m 이상 대형 가전. 목록의 나머지 가전은 모두 소형
const LARGE_APPLIANCES = new Set<string>(["tv", "fridge", "aircon", "washer"]);
export const isLargeAppliance = (itemId: string) => LARGE_APPLIANCES.has(itemId);

// 받침 있으면 "은", 없으면 "는"
export const eunNeun = (word: string) => {
  const c = word.charCodeAt(word.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? "은" : "는";
};

// 진단한 품목에 맞는 답 한 줄 + 할 일 하나 (시니어: 조건 목록 대신 답만)
export function eWasteAnswer(itemId: string, itemName: string): { text: string; action: Link } {
  if (isLargeAppliance(itemId)) {
    return { text: `${itemName}${eunNeun(itemName)} 무료로 집에 와서 가져가요.`, action: E_WASTE_PICKUP };
  }
  return {
    text: `${itemName} 1개는 가까운 주민센터 폐가전 수거함에 넣으세요.`,
    action: { label: "가까운 주민센터 찾기", url: `https://map.kakao.com/?q=${encodeURIComponent("내 주변 주민센터")}` },
  };
}

// "자세히 보기"에 접어 두는 규칙
export function eWasteRules(itemId: string): string[] {
  return [
    ...(isLargeAppliance(itemId)
      ? ["높이 1m 이상 큰 가전(TV·냉장고·에어컨·세탁기)은 1개만 있어도 무료로 가져가요."]
      : ["작은 가전을 5개 이상 모으면 집으로 와서 무료로 가져가요. 신청: 1599-0903 (평일 8~18시)"]),
    "부품을 뜯었거나 부서진 제품은 안 가져가요. 구청에 대형폐기물로 신고(유료)해 주세요.",
    "가구는 안 가져가요. 구청에 대형폐기물로 신고해 주세요.",
    "동네마다 조금 다를 수 있어요. 구청에 물어보세요.",
  ];
}

// 옷·신발·가방을 바꿀 때: 버리지 말고 기부하거나 의류수거함으로
export const CLOTHING_DONATION: Link[] = [
  { label: "아름다운가게 물품 기증 (방문수거 가능)", url: "https://www.beautifulstore.org" },
  { label: "굿윌스토어 물품 기증", url: "https://www.goodwillstore.org" },
  { label: "옷캔 헌옷 기부 (택배·방문수거)", url: "https://www.otcan.org" },
];

export const SHOP_QUERY: Record<string, string> = {
  earbuds: "이어폰 수리",
  kettle: "소형가전 수리",
  microwave: "전자레인지 수리",
  hairdryer: "소형가전 수리",
  vacuum: "청소기 수리",
  smartphone: "휴대폰 수리",
  rice_cooker: "밥솥 수리",
  fan: "선풍기 수리",
  airfryer: "소형가전 수리",
  heating_pad: "전기장판 수리",
  humidifier: "가습기 수리",
  washer: "세탁기 수리",
  fridge: "냉장고 수리",
  other_appliance: "가전 수리",
  padding: "옷 수선",
  jeans: "옷 수선",
  shirt: "옷 수선",
  sneakers: "구두 수선",
  dress_shoes: "구두 수선",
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
  appliance: "쓰던 가전은 무료로 버릴 수 있어요. 아래 규칙을 확인해 주세요.",
  clothing: "버리지 말고 기부해 주세요. 깨끗하면 다시 입을 분께 가고, 기부금 영수증도 받을 수 있어요. 많이 낡았으면 의류수거함에 넣어 주세요.",
};

export function repairLinks(route: RepairRoute, brand: Brand, itemId: string, category: Category): Link[] {
  if (route === "service_center" && category === "appliance") {
    // 표에 있는 회사: 공식 접수처 먼저. 나머지 순서(라벨·구매처·1372)는 lib/contacts.ts
    if (makerById(brand)) return [...makerLinks(brand), ...mapLinks(itemId)];
  }
  return mapLinks(itemId);
}
