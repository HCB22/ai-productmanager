// 전기 사용량(참고): 냉장고·김치냉장고·세탁기의 모델명으로 한국에너지공단 등록 값을 찾아 비교해요. 화면은 ui.js에 있어요.
// 키는 서버(supabase/functions/energy-info)에만 있어요. 결론(고치기/바꾸기)은 바꾸지 않아요.
(() => {
// 적은 제품 이름 → 찾을 품목. 가정용이 아니거나 다른 기계면 찾지 않아요
function kindOf(name) {
  const n = String(name ?? "").replace(/\s+/g, "");
  if (/업소|상업|쇼케이스|식기|와인|화장품|신발/.test(n)) return "";
  if (/김치냉장고|딤채/.test(n)) return "kimchi";
  if (/냉장고/.test(n)) return "fridge";
  return /세탁기/.test(n) ? "washer" : "";
}
// 글 속에서 모델명처럼 보이는 것(영문+숫자)만 골라요. 이름·전화번호는 보내지 않아요
function modelIn(text) {
  return (String(text ?? "").toUpperCase().match(/[A-Z0-9][A-Z0-9\-_./()]{3,39}/g) ?? []).find((m) => /[A-Z]/.test(m) && /\d/.test(m) && !/^\d+(\.\d+)?(KG|L|W|CM|MM|KWH|V|HZ)$/.test(m)) ?? "";
}
const show = (n) => (Math.round(n * 10) / 10).toLocaleString("ko-KR");
const useText = (x) => (x.unit === "kWh_month" ? `한 달에 ${show(x.use)}kWh` : `한 번 빨 때 ${show(x.use)}Wh`);
// 같은 방식으로 잰 것끼리만 비교해요 (드럼과 일반 세탁기는 재는 방법이 달라요)
function compare(mine, next) {
  if (mine.type !== next.type || mine.unit !== next.unit) return { ok: false, text: `${mine.type}와 ${next.type}는 전기 재는 방법이 달라서 비교하지 않아요.` };
  const diff = mine.use - next.use, month = mine.unit === "kWh_month";
  const amount = month ? `한 달에 약 ${show(Math.abs(diff))}kWh, 1년이면 약 ${show(Math.round(Math.abs(diff) * 12))}kWh` : `한 번 빨 때 약 ${show(Math.abs(diff))}Wh`;
  const size = mine.size && next.size && Math.abs(mine.size - next.size) / mine.size > 0.1 ? "두 제품의 크기가 달라요. 크면 전기를 더 쓰기 쉬워요." : "";
  return { ok: true, size, text: Math.abs(diff) / mine.use < 0.03 ? "두 제품의 전기 사용량이 거의 같아요." : `새 제품이 ${amount} ${diff > 0 ? "덜" : "더"} 써요.` };
}
async function find(kind, model) {
  const C = window.FOT_CONFIG || {};
  if (!C.SUPABASE_URL || !C.SUPABASE_KEY) throw new Error("no_server");
  const r = await fetch(`${C.SUPABASE_URL}/functions/v1/energy-info`, { method: "POST", headers: { apikey: C.SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ kind, model }), signal: AbortSignal.timeout(20000) });
  const b = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(b?.items)) throw new Error(b?.error || "server");
  return b;
}
window.FXEnergy = { kindOf, modelIn, compare, useText, show, find };
})();
