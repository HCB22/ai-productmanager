// 의류수거함 찾기 점검 (인터넷 없이). 실행: node --test tests/bins.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { execFileSync } = require("node:child_process");
global.window = {};
require("../preview/diagnose/bins.js");
const B = global.window.FXBins;
const DATA = path.join(__dirname, "../preview/diagnose/bins.json");
const data = JSON.parse(fs.readFileSync(DATA, "utf8"));

test("가까운 순서로 3곳, 자료가 없는 동네는 빈 답", () => {
  const near = B.nearest(data, { lat: 37.6069, lng: 127.0491 });  // 서울 성북구
  assert.equal(near.length, 3);
  assert.ok(near[0].dist <= near[1].dist && near[1].dist <= near[2].dist && near[2].dist < 500);
  assert.match(near[0].address, /^성북구 /);
  assert.deepEqual(B.nearest(data, { lat: 35.8562, lng: 128.6305 }), []);  // 대구 수성구: 자료 없음
});
test("2km보다 멀면 보여 주지 않아요", () => {
  const one = { bins: [[37.5, 127, "가", ""]] };
  assert.equal(B.nearest(one, { lat: 37.5179, lng: 127 }).length, 1);
  assert.equal(B.nearest(one, { lat: 37.5182, lng: 127 }).length, 0);
  assert.equal(B.nearest(one, { lat: 37.5, lng: 127.0225 }).length, 1);
  assert.equal(B.nearest(one, { lat: 37.5, lng: 127.0229 }).length, 0);
});
test("내려받기가 실패하면 다음에 다시 받아요", async () => {
  let n = 0; const old = global.fetch;
  global.fetch = async () => (++n === 1 ? { ok: false } : { ok: true, json: async () => data });
  try {
    await assert.rejects(B.find({ lat: 37.6069, lng: 127.0491 }));
    assert.equal((await B.find({ lat: 37.6069, lng: 127.0491 })).places.length, 3);
    await B.find({ lat: 37.6069, lng: 127.0491 });
    assert.equal(n, 2);
  } finally { global.fetch = old; }
});
test("올린 자료: 좌표는 한국 안, 주소가 있고, 글에 태그가 없어요", () => {
  assert.ok(data.bins.length > 10000 && data.areas.length > 40);
  for (const [lat, lng, a, h] of data.bins) assert.ok(lat > 33 && lat < 39 && lng > 124 && lng < 132 && a && !/[<>]/.test(a + h), a);
});
test("자료 만들기: 좌표 없음·한곳에 몰린 좌표·같은 곳을 빼요", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bins-"));
  const r = (addr, lat, lng, more = {}) => ({ 시도명: "서울특별시", 시군구명: "성북구", 소재지도로명주소: addr && `서울특별시 성북구 ${addr}`, 소재지지번주소: "서울특별시 성북구 석관동 1", 위도: lat, 경도: lng, 상세위치: "", 설치장소명: "", ...more });
  const records = [r("화랑로 1", "37.61", "127.06", { 상세위치: "전봇대 옆", 설치장소명: "가게" }), r("화랑로 1", "37.61", "127.06"), r("화랑로 2", "", ""), r("화랑로 3", "127.06", "37.61"),
    r("가길 1", "37.6", "127"), r("가길 2", "37.6", "127"), r("가길 3", "37.6", "127"), r("", "37.62", "127.07", { 설치장소명: "석관동 1" })];
  fs.writeFileSync(path.join(dir, "in.json"), JSON.stringify({ fields: [], records }));
  execFileSync(process.execPath, [path.join(__dirname, "../tools/build-bins.mjs"), "2026-12-30", path.join(dir, "in.json"), path.join(dir, "out.json")]);
  const out = JSON.parse(fs.readFileSync(path.join(dir, "out.json"), "utf8"));
  fs.rmSync(dir, { recursive: true });
  assert.deepEqual(out, { date: "2026-12-30", areas: ["서울특별시 성북구"], bins: [[37.61, 127.06, "성북구 화랑로 1", "전봇대 옆"], [37.62, 127.07, "성북구 석관동 1", ""]] });
});
