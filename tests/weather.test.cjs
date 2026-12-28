// 날씨 판단 규칙 점검 (브라우저·인터넷 필요 없음): node --test tests/weather.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
require("../preview/diagnose/weather.js");
const { REGIONS, url, parse, plan, hintKind, hint } = globalThis.FXWeather;

const at = (s) => Date.parse(`${s}:00+09:00`);
// set(날짜 순서, 시) → 바꿀 값
function forecast(start, set = () => ({}), current = {}) {
  const hourly = { time: [], temperature_2m: [], precipitation_probability: [], precipitation: [], snowfall: [] };
  for (let n = 0; n < 7; n++) for (let hr = 0; hr < 24; hr++) {
    const v = { temp: 15, prob: 0, rain: 0, snow: 0, ...set(n, hr) };
    hourly.time.push(`${new Date(Date.parse(start + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10)}T${String(hr).padStart(2, "0")}:00`);
    hourly.temperature_2m.push(v.temp); hourly.precipitation_probability.push(v.prob); hourly.precipitation.push(v.rain); hourly.snowfall.push(v.snow);
  }
  return { current: { temperature_2m: 15, relative_humidity_2m: 50, ...current }, hourly };
}
const MON = "2026-12-28";
const see = (set, now = `${MON}T10:00`, start = MON) => plan(parse(forecast(start, set), at(now)));

test("맑으면 오늘 가라고 해요", () => {
  const p = see();
  assert.equal(p.goToday, true);
  assert.match(p.advice, /다녀오기 좋아요/);
  assert.match(p.sub, /전화/);
});
test("비가 오면 가장 가까운 맑은 날을 알려 줘요", () => {
  const p = see((n) => (n < 2 ? { rain: 1, prob: 90 } : {}));
  assert.match(p.head, /비/);
  assert.equal(p.advice, "모레가 가기 좋아요.");
  assert.equal(see((n) => (n < 3 ? { rain: 1 } : {})).advice, "목요일이 가기 좋아요.");
});
test("새벽·지나간 비는 상관하지 않아요", () => {
  assert.equal(see((n, h) => (h < 9 || h >= 18 ? { rain: 5, prob: 100 } : {})).goToday, true);
  assert.equal(see((n, h) => (n === 0 && h < 13 ? { rain: 5 } : {}), `${MON}T13:20`).goToday, true);
});
test("확률만 높고 양이 없으면 비로 보지 않아요", () => assert.equal(see(() => ({ prob: 80 })).goToday, true));
test("눈·더위·추위도 알려 줘요", () => {
  assert.match(see((n) => (n ? {} : { snow: 0.2 })).head, /눈/);
  assert.match(see((n) => (n ? {} : { temp: 34 })).head, /더워요 \(낮 최고 34도\)/);
  assert.match(see((n) => (n ? {} : { temp: -7 })).head, /추워요 \(낮 최고 영하 7도\)/);
});
test("일요일과 공휴일은 권하지 않아요", () => {
  const sun = see(undefined, "2027-01-03T10:00", "2027-01-03");
  assert.match(sun.head, /일요일이라 쉬는 곳/);
  assert.equal(sun.advice, "내일이 가기 좋아요.");
  assert.doesNotMatch(sun.sub, /전화로 먼저/);
  // 1/1(금)은 건너뛰고 토요일
  const p = see((n) => (n < 4 ? { rain: 2 } : {}));
  assert.equal(p.advice, "토요일이 가기 좋아요.");
  assert.match(p.sub, /일찍 닫는/);
});
test("늦은 시간이면 다음 날을 알려 줘요 (18시가 지나 오늘 자료가 없어도)", () => {
  for (const t of ["17:10", "21:00"]) { const p = see(undefined, `${MON}T${t}`); assert.match(p.head, /늦었어요/); assert.equal(p.advice, "내일이 가기 좋아요."); }
});
test("계속 나쁘면 출장 수리를 물어보라고 해요", () => assert.match(see(() => ({ rain: 2 })).sub, /출장/));
test("기기 시간대가 달라도 한국 날짜로 봐요", () => {
  assert.equal(parse(forecast(MON), Date.parse("2026-12-27T16:00:00Z")).days[0].dow, 1);
});
test("답이 이상하면 오류로 처리해요", () => {
  for (const bad of [null, {}, { hourly: { time: [] } }, { ...forecast(MON), current: {} }, forecast(MON, () => ({ temp: null })), forecast(MON, () => ({ temp: "<b>1</b>" }))]) assert.throws(() => parse(bad, at(`${MON}T10:00`)));
});
test("좌표는 약 10km로 뭉개서 보내요", () => {
  const u = new URL(url(35.85812, 128.63987));
  assert.deepEqual([u.origin, u.searchParams.get("latitude"), u.searchParams.get("longitude")], ["https://api.open-meteo.com", "35.9", "128.6"]);
  assert.equal(Object.keys(REGIONS).length, 17);
});
test("날씨와 상관있는 증상에만, 그 날씨일 때만 안내해요", () => {
  const w = (c) => parse(forecast(MON, undefined, c), at(`${MON}T10:00`));
  const bat = hintKind({ category: "appliance", itemId: "smartphone", faultId: "phone-battery" });
  assert.match(hint(bat, w({ temperature_2m: -5 })), /영하 5도/);
  assert.doesNotMatch(hint(bat, w({ temperature_2m: -0.3 })), /영하|-0/);
  assert.equal(hint(bat, w({ temperature_2m: 12 })), "");
  assert.equal(hintKind({ category: "appliance", itemId: "kettle", faultId: "kettle-switch", symptom: "전원이 안 켜져요" }), "");
  assert.equal(hintKind({ category: "appliance", itemId: "earbuds", faultId: "earbuds-case", symptom: "배터리가 금방 닳아요" }), "battery");
  const damp = hintKind({ category: "clothing", itemId: "bag", faultId: "bag-strap", symptom: "가방이 눅눅해요" });
  assert.ok(hint(damp, w({ relative_humidity_2m: 85 })));
  assert.equal(hint(damp, w({ relative_humidity_2m: 40 })), "");
  assert.equal(hintKind({ category: "clothing", itemId: "sneakers", faultId: "sneakers-sole" }), "sole");
});
