// 전국의류수거함표준데이터 JSON → preview/diagnose/bins.json
// 자료: https://www.data.go.kr/data/15139214/standard.do (무료, 매월 초 병합). 화면 아래 "JSON 다운로드"로 받은 파일을 그대로 넣어요. 활용신청·키는 필요 없어요.
// 실행: node tools/build-bins.mjs <받은 날짜 YYYY-MM-DD> <전국의류수거함표준데이터.json> [저장할 파일]
// 지도에 찍을 수 없는 줄은 빼요: 좌표가 없거나 한국 밖, 서로 다른 주소 3곳 이상이 같은 좌표(주소를 못 찾아 대신 넣은 값으로 보임).
import fs from "node:fs";
const [date, file, out = "preview/diagnose/bins.json"] = process.argv.slice(2);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") || !file) throw new Error("사용법: node tools/build-bins.mjs 날짜 자료.json");
const rows = JSON.parse(fs.readFileSync(file, "utf8")).records;
for (const k of ["시도명", "시군구명", "위도", "경도", "소재지도로명주소", "소재지지번주소", "상세위치", "설치장소명"]) if (!rows?.some((r) => k in r)) throw new Error(`항목이 바뀌었어요: ${k}`);
const clean = (s) => String(s ?? "").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim();
const flat = (s) => s.replace(/\s/g, "");
const skipped = { 좌표없음: 0, 겹친좌표: 0, 같은곳: 0 }, at = new Map(), ok = [];
for (const r of rows) {
  const lat = Number(r.위도), lng = Number(r.경도), area = clean(`${r.시도명} ${r.시군구명}`);
  if (!(lat > 33 && lat < 39 && lng > 124 && lng < 132)) { skipped.좌표없음++; continue; }
  const full = clean(r.소재지도로명주소) || clean(r.소재지지번주소), sido = clean(r.시도명);
  const sgg = clean(r.시군구명), rest = full.startsWith(sido) ? full.slice(sido.length).trim() : full;
  const addr = sgg && rest.startsWith(sgg) ? `${sgg} ${rest.slice(sgg.length).trim()}` : rest;  // "제물포구샛골로"처럼 붙은 주소 띄우기
  // 찾기 쉬운 설명: 상세위치, 없으면 설치장소명. 주소를 되풀이한 글이면 비워요
  const hint = [r.상세위치, r.설치장소명].map(clean).find((h) => h && !flat(full).includes(flat(h)) && !flat(h).includes(flat(addr))) ?? "";
  const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
  (at.get(key) ?? at.set(key, new Set()).get(key)).add(flat(addr));
  ok.push({ key, area, row: [Number(lat.toFixed(5)), Number(lng.toFixed(5)), addr, hint] });
}
const seen = new Set(), bins = [], areas = new Set();
for (const { key, area, row } of ok) {
  if (at.get(key).size >= 3) { skipped.겹친좌표++; continue; }
  if (seen.has(key)) { skipped.같은곳++; continue; }
  seen.add(key); areas.add(area); bins.push(row);
}
bins.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
fs.writeFileSync(out, JSON.stringify({ date, areas: [...areas].sort(), bins }).replace(/\],\[/g, "],\n[") + "\n");
console.log(`${rows.length}줄 → ${areas.size}개 시군구 ${bins.length}곳`, skipped, `→ ${out}`);
