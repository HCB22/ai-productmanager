// AI 도우미 화면 점검: 가짜 서버 답으로 시험판을 실제 브라우저에서 열어 봐요. 진짜 서버에는 보내지 않아요.
// 실행: node --test tests/assistant-ui.test.cjs (playwright 필요)
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), BASE = "https://hcb22.github.io/ai-productmanager/";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json" };
const session = { access: "a.b.c", refresh: "r", uid: "00000000-0000-4000-8000-000000000001", exp: Date.now() + 3600e3 };
const store = (on) => ({ "fot-nick": "시험이", "fot-consent": { v: "v2", save: false }, "fot-sb-session": session, ...(on === null ? {} : { "fot-ai": { v: "v5", on } }) });
const ANSWER = { kind: "answer", answer: "물이 안 빠진다는 표시예요. 배수 필터를 청소해 보세요.", sources: [{ documentId: "GCJ-DOC-06", title: "세탁기·냉장고 오류 코드 안내", heading: "LG 드럼세탁기 OE: 물이 안 빠져요", links: [{ title: "LG전자 드럼세탁기 에러코드 안내", url: "https://www.lge.co.kr/support/solutions-1001261" }] }] };
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });
async function open(t, { on = true, reply = () => ({ json: ANSWER }), symptom = "물 안 빠짐", item = "washer" } = {}) {
  const ctx = await browser.newContext({ locale: "ko-KR", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  t.after(() => ctx.close());
  const page = await ctx.newPage(), asked = [], consents = [], errors = [];
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) if (!localStorage.getItem(k)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); }, store(on));
  await ctx.route("**/*", async (route) => {
    const q = route.request(), u = new URL(q.url()), headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (u.href.startsWith(BASE)) { const f = path.join(ROOT, u.pathname.slice(new URL(BASE).pathname.length)); return route.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] }); }
    if (q.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (u.pathname.endsWith("/rag-assistant")) { asked.push(q.postDataJSON()); return route.fulfill({ headers, ...(await reply(q.postDataJSON(), asked.length)) }); }
    if (u.pathname.endsWith("/ai-diagnose")) return route.fulfill({ headers, status: 502, json: { error: "upstream" } });
    if (u.pathname.endsWith("/consents")) { consents.push(q.postDataJSON()); return route.fulfill({ headers, status: 201, body: "" }); }
    if (u.hostname.endsWith("supabase.co")) return route.fulfill({ headers, json: [] });
    return route.fulfill({ headers, contentType: /css/.test(u.href) ? "text/css" : MIME[".js"], body: "" });
  });
  await page.goto(BASE + "preview/diagnose/index.html");
  t.after(() => assert.deepEqual(errors, []));
  await page.click("[data-go='s1']"); await page.click("[data-cat='appliance']"); await page.click(`[data-item='${item}']`);
  await page.click("#s1Next"); await page.click(".next[data-go='s3']"); await page.fill("#symptom", symptom); await page.click("#run");
  if (on === null) await page.click("[data-go='aiNo']");
  await page.waitForSelector(".verdict", { timeout: 60000 });
  const box = page.locator("details.ask");
  return { page, asked, consents, box, ask: async (q) => { if (!(await box.evaluate((n) => n.open))) await box.locator("summary").click(); await page.fill("#askQ", q); await page.click("[data-go='ask']"); } };
}
test("질문하면 답, AI 고지, 문서 제목과 출처를 보여 주고 결론과 다른 칸은 그대로예요", async (t) => {
  const { page, asked, consents, box, ask } = await open(t), title = await page.locator(".verdict h1").innerText();
  assert.equal(await box.evaluate((n) => n.open), false); assert.equal(asked.length, 0);
  await ask("OE가 떠요"); await box.getByText("물이 안 빠진다는 표시예요").waitFor();
  assert.deepEqual(asked, [{ question: "OE가 떠요", itemId: "washer", brand: "other" }]);
  assert.ok(consents.some((c) => c.purpose === "ai_analysis" && c.version === "v5"));
  assert.match(await box.innerText(), /AI가 만든 답변이며 틀릴 수 있습니다/); assert.match(await box.innerText(), /세탁기·냉장고 오류 코드 안내/); assert.match(await box.innerText(), /문서 ID: GCJ-DOC-06/);
  assert.equal(await box.locator("a", { hasText: "LG전자 드럼세탁기" }).getAttribute("href"), "https://www.lge.co.kr/support/solutions-1001261");
  assert.equal(await page.locator(".verdict h1").innerText(), title); assert.equal(await page.inputValue("#askQ"), "OE가 떠요");
  if (process.env.SHOT) await box.screenshot({ path: process.env.SHOT });
});
test("알아보지 못한 화면에서도 물어볼 수 있어요", async (t) => {
  const { box, ask } = await open(t, { symptom: "OE가 떠요" }); await ask("OE가 떠요"); await box.getByText("배수 필터").waitFor();
});
test("근거가 없거나 AI가 막히면 지어내지 않고 알려요", async (t) => {
  const { page, box, ask } = await open(t, { reply: (b, n) => ({ json: n === 1 ? { kind: "no_evidence", message: "가지고 있는 자료에서는 확인할 수 없어요.", sources: [] } : { kind: "excerpt", message: "AI가 지금 답하지 못해서 찾은 자료를 그대로 보여 드려요.", sources: [{ ...ANSWER.sources[0], content: "찾은 글" }] } }) });
  await ask("중고로 얼마예요?"); await box.getByText("확인할 수 없어요").waitFor(); assert.doesNotMatch(await box.innerText(), /AI가 만든 답변이며/);
  await ask("OE"); await box.getByText("찾은 글").waitFor(); assert.ok(await page.locator("#askQ").isVisible());
});
test("위험한 증상은 서버에 보내지 않고 바로 안내해요", async (t) => {
  const { asked, box, ask } = await open(t); await ask("탄 냄새가 나는데 뜯어봐도 돼요?"); await box.getByText("바로 전원을 끄고 코드를 뽑으세요").waitFor(); assert.equal(asked.length, 0);
});
test("AI에 동의하지 않았으면 보내지 않고, 동의하면 돌아와서 이어서 답해요", async (t) => {
  const { page, asked, box, ask } = await open(t, { on: null }); await ask("OE가 떠요");
  await box.getByText("AI 진단을 켜야").waitFor(); assert.equal(asked.length, 0);
  await page.click("[data-go='askConsent']"); assert.match(await page.locator(".consent").innerText(), /결과 화면에서 적은 질문/); await page.click("[data-go='aiYes']");
  await box.getByText("배수 필터").waitFor(); assert.equal(asked.length, 1);
});
test("빈 질문, 횟수 초과, 오류를 알려 주고 다시 물을 수 있어요", async (t) => {
  const R = [{ status: 429, json: { error: "user_limit" } }, { status: 429, json: { error: "global_limit" } }, { status: 502, json: { error: "upstream" } }, { json: ANSWER }];
  const { asked, box, ask } = await open(t, { reply: () => R.shift() });
  await ask("  "); await box.getByText("궁금한 점을 적어 주세요").waitFor(); assert.equal(asked.length, 0);
  for (const s of ["하루 10번", "오늘은 도우미가", "잠시 후 다시", "배수 필터"]) { await ask("OE"); await box.getByText(s).waitFor(); }
});
test("답을 기다리는 동안 글을 고쳐도 답이 나와요", async (t) => {
  let go; const wait = new Promise((r) => (go = r));
  const { page, box, ask } = await open(t, { reply: async () => { await wait; return { json: ANSWER }; } });
  await ask("OE"); await box.getByText("찾고 있어요").waitFor(); await page.fill("#askQ", "OE가 떠요?"); go(); await box.getByText("배수 필터").waitFor();
});
test("서버가 준 글자와 주소는 그대로 실행하지 않아요", async (t) => {
  const { box, ask } = await open(t, { reply: () => ({ json: { kind: "answer", answer: "<img src=x onerror=alert(1)>", sources: [{ title: "<b>x</b>", heading: "h", links: [{ title: "나쁜 주소", url: "javascript:alert(1)" }] }] } }) });
  await ask("OE"); await box.getByText("<img src=x").waitFor(); assert.equal(await box.locator("img, a[href^=javascript]").count(), 0);
});
