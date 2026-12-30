// 모니터링 Agent 화면 점검: 가짜 서버로 실제 브라우저에서 열어 봐요. 진짜 Supabase에는 보내지 않아요.
// 실행: npm i --no-save playwright && npx playwright install chromium && node --test tests/agent-ui.test.cjs
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), BASE = "https://hcb22.github.io/ai-productmanager/";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8" };
const NOW = "2026-12-30T05:00:00Z", ago = (m) => new Date(Date.parse(NOW) - m * 60000).toISOString(), X = `<img src=x onerror="window.__xss=1">`;
const src = (id, name, o = {}) => ({ id, name, enabled: true, every_hours: 24, last_success: ago(60), last_run: { status: "success", started_at: ago(61) }, page: { url: "https://www.lge.co.kr/x", to_review: false }, ...o });
const GOOD = { now: NOW, reports: { total: 12, known: 10, matched: 8 }, sources: [src("page_lg", "LG전자"), src("page_samsung", "삼성")] };
const BAD = { ...GOOD, reports: { total: 1, known: 1, matched: 0 }, sources: [src("page_lg", `LG전자 ${X}`, { page: { url: "https://www.lge.co.kr/x", to_review: true } }), src("page_samsung", "삼성", { last_run: { status: "failed", started_at: ago(5), error_code: "timeout", error_message: X } })] };
const ADVICE = { cause: `요금표 사이트가 느려요 ${X}`, issue: 0, step: 1, why: "삼성만 늦었어요" };
const LOGIN = { access: "admin-token", refresh: "r", exp: 4102444800 };
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function open(t, { login = LOGIN, dash = GOOD, over = {}, view = { width: 1100, height: 900 }, dark = false, file = "preview/admin/agent.html" } = {}) {
  const ctx = await browser.newContext({ locale: "ko-KR", viewport: view, colorScheme: dark ? "dark" : "light", permissions: ["clipboard-read", "clipboard-write"] });
  t.after(() => ctx.close());
  const page = await ctx.newPage(), asked = [], errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript((s) => { if (s && !sessionStorage.getItem("seeded")) { sessionStorage.setItem("fot-admin", JSON.stringify(s)); sessionStorage.setItem("seeded", "1"); } }, login);
  await ctx.route("**/*", async (route) => {
    const q = route.request(), u = new URL(q.url());
    if (u.href.startsWith(BASE)) { const f = path.join(ROOT, u.pathname.slice(new URL(BASE).pathname.length)); return route.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] }); }
    if (u.hostname.endsWith(".supabase.co")) {
      // 판정 API의 진짜 CORS처럼 Content-Type만 허락
      const quiz = u.pathname.endsWith("/verdict"), cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": quiz ? "Content-Type" : "authorization, apikey, content-type" };
      if (q.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      const body = q.postDataJSON(); asked.push({ path: u.pathname, body, headers: q.headers() });
      const base = { "/rest/v1/rpc/mask_contact_info": { json: "agent-check" }, "/functions/v1/ai-diagnose": { status: 400, json: { error: "bad_request" } }, "/functions/v1/agent-advise": { json: ADVICE }, "/functions/v1/api-v1/verdict": { json: { verdict: body?.diy === "easy" ? "diy" : "replace" } }, "/rest/v1/rpc/collect_dashboard": { json: dash }, "/rest/v1/collect_runs": { json: [] } };
      let r = { ...base, ...over }[u.pathname] ?? { status: 503, json: {} };
      if (typeof r === "function") r = await r(asked);
      return route.fulfill({ status: r.status ?? 200, headers: cors, json: r.json }).catch(() => {});
    }
    return route.fulfill({ headers: { "access-control-allow-origin": "*" }, contentType: /css/.test(u.href) ? "text/css" : MIME[".js"], body: "" });
  });
  await page.goto(BASE + file);
  t.after(() => assert.deepEqual(errors, []));
  return { page, asked, run: async () => { await page.click("#run"); await page.waitForSelector(".level"); } };
}
const text = async (page, s) => (await page.locator(s).innerText()).replace(/\s+/g, " ");
const shot = async (page, name) => { if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${name}.png`, fullPage: true }); };

test("정상: 누르기 전에는 아무것도 보내지 않고, 누르면 과정과 결과가 보여요", async (t) => {
  const { page, asked, run } = await open(t);
  assert.equal(asked.length, 0); await run();
  assert.match(await text(page, ".level"), /6가지 모두 정상/); assert.equal(await page.locator(".items li").count(), 6);
  assert.match(await text(page, "#steps"), /목표.*계획.*행동.*관찰.*종료/); assert.equal(await page.locator(".fix").count(), 0);
  const quiz = asked.filter((a) => a.path.endsWith("/verdict")); assert.equal(quiz.length, 2); assert.ok(quiz.every((a) => !a.headers.apikey && !a.headers.authorization));
  assert.equal(asked.find((a) => a.path.endsWith("collect_dashboard")).headers.authorization, "Bearer admin-token");
  await shot(page, "ok");
});
test("이상: 근거·대응·확인 못 함이 보이고, 이상한 글자는 실행되지 않으며, 복사할 수 있어요", async (t) => {
  const { page, asked, run } = await open(t, { dash: BAD }); await run();
  assert.match(await text(page, ".level"), /이상 2건.*1가지는 확인하지 못했어요/);
  assert.equal(await page.locator(".fix .card").count(), 2); assert.match(await text(page, ".fix"), /삼성: 마지막 수집에 실패.*답이 너무 늦음.*LG전자.*요금이 바뀌었어요/);
  assert.match(await text(page, ".ai"), /요금표 사이트가 느려요.*먼저 할 일: 계속 실패하면 요금표를 직접 열어.*아래 1번.*틀릴 수 있습니다/);
  assert.equal(await page.locator(".fix .card").first().getByRole("link", { name: "요금표 열기" }).count(), 1);
  const asks = asked.filter((a) => a.path.endsWith("/agent-advise")); assert.equal(asks.length, 1); assert.equal(asks[0].headers.authorization, "Bearer admin-token");
  assert.deepEqual(asked.find((a) => a.path.endsWith("/ai-diagnose")).body, {});
  assert.equal(await page.evaluate(() => window.__xss), undefined); assert.equal(await page.locator("img").count(), 0);
  assert.ok(!asked.some((a) => a.path.endsWith("/collect")));
  await page.click("#copy"); assert.match(await page.evaluate(() => navigator.clipboard.readText()), /고칠지도 점검 결과[\s\S]*\[주의\] 요금표 수집/);
  await shot(page, "issues");
});
test("승인: 버튼을 눌러야 그 한 곳만 재수집하고, 다시 점검해요", async (t) => {
  let done = false;
  const { page, asked, run } = await open(t, { over: { "/rest/v1/rpc/collect_dashboard": () => ({ json: done ? GOOD : BAD }), "/functions/v1/collect": () => { done = true; return { json: { results: [{ source: "page_samsung", status: "success", updated: 0 }] } }; } } });
  await run(); await page.click("[data-ok]"); await page.getByText("6가지 모두 정상이에요.").waitFor();
  const sent = asked.filter((a) => a.path.endsWith("/collect")); assert.equal(sent.length, 1); assert.deepEqual(sent[0].body, { action: "recollect", source: "page_samsung" });
  const r = await open(t, { dash: BAD, over: { "/functions/v1/collect": { status: 409, json: { results: [{ status: "refused", reason: "too_soon" }] } } } });
  await r.run(); await r.page.click("[data-ok]"); await r.page.getByText("2분 뒤에 다시").first().waitFor();
});
test("도구 실패: 서버가 멈추면 위험으로 알리고 할 일을 보여 줘요", async (t) => {
  const down = { status: 503, json: {} }, { page, run } = await open(t, { over: { "/rest/v1/rpc/mask_contact_info": down, "/functions/v1/api-v1/verdict": down } }); await run();
  assert.match(await text(page, ".fix"), /DB가 답하지 않아요.*위험.*일시정지.*판정 API가 답하지 않아요/); assert.match(await text(page, ".items"), /확인 못 함/);
});
test("권한: 로그인하지 않았거나 끝났거나 관리자가 아니면 자료를 보여 주지 않아요", async (t) => {
  const a = await open(t, { login: null }); await a.page.getByText("로그인이 필요해요").waitFor(); assert.ok(await a.page.locator("#run").isHidden());
  const b = await open(t, { login: { ...LOGIN, exp: 1 }, over: { "/auth/v1/token": { status: 400, json: {} } } }); await b.run();
  assert.match(await text(b.page, "#msg"), /다시 로그인/); assert.equal(await b.page.evaluate(() => sessionStorage.getItem("fot-admin")), null);
  const c = await open(t, { over: { "/rest/v1/rpc/collect_dashboard": { status: 403, json: {} } } }); await c.run(); assert.match(await text(c.page, "#msg"), /관리자가 아니라서/);
  const d = await open(t, { login: { ...LOGIN, exp: 1 }, over: { "/auth/v1/token": { json: { access_token: "new", refresh_token: "r2", expires_in: 3600 } } } }); await d.run();
  assert.equal(d.asked.find((x) => x.path.endsWith("collect_dashboard")).headers.authorization, "Bearer new"); assert.match(await text(d.page, ".level"), /모두 정상/);
});
test("종료: 중지를 누르면 기다리던 요청도 끊고 부분 결과를 보여 줘요", async (t) => {
  const { page } = await open(t, { over: { "/rest/v1/rpc/collect_dashboard": () => new Promise((ok) => setTimeout(() => ok({ json: GOOD }), 6000)) } });
  await page.click("#run"); await page.getByText("수집 기록 읽기").waitFor(); await page.click("#stop"); await page.waitForSelector(".level", { timeout: 2000 });
  assert.match(await text(page, "#result"), /점검을 중지했어요.*DB 연결.*정상.*확인 못 함/); assert.ok(await page.locator("#run").isEnabled());
});
test("관리 화면에서 링크로 들어와도 로그인이 이어져요", async (t) => {
  const { page } = await open(t, { file: "preview/admin/index.html", dash: { ...GOOD, days: [{ day: "2026-12-30", ok: 1, failed: 0 }] } });
  await page.waitForSelector(".card"); await page.getByRole("link", { name: "모니터링 Agent" }).click(); await page.waitForURL(/agent\.html/); assert.ok(await page.locator("#run").isVisible());
});
test("휴대폰 폭과 어두운 화면에서도 넘치지 않아요", async (t) => {
  const { page, run } = await open(t, { dash: BAD, view: { width: 360, height: 780 }, dark: true }); await run();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await shot(page, "dark");
});
test("AI 진단: 키가 없으면 위험으로 알리고, AI가 답하지 못해도 할 일은 보여요", async (t) => {
  const { page, run } = await open(t, { over: { "/functions/v1/ai-diagnose": { status: 503, json: { error: "no_key" } }, "/functions/v1/agent-advise": { status: 502, json: {} } } }); await run();
  assert.match(await text(page, ".fix"), /AI 진단에 쓰는 키가 없어요.*위험.*GEMINI_API_KEY/); assert.equal(await page.locator(".ai").count(), 0); assert.match(await text(page, "#steps"), /AI가 답하지 못해/);
});
