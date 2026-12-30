// 모니터링 Agent의 AI 판단 서버 점검 (진짜 Gemini·Supabase에는 보내지 않음). 실행: node --test tests/agent-advise.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const BODY = { issues: [{ title: "DB가 느려요", level: "주의", evidence: "응답이 6초", steps: ["가", "나"] }], items: [{ name: "DB 연결", level: "주의", evidence: "응답이 6초" }] };
const reply = (o, ok = true, status = 200) => ({ ok, status, json: async () => ({ candidates: [{ content: { parts: [{ text: typeof o === "string" ? o : JSON.stringify(o) }] } }] }) });
const GOOD = { cause: "잠깐 붐볐어요", issue: 0, step: 1, why: "DB만 느려요" };
async function go({ body = BODY, bearer = "t", admin = "id", key = "k", replies = [reply(GOOD)] } = {}) {
  const { handle } = await import("../supabase/functions/agent-advise/core.js"), sent = [], logs = [];
  const r = await handle({ bearer, body }, { adminId: async () => admin, env: (n) => (n === "GEMINI_API_KEY" ? key : undefined), log: (x) => logs.push(x),
    fetch: async (url, o) => { const x = replies[Math.min(sent.length, replies.length - 1)]; sent.push({ url, ...o }); if (x instanceof Error) throw x; return x; } });
  return { ...r, sent, logs };
}
test("관리자가 아니거나 내용이 이상하면 AI를 부르지 않아요", async () => {
  for (const [o, s] of [[{ bearer: "" }, 401], [{ admin: null }, 403], [{ body: null }, 400], [{ body: { issues: [], items: [] } }, 400], [{ body: { issues: [{ title: "x", level: "주의", steps: [] }], items: [] } }, 400], [{ key: "" }, 503]]) {
    const r = await go(o); assert.equal(r.status, s); assert.equal(r.sent.length, 0);
  }
});
test("보낸 이상과 할 일 가운데 고른 답만 돌려줘요", async () => {
  const r = await go(); assert.equal(r.status, 200); assert.equal(r.body.step, 1); assert.equal(r.body.cause, "잠깐 붐볐어요"); assert.equal(r.sent.length, 1); assert.ok(!r.sent[0].url.includes("k="));
  for (const bad of ["글만 있어요", { ...GOOD, step: 9 }, { ...GOOD, issue: "0" }, { ...GOOD, cause: "" }]) assert.equal((await go({ replies: [reply(bad)] })).status, 502);
});
test("첫 모델이 막히거나 늦으면 다음 모델에 묻고, 모두 안 되면 502", async () => {
  const late = Object.assign(new Error("x"), { name: "TimeoutError" });
  assert.equal((await go({ replies: [reply({}, false, 429), late, reply(GOOD)] })).sent.length, 3);
  const r = await go({ replies: [reply({}, false, 503)] }); assert.equal(r.status, 502); assert.equal(r.sent.length, 4);
  assert.ok(!JSON.stringify([r.body, r.logs]).includes("DB가 느려요"));
});
