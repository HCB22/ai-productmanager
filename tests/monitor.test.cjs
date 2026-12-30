// 서비스 모니터링 판단 규칙 점검 (인터넷·DB 없이). 실행: node --test tests/monitor.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
require("../preview/monitor/monitor-core.js");
const M = globalThis.FXMonitor;
// used·failed는 오래된 날부터 오늘까지 8개
const days = (used, failed = Array(8).fill(0)) => used.map((u, i) => ({ day: `2026-12-${23 + i}`, used: u, failed: failed[i], people: 3 }));
const prices = (d = "2026-12-19", skip = []) => Object.keys(M.ITEMS).filter((i) => !skip.includes(i)).map((item) => ({ item, price_date: d }));
const data = (o = {}) => ({ today: "2026-12-30", limit: 40, days: days([5, 5, 5, 5, 5, 5, 5, 5]), prices: prices(), price_run: { enabled: true, status: "success", error_code: null, hours_ago: 3 }, ...o });
const get = (o, id) => M.judge(data(o)).find((x) => x.id === id);

test("정상: 세 가지 모두 정상이고 기준이 함께 나와요", () => {
  const l = M.judge(data());
  assert.deepEqual(l.map((x) => [x.id, x.level]), [["usage", "ok"], ["fail", "ok"], ["price", "ok"]]);
  assert.ok(l.every((x) => x.rule.ok && x.rule.warn && x.value && !x.cause && !x.fix.length)); assert.match(M.headline(l), /3가지 모두 정상/);
});
test("사용량: 80%부터 경고, 갑자기 는 것과 꾸준히 많은 것을 구분해요", () => {
  const at = (n, before = 5) => get({ days: days([...Array(7).fill(before), n]) }, "usage");
  assert.equal(at(31).level, "ok"); assert.equal(at(32).level, "warn");
  assert.match(at(32).cause, /갑자기.*평균 5번.*32번/); assert.match(at(32, 30).cause, /꾸준히/); assert.match(at(32, 30).fix.join(), /유료 등급/);
  assert.match(at(40).cause, /다 써서/); assert.doesNotMatch(at(32).cause, /다 써서/);
  assert.equal(get({ limit: 100, days: days([5, 5, 5, 5, 5, 5, 5, 32]) }, "usage").level, "ok");
});
test("실패율: 20%부터 경고, 10번이 안 되면 판단하지 않아요", () => {
  const at = (used, failed) => get({ days: days(used, failed) }, "fail"), z = [0, 0, 0, 0, 0, 0, 0];
  assert.equal(at([0, 0, 0, 0, 0, 0, 0, 81], [...z, 19]).level, "ok"); assert.equal(at([0, 0, 0, 0, 0, 0, 0, 80], [...z, 20]).level, "warn");
  assert.equal(at([0, 0, 0, 0, 0, 0, 0, 1], [...z, 8]).level, "unknown"); assert.equal(at([0, 0, 0, 0, 0, 0, 0, 1], [...z, 9]).level, "warn");
  assert.equal(at([0, 2, 2, 2, 2, 2, 2, 2], [50, ...z]).level, "ok", "8일 전 실패는 빼요");
});
test("실패율의 원인: 오늘 모두 실패, 오늘 몰림, 여러 날", () => {
  const at = (used, failed) => get({ days: days(used, failed) }, "fail");
  const dead = at([0, 3, 3, 3, 3, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 5]), today = at([0, 3, 3, 3, 0, 0, 0, 3], [0, 0, 0, 0, 0, 0, 0, 5]), many = at([0, 3, 3, 3, 3, 3, 3, 3], [0, 2, 2, 2, 2, 2, 2, 1]);
  assert.match(dead.cause, /모두 실패/); assert.match(dead.fix.join(), /GEMINI_API_KEY/); assert.match(today.cause, /절반 이상이 오늘/); assert.match(many.cause, /7일/); assert.match(many.fix.join(), /GEMINI_MODELS/);
});
test("가격: 14일까지 정상, 15일이거나 없는 물건이 있으면 경고", () => {
  assert.equal(get({ prices: prices("2026-12-16") }, "price").level, "ok");
  const old = get({ prices: prices("2026-12-15") }, "price"); assert.equal(old.level, "warn"); assert.match(old.value, /6가지가 오래됨.*15일/); assert.match(old.cause, /늦게 올리고/);
  const gone = get({ prices: prices("2026-12-19", ["fan"]) }, "price"); assert.equal(gone.level, "warn"); assert.match(gone.value, /1가지는 가격이 없음/); assert.match(gone.cause, /선풍기/); assert.doesNotMatch(gone.cause, /운동화/);
  assert.match(get({ prices: [] }, "price").value, /^6가지는 가격이 없음$/);
});
test("가격의 원인: 수집 꺼짐, 실패, 멈춤을 구분해요", () => {
  const at = (r) => get({ prices: prices("2026-12-01"), price_run: r }, "price"), ok = { enabled: true, status: "success", hours_ago: 3 };
  assert.match(at({ ...ok, enabled: false }).cause, /꺼져/); assert.match(at(null).cause, /꺼져/);
  assert.match(at({ ...ok, status: "failed", error_code: "bad_key" }).cause, /실패.*키가 거절/); assert.match(at({ ...ok, status: "failed", error_code: "bad_key" }).fix[0], /DATA_GO_KR_KEY/);
  assert.match(at({ ...ok, status: "failed", error_code: "timeout" }).fix[0], /공공데이터포털/); assert.match(at({ ...ok, hours_ago: 27 }).cause, /27시간째/); assert.match(at({ enabled: true, status: null, hours_ago: null }).cause, /한 번도/);
});
test("경고에는 늘 원인과 개선 방법이 있어요", () => {
  const l = M.judge(data({ days: days([5, 5, 5, 5, 5, 5, 5, 40], [0, 0, 0, 0, 0, 0, 0, 40]), prices: prices("2026-12-01") }));
  assert.ok(l.every((x) => x.level === "warn" && x.cause && x.fix.length >= 2)); assert.match(M.headline(l), /경고 3건/);
});
test("자료가 없거나 모양이 다르면 정상이라고 하지 않아요", () => {
  for (const bad of [null, {}, [], { ...data(), days: [{ used: "5" }], prices: null }, { ...data(), days: [], today: "?" }]) assert.ok(M.judge(bad).every((x) => x.level === "unknown"), JSON.stringify(bad));
  assert.equal(get({ limit: null }, "usage").level, "unknown"); assert.match(M.headline(M.judge(data({ limit: null }))), /확인한 2가지는 정상.*1가지는 확인하지 못했어요/);
});
