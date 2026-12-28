// 전기 사용량 조회 규칙 (Deno 함수와 node 시험이 같이 씀). 한국에너지공단 "에너지소비효율 등급 제품 정보" API
// https://www.data.go.kr/data/15100647/openapi.do (2026-12-28 항목 확인)
export const BASE = "https://apis.data.go.kr/B553530/eep";
// 값은 품목마다 재는 단위가 달라요: 냉장고는 한 달(kWh), 세탁기는 한 번 빨 때(Wh)
export const KINDS = {
  fridge: [{ op: "EEP_20_LIST", type: "냉장고", use: "MONTH_CONS_PWR", unit: "kWh_month", size: "CAPA", sizeUnit: "L" }],
  kimchi: [{ op: "EEP_13_LIST", type: "김치냉장고", use: "MONTH_CONS_PWR", unit: "kWh_month", size: "KIMCHI_AVAIL_CAPA", sizeUnit: "L" }],
  // 12-28 확인: 세탁기 목록은 공단 사이트에 있는 모델도 0건으로 답해요(고장으로 보임). 그래서 화면은 아직 부르지 않고 공단 검색 화면으로 이어 줘요
  washer: [
    { op: "EEP_01_LIST", type: "일반 세탁기", use: "CONS_PWR", unit: "Wh_wash", size: "STANDARD_CAPA", sizeUnit: "kg" },
    { op: "EEP_06_LIST", type: "드럼 세탁기", use: "CONS_PWR", unit: "Wh_wash", size: "STANDARD_CAPA", sizeUnit: "kg" },
  ],
};

// 모델명만 받아요: 영문·숫자·기호만, 영문과 숫자가 모두 있어야 함 (전화번호·이름·주소가 밖으로 나가지 않게)
export function cleanModel(v) {
  const m = typeof v === "string" ? v.replace(/\s+/g, "").toUpperCase() : "";
  return /^[A-Z0-9][A-Z0-9\-_./()]{3,39}$/.test(m) && /[A-Z]/.test(m) && /\d/.test(m) ? m : null;
}

// 라벨에는 등록된 이름 뒤에 ".AKOR" 같은 글자가 더 붙기도 해서, 없으면 점 앞까지만으로 한 번 더 찾아요
export function modelTries(model) {
  const short = model.split(".")[0];
  return short !== model && cleanModel(short) ? [model, short] : [model];
}

// 공공데이터포털 키는 두 모양(Encoding·Decoding)으로 나와요. 어느 쪽을 넣어도 되게 맞춰요
export const encodeKey = (k) => (/%[0-9A-F]{2}/i.test(k) ? k.trim() : encodeURIComponent(k.trim()));
export const listUrl = (op, key, model) => `${BASE}/${op}?serviceKey=${encodeKey(key)}&pageNo=1&numOfRows=20&apiType=json&q2=${encodeURIComponent(model)}`;

// "1,159(W)" "88.9(1회)(wh)" → 숫자. 0 이하나 숫자가 아니면 null (지어내지 않음)
export function num(v) {
  const m = /^\s*(\d[\d,]*(?:\.\d+)?)/.exec(String(v ?? ""));
  const n = m ? Number(m[1].replace(/,/g, "")) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

const text = (v, n) => { const s = String(v ?? "").trim(); return s && s !== "NULL" ? s.slice(0, n) : null; };

// 응답 모양: response.header.resultCode, response.body.items(.item). 결과 코드가 정상이 아니면 오류로 알려요
export function parseList(json, spec) {
  const root = json?.response ?? json, head = root?.header ?? root, body = root?.body ?? root;
  const code = String(head?.resultCode ?? "");
  if (/^0*3$/.test(code)) return []; // 03 = 자료 없음
  if (!/^0+$/.test(code)) throw new Error(`resultCode ${code || "없음"} ${String(head?.resultMsg ?? "").slice(0, 80)}`);
  const raw = body?.items?.item ?? body?.items ?? [];
  return (Array.isArray(raw) ? raw : [raw]).filter((x) => x && typeof x === "object" && text(x.MODEL_TERM, 80)).map((x) => ({
    type: spec.type, model: text(x.MODEL_TERM, 80), company: text(x.ENTE_TERM, 60),
    grade: /^[1-5]$/.test(String(x.GRADE ?? "").trim()) ? Number(x.GRADE) : null,
    use: num(x[spec.use]), unit: spec.unit, size: num(x[spec.size]), sizeUnit: spec.sizeUnit,
  })).filter((x) => x.use !== null);
}

const same = (s) => s.replace(/\s+/g, "").toUpperCase();
// 똑같은 모델이 있으면 그것만, 없으면 비슷한 것 5개까지 (사람이 고르게)
export function pickItems(items, model) {
  const seen = new Set(), uniq = items.filter((x) => { const k = `${x.type}|${same(x.model)}|${x.use}`; return !seen.has(k) && seen.add(k); });
  const exact = uniq.filter((x) => same(x.model) === model);
  return exact.length ? { exact: exact.length === 1, items: exact.slice(0, 5) } : { exact: false, items: uniq.slice(0, 5) };
}

export async function findModel(kind, model, getJson) {
  for (const name of modelTries(model)) {
    const lists = await Promise.all(KINDS[kind].map(async (spec) => parseList(await getJson(spec.op, name), spec)));
    const found = pickItems(lists.flat(), name);
    // 뒷글자를 떼고 찾은 것은 똑같은 모델이라고 말하지 않아요
    if (found.items.length) return name === model ? found : { ...found, exact: false };
  }
  return { exact: false, items: [] };
}
