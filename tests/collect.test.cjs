// 자동 수집 규칙 점검 (인터넷·DB 없이). 실행: node --test tests/collect.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const core = import("../supabase/functions/collect/core.js");
require("../preview/diagnose/weather.js");
const res = (body, status = 200, headers = {}) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers });
const KEYS = { DATA_GO_KR_KEY: "se+cret/key==", SAFETYKOREA_AUTH_KEY: "recall-key" };

// 가짜 DB와 인터넷. replies는 순서대로 쓰고 마지막 것을 되풀이
function fake({ replies = [], page = 1, keys = KEYS, rpc = {} } = {}) {
  const log = { urls: [], heads: [], slept: [], rpc: [] }; let clock = 0;
  return { log, deps: {
    now: () => clock, sleep: async (ms) => { log.slept.push(ms); clock += ms; }, env: (n) => keys[n], adminId: async (t) => (t === "admin" ? "uid-1" : null), log() {},
    fetch: async (u, o) => { log.urls.push(new URL(u)); log.heads.push(o.headers); const r = replies[Math.min(log.urls.length, replies.length) - 1]; if (r instanceof Error) throw r; return typeof r === "function" ? r(new URL(u)) : r.clone(); },
    rpc: async (name, a) => { log.rpc.push([name, a]); if (rpc[name]) return rpc[name](a); return name === "collect_begin" ? { run_id: 7, page } : name === "collect_save" ? { inserted: a.p_rows.length, updated: 0, unchanged: 0 } : null; },
  } };
}
const last = (f, name) => f.log.rpc.filter(([n]) => n === name).at(-1)?.[1];

function forecast(edit = () => {}) {
  const h = { time: [], temperature_2m: [], precipitation_probability: [], precipitation: [], snowfall: [] };
  for (let d = 0; d < 7; d++) for (let i = 0; i < 24; i++) {
    h.time.push(`${new Date(Date.UTC(2026, 11, 28 + d)).toISOString().slice(0, 10)}T${String(i).padStart(2, "0")}:00`);
    h.temperature_2m.push([8, 8, -6, 35, 8, 8, 8][d]); h.precipitation.push([0.2, 0, 0, 0, 0, 0.05, 0][d]); h.snowfall.push([0, 0.1, 0, 0, 0, 0, 0][d]); h.precipitation_probability.push([90, 50, 0, 0, 0, 70, 0][d]);
  }
  edit(h);
  return { current: { temperature_2m: 1, relative_humidity_2m: 40 }, hourly: h };
}
const all = (f = forecast) => Array.from({ length: 17 }, () => f());
const goods = (n, from = 0) => Array.from({ length: n }, (_, i) => ({ ENTE_TERM: "LG전자(주)", MODEL_TERM: `R-${from + i}A`, MONTH_CONS_PWR: "55.68", CAPA: "264.8", GRADE: "3" }));
const eep = (item, totalCount) => ({ response: { header: { resultCode: "00" }, body: { items: { item }, totalCount } } });

test("날씨: 지역 목록과 하루 판단이 진단 화면(weather.js)과 같아요", async () => {
  const { REGIONS, weatherRows } = await core;
  assert.deepEqual(REGIONS, Object.fromEntries(Object.entries(globalThis.FXWeather.REGIONS).map(([k, [, a, b]]) => [k, [a, b]])));
  const { rows, fetched } = weatherRows(all()), seoul = rows.filter((r) => r.region_id === "seoul");
  assert.equal(fetched, 119); assert.equal(rows.length, 119);
  assert.deepEqual(seoul.map((r) => r.kind), globalThis.FXWeather.parse(forecast(), Date.parse("2026-12-28T00:00:00+09:00")).days.map((d) => d.kind));
  assert.deepEqual(seoul[0], { region_id: "seoul", day: "2026-12-28", temp_min: 8, temp_max: 8, rain_mm: 1.8, snow_cm: 0, rain_prob: 90, kind: "rain" });
});
test("날씨: 빠지거나 말이 안 되는 값은 버려요", async () => {
  const { weatherRows } = await core;
  const list = all(); list[0] = forecast((h) => { h.temperature_2m[10] = null; h.precipitation[24 + 10] = -1; h.temperature_2m[48 + 10] = 999; });
  assert.equal(weatherRows(list).rows.length, 116);
  assert.throws(() => weatherRows(all().slice(1)), /지역/);
});
test("전기 사용량: 두 쪽씩 이어 받고, 끝나면 처음부터", async () => {
  const { collectOne } = await core;
  let f = fake({ replies: [res(eep(goods(100), 450)), res(eep(goods(100, 100), 450))], page: 1 });
  assert.deepEqual(await collectOne("energy_fridge", "cron", null, f.deps), { source: "energy_fridge", status: "success", inserted: 200, updated: 0, unchanged: 0 });
  assert.equal(last(f, "collect_save").p_next_page, 3);
  assert.equal(f.log.urls[0].searchParams.get("serviceKey"), KEYS.DATA_GO_KR_KEY); assert.equal(f.log.urls[1].searchParams.get("pageNo"), "2");
  f = fake({ replies: [res(eep(goods(50), 450))], page: 5 });
  await collectOne("energy_fridge", "cron", null, f.deps);
  assert.deepEqual([f.log.urls.length, last(f, "collect_save").p_next_page], [1, 1]);
  f = fake({ replies: [res({ response: { header: { resultCode: "03" } } }), res(eep(goods(100), 450))], page: 9 });  // 제품 수가 줄어 차례가 끝을 넘음
  await collectOne("energy_fridge", "cron", null, f.deps);
  assert.deepEqual([f.log.urls[1].searchParams.get("pageNo"), last(f, "collect_save").p_next_page], ["1", 2]);
});
test("한 묶음에서 겹치는 제품은 하나만 저장하고, 값이 없는 것은 버린 건수로 세요", async () => {
  const { collectOne } = await core, f = fake({ replies: [res(eep([...goods(3), goods(1)[0], { ...goods(1)[0], MONTH_CONS_PWR: "NULL" }], 5))] });
  await collectOne("energy_kimchi", "cron", null, f.deps);  // 김치냉장고는 용량 칸 이름이 달라 용량은 null
  const a = last(f, "collect_save");
  assert.deepEqual([a.p_rows.length, a.p_stats.fetched, a.p_stats.rejected, a.p_rows[0].size_l], [3, 5, 1, null]);
});
test("절반 넘게 이상하면 저장하지 않고 실패로 남겨요", async () => {
  const { collectOne } = await core, f = fake({ replies: [res(eep(goods(4).map((x) => ({ ...x, MONTH_CONS_PWR: "" })), 4))] });
  assert.equal((await collectOne("energy_fridge", "cron", null, f.deps)).error, "validation");
  assert.equal(last(f, "collect_save"), undefined); assert.equal(last(f, "collect_fail").p_stats.rejected, 4);
});
test("재시도: 5xx·429·끊김은 최대 3번, 잘못된 키와 한도 초과는 바로 멈춰요", async () => {
  const { collectOne } = await core, timeout = Object.assign(new Error("t"), { name: "TimeoutError" });
  let f = fake({ replies: [res("busy", 503), new TypeError("fetch failed"), res(all())] });
  assert.equal((await collectOne("weather", "cron", null, f.deps)).status, "success");
  assert.deepEqual(f.log.slept, [1000, 4000]); assert.deepEqual([last(f, "collect_save").p_stats.http_calls, last(f, "collect_save").p_stats.retries], [3, 2]);
  f = fake({ replies: [timeout] });
  assert.equal((await collectOne("weather", "cron", null, f.deps)).error, "timeout"); assert.equal(f.log.urls.length, 3);
  f = fake({ replies: [res("", 429, { "retry-after": "8" }), res(all())] });
  await collectOne("weather", "cron", null, f.deps); assert.deepEqual(f.log.slept, [8000]);
  for (const [code, want, calls] of [["30", "bad_key", 1], ["22", "quota", 1], ["23", "rate_limit", 3], ["99", "upstream", 1]]) {
    f = fake({ replies: [res({ response: { header: { resultCode: code, resultMsg: "X" } } })] });
    assert.equal((await collectOne("energy_fridge", "cron", null, f.deps)).error, want); assert.equal(f.log.urls.length, calls, code);
  }
});
test("키가 없으면 부르지 않고 건너뜀으로, 오류 글에는 키를 남기지 않아요", async () => {
  const { collectOne } = await core;
  let f = fake({ keys: {} });
  assert.equal((await collectOne("recalls", "manual", "u", f.deps)).status, "skipped"); assert.equal(f.log.urls.length, 0);
  f = fake({ replies: [res(`<err>${KEYS.DATA_GO_KR_KEY} ${encodeURIComponent(KEYS.DATA_GO_KR_KEY)}</err>`)] });
  await collectOne("energy_fridge", "cron", null, f.deps);
  const m = last(f, "collect_fail").p_message; assert.match(m, /\[키\] \[키\]/); assert.doesNotMatch(m, /cret/);
});
test("저장하다 실패해도 실패 기록이 남아요", async () => {
  const { collectOne } = await core, f = fake({ replies: [res(all())], rpc: { collect_save: () => { throw new Error("collect_save HTTP 400"); } } });
  assert.equal((await collectOne("weather", "cron", null, f.deps)).error, "db"); assert.equal(last(f, "collect_fail").p_code, "db");
});
test("리콜: 설명서 예시를 읽고, 키는 https 머리글로만 보내고, 낱말을 돌아가며 찾아요", async () => {
  const { collectOne, recallRows, RECALL_WORDS } = await core;
  const one = { recallUid: "3802", recallProductName: " 전기포트 ", recallBrandName: "JJ", recallModelName: "HK-1", recallInqryTel: "080-023-0456", recallCmpnySsn: "206-86-39150", recallCmpnyName: "(주)시험", publishDate: "20130418", harmDscr: null, publishActionDscr: "환급" };
  const ok = (...x) => ({ resultCode: "2000", resultMsg: "Success", resultData: x });
  assert.deepEqual(recallRows(ok(one), "kettle").rows, [{ recall_uid: "3802", item_id: "kettle", product_name: "전기포트", brand: "JJ", model: "HK-1", company: "(주)시험", published_on: "2013-04-18", defect: null, action: "환급" }]);
  assert.deepEqual(recallRows(ok({ ...one, publishDate: "20130231" }, { ...one, recallUid: "" }, null), "kettle"), { rows: [], fetched: 3 });
  assert.deepEqual(recallRows({ resultCode: "2004" }, "kettle").rows, []);
  assert.throws(() => recallRows({ resultCode: "4000" }, "kettle"), (e) => e.code === "bad_key" && !e.again);
  const seen = []; let page = 1;
  do {
    const f = fake({ replies: [res(ok(one))], page });
    await collectOne("recalls", "cron", null, f.deps);
    seen.push(...f.log.urls.map((u) => u.searchParams.get("conditionValue"))); page = last(f, "collect_save").p_next_page;
    assert.ok(f.log.urls.every((u) => u.protocol === "https:" && !u.href.includes("recall-key"))); assert.equal(f.log.heads[0].AuthKey, "recall-key");
  } while (page !== 1);
  assert.deepEqual(seen, RECALL_WORDS.map(([, w]) => w));
});
test("부르는 권한: Vault 값이나 관리자만, 관리자는 한 곳만", async () => {
  const { handle, SOURCES } = await core;
  const go = (req, o = {}) => { const f = fake({ replies: [(u) => res(u.hostname.includes("open-meteo") ? all() : eep(goods(1), 1))], rpc: { collect_secret_ok: (a) => a.p_secret === "good", ...o } }); return handle(req, f.deps).then((r) => ({ ...r, f })); };
  assert.equal((await go({ body: { action: "run" } })).status, 401);
  assert.equal((await go({ secret: "bad", bearer: "admin", body: { action: "run" } })).status, 401);
  assert.equal((await go({ bearer: "user", body: { action: "recollect", source: "weather" } })).status, 403);
  for (const body of [{ action: "run" }, { action: "recollect", source: "__proto__" }, { action: "recollect" }, null]) assert.equal((await go({ bearer: "admin", body })).status, 400);
  assert.equal((await go({ secret: "good", body: { action: "recollect", source: "weather" } })).status, 400);
  let r = await go({ bearer: "admin", body: { action: "recollect", source: "weather" } });
  assert.equal(r.status, 200); assert.deepEqual(last(r.f, "collect_begin"), { p_source: "weather", p_trigger: "manual", p_user: "uid-1" });
  assert.equal((await go({ bearer: "admin", body: { action: "recollect", source: "weather" } }, { collect_begin: () => ({ refused: "too_soon" }) })).status, 409);
  r = await go({ secret: "good", body: { action: "run" } });
  assert.deepEqual(r.body.results.map((x) => x.source), Object.keys(SOURCES));
  r = await go({ secret: "good", body: { action: "retry" } }, { collect_retry_due: () => ["weather"] });
  assert.deepEqual([r.body.results.length, last(r.f, "collect_begin").p_trigger], [1, "retry"]);
  // 한 곳의 DB 오류가 다른 곳을 막지 않아요
  r = await go({ secret: "good", body: { action: "run" } }, { collect_begin: (a) => { if (a.p_source === "weather") throw new Error("x"); return { run_id: 1, page: 1 }; } });
  assert.deepEqual(r.body.results.map((x) => x.status), ["failed", "success", "success", "failed"]); // 리콜은 가짜 답의 모양이 달라서 실패
});
