// 모니터링 Agent 판단 규칙 점검 (인터넷·DB 없이). 실행: node --test tests/agent.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
require("../preview/admin/agent-core.js");
const A = globalThis.FXAgent;
const NOW = "2026-12-30T05:00:00Z", ago = (min) => new Date(Date.parse(NOW) - min * 60000).toISOString();
const src = (id, o = {}) => ({ id, name: `${id} 요금`, enabled: true, every_hours: 24, last_success: ago(60), last_run: { status: "success", started_at: ago(61) }, page: { url: "https://www.lge.co.kr/x", to_review: false }, ...o });
const dash = (o = {}) => ({ now: NOW, reports: { total: 12, paid: 9, known: 10, matched: 8 }, sources: [src("page_lg"), src("page_samsung")], ...o });
const failed = (error_code, o = {}) => src("page_lg", { last_run: { status: "failed", started_at: ago(5), error_code, ...o } });
const err = (o) => Object.assign(new Error("x"), o);
// 도구마다 답을 차례로 쓰고 마지막 것을 되풀이. 함수면 불러요
function fake(over = {}) {
  const calls = [], steps = []; let clock = 0;
  const all = { check_db: [{ ms: 100 }], check_ai: [{ ok: true }], check_verdict: [{ ok: true }], read_collect: [dash()], advise: [{ cause: "시험 원인", issue: 0, step: 0, why: "시험 까닭" }], recollect: [{ status: "success" }], ...over };
  const tools = Object.fromEntries(Object.entries(all).map(([k, list]) => [k, async (arg) => { const i = calls.filter((c) => c === k).length; calls.push(k); clock += 10; const r = list[Math.min(i, list.length - 1)]; const v = typeof r === "function" ? r(arg) : r; if (v instanceof Error) throw v; return v; }]));
  return { calls, steps, add: (ms) => { clock += ms; }, go: (o = {}) => A.run({ tools, now: () => clock, onStep: (s) => steps.push(s), ...o }) };
}
const levels = (r) => Object.fromEntries(r.items.map((i) => [i.id, i.level]));

test("정상 실행: 6가지 모두 정상이고 단계가 순서대로 남아요", async () => {
  const f = fake(), r = await f.go();
  assert.deepEqual(levels(r), { db: "ok", ai: "ok", verdict: "ok", collect: "ok", price: "ok", accuracy: "ok" });
  assert.equal(r.end, "done"); assert.equal(r.level, "ok"); assert.deepEqual(r.issues, []);
  assert.deepEqual(f.calls, ["check_db", "check_ai", "check_verdict", "read_collect"]);
  assert.equal(f.steps[0].phase, "목표"); assert.equal(f.steps[1].phase, "계획"); assert.equal(f.steps.at(-1).phase, "종료");
  assert.ok(r.items.every((i) => i.evidence));
});
test("도구 선택: 이상한 도구만 한 번 더 확인하고, 회복되면 정상이에요", async () => {
  const f = fake({ check_verdict: [{ ok: false, got: "repair" }, { ok: true }] }), r = await f.go();
  assert.deepEqual(f.calls, ["check_db", "check_ai", "check_verdict", "check_verdict", "read_collect"]);
  assert.equal(levels(r).verdict, "ok"); assert.ok(f.steps.some((s) => s.phase === "재판단"));
});
test("판정이 계속 틀리면 위험이고 대응 방안이 있어요", async () => {
  const r = await fake({ check_verdict: [{ ok: false, got: "repair" }] }).go();
  assert.equal(r.level, "danger"); assert.equal(r.issues[0].kind, "verdict_wrong"); assert.ok(r.issues[0].steps.length);
});
test("DB가 멈추면 수집 기록은 부르지 않고 '확인 못 함'이에요", async () => {
  const f = fake({ check_db: [err({ status: 503 })] }), r = await f.go();
  assert.deepEqual(f.calls, ["check_db", "check_db", "check_verdict"]);
  assert.deepEqual(levels(r), { db: "danger", ai: "unknown", verdict: "ok", collect: "unknown", price: "unknown", accuracy: "unknown" });
});
test("DB가 5초를 넘으면 주의, 5초까지는 정상이에요", async () => {
  const slow = await fake({ check_db: [{ ms: 5001 }] }).go(), edge = await fake({ check_db: [{ ms: 5000 }] }).go();
  assert.equal(levels(slow).db, "warn"); assert.equal(levels(slow).collect, "ok"); assert.equal(levels(edge).db, "ok");
});
test("수집 오류: 일시 오류만 재수집을 제안하고, 막힌 곳은 직접 확인하게 해요", async () => {
  const one = async (s) => (await fake({ read_collect: [dash({ sources: [s, src("page_samsung")] })] }).go()).issues[0];
  for (const c of ["timeout", "network", "http", "rate_limit", "db", "stopped"]) assert.equal((await one(failed(c))).recollect, "page_lg", c);
  for (const c of ["bad_key", "format", "no_key", "quota", "새 오류"]) { const i = await one(failed(c)); assert.equal(i.recollect, undefined, c); assert.ok(i.steps.length, c); }
  assert.equal((await one(failed("http", { http_status: 404 }))).recollect, undefined);
});
test("수집 멈춤: 간격 + 75분을 넘으면 이상, 모두 멈추면 하나로 묶어 위험", async () => {
  const at = (m) => src("page_lg", { last_success: ago(m) }), go = (sources) => fake({ read_collect: [dash({ sources })] }).go();
  assert.equal((await go([at(1515), src("b")])).issues.length, 0);
  assert.equal((await go([at(1516), src("b")])).issues[0].kind, "stale");
  const all = await go([at(3000), src("b", { last_success: ago(3000) }), src("c", { enabled: false, last_success: null, last_run: null })]);
  assert.deepEqual(all.issues.map((i) => i.kind), ["all_stale"]); assert.equal(all.level, "danger");
  const stuck = (m) => src("page_lg", { last_run: { status: "running", started_at: ago(m) } });
  assert.equal((await go([stuck(11), src("b")])).issues[0].kind, "stuck"); assert.equal((await go([stuck(3), src("b")])).issues.length, 0);
});
test("바뀐 요금표는 링크와 함께 알려 주고, https가 아닌 주소는 링크로 만들지 않아요", async () => {
  const go = async (url) => (await fake({ read_collect: [dash({ sources: [src("page_lg", { page: { url, to_review: true } })] })] }).go());
  const r = await go("https://www.lge.co.kr/x");
  assert.equal(levels(r).price, "warn"); assert.equal(r.issues[0].link, "https://www.lge.co.kr/x");
  assert.equal((await go("javascript:alert(1)")).issues[0].link, undefined);
});
test("정확도: 70% 미만이면 주의, 10건이 안 되면 추측하지 않아요", async () => {
  const go = async (known, matched) => levels(await fake({ read_collect: [dash({ reports: { known, matched } })] }).go()).accuracy;
  assert.equal(await go(10, 7), "ok"); assert.equal(await go(10, 6), "warn"); assert.equal(await go(9, 0), "unknown"); assert.equal(await go(0, 0), "unknown");
});
test("데이터 부족: 답의 모양이 이상하거나 수집할 곳이 없으면 정상이라고 하지 않아요", async () => {
  for (const bad of [null, {}, { now: NOW, sources: null }, { now: "?", sources: [], reports: {} }]) {
    const r = await fake({ read_collect: [bad] }).go();
    assert.equal(levels(r).collect, "unknown"); assert.equal(levels(r).price, "unknown"); assert.notEqual(r.level, "ok");
  }
  assert.equal(levels(await fake({ read_collect: [dash({ sources: [] })] }).go()).collect, "unknown");
});
test("권한: 로그인이 끝났거나 관리자가 아니면 바로 멈춰요", async () => {
  for (const [status, end] of [[401, "login"], [403, "not_admin"]]) {
    const f = fake({ read_collect: [err({ status })] }), r = await f.go();
    assert.equal(r.end, end); assert.equal(f.calls.filter((c) => c === "read_collect").length, 1); assert.equal(levels(r).collect, "unknown");
  }
});
test("승인: 승인 없이는 재수집하지 않고, 승인하면 그 한 곳만 한 뒤 다시 점검해요", async () => {
  const f = fake({ read_collect: [dash({ sources: [failed("timeout")] })] }); await f.go(); assert.ok(!f.calls.includes("recollect"));
  const seen = [], g = fake({ recollect: [(id) => { seen.push(id); return { status: "success" }; }] }), r = await g.go({ approved: "page_lg" });
  assert.deepEqual(seen, ["page_lg"]); assert.equal(g.calls[0], "recollect"); assert.equal(r.recollect.ok, true); assert.equal(r.end, "done");
  const h = fake({ recollect: [{ status: "refused", reason: "too_soon" }] }), x = await h.go({ approved: "page_lg" });
  assert.equal(x.recollect.ok, false); assert.match(x.recollect.text, /2분/); assert.equal(h.calls.filter((c) => c === "recollect").length, 1);
  await assert.rejects(A.use({ delete_all: async () => 1 }, "delete_all"), /허용/);
  await assert.rejects(A.use({ recollect: async () => 1 }, "recollect", "page_lg"), /승인/);
});
test("종료 조건: 횟수·시간 한도, 중지, 인터넷 끊김이면 부분 결과를 보여 줘요", async () => {
  let f = fake(), r = await f.go({ maxCalls: 4 });
  assert.equal(r.end, "calls"); assert.equal(f.calls.length, 2); assert.equal(levels(r).db, "ok"); assert.equal(levels(r).collect, "unknown");
  f = fake({ check_db: [() => { f.add(60000); return { ms: 100 }; }] }); r = await f.go();
  assert.equal(r.end, "time"); assert.deepEqual(f.calls, ["check_db"]);
  const stop = new AbortController(); f = fake({ check_db: [() => { stop.abort(); return { ms: 100 }; }] }); r = await f.go({ signal: stop.signal });
  assert.equal(r.end, "stopped"); assert.deepEqual(f.calls, ["check_db"]);
  f = fake(); r = await f.go({ online: false }); assert.equal(r.end, "offline"); assert.deepEqual(f.calls, []); assert.ok(r.items.every((i) => i.level === "unknown"));
  // 가장 많이 부르는 경우도 11번 안에서 끝나요
  f = fake({ check_db: [{ ms: 9000 }], check_ai: [{ ok: false }], check_verdict: [{ ok: false }], read_collect: [err({ status: 500 })] }); r = await f.go({ approved: "page_lg" });
  assert.equal(r.end, "done"); assert.equal(r.calls, 11);
});
test("위험이 먼저 오고, 복사할 글에 상태·근거·대응이 모두 있어요", async () => {
  const r = await fake({ check_verdict: [{ ok: false, got: "x" }], read_collect: [dash({ sources: [failed("timeout")] })] }).go();
  assert.deepEqual(r.issues.map((i) => i.level), ["danger", "warn"]);
  const t = A.toText(r); for (const i of r.issues) { assert.ok(t.includes(i.title)); assert.ok(t.includes(i.steps[0])); }
});
test("AI 진단 서버: 키가 없거나 답하지 않으면 위험, 로그인이 끝났으면 멈춰요", async () => {
  const go = (x) => fake({ check_ai: [x] }).go();
  const key = await go({ ok: false }), down = await go(err({ status: 500 })), out = await go(err({ status: 401 }));
  assert.equal(levels(key).ai, "danger"); assert.equal(key.issues[0].kind, "ai_no_key"); assert.equal(down.issues[0].kind, "ai_down");
  assert.equal(out.end, "login"); assert.equal(levels(out).ai, "unknown"); assert.deepEqual(out.issues, []);
});
test("Cron이 멈추면 실패한 곳이 섞여 있어도 하나로 묶어 위험, 다시 시도하고 있으면 묶지 않아요", async () => {
  const go = (sources) => fake({ read_collect: [dash({ sources })] }).go();
  const old = (id, o = {}) => src(id, { last_success: ago(7200), last_run: { status: "success", started_at: ago(7201) }, ...o });
  const bad = (min, code = "timeout", o = {}) => ({ last_run: { status: "failed", error_code: code, started_at: ago(min), ...o } });
  const kinds = async (l) => (await go(l)).issues.map((i) => i.kind);
  assert.deepEqual(await kinds([old("a"), old("b"), old("c", bad(7000))]), ["all_stale"]);
  assert.deepEqual(await kinds([old("a"), old("b", bad(5, "timeout", { trigger: "manual" }))]), ["all_stale"]);           // 사람이 누른 것은 Cron이 아님
  assert.deepEqual(await kinds([old("a", bad(20)), old("b", bad(20, "format"))]), ["retry", "moved"]);                      // Cron은 돌고 까닭이 다름
  assert.deepEqual(await kinds([src("a", bad(20)), src("b", bad(20))]), ["all_failed"]);
  assert.deepEqual(await kinds([src("a", bad(20)), src("b")]), ["retry"]);
});
test("수집 실패에도 요금표 링크가 있고, 꺼 둔 곳을 알려 줘요", async () => {
  const r = await fake({ read_collect: [dash({ sources: [failed("timeout"), src("b"), src("c", { enabled: false })] })] }).go();
  assert.equal(r.issues[0].link, "https://www.lge.co.kr/x"); assert.equal(r.issues[0].recollect, "page_lg");
  assert.match(r.items.find((i) => i.id === "collect").evidence, /꺼 둔 1곳은 보지 않아요/);
});
test("AI 판단: 이상이 있을 때만 한 번 묻고, 목록에 없는 답은 버리고, 실패해도 안내는 남아요", async () => {
  let f = fake(); await f.go(); assert.ok(!f.calls.includes("advise"));
  const bad = { check_verdict: [{ ok: false }] };
  let sent; f = fake({ ...bad, advise: [(x) => { sent = x; return { cause: "배포 실수", issue: 0, step: 1, why: "" }; }] }); let r = await f.go();
  assert.equal(f.calls.filter((c) => c === "advise").length, 1); assert.equal(r.advice.step, r.issues[0].steps[1]); assert.equal(sent.issues.length, 1); assert.match(A.toText(r), /AI 판단.*틀릴 수[\s\S]*배포 실수/);
  for (const x of [null, {}, { cause: "x", issue: 5, step: 0 }, { cause: "x", issue: 0, step: 99 }, { cause: "", issue: 0, step: 0 }, { cause: "x", issue: "__proto__", step: 0 }, err({ status: 502 })]) {
    r = await fake({ ...bad, advise: [x] }).go(); assert.equal(r.advice, null); assert.ok(r.issues[0].steps.length); assert.equal(r.end, "done");
  }
  f = fake({ check_db: [err({ status: 503 })] }); r = await f.go(); assert.ok(!f.calls.includes("advise")); assert.equal(r.advice, null);
});
