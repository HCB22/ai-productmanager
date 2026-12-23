// 예외 처리 점검: 시험판 진단 화면을 실제 브라우저로 열어 저장 실패·AI 실패·잘못된 입력 때의 동작을 봐요.
// 실행: npm i --no-save playwright && npx playwright install chromium && node --test tests/exceptions.test.cjs (Node 22.6 이상)
// 요청은 모두 이 저장소 파일과 가짜 서버로 대신 답해요. 진짜 Supabase·AI에는 보내지 않아요.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const BASE = "https://hcb22.github.io/ai-productmanager/";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8" };
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const session = { access: "a", refresh: "r", exp: 4102444800, uid: "00000000-0000-4000-8000-000000000000" };
const stored = (ai = false) => ({ "fot-nick": "시험이", "fot-consent": { v: "v2", save: true }, "fot-ai": { v: "v3", on: ai }, "fot-sb-session": session });
const AI_OK = { candidates: [{ faultId: "kettle-switch", likelihood: "high", reason: "시험" }], unsure: false, route: "service_center", observation: "시험 관찰", productGuess: null, label: null, model: "test" };

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

// server(경로, 요청) → { status, json } 또는 undefined(빈 목록)
async function open(t, server = () => {}, store = stored()) {
  const ctx = await browser.newContext({ locale: "ko-KR" });
  t.after(() => ctx.close());
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const calls = [];
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) if (localStorage.getItem(k) === null) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); }, store);
  await ctx.route("**/*", async (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.href.startsWith(BASE)) {
      const f = path.join(ROOT, decodeURIComponent(u.pathname.slice(new URL(BASE).pathname.length)));
      if (f.endsWith("photo-check.js")) return route.fulfill({ contentType: MIME[".js"], body: "window.FXPhoto={preload:async()=>{},checkPhoto:async()=>({ok:true})}" });
      return fs.existsSync(f) ? route.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || "application/octet-stream" }) : route.fulfill({ status: 404, body: "" });
    }
    if (u.hostname.endsWith(".supabase.co")) {
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      const call = { method: req.method(), path: u.pathname.split("/").pop(), body: req.postDataJSON(), auth: req.headers().authorization };
      calls.push(call);
      const r = (await server(call)) || {};
      return route.fulfill({ status: r.status || 200, headers: CORS, json: r.json === undefined ? [] : r.json }).catch(() => {});  // 화면이 끊은 요청
    }
    return route.fulfill({ status: 200, headers: CORS, body: "" });
  });
  await page.goto(BASE + "preview/diagnose/index.html");
  return { page, calls, count: (m, p) => calls.filter((c) => c.method === m && c.path === p).length };
}
async function toSymptom(page, { photo, brand } = {}) {
  await page.click("[data-go='s1']");
  await page.click("[data-cat='appliance']");
  await page.click("[data-item='kettle']");
  if (brand) await page.click(`[data-brand='${brand}']`);
  await page.click("#s1Next");
  if (photo) { await page.setInputFiles("#file", { name: "a.png", mimeType: "image/png", buffer: PNG }); await page.waitForSelector(".preview img"); }
  await page.click(".next[data-go='s3']");
}
const POWER = "[data-hint='전원이 안 켜져요']";

test("1. 서버 저장에 실패한 진단도 지난 진단 목록에 보여요", async (t) => {
  const { page } = await open(t, (c) => (c.method === "POST" && c.path === "diagnoses" ? { status: 500, json: {} } : null));
  await toSymptom(page);
  await page.click(POWER);
  await page.click("#run");
  await page.locator("#saveNote").waitFor({ state: "visible" });
  await page.click("#brand");
  await page.waitForSelector(".hist-btn");
  await page.reload();
  await page.getByText("이 기기에만 있음", { exact: false }).first().waitFor();
  assert.equal(await page.locator(".hist-btn").count(), 1);
});

test("1. 저장은 됐는데 답을 못 받은 진단이 두 번 보이지 않아요", async (t) => {
  const rows = [];
  const { page } = await open(t, (c) => {
    if (c.path !== "diagnoses") return null;
    if (c.method === "GET") return { json: rows };
    rows.push({ ...c.body, created_at: new Date().toISOString(), feedback: null });
    return { status: 504, json: {} };
  });
  await toSymptom(page);
  await page.click(POWER);
  await page.click("#run");
  await page.locator("#saveNote").waitFor({ state: "visible" });
  await page.click("#brand");
  await page.waitForTimeout(500);
  assert.equal(await page.locator(".hist-btn").count(), 1);
  assert.doesNotMatch(await page.locator(".hist-list").innerText(), /이 기기에만/);
});

test("1. 저장에 성공하면 한 번만, 서버 기록으로 보여요", async (t) => {
  const rows = [];
  const { page } = await open(t, (c) => {
    if (c.path !== "diagnoses") return null;
    if (c.method === "GET") return { json: rows };
    rows.push({ ...c.body, created_at: new Date().toISOString(), feedback: null });
    return { status: 201, json: [c.body] };
  });
  await toSymptom(page);
  await page.click(POWER);
  await page.dblclick("#run");
  await page.waitForSelector(".compare");
  await page.waitForTimeout(500);
  await page.click("#brand");
  await page.waitForTimeout(300);
  assert.equal(rows.length, 1);
  assert.equal(await page.locator(".hist-btn").count(), 1);
  assert.doesNotMatch(await page.locator(".hist").innerText(), /이 기기에만 있음/);
});

test("2. AI를 기다리다 그만두고 다시 눌러도 요청은 한 번, 내용을 바꾸면 새로 보내요", async (t) => {
  let release;
  const wait = new Promise((r) => { release = r; });
  const { page, count } = await open(t, async (c) => { if (c.path === "ai-diagnose") { await wait; return { json: AI_OK }; } }, stored(true));
  await toSymptom(page, { photo: true });
  await page.click(POWER);
  await page.click("#run");
  await page.click("[data-go='stop']");
  await page.click("#run");
  await page.waitForTimeout(1800);
  assert.equal(count("POST", "ai-diagnose"), 1);
  await page.waitForSelector("[data-go='stop']");
  await page.click("[data-go='stop']");
  await page.fill("#symptom", "스위치가 안 눌려요");
  await page.click("#run");
  await page.waitForTimeout(1800);
  assert.equal(count("POST", "ai-diagnose"), 2);
  release();
  await page.waitForSelector(".compare");
  assert.match(await page.locator(".verdict").innerText(), /AI\(/);
});

test("2. AI가 실패한 뒤 다시 진단하면 새로 보내요", async (t) => {
  let n = 0;
  const { page } = await open(t, (c) => (c.path === "ai-diagnose" ? (n++ ? { json: AI_OK } : { status: 429, json: { error: "busy" } }) : null), stored(true));
  await toSymptom(page, { photo: true });
  await page.click(POWER);
  await page.click("#run");
  await page.waitForSelector(".compare");
  assert.match(await page.locator(".verdict").innerText(), /붐벼서/);
  await page.locator("[data-go='retry']").evaluate((b) => b.click());
  await page.click("#run");
  await page.waitForSelector(".compare");
  assert.match(await page.locator(".verdict").innerText(), /AI\(/);
  assert.equal(n, 2);
});

test("3. 증상은 200자까지만 받고, 꽉 차면 알려요", async (t) => {
  const { page, calls } = await open(t);
  await toSymptom(page);
  assert.equal(await page.locator("#symFull").isVisible(), false);
  await page.click("#symptom");
  await page.keyboard.insertText("전원이 안 켜져요 ".repeat(60));
  assert.equal((await page.inputValue("#symptom")).length, 200);
  assert.equal(await page.locator("#symCount").innerText(), "200 / 200자");
  assert.equal(await page.locator("#symFull").isVisible(), true);
  await page.click("#run");
  await page.waitForSelector(".compare");
  await page.waitForTimeout(300);
  const saved = calls.find((c) => c.method === "POST" && c.path === "diagnoses").body.symptom;
  assert.ok(saved.length <= 200 && saved.length > 190);
});

test("4. 띄어쓰기만 적으면 진단하기를 누를 수 없어요", async (t) => {
  const { page } = await open(t);
  await toSymptom(page);
  await page.fill("#symptom", "   \n ");
  assert.equal(await page.locator("#run").isDisabled(), true);
  assert.equal(await page.locator("#runHint").isVisible(), true);
  await page.fill("#symptom", " 전원이 안 켜져요 ");
  assert.equal(await page.locator("#run").isDisabled(), false);
});

test("6. 동영상이 너무 크거나 준비가 멈추면 알려 주고 다시 고를 수 있어요", async (t) => {
  const { page } = await open(t);
  await page.clock.install();
  await page.click("[data-go='s1']");
  await page.click("[data-cat='appliance']");
  await page.click("[data-item='kettle']");
  await page.click("#s1Next");
  const pick = (size) => page.evaluate((size) => {
    const f = new File(["x"], "a.mp4", { type: "video/mp4" });
    if (size) Object.defineProperty(f, "size", { value: size });
    const input = document.getElementById("videoFile");
    Object.defineProperty(input, "files", { value: [f] });
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, size);
  await pick(201 * 1024 * 1024);
  await page.getByText("동영상이 너무 커요").waitFor();
  assert.equal(await page.locator(".next[data-go='s3']").isDisabled(), false);
  // 불러오기 신호가 영영 오지 않는 동영상
  await page.evaluate(() => { const make = document.createElement.bind(document); document.createElement = (n) => { const e = make(n); if (n === "video") Object.defineProperty(e, "src", { set() {} }); return e; }; });
  await pick(0);
  await page.getByText("살펴보는 중이에요").waitFor();
  await page.clock.runFor(21000);
  await page.getByText("너무 오래 걸려서 멈췄어요").waitFor();
  assert.equal(await page.locator(".next[data-go='s3']").isDisabled(), false);
});

test("7. 틀린 전화번호 신고는 실제로 보내고, 실패하면 실패했다고 해요", async (t) => {
  let ok = false;
  const { page, calls } = await open(t, (c) => (c.path === "report_wrong_number" ? (ok ? { json: true } : { status: 500, json: {} }) : null));
  await toSymptom(page, { brand: "samsung" });
  await page.click(POWER);
  await page.fill("#symptom", "전원이 안 켜져요");
  await page.locator("details summary", { hasText: "직접 고치기" }).click();
  await page.fill("#priceText", "30만원");  // 비싼 제품이면 "고치기" 결론 → 서비스센터 번호가 나와요
  await page.click("#run");
  await page.waitForSelector(".compare");
  await page.locator("summary", { hasText: "다른 방법 보기" }).click();
  await page.click("[data-go='wrong']");
  await page.getByText("신고를 보내지 못했어요").waitFor();
  assert.doesNotMatch(await page.locator("#wrongBox").innerText(), /고마워요/);
  ok = true;
  await page.click("[data-go='wrong']");
  await page.getByText("알려 주셔서 고마워요").waitFor();
  const sent = calls.filter((c) => c.path === "report_wrong_number");
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[1].body, { p_item: "kettle", p_value: "samsung" });
  assert.equal(sent[1].auth, undefined, "누가 보냈는지 알 수 있는 토큰이 함께 갔어요");
});

// ───── 서버 함수(ai-diagnose): 가짜 Deno로 실행 ─────
let serve;
const env = { SUPABASE_URL: "https://db.test", GEMINI_API_KEY: "g", GEMINI_MODELS: "m1", SUPABASE_SERVICE_ROLE_KEY: "old" };
async function callFunction(gemini, extra = {}) {
  const realFetch = globalThis.fetch, log = [];
  const e = { ...env, ...extra };
  globalThis.Deno = { env: { get: (k) => e[k] }, serve: (f) => { serve = f; } };
  if (!serve) await import(path.join(ROOT, "supabase/functions/ai-diagnose/index.ts"));
  globalThis.fetch = async (url, opt) => {
    log.push({ url: String(url), headers: opt.headers, body: opt.body });
    if (String(url).endsWith("/ai_quota_take")) return Response.json(extra.quota ?? "ok");
    if (String(url).endsWith("/ai_quota_refund")) { if (extra.refundFails) throw new Error("down"); return Response.json(true); }
    return gemini();
  };
  const jwt = `h.${Buffer.from(JSON.stringify({ sub: session.uid, name: "한글?>" })).toString("base64url")}.s`;
  try {
    const r = await serve(new Request("https://f.test", { method: "POST", headers: { authorization: `Bearer ${jwt}`, apikey: "pub" }, body: JSON.stringify({ itemId: "kettle", symptom: "", media: [{ data: "AAAA", type: "image/png", label: "사진" }] }) }));
    return { status: r.status, json: await r.json(), refunds: log.filter((x) => x.url.endsWith("/ai_quota_refund")) };
  } finally { globalThis.fetch = realFetch; }
}
const answer = (o) => () => Response.json({ candidates: [{ content: { parts: [{ text: typeof o === "string" ? o : JSON.stringify(o) }] } }] });

test("5. AI가 답을 못 주면 횟수를 돌려주고, 답을 주면 돌려주지 않아요", async () => {
  const busy = await callFunction(() => Response.json({ error: { message: "busy" } }, { status: 429 }));
  assert.deepEqual([busy.status, busy.json.error, busy.refunds.length], [429, "busy", 1]);
  assert.equal(JSON.parse(busy.refunds[0].body).p_user, session.uid);
  assert.equal(busy.refunds[0].headers.apikey, "old");
  const bad = await callFunction(answer("모르겠어요"), { SUPABASE_SECRET_KEYS: '{"default":"new"}' });
  assert.deepEqual([bad.json.error, bad.refunds.length, bad.refunds[0].headers.apikey, bad.refunds[0].headers.Authorization], ["bad_answer", 1, "new", undefined]);
  const good = await callFunction(answer(AI_OK));
  assert.deepEqual([good.status, good.refunds.length], [200, 0]);
  const limit = await callFunction(answer(AI_OK), { quota: "user_limit" });
  assert.deepEqual([limit.status, limit.refunds.length], [429, 0]);
  const down = await callFunction(() => Response.json({}, { status: 503 }), { refundFails: true });
  assert.deepEqual([down.status, down.json.error], [502, "upstream"], "돌려주기가 실패해도 원래 답은 가야 해요");
});
