// 카카오 로컬 키워드 장소 검색. 키는 서버에만 두고, 위치는 검색에만 쓰고 기록하지 않아요. 실패하면 오류를 던져요.
interface KakaoDoc {
  place_name: string;
  address_name: string;
  road_address_name: string;
  phone: string;
  place_url: string;
  distance: string;
}
export interface Place { name: string; address: string; phone: string | null; url: string; distanceM: number | null }

export async function searchPlaces(query: string, key: string, pos?: { lat: number; lng: number }): Promise<Place[]> {
  const api = new URL("https://dapi.kakao.com/v2/local/search/keyword.json");
  api.search = new URLSearchParams({ query, size: "5", ...(pos && { x: String(pos.lng), y: String(pos.lat), radius: "20000", sort: "distance" }) }).toString();
  const res = await fetch(api, { headers: { Authorization: `KakaoAK ${key}` }, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`kakao ${res.status}`);
  const json = (await res.json()) as { documents?: KakaoDoc[] };
  return (json.documents ?? []).map((d) => ({
    name: d.place_name,
    address: d.road_address_name || d.address_name,
    phone: d.phone || null,
    url: d.place_url,
    distanceM: Number(d.distance) || null,
  }));
}
