import { NextResponse } from "next/server";
import { makerById, type Brand } from "@/data/repair-links";

// 가까운 서비스센터·수리점 찾기 (카카오 로컬 키워드 검색)
// KAKAO_REST_API_KEY는 서버에만 둠. 위치(위도·경도)는 검색에만 쓰고 기록하지 않음.
// 키가 없으면 { fallback: true } → 화면에서 카카오맵 검색 링크를 보여 줌
export const runtime = "nodejs";

interface KakaoDoc {
  place_name: string;
  address_name: string;
  road_address_name: string;
  phone: string;
  place_url: string;
  distance: string;
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  const lat = Number(u.searchParams.get("lat"));
  const lng = Number(u.searchParams.get("lng"));
  const brand = (u.searchParams.get("brand") ?? "other") as Brand;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) return NextResponse.json({ fallback: true, places: [] });

  const query = makerById(brand)?.centerQuery ?? "가전 수리";
  const api = new URL("https://dapi.kakao.com/v2/local/search/keyword.json");
  api.search = new URLSearchParams({ query, x: String(lng), y: String(lat), radius: "20000", sort: "distance", size: "5" }).toString();
  try {
    const res = await fetch(api, { headers: { Authorization: `KakaoAK ${key}` }, cache: "no-store" });
    if (!res.ok) return NextResponse.json({ fallback: true, places: [] });
    const json = (await res.json()) as { documents?: KakaoDoc[] };
    const places = (json.documents ?? []).map((d) => ({
      name: d.place_name,
      address: d.road_address_name || d.address_name,
      phone: d.phone || null,
      url: d.place_url,
      distanceM: Number(d.distance) || null,
    }));
    return NextResponse.json({ fallback: false, query, places });
  } catch {
    return NextResponse.json({ fallback: true, places: [] });
  }
}
