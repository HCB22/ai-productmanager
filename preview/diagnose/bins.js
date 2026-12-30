// 가까운 의류수거함: bins.json(tools/build-bins.mjs로 만듦)에서 이 기기 안에서만 찾아요. 위치를 어디에도 보내지 않아요. 화면은 ui.js에 있어요.
(() => {
const MAX = 2000;  // 걸어갈 만한 거리(m). 이보다 멀면 "자료 없음"으로 보고 지도 검색으로 보내요
const rad = (d) => (d * Math.PI) / 180;
function distance(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h)));
}
function nearest(data, pos, n = 3) {
  const la = MAX / 111000, lo = la / Math.cos(rad(pos.lat));
  return data.bins
    .filter(([lat, lng]) => Math.abs(lat - pos.lat) <= la * 1.01 && Math.abs(lng - pos.lng) <= lo * 1.01)
    .map(([lat, lng, address, hint]) => ({ lat, lng, address, hint, dist: distance(pos, { lat, lng }) }))
    .filter((x) => x.dist <= MAX).sort((a, b) => a.dist - b.dist).slice(0, n);
}
let file = null;  // 처음 찾을 때 한 번만 내려받고, 실패하면 다음에 다시 받아요
function load() {
  file ??= fetch("bins.json", { signal: AbortSignal.timeout(20000) }).then((r) => { if (!r.ok) throw new Error("file"); return r.json(); }).catch((e) => { file = null; throw e; });
  return file;
}
const find = async (pos) => { const d = await load(); return { date: d.date, places: nearest(d, pos) }; };
window.FXBins = { MAX, distance, nearest, find };
})();
