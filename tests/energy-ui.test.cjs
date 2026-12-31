// 전기 사용량 화면 점검: 가짜 서버 답으로 시험판을 실제 브라우저에서 열어 봐요. 진짜 서버에는 보내지 않아요.
// 실행: node --test tests/energy-ui.test.cjs (playwright 필요)
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), BASE = "https://hcb22.github.io/ai-productmanager/";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json" };
const STORE = { "fot-nick": "시험이", "fot-consent": { v: "v2", save: false }, "fot-ai": { v: "v5", on: false } };
const item = (model, use, grade, size = 800) => ({ type: "냉장고", model, company: "시험", grade, use, unit: "kWh_month", size, sizeUnit: "L" });
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });
async function result(t, { name = "냉장고", model = "", symptom = "소음", reply }) {
  const ctx = await browser.newContext({ locale: "ko-KR", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  t.after(() => ctx.close());
  const page = await ctx.newPage(), asked = [], errors = [];
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); }, STORE);
  await ctx.route("**/*", async (route) => {
    const q = route.request(), u = new URL(q.url()), headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (u.href.startsWith(BASE)) { const f = path.join(ROOT, u.pathname.slice(new URL(BASE).pathname.length)); return route.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] }); }
    if (u.pathname.endsWith("/energy-info")) { if (q.method() === "OPTIONS") return route.fulfill({ status: 204, headers }); asked.push(q.postDataJSON()); return route.fulfill({ headers, ...reply(q.postDataJSON()) }); }
    return route.fulfill({ headers, contentType: /css/.test(u.href) ? "text/css" : MIME[".js"], body: "" });
  });
  await page.goto(BASE + "preview/diagnose/index.html");
  t.after(() => assert.deepEqual(errors, []));
  await page.click("[data-go='s1']"); await page.click("[data-cat='appliance']"); await page.click("[data-item='other_appliance']");
  await page.fill("#otherName", name); await page.click("#s1Next"); await page.click(".next[data-go='s3']"); await page.fill("#symptom", symptom);
  if (model) { await page.locator("summary", { hasText: "더 적기" }).click(); await page.fill("#productName", model); }
  await page.click("#run"); await page.waitForSelector(".verdict");
  return { page, asked, box: page.locator(".energy") };
}
test("적어 둔 모델명으로 찾고, 새 제품과 비교해요", async (t) => {
  const { page, asked, box } = await result(t, { model: "우리집 OLD-100", reply: (b) => ({ json: { exact: true, items: [b.model === "OLD-100" ? item("OLD-100", 40, 4) : item("NEW-200", 25, 1)] } }) });
  assert.equal(asked.length, 0);  // 누르기 전에는 보내지 않음
  const title = await page.locator(".verdict h1").innerText();
  await page.click("[data-enfind=my]"); await box.getByText("한 달에 40kWh").waitFor();
  await page.fill("[data-model=next]", "new-200"); await page.click("[data-enfind=next]");
  await box.getByText("새 제품이 한 달에 약 15kWh, 1년이면 약 180kWh 덜 써요.").waitFor();
  assert.deepEqual(asked, [{ kind: "fridge", model: "OLD-100" }, { kind: "fridge", model: "NEW-200" }]);
  assert.equal(await page.locator(".verdict h1").innerText(), title);
  if (process.env.SHOT) await box.screenshot({ path: process.env.SHOT });
});
test("비슷한 모델이면 직접 고르게 하고, 글자는 그대로만 보여 줘요", async (t) => {
  const { page, box } = await result(t, { model: "OLD-100", reply: () => ({ json: { exact: false, items: [item("OLD-100A", 40, 4), item("<img src=x onerror=alert(1)>", 41, null)] } }) });
  await page.click("[data-enfind=my]"); await page.waitForSelector("[data-enpick]");
  assert.equal(await box.locator("img").count(), 0);
  assert.equal(await box.locator("[data-model=next]").count(), 0);
  await page.click("[data-enpick='my:0']"); await box.getByText("한 달에 40kWh").waitFor();
});
test("못 찾음·오류·잘못 적은 모델명을 알려 줘요", async (t) => {
  let n = 0;
  const { page, asked, box } = await result(t, { reply: () => (n++ ? { status: 503, json: { error: "no_key" } } : { json: { exact: false, items: [] } }) });
  await page.click("[data-enfind=my]"); await box.getByText("모델명을 적어 주세요.").waitFor();
  await page.fill("[data-model=my]", "010-1234-5678"); await page.click("[data-enfind=my]"); await box.getByText("영문과 숫자가 섞인").waitFor();
  assert.equal(asked.length, 0);
  await page.fill("[data-model=my]", "OLD-100"); await page.click("[data-enfind=my]"); await box.getByText("찾지 못했어요").waitFor();
  await page.click("[data-enfind=my]"); await box.getByText("불러오지 못했어요").waitFor();
});
test("세탁기는 서버에 보내지 않고 이 기기 안에서 찾아 비교해요", async (t) => {
  const { page, asked, box } = await result(t, { name: "드럼세탁기", model: "FX25EJZDE" });
  await page.click("[data-enfind=my]"); await box.getByText("한 번 빨 때 약 638Wh").waitFor();
  await page.fill("[data-model=next]", "FA25EJPB"); await page.click("[data-enfind=next]");
  await box.getByText("새 제품이 한 번 빨 때 약 240Wh 덜 써요.").waitFor();
  assert.equal(asked.length, 0);
  if (process.env.SHOT_WASHER) await box.screenshot({ path: process.env.SHOT_WASHER });
});
test("다른 가전과 위험한 증상에는 나오지 않아요", async (t) => {
  assert.equal(await (await result(t, { name: "믹서기" })).box.count(), 0);
  assert.equal(await (await result(t, { symptom: "탄 냄새" })).box.count(), 0);
});
