// GET /api/v1/centers: 주변 수리점 검색 (카카오 장소 검색). 동네 이름만으로도 찾을 수 있어서 정확한 위치가 꼭 필요하지 않아요.
import process from "node:process";
import { z } from "zod";
import { ITEMS } from "../../data/faults.ts";
import { MAKERS, makerById, SHOP_QUERY, type Brand } from "../../data/repair-links.ts";
import type { searchPlaces } from "../kakao.ts";
import { fail, invalid, type ApiResult } from "./common.ts";
import { overLimit, type TakeQuota } from "./quota.ts";

// 빈 글자는 Number("")가 0이 되므로 숫자 모양만 받음
const coord = (min: number, max: number) => z.string().regex(/^\d{1,3}(\.\d{1,10})?$/).transform(Number).pipe(z.number().min(min).max(max)).optional();
const Query = z.strictObject({
  itemId: z.string().refine((id) => ITEMS.some((i) => i.id === id)),
  brand: z.string().refine((b) => b === "other" || MAKERS.some((m) => m.id === b)).optional(),
  region: z.string().trim().regex(/^[가-힣A-Za-z0-9 ]{2,20}$/).refine((s) => !/\d{5}/.test(s)).optional(),
  lat: coord(33, 39), // 우리나라 안
  lng: coord(124, 132),
}).superRefine((q, c) => {
  const pos = q.lat !== undefined && q.lng !== undefined, half = (q.lat === undefined) !== (q.lng === undefined);
  if (half || pos === (q.region !== undefined)) c.addIssue({ code: "custom", path: [half ? (q.lat === undefined ? "lat" : "lng") : "region"] });
});

export async function handleCenters(req: Request, search: typeof searchPlaces, take: TakeQuota, key = process.env.KAKAO_REST_API_KEY): Promise<ApiResult> {
  const p = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!p.success) return invalid(p.error.issues);
  const { itemId, brand, region, lat, lng } = p.data;
  const appliance = ITEMS.find((i) => i.id === itemId)!.category === "appliance";
  const what = (appliance && brand && makerById(brand as Brand)?.centerQuery) || SHOP_QUERY[itemId];
  const query = region ? `${region} ${what}` : what;
  const mapUrl = `https://map.kakao.com/?q=${encodeURIComponent(query)}`;
  if (!key) return fail(503, "NOT_CONFIGURED", "장소 검색이 아직 준비되지 않았어요.", { mapUrl });
  if (!(await take("centers"))) return { ...overLimit(), body: { ...overLimit().body, mapUrl } };
  // 좌표는 소수점 셋째 자리(약 100m)까지만 카카오로 보냄
  const pos = lat !== undefined && lng !== undefined ? { lat: Number(lat.toFixed(3)), lng: Number(lng.toFixed(3)) } : undefined;
  try {
    return { status: 200, body: { query, places: await search(query, key, pos), mapUrl, source: "카카오 장소 검색" } };
  } catch (e) {
    console.error("v1 centers", e instanceof Error ? e.message : "");
    return fail(502, "SEARCH_FAILED", "장소를 찾지 못했어요. 지도에서 직접 찾아 주세요.", { mapUrl });
  }
}
