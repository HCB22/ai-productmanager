// 모니터링 Agent 화면: 관리 화면과 같은 로그인을 쓰고, 도구를 실제 서버에 연결해요. 판단은 agent-core.js가 해요.
// 자료를 지키는 것은 이 화면이 아니라 DB의 RLS와 collect 함수예요.
(() => {
const C = window.FOT_CONFIG || {}, URL_ = C.SUPABASE_URL, KEY = "fot-admin", A = window.FXAgent, $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ICON = { ok: "✓", warn: "!", danger: "✕", unknown: "?" };
const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (_) { return null; } };
const keep = (s) => { try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch (_) {} };
const say = (t) => { $("msg").textContent = t || ""; $("msg").hidden = !t; };

async function call(path, body, { headers = {}, ms = 10000, signal } = {}) {
  const ctl = new AbortController(); let late = false;
  const timer = setTimeout(() => { late = true; ctl.abort(); }, ms), stop = () => ctl.abort();
  if (signal?.aborted) stop();
  signal?.addEventListener("abort", stop, { once: true });
  try {
    const r = await fetch(URL_ + path, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: ctl.signal });
    const b = await r.json().catch((e) => { if (ctl.signal.aborted) throw e; return null; });
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status, body: b });
    return b;
  } catch (e) { throw e.status ? e : Object.assign(new Error("fetch"), { code: late ? "timeout" : "network" }); }
  finally { clearTimeout(timer); signal?.removeEventListener("abort", stop); }
}
// 로그인 토큰. 끝났으면 이어서 쓰고, 이어 쓸 수 없으면 401
async function auth(opt) {
  let s = load();
  if (!s) throw Object.assign(new Error("login"), { status: 401 });
  if (s.exp - 60 <= Date.now() / 1000) {
    try {
      const b = await call("/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh }, { ...opt, headers: { apikey: C.SUPABASE_KEY } });
      s = { access: b.access_token, refresh: b.refresh_token, exp: b.expires_at || Date.now() / 1000 + (b.expires_in || 3600) }; keep(s);
    } catch (e) { throw e.status === 400 ? Object.assign(new Error("login"), { status: 401 }) : e; }
  }
  return { apikey: C.SUPABASE_KEY, Authorization: `Bearer ${s.access}` };
}

// 정답을 아는 시험 문제. 판정 기준(app/src/lib/verdict.ts)을 일부러 바꾸면 여기도 고쳐요
const QUIZ = [
  [{ repairMax: 3000, newPriceMin: 20000, newPriceMax: 60000, age: "1to3", diy: "easy" }, "diy"],
  [{ repairMax: 20000, newPriceMin: 30000, newPriceMax: 30000, age: "1to3", diy: "normal" }, "replace"],
];
const tools = {
  async check_db(o) { const t = performance.now(); await call("/rest/v1/rpc/mask_contact_info", { t: "agent-check" }, { ...o, headers: { apikey: C.SUPABASE_KEY } }); return { ms: performance.now() - t }; },
  // 빈 내용을 보내요. 서버는 AI 키를 확인한 뒤 "내용이 없다"(400)고 답하고, AI를 부르거나 하루 횟수를 쓰지 않아요 (ai-diagnose/index.ts)
  async check_ai(o) {
    const headers = await auth(o);
    try { await call("/functions/v1/ai-diagnose", {}, { ...o, headers }); } catch (e) {
      if (e.status === 400 && e.body?.error === "bad_request") return { ok: true };
      if (e.status === 503 && e.body?.error === "no_key") return { ok: false };
      throw e;
    }
    throw new Error("unexpected");
  },
  // 이상이 있을 때만. 보내는 것은 점검 결과 글뿐이고, 사용자의 진단이나 개인정보는 없어요
  async advise({ issues, items, ...o }) { return call("/functions/v1/agent-advise", { issues, items }, { ...o, headers: await auth(o) }); },
  // 판정 API는 Content-Type 말고 다른 헤더를 받지 않아요(CORS)
  async check_verdict(o) { const got = await Promise.all(QUIZ.map(([q]) => call("/functions/v1/api-v1/verdict", q, o))); return { ok: got.every((g, i) => g?.verdict === QUIZ[i][1]) }; },
  async read_collect(o) { const headers = await auth(o); return call("/rest/v1/rpc/collect_dashboard", {}, { ...o, headers }); },
  // 바깥 사이트를 최대 3번 부르는 일이라 관리 화면처럼 150초까지 기다려요
  async recollect(source) {
    try { return (await call("/functions/v1/collect", { action: "recollect", source }, { headers: await auth(), ms: 150000 }))?.results?.[0]; }
    catch (e) { if (e.status === 409) return e.body?.results?.[0]; throw e; }
  },
};

let ctl = null, report = null, at = "";
const when = () => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
const badge = (l) => `<span class="st ${l}"><i aria-hidden="true">${ICON[l]}</i>${A.LEVEL[l]}</span>`;
function draw() {
  const r = report;
  $("result").innerHTML = `<section><h2>점검 결과 <span class="small">${esc(at)}</span></h2><p class="level">${esc(A.headline(r))}</p>${r.end === "done" ? "" : `<p>${esc(r.endText)}</p>`}
    ${r.recollect ? `<p class="${r.recollect.ok ? "" : "msg"}">${esc(r.recollect.text)}</p>` : ""}
    <ul class="items">${r.items.map((i) => `<li><strong>${esc(i.name)}</strong>${badge(i.level)}<span class="ev">${esc(i.evidence)}</span></li>`).join("")}</ul></section>
    ${r.advice ? `<section class="ai"><h2>AI 판단</h2><p>가장 그럴듯한 원인: <b>${esc(r.advice.cause)}</b></p><p>먼저 할 일: <b>${esc(r.advice.step)}</b> (아래 ${r.advice.n}번)</p>${r.advice.why ? `<p class="small">까닭: ${esc(r.advice.why)}</p>` : ""}<p class="small">🤖 ${A.AI_NOTICE}</p></section>` : ""}
    ${r.issues.length ? `<section><h2>대응 순서</h2><div class="fix">${r.issues.map((i, k) => `<article class="card"><h3>${k + 1}. ${esc(i.title)}</h3>${badge(i.level)}<p class="small">근거: ${esc(i.evidence)}</p><ol>${i.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
      ${i.link ? `<a class="btn" href="${esc(i.link)}" target="_blank" rel="noopener noreferrer">요금표 열기</a>` : ""}
      ${i.recollect ? `<button class="btn" data-ok="${esc(i.recollect)}">승인하고 다시 확인</button><p class="small">승인하면 이곳의 요금표를 서버가 한 번 더 확인하고 기록을 남겨요. 최대 2분 30초 걸려요.</p>` : ""}</article>`).join("")}</div></section>` : ""}`;
}
async function go(approved = null) {
  if (ctl) return;
  const my = (ctl = new AbortController());
  say(""); $("result").innerHTML = ""; $("steps").innerHTML = ""; $("log").hidden = false;
  $("run").disabled = true; $("run").textContent = "점검하고 있어요…"; $("stop").hidden = false; $("stop").disabled = false; $("copy").hidden = true; $("note").textContent = "";
  try {
    report = await A.run({ tools, signal: my.signal, online: navigator.onLine !== false, approved, onStep: (s) => $("steps").insertAdjacentHTML("beforeend", `<li><b>${esc(s.phase)}</b>${esc(s.text)}</li>`) });
    at = when(); draw(); $("copy").hidden = false;
    if (report.end === "login") keep(null);
    if (report.end === "login" || report.end === "not_admin") say(report.endText);
  } catch (_) { say("점검하지 못했어요. 새로 고친 뒤 다시 해 주세요."); }
  finally { ctl = null; $("note").textContent = ""; $("run").disabled = false; $("run").textContent = "다시 점검"; $("stop").hidden = true; if (!load()) $("run").hidden = true; }
}
$("run").addEventListener("click", () => go());
$("stop").addEventListener("click", () => { $("stop").disabled = true; $("note").textContent = "지금 하는 일까지만 하고 멈출게요."; ctl?.abort(); });
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(A.toText(report, at)); $("note").textContent = "복사했어요."; } catch (_) { $("note").textContent = "복사하지 못했어요. 결과를 직접 선택해서 복사해 주세요."; }
});
$("result").addEventListener("click", (e) => { const b = e.target.closest("[data-ok]"); if (b) go(b.dataset.ok); });
if (load()) $("run").hidden = false; else say("로그인이 필요해요. ‘수집 관리로’를 눌러 관리자 계정으로 로그인한 뒤, 그 탭에서 다시 열어 주세요.");
})();
