// 모은 자료 보기: 서버가 1시간마다 모아 둔 날씨·리콜(supabase collected_* 표)을 읽어 그림으로 보여 줘요.
// 덤으로 보여 주는 정보라, 못 읽거나 아직 모은 것이 없으면 아무것도 보이지 않고 원래 기능은 그대로 돼요.
(() => {
const C = window.FOT_CONFIG || {};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
async function rows(table, query) {
  if (!C.SUPABASE_URL || !C.SUPABASE_KEY) return [];
  const r = await fetch(`${C.SUPABASE_URL}/rest/v1/${table}?${new URLSearchParams(query)}`, { headers: { apikey: C.SUPABASE_KEY }, credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`collected ${r.status}`);
  const b = await r.json();
  if (!Array.isArray(b)) throw new Error("collected format");
  return b;
}
const today = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);  // 한국 날짜

// ── 날씨: 고른 시·도의 7일. 6시간 넘게 새로 받지 못한 예보는 보여 주지 않아요
const SKY = { good: ["🌤️", "괜찮음"], rain: ["🌧️", "비"], snow: ["🌨️", "눈"], hot: ["🥵", "더움"], cold: ["🥶", "추움"] };
async function week(region) {
  // 어느 지역을 골랐는지 서버에 남지 않게 모든 지역을 받아 이 기기에서 골라요
  const list = await rows("collected_weather", { select: "region_id,day,temp_max,rain_prob,kind,fetched_at", day: `gte.${today()}`, order: "day", limit: "200" });
  return list.filter((d) => d.region_id === region && Object.hasOwn(SKY, d.kind) && Date.now() - Date.parse(d.fetched_at) < 6 * 3600e3);
}
function weekHtml(days) {
  if (!days || days.length < 3) return "";
  const name = (d) => (d.day === today() ? "오늘" : "일월화수목금토"[new Date(`${d.day}T00:00:00Z`).getUTCDay()]);
  return `<figure class="cd"><figcaption>7일 동안 비·눈 올 확률 (낮)</figcaption><ol class="cd-week">${days.map((d) => `<li><span class="cd-n">${Math.round(d.rain_prob)}%</span><span class="cd-col" aria-hidden="true"><i style="height:${Math.max(0, Math.min(100, Number(d.rain_prob) || 0))}%"></i></span><span class="cd-i" role="img" aria-label="${SKY[d.kind][1]}">${SKY[d.kind][0]}</span><b>${name(d)}</b><span>${Math.round(d.temp_max)}°</span></li>`).join("")}</ol></figure>`;
}

// ── 리콜: 같은 종류 제품의 최근 10년 국내 리콜. 고른 회사 것을 앞에
let recallList = null;
async function recalls(itemId) {
  const from = `${Number(today().slice(0, 4)) - 10}${today().slice(4)}`.replace("-02-29", "-02-28");
  // 무엇을 진단하는지 서버에 남지 않게 모두 받아 이 기기에서 골라요 (화면을 여는 동안 한 번)
  recallList ??= rows("collected_recalls", { select: "item_id,product_name,brand,model,company,published_on,defect,action", published_on: `gte.${from}`, order: "published_on.desc", limit: "1000" }).catch((e) => { recallList = null; throw e; });
  return (await recallList).filter((x) => x.item_id === itemId);
}
function recallHtml(list, words = []) {
  if (!list?.length) return "";
  const norm = (s) => String(s ?? "").replace(/\s+/g, "").toUpperCase(), keys = words.map(norm).filter((w) => w.length >= 2);
  const mine = (x) => keys.some((w) => norm(`${x.brand ?? ""}${x.company ?? ""}${x.model ?? ""}${x.product_name}`).includes(w));
  const top = [...list].sort((a, b) => mine(b) - mine(a)).slice(0, 3);
  return `<section class="section"><h2>리콜 제품인지 확인해 보세요</h2><p>같은 종류 제품의 리콜이에요. 모델명이 같으면 무료로 고치거나 돈을 돌려받을 수도 있어요.</p>
    <ul class="list">${top.map((x) => `<li><strong>${esc(x.brand || x.company || x.product_name)}</strong><span>${esc(x.product_name)}${x.model ? ` · 모델명 ${esc(x.model.length > 80 ? `${x.model.slice(0, 80)}…` : x.model)}` : ""}</span>${x.defect ? `<span>문제: ${esc(x.defect)}</span>` : ""}${x.action ? `<span>조치: ${esc(x.action)}</span>` : ""}<span class="small">${esc(x.published_on.replaceAll("-", "."))} 발표</span></li>`).join("")}</ul>
    <p class="small">출처: <a href="https://www.safetykorea.kr/" target="_blank" rel="noopener noreferrer">국가기술표준원 제품안전정보센터</a>. 여기에 없다고 리콜 대상이 아닌 것은 아니에요. 정확한 모델명은 그곳에서 다시 확인해 주세요.</p></section>`;
}
window.FXCollected = { week, weekHtml, recalls, recallHtml };
})();
