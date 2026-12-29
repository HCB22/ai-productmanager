// 휴대폰·이어폰은 기종마다 수리비가 몇 배씩 달라서 기종별 값을 따로 둬요. 제품 이름(직접 적은 것, 목록에서 고른 것, AI가 알아본 것)에서 기종을 찾아 씀.
// 표에 없는 기종을 비슷한 기종으로 바꿔 부르지 않아요. 그때는 묶음(group) 범위로 보여 줘요.
import { matchBrand, type Brand } from "./repair-links.ts";

export interface ModelCost { min: number; max: number; note?: string }
export interface Model { id: string; itemId: string; brand: Brand; group: string; name: string; codes?: string[]; costs: Record<string, ModelCost> }
export interface ModelGroup { id: string; itemId: string; brand: Brand; name: string; source: string; newPriceMin: number; newPriceMax: number }
export interface ModelHit { model?: Model; group: string | null }

// 큐에이드(애플 수리 접수처) 공개 가격표 https://m.q-aid.co.kr/appleService/price (부가세 포함, 2026-12-28 확인)
const QAID_IPHONE = "큐에이드 애플 수리 가격표 (2026-12-01 기준)";
const QAID_AIRPODS = "큐에이드 애플 수리 가격표 (2025-09-22 기준)";
// 삼성전자서비스 상담 챗봇이 답한 값을 옮긴 글: 3line.co.kr (S·A·폴드, 2026-11-30), earn-on-everything.com (플립 화면, 2026-11-03)
const SAMSUNG = "삼성전자서비스 상담 답변을 옮긴 글 (2026-11 기준)";
const BUDS = "버즈 수리비를 정리한 글 (공식 확인 전)"; // solvehacks.co.kr

// 새 제품 가격: 애플·삼성 발표와 기사 (2026-12-29 확인). iPhone 18 Pro Max 219만, 17 145만 / S26 140.4만 ~ 울트라 194.7만 / 폴드8 227.8만·울트라 257.7만, 플립8 168.3만 / A17 31.9만, A37 59.8만 / 버즈4 25.9만, 프로 35.9만
const APPLE_NEW = { newPriceMin: 1150000, newPriceMax: 2190000 };
export const GROUPS: ModelGroup[] = [
  { id: "galaxy-s", itemId: "smartphone", brand: "samsung", name: "갤럭시 S", source: SAMSUNG, newPriceMin: 1403600, newPriceMax: 1947000 },
  { id: "galaxy-a", itemId: "smartphone", brand: "samsung", name: "갤럭시 A", source: SAMSUNG, newPriceMin: 319000, newPriceMax: 598400 },
  { id: "galaxy-flip", itemId: "smartphone", brand: "samsung", name: "갤럭시 Z 플립", source: SAMSUNG, newPriceMin: 1683000, newPriceMax: 1683000 },
  { id: "galaxy-fold", itemId: "smartphone", brand: "samsung", name: "갤럭시 Z 폴드", source: SAMSUNG, newPriceMin: 2278100, newPriceMax: 2577300 },
  { id: "iphone-new", itemId: "smartphone", brand: "apple", name: "아이폰 15 이후", source: QAID_IPHONE, ...APPLE_NEW },
  { id: "iphone-mid", itemId: "smartphone", brand: "apple", name: "아이폰 12~14", source: QAID_IPHONE, ...APPLE_NEW },
  { id: "iphone-old", itemId: "smartphone", brand: "apple", name: "아이폰 11 이전·SE", source: QAID_IPHONE, ...APPLE_NEW },
  { id: "buds", itemId: "earbuds", brand: "samsung", name: "갤럭시 버즈", source: BUDS, newPriceMin: 259000, newPriceMax: 359000 },
  { id: "airpods", itemId: "earbuds", brand: "apple", name: "에어팟", source: QAID_AIRPODS, newPriceMin: 199000, newPriceMax: 369000 },
];
// 기종도 묶음도 모를 때 기준으로 삼을 묶음
const DEFAULT_GROUP: Record<string, Partial<Record<Brand, string>> & { other: string }> = {
  smartphone: { apple: "iphone-new", samsung: "galaxy-s", other: "galaxy-s" },
  earbuds: { apple: "airpods", samsung: "buds", other: "buds" },
};
export const groupById = (id: string | null | undefined) => GROUPS.find((g) => g.id === id);
export const defaultGroup = (itemId: string, brand: Brand) => groupById(DEFAULT_GROUP[itemId]?.[brand] ?? DEFAULT_GROUP[itemId]?.other);

const man = (n: number) => `${(Math.round(n / 1000) / 10).toLocaleString("ko-KR")}만원`;
const one = (n: number): ModelCost => ({ min: n, max: n });

// [기종, 화면, 배터리] (만원이 아니라 천원 단위)
const iphones = (group: string, rows: [string, number, number][]): Model[] => rows.map(([v, screen, battery]) => ({
  id: `iphone-${v}`, itemId: "smartphone", brand: "apple", group, name: `아이폰 ${ko(v)}`,
  costs: { "phone-screen": one(screen * 1000), "phone-battery": one(battery * 1000) } }));
const KO: Record<string, string> = { pro: "프로", max: "맥스", plus: "플러스", mini: "미니", ultra: "울트라", air: "에어", se2: "SE 2세대", se3: "SE 3세대", xs: "XS", xr: "XR" };
function ko(v: string) { return v.split("-").map((w) => KO[w] ?? w).join(" "); }

// [기종, 모델 번호, 화면(부품 반납), 화면(부품 반납 안 함), 배터리, 바깥 화면(반납), 바깥 화면(반납 안 함)]
const galaxies = (group: string, prefix: string, rows: [string, string, number, number, number, number?, number?][]): Model[] => rows.map(([v, code, back, keep, battery, c1, c2]) => ({
  id: `galaxy-${v}`, itemId: "smartphone", brand: "samsung", group, codes: [code],
  name: `갤럭시 ${prefix}${ko(v.replace(/^(fold|flip)/, "")).replace(/^[sa]\d/, (x) => x.toUpperCase())}`,
  costs: {
    "phone-screen": { min: back, max: keep, note: `깨진 부품을 서비스센터에 반납하면 ${man(back)}, 반납하지 않으면 ${man(keep)}이에요.${c1 && c2 ? ` 바깥쪽 작은 화면만 깨졌으면 ${man(c1)} ~ ${man(c2)}이에요.` : ""}` },
    "phone-battery": one(battery),
  } }));

const unit = (n: number): ModelCost => ({ min: 90000, max: n, note: `배터리만 바꾸면 ${man(90000)}, 한쪽을 통째로 바꾸면 ${man(n)}이에요.` });

export const MODELS: Model[] = [
  ...iphones("iphone-new", [["18-pro-max", 751, 195], ["18-pro", 669, 195], ["17-pro-max", 751, 195], ["17-pro", 669, 195], ["17", 669, 158], ["17e", 488, 158], ["air", 669, 195],
    ["16-pro-max", 711, 195], ["16-pro", 638, 195], ["16-plus", 638, 158], ["16", 547, 158], ["16e", 488, 158], ["15-pro-max", 667, 158], ["15-pro", 605, 158], ["15-plus", 605, 158], ["15", 516, 158]]),
  ...iphones("iphone-mid", [["14-pro-max", 667, 158], ["14-pro", 605, 158], ["14-plus", 605, 158], ["14", 516, 158], ["13-pro-max", 571, 141], ["13-pro", 511, 141], ["13", 510, 141], ["13-mini", 418, 141],
    ["12-pro-max", 571, 141], ["12-pro", 511, 141], ["12", 511, 141], ["12-mini", 418, 141]]),
  ...iphones("iphone-old", [["11-pro-max", 571, 141], ["11", 349, 141], ["xs-max", 571, 141], ["xs", 496, 139], ["xr", 349, 141], ["8-plus", 288, 106], ["8", 268, 106], ["7-plus", 284, 106], ["7", 260, 106], ["se3", 253, 113], ["se2", 253, 113]]),
  ...galaxies("galaxy-s", "", [["s26-ultra", "s948", 352000, 397000, 95500], ["s26-plus", "s947", 268000, 315000, 79000], ["s26", "s942", 203000, 265000, 79000],
    ["s25-ultra", "s938", 322000, 395000, 81000], ["s25-plus", "s936", 252000, 315000, 76000], ["s25", "s931", 201000, 264000, 76000],
    ["s24-ultra", "s928", 323000, 396000, 76000], ["s24-plus", "s926", 254000, 317000, 79000], ["s24", "s921", 200000, 263000, 76000],
    ["s23-ultra", "s918", 308000, 384000, 79000], ["s23-plus", "s916", 208000, 275000, 76000], ["s23", "s911", 198000, 262000, 68500],
    ["s22-plus", "s906", 257000, 346000, 79500], ["s21", "g991", 254000, 374000, 69500]]),
  ...galaxies("galaxy-flip", "Z 플립", [["flip7", "f766", 414000, 568000, 146000, 129000, 160000], ["flip6", "f741", 414000, 568000, 149000, 129000, 160000]]),
  ...galaxies("galaxy-fold", "Z 폴드", [["fold7", "f966", 802000, 958000, 134000, 132000, 224000], ["fold6", "f956", 739000, 868000, 135000, 123000, 206000]]),
  ...galaxies("galaxy-a", "", [["a36", "a366", 149000, 214000, 63000], ["a32", "a325", 118000, 173000, 69500], ["a15", "a155", 91000, 131500, 59000]]),
  { id: "airpods-pro", itemId: "earbuds", brand: "apple", group: "airpods", name: "에어팟 프로 (1·2세대)", costs: { "earbuds-one-side": unit(150000), "earbuds-case": one(150000) } },
  { id: "airpods-3", itemId: "earbuds", brand: "apple", group: "airpods", name: "에어팟 3세대", costs: { "earbuds-one-side": unit(136000), "earbuds-case": one(136000) } },
  { id: "airpods-2", itemId: "earbuds", brand: "apple", group: "airpods", name: "에어팟 2세대", costs: { "earbuds-one-side": unit(120000), "earbuds-case": { min: 112000, max: 122000, note: "선으로만 충전하는 케이스는 11.2만원, 무선 충전 케이스는 12.2만원이에요." } } },
  { id: "airpods-1", itemId: "earbuds", brand: "apple", group: "airpods", name: "에어팟 1세대", costs: { "earbuds-one-side": unit(120000), "earbuds-case": one(110000) } },
  { id: "buds-3-pro", itemId: "earbuds", brand: "samsung", group: "buds", name: "갤럭시 버즈3 프로", costs: { "earbuds-one-side": one(129000), "earbuds-case": one(73000) } },
  { id: "buds-2-pro", itemId: "earbuds", brand: "samsung", group: "buds", name: "갤럭시 버즈2 프로", costs: { "earbuds-one-side": one(97000) } },
  { id: "buds-2", itemId: "earbuds", brand: "samsung", group: "buds", name: "갤럭시 버즈2", costs: { "earbuds-one-side": one(47000) } },
];

// 고르기 목록: 고른 회사 것만. 회사를 모르면 모두
export const modelsFor = (itemId: string, brand: Brand) => MODELS.filter((m) => m.itemId === itemId && (brand === "other" || m.brand === brand));

// 묶음에 든 기종들의 가장 싼 값 ~ 가장 비싼 값
export function groupCost(group: string, faultId: string): ModelCost | undefined {
  const cs = MODELS.filter((m) => m.group === group && m.costs[faultId]).map((m) => m.costs[faultId]);
  return cs.length ? { min: Math.min(...cs.map((c) => c.min)), max: Math.max(...cs.map((c) => c.max)) } : undefined;
}

const WORDS: [RegExp, string][] = [[/아이폰/g, " iphone "], [/에어팟/g, " airpods "], [/갤럭시/g, " galaxy "], [/버즈/g, " buds "], [/프로/g, " pro "], [/맥스/g, " max "], [/플러스|\+/g, " plus "], [/미니/g, " mini "],
  [/울트라/g, " ultra "], [/에어/g, " air "], [/폴드/g, " fold "], [/플립/g, " flip "], [/엣지/g, " edge "], [/세대/g, " gen "], [/[()·,/_]/g, " "]];
const hit = (id: string, group: string): ModelHit => ({ model: MODELS.find((m) => m.id === id), group });

function findPhone(t: string): ModelHit | null {
  const ip = t.match(/iphone\s*(?:(se)\s*(\d)?|(air)|(xs\s*max|xs|xr|x)(?![a-z])|(\d{1,2})(?!\d)\s*(pro\s*max|pro|plus|mini|e(?![a-z])|s(?![a-z]))?)/);
  if (ip) {
    const [, se, gen, air, x, n, v = ""] = ip;
    if (se) return hit(`iphone-se${gen ?? ""}`, "iphone-old");
    if (air) return hit("iphone-air", "iphone-new");
    if (x) return hit(`iphone-${x.replace(/\s+/g, "-").replace("xsmax", "xs-max")}`, "iphone-old");
    const kind = v.replace(/\s+/g, "").replace("promax", "pro-max");
    return hit(`iphone-${n}${kind && !/^[es]$/.test(kind) ? "-" : ""}${kind}`, +n >= 15 ? "iphone-new" : +n >= 12 ? "iphone-mid" : "iphone-old");
  }
  if (/iphone/.test(t)) return null;
  const code = t.match(/sm\s*-?\s*([sagf]\d{3})/)?.[1]; // 삼성 모델 번호 (예: SM-S921N)
  if (code) {
    const m = MODELS.find((x) => x.codes?.includes(code));
    const g = m?.group ?? (/^s|^g99/.test(code) ? "galaxy-s" : /^a/.test(code) ? "galaxy-a" : /^f9/.test(code) ? "galaxy-fold" : /^f7/.test(code) ? "galaxy-flip" : null);
    return g ? { model: m, group: g } : null;
  }
  const z = t.match(/(fold|flip)\s*(\d)?(?!\d)\s*(fe|ultra|se)?/);
  if (z) return hit(z[3] ? "" : `galaxy-${z[1]}${z[2] ?? ""}`, `galaxy-${z[1]}`);
  const g = t.match(/(?:^|[^a-z0-9])([sa])\s*(\d{2})(?![\da-df-z])\s*(ultra|plus|fe|edge|[es](?![a-z]))?/);
  return g ? hit(`galaxy-${g[1]}${g[2]}${g[3] ? `-${g[3]}` : ""}`, `galaxy-${g[1]}`) : null;
}
function findEarbuds(t: string): ModelHit | null {
  const a = t.match(/airpods\s*(pro|max)?\s*(\d)?/);
  if (a) return a[1] === "max" ? null : a[1] ? hit(+(a[2] ?? 2) <= 2 ? "airpods-pro" : "", "airpods") : hit(`airpods-${a[2] ?? ""}`, "airpods");
  const b = t.match(/buds\s*(\d)?\s*(pro|fe|plus|live)?/);
  return b ? hit(`buds-${b[1] ?? ""}${b[2] ? `-${b[2]}` : ""}`, "buds") : null;
}

// 제품 이름에서 기종 찾기. 이름에 다른 회사가 적혀 있으면 고른 회사보다 이름을 따름
export function findModel(itemId: string, text: string | null | undefined, brand: Brand): ModelHit | null {
  if (!text?.trim() || !DEFAULT_GROUP[itemId]) return null;
  const named = matchBrand(text), maker = named === "other" ? brand : named;
  if (maker !== "other" && maker !== "apple" && maker !== "samsung") return null;
  let t = text.toLowerCase();
  for (const [re, to] of WORDS) t = t.replace(re, to);
  t = t.replace(/\s+/g, " ").trim();
  if (itemId === "smartphone" && maker === "apple" && !/iphone/.test(t)) t = `iphone ${t.replace(/^(애플|apple)\s*/, "")}`;
  return itemId === "smartphone" ? findPhone(t) : findEarbuds(t);
}
