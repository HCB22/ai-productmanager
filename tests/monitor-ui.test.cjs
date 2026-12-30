// 서비스 모니터링 화면 점검: 가짜 서버로 실제 브라우저에서 열어 봐요. 진짜 Supabase에는 보내지 않아요.
// 실행: node --test tests/monitor-ui.test.cjs  (SHOT=/tmp/m 을 붙이면 화면을 찍어요)
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), BASE = "https://hcb22.github.io/ai-productmanager/", RPC = "/rest/v1/rpc/monitor_status";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8" };
const ITEMS = ["hairdryer", "fan", "padding", "jeans", "sneakers", "dress_shoes"];
const make = (today, failed, price, o = {}) => ({ today: "2026-12-30", limit: 40, days: Array.from({ length: 8 }, (_, i) => ({ day: `2026-12-${23 + i}`, used: i === 7 ? today : 5, failed: i === 7 ? failed : 0, people: 4 })), prices: ITEMS.map((item) => ({ item, price_date: price })), price_run: { enabled: true, status: "success", error_code: null, hours_ago: 2 }, ...o });
const GOOD = make(2, 0, "2026-12-19"), BAD = make(36, 20, "2026-12-10", { price_run: { enabled: true, status: "failed", error_code: "timeout", hours_ago: 2 } });
const LOGIN = { access: "admin-token", refresh: "r", exp: 4102444800 };
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function open(t, { login = LOGIN, over = {}, view = { width: 1180, height: 800 }, dark = false, scale = 1 } = {}) {
  const ctx = await browser.newContext({ locale: "ko-KR", viewport: view, colorScheme: dark ? "dark" : "light", deviceScaleFactor: scale }); t.after(() => ctx.close());
  const page = await ctx.newPage(), asked = [], errors = []; page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript((s) => { if (s && !sessionStorage.getItem("seeded")) { sessionStorage.setItem("fot-admin", JSON.stringify(s)); sessionStorage.setItem("seeded", "1"); } }, login);
  await ctx.route("**/*", async (route) => {
    const q = route.request(), u = new URL(q.url()), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type" };
    if (u.href.startsWith(BASE)) { const f = path.join(ROOT, u.pathname.slice(new URL(BASE).pathname.length)); return route.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] }); }
    if (u.hostname.endsWith(".supabase.co")) {
      if (q.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      asked.push({ path: u.pathname, body: q.postDataJSON(), auth: q.headers().authorization });
      const r = { [RPC]: { json: GOOD }, ...over }[u.pathname] ?? { json: {} }, x = typeof r === "function" ? r(asked) : r;
      return route.fulfill({ status: x.status ?? 200, headers: cors, json: x.json ?? {} });
    }
    if (u.hostname === "challenges.cloudflare.com") return route.fulfill({ contentType: MIME[".js"], body: "window.turnstile={render:(_,o)=>{setTimeout(()=>o.callback('cap'),0);return 1},remove(){}}" });
    return route.fulfill({ headers: cors, contentType: "text/css", body: "" });
  });
  await page.goto(BASE + "preview/monitor/index.html"); t.after(() => assert.deepEqual(errors, []));
  return { page, asked, text: async (s) => (await page.locator(s).innerText()).replace(/\s+/g, " "), shot: async (n) => { if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${n}.png`, fullPage: true }); } };
}

test("정상: 세 항목의 상태와 기준이 보이고, 원인·개선 방법은 나오지 않아요", async (t) => {
  const { page, asked, text, shot } = await open(t, { scale: 2 }); await page.waitForSelector(".card");
  assert.match(await text(".level"), /3가지 모두 정상/); assert.equal(await page.locator(".card.ok").count(), 3); assert.equal(await page.locator(".alert").count(), 0);
  assert.match(await text("[data-id=usage]"), /40번 가운데 2번 \(5%\).*정상 기준.*80% 미만.*경고 기준.*80% 이상/); assert.equal(asked[0].auth, "Bearer admin-token"); await shot("ok");
});
test("비정상: 경고마다 원인과 개선 방법이 보여요", async (t) => {
  const { page, text, shot } = await open(t, { over: { [RPC]: { json: BAD } }, scale: 2 }); await page.waitForSelector(".card");
  assert.match(await text(".level"), /경고 3건/); assert.equal(await page.locator(".card.warn .alert").count(), 3);
  assert.match(await text("[data-id=usage]"), /90%.*원인 오늘 갑자기.*개선 방법/); assert.match(await text("[data-id=fail]"), /원인.*오늘 생겼어요.*개선 방법/); assert.match(await text("[data-id=price]"), /20일 전.*원인.*답이 너무 늦음.*개선 방법/); await shot("bad");
});
test("새로 고침: 문제가 풀리면 정상으로 바뀌어요", async (t) => {
  const { page } = await open(t, { over: { [RPC]: (a) => ({ json: a.length > 1 ? GOOD : BAD }) } }); await page.waitForSelector(".card.warn"); await page.click("#refresh"); await page.getByText("3가지 모두 정상").waitFor();
});
test("권한: 로그인하지 않았거나, 끝났거나, 관리자가 아니면 자료가 없어요", async (t) => {
  const a = await open(t, { login: null }); assert.ok(await a.page.locator("#login").isVisible()); assert.equal(a.asked.length, 0);
  const b = await open(t, { over: { [RPC]: { status: 403 } } }); await b.page.getByText("관리자가 아니에요").waitFor(); assert.equal(await b.page.locator(".card").count(), 0);
  const c = await open(t, { login: { ...LOGIN, exp: 1 }, over: { "/auth/v1/token": { status: 400 } } }); await c.page.getByText("다시 로그인해").waitFor(); assert.ok(await c.page.locator("#login").isVisible());
});
test("로그인하면 캡차와 함께 보내고 상태가 보여요. 비밀번호가 틀리면 알려 줘요", async (t) => {
  const go = async (o) => { const x = await open(t, { login: null, ...o }); await x.page.fill("#email", "a@example.com"); await x.page.fill("#pw", "test-only"); await x.page.click("#go"); return x; };
  const a = await go({ over: { "/auth/v1/token": { json: { access_token: "new", refresh_token: "r", expires_in: 3600 } } } }); await a.page.waitForSelector(".card");
  assert.equal(a.asked[0].body.gotrue_meta_security.captcha_token, "cap"); assert.equal(a.asked[1].auth, "Bearer new"); assert.ok(await a.page.locator("#login").isHidden());
  const b = await go({ over: { "/auth/v1/token": { status: 400 } } }); await b.page.getByText("맞지 않아요").waitFor();
});
test("서버 오류와 이상한 자료는 정상으로 보이지 않고, 이상한 글자는 실행되지 않아요", async (t) => {
  const a = await open(t, { over: { [RPC]: { status: 500 } } }); await a.page.getByText("상태를 확인하지 못했어요").waitFor(); assert.equal(await a.page.locator(".card").count(), 0);
  const b = await open(t, { over: { [RPC]: { status: 404 } } }); await b.page.getByText("아직 없어요").waitFor();
  const c = await open(t, { over: { [RPC]: { json: { today: "<img src=x onerror=1>", days: "x" } } } }); await c.page.waitForSelector(".card.unknown"); assert.equal(await c.page.locator(".card.ok").count(), 0); assert.equal(await c.page.locator("img").count(), 0);
});
test("휴대폰 폭과 어두운 화면에서도 넘치지 않아요", async (t) => {
  const { page, shot } = await open(t, { over: { [RPC]: { json: BAD } }, view: { width: 360, height: 780 }, dark: true }); await page.waitForSelector(".card");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await shot("phone");
});
