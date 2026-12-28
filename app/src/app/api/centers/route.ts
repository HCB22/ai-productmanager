import { NextResponse } from "next/server";
import { makerById, type Brand } from "@/data/repair-links";
import { searchPlaces } from "@/lib/kakao";

// 가까운 서비스센터·수리점 찾기 (카카오 로컬 키워드 검색)
// KAKAO_REST_API_KEY는 서버에만 둠. 위치(위도·경도)는 검색에만 쓰고 기록하지 않음.
// 키가 없으면 { fallback: true } → 화면에서 카카오맵 검색 링크를 보여 줌
export const runtime = "nodejs";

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
  try {
    return NextResponse.json({ fallback: false, query, places: await searchPlaces(query, key, { lat, lng }) });
  } catch {
    return NextResponse.json({ fallback: true, places: [] });
  }
}
