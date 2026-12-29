// 자동 수집 규칙 점검 (인터넷·DB 없이). 실행: node --test tests/collect.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const core = import("../supabase/functions/collect/core.js");
const res = (body, status = 200, headers = {}) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers });

// 가짜 DB와 인터넷. replies는 순서대로 쓰고 마지막 것을 되풀이
function fake({ replies = [], page = 1, rpc = {} } = {}) {
  const log = { urls: [], heads: [], slept: [], rpc: [] }; let clock = 0;
  return { log, deps: {
    now: () => clock, sleep: async (ms) => { log.slept.push(ms); clock += ms; }, env() {}, adminId: async (t) => (t === "admin" ? "uid-1" : null), log() {},
    fetch: async (u, o) => { log.urls.push(new URL(u)); log.heads.push(o.headers); const r = replies[Math.min(log.urls.length, replies.length) - 1]; if (r instanceof Error) throw r; return typeof r === "function" ? r(new URL(u)) : r.clone(); },
    rpc: async (name, a) => { log.rpc.push([name, a]); if (rpc[name]) return rpc[name](a); return name === "collect_begin" ? { run_id: 7, page } : name === "collect_save" ? { inserted: a.p_rows.length, updated: 0, unchanged: 0 } : null; },
  } };
}
const last = (f, name) => f.log.rpc.filter(([n]) => n === name).at(-1)?.[1];

const page = (list, extra = "") => `<html><head><style>.a{margin:9,999px}</style><script>var p="1,234"</script></head><body>${extra}${list.map((x) => `<td class="n">${x}원</td>`).join("")}<!-- 7,777 --></body></html>`;
const FEES = ["25,000", "30,000", "33,000", "1,536,000"];

test("요금표: 보이는 금액만 세고, 금액이 바뀔 때만 지문이 달라져요", async () => {
  const { pageRow } = await core, opt = { url: "https://x.test/", least: 4 }, print = async (h) => (await pageRow(h, opt)).rows[0].fingerprint;
  const { rows, fetched } = await pageRow(page(FEES), opt);
  assert.equal(fetched, 1); assert.equal(rows[0].amounts, 4); assert.match(rows[0].fingerprint, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(JSON.stringify(rows), /25,?000/);   // 가격은 저장하지 않아요
  assert.equal(await print(page(FEES, "<p>새해 인사 2027년, 상담 1588-3366</p>")), rows[0].fingerprint);
  assert.notEqual(await print(page(["25,000", "30,000", "33,000", "1,537,000"])), rows[0].fingerprint);
  await assert.rejects(pageRow("<p>점검 중이에요. 10,000</p>", opt), (e) => e.code === "format" && !e.again);
  // 쇼핑몰 첫 화면으로 넘어가면 상품 가격을 요금으로 저장하지 않아요
  const shop = { ...opt, least: 1, word: "출장비" };
  await assert.rejects(pageRow(page(FEES), shop), (e) => e.code === "format"); assert.equal((await pageRow(page(["23,000"], "출장비"), shop)).rows[0].amounts, 1);
});
test("재시도: 5xx·429·끊김은 최대 3번, 막힌 곳은 바로 멈춰요", async () => {
  const { collectOne } = await core, timeout = Object.assign(new Error("t"), { name: "TimeoutError" }), ok = () => res(page(FEES));
  let f = fake({ replies: [res("busy", 503), new TypeError("fetch failed"), ok()] });
  assert.equal((await collectOne("page_lg", "cron", null, f.deps)).status, "success");
  assert.deepEqual(f.log.slept, [1000, 4000]); assert.deepEqual([last(f, "collect_save").p_stats.http_calls, last(f, "collect_save").p_stats.retries], [3, 2]);
  assert.match(f.log.heads[0]["User-Agent"], /gochiljido/);
  f = fake({ replies: [timeout] });
  assert.equal((await collectOne("page_lg", "cron", null, f.deps)).error, "timeout"); assert.equal(f.log.urls.length, 3);
  f = fake({ replies: [res("", 429, { "retry-after": "8" }), ok()] });
  await collectOne("page_lg", "cron", null, f.deps); assert.deepEqual(f.log.slept, [8000]);
  f = fake({ replies: [res("no", 403)] });
  assert.equal((await collectOne("page_lg", "cron", null, f.deps)).error, "bad_key"); assert.equal(f.log.urls.length, 1); assert.equal(last(f, "collect_fail").p_stats.http_status, 403);
});
test("저장하다 실패해도 실패 기록이 남아요", async () => {
  const { collectOne } = await core, f = fake({ replies: [res(page(FEES))], rpc: { collect_save: () => { throw new Error("collect_save HTTP 400"); } } });
  assert.equal((await collectOne("page_lg", "cron", null, f.deps)).error, "db"); assert.equal(last(f, "collect_fail").p_code, "db");
});
test("부르는 권한: Vault 값이나 관리자만, 관리자는 한 곳만", async () => {
  const { handle, SOURCES } = await core;
  const go = (req, o = {}) => { const f = fake({ replies: [() => res(page(Array(120).fill("1,000"), "출장비 수선 재박음질 수리 금액"))], rpc: { collect_secret_ok: (a) => a.p_secret === "good", ...o } }); return handle(req, f.deps).then((r) => ({ ...r, f })); };
  assert.equal((await go({ body: { action: "run" } })).status, 401);
  assert.equal((await go({ secret: "bad", bearer: "admin", body: { action: "run" } })).status, 401);
  assert.equal((await go({ bearer: "user", body: { action: "recollect", source: "page_lg" } })).status, 403);
  for (const body of [{ action: "run" }, { action: "recollect", source: "__proto__" }, { action: "recollect" }, null]) assert.equal((await go({ bearer: "admin", body })).status, 400);
  assert.equal((await go({ secret: "good", body: { action: "recollect", source: "page_lg" } })).status, 400);
  let r = await go({ bearer: "admin", body: { action: "recollect", source: "page_lg" } });
  assert.equal(r.status, 200); assert.deepEqual(last(r.f, "collect_begin"), { p_source: "page_lg", p_trigger: "manual", p_user: "uid-1" });
  assert.equal((await go({ bearer: "admin", body: { action: "recollect", source: "page_lg" } }, { collect_begin: () => ({ refused: "too_soon" }) })).status, 409);
  r = await go({ secret: "good", body: { action: "run" } });
  assert.deepEqual(r.body.results.map((x) => x.source), Object.keys(SOURCES));
  r = await go({ secret: "good", body: { action: "retry" } }, { collect_retry_due: () => ["page_lg"] });
  assert.deepEqual([r.body.results.length, last(r.f, "collect_begin").p_trigger], [1, "retry"]);
  // 한 곳의 DB 오류가 다른 곳을 막지 않아요
  r = await go({ secret: "good", body: { action: "run" } }, { collect_begin: (a) => { if (a.p_source === "page_lg") throw new Error("x"); return { run_id: 1, page: 1 }; } });
  assert.deepEqual(r.body.results.filter((x) => x.status !== "success").map((x) => x.source), ["page_lg"]); assert.equal(r.body.results.length, 10);
});
