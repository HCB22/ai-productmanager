// 수집 관리 화면. 자료를 지키는 것은 이 화면이 아니라 DB의 RLS와 collect 함수예요. 관리자가 아니면 로그인해도 아무것도 오지 않아요.
(() => {
const C = window.FOT_CONFIG || {}, URL_ = C.SUPABASE_URL, KEY = "fot-admin", $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (v) => Number(v || 0).toLocaleString("ko-KR");
// 로그인은 이 탭에만 (진단 화면의 익명 로그인과 섞이지 않게 이름도 달라요)
let S = null; try { S = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (_) {}
const keep = (s) => { S = s; try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch (_) {} };
const say = (t) => { $("msg").textContent = t || ""; $("msg").hidden = !t; };

async function api(path, body, token, ms = 15000) {
  const r = await fetch(URL_ + path, { method: body === undefined ? "GET" : "POST", headers: { apikey: C.SUPABASE_KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(ms) });
  const b = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(b?.msg || b?.message || b?.error || `HTTP ${r.status}`), { status: r.status, body: b });
  return b;
}
const session = (b) => ({ access: b.access_token, refresh: b.refresh_token, exp: b.expires_at || Date.now() / 1000 + (b.expires_in || 3600) });
let renewing = null;
async function token() {
  if (!S) throw Object.assign(new Error("login"), { status: 401 });
  if (S.exp - 60 > Date.now() / 1000) return S.access;
  renewing ??= api("/auth/v1/token?grant_type=refresh_token", { refresh_token: S.refresh }).then((b) => keep(session(b))).finally(() => { renewing = null; });
  await renewing;
  return S.access;
}

// 로그인에도 Turnstile 확인이 필요해요 (Supabase에서 캡차를 켜 둠)
async function captcha() {
  if (!C.TURNSTILE_SITE_KEY) return null;
  if (!window.turnstile) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.onload = ok; s.onerror = no; document.head.append(s); });
  let id;
  try {
    return await new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error("captcha")), 60000);
      id = window.turnstile.render($("captcha"), { sitekey: C.TURNSTILE_SITE_KEY, appearance: "interaction-only", language: "ko", callback: (v) => { clearTimeout(t); ok(v); }, "error-callback": () => { clearTimeout(t); no(new Error("captcha")); return true; } });
    });
  } finally { try { window.turnstile.remove(id); } catch (_) {} }
}
$("login").addEventListener("submit", async (e) => {
  e.preventDefault(); say(""); $("go").disabled = true; $("go").textContent = "확인하고 있어요…";
  try {
    const t = await captcha().catch(() => null);
    keep(session(await api("/auth/v1/token?grant_type=password", { email: $("email").value.trim(), password: $("pw").value, ...(t ? { gotrue_meta_security: { captcha_token: t } } : {}) })));
    $("pw").value = "";
    await load();
  } catch (err) { say(err.status === 400 ? "이메일이나 비밀번호가 맞지 않아요." : err.status ? `로그인하지 못했어요. (${err.message})` : "연결하지 못했어요. 인터넷을 확인해 주세요."); }
  finally { $("go").disabled = false; $("go").textContent = "로그인"; }
});

const day = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
const when = (t) => (t ? day.format(new Date(t)) : "-");
const ago = (t, now) => { if (!t) return "아직 없음"; const m = Math.max(0, Math.round((new Date(now) - new Date(t)) / 60000)); return m < 1 ? "방금" : m < 60 ? `${m}분 전` : m < 2880 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; };
const TRIGGER = { cron: "자동", retry: "자동 재시도", manual: "직접" }, STATUS = { success: "✓ 성공", failed: "✕ 실패", skipped: "– 건너뜀", running: "… 수집 중" };
const CODE = { no_key: "API 키가 없음", bad_key: "API 키를 받아 주지 않음", quota: "하루 호출 한도를 넘음", rate_limit: "너무 자주 부름", timeout: "답이 너무 늦음", network: "연결하지 못함", http: "외부 API 오류", upstream: "외부 API 오류", format: "답의 모양이 다름", validation: "검증 통과 못함", empty: "자료가 비어 있음", db: "저장하지 못함", stopped: "도중에 멈춤", bug: "프로그램 오류" };
const why = (r) => (r?.error_code ? `${CODE[r.error_code] || r.error_code}${r.error_message ? `: ${r.error_message}` : ""}` : "");
const REFUSED = { running: "지금 수집하고 있어요.", too_soon: "2분 뒤에 다시 눌러 주세요.", daily_limit: "직접 수집은 하루 20번까지예요." };
let D = null, RUNS = [], onlyBad = false, busy = "";

function state(s) {
  if (!s.enabled) return ["", "⏸", "꺼 둠"];
  if (s.last_run?.status === "running") return ["", "…", "수집 중"];
  if (s.last_run?.status === "failed") return ["bad", "✕", "마지막 수집 실패"];
  if (s.last_run?.status === "skipped") return ["bad", "!", "건너뜀"];
  // 매시간 돌아야 하는데 2시간 15분 넘게 성공이 없으면 Cron이나 함수가 멈춘 것
  if (!s.last_success || new Date(D.now) - new Date(s.last_success) > 135 * 60000) return ["bad", "!", s.last_run ? "2시간 넘게 멈춤" : "아직 수집 전"];
  return ["ok", "✓", "정상"];
}
function draw() {
  const top = Math.max(1, ...D.days.map((d) => d.ok + d.failed)), px = (v) => (v ? Math.max(3, (v / top) * 112) : 0);
  const list = RUNS.filter((r) => !onlyBad || r.status === "failed" || r.status === "skipped"), name = Object.fromEntries(D.sources.map((s) => [s.id, s.name]));
  $("board").innerHTML = `<section><h2>수집하는 곳</h2><div class="cards">${D.sources.map((s) => {
    const [cls, icon, label] = state(s), all = s.week_ok + s.week_failed, bad = s.last_run && (s.last_run.status === "failed" || s.last_run.status === "skipped");
    return `<article class="card"><h3>${esc(s.name)}</h3><span class="st ${cls}"><i aria-hidden="true">${icon}</i>${label}</span><dl>
      <dt>최근 수집</dt><dd>${ago(s.last_success, D.now)}${s.last_success ? `<br><span class="small">${when(s.last_success)}</span>` : ""}</dd>
      <dt>24시간 동안</dt><dd>새로 ${n(s.day_new)} · 바뀜 ${n(s.day_updated)}<br><span class="small">그대로 ${n(s.day_unchanged)}</span></dd>
      <dt>성공률 (7일)</dt><dd>${all ? `${Math.floor((s.week_ok / all) * 1000) / 10}%<br><span class="small">${n(all)}번 가운데 ${n(s.week_ok)}번</span>` : "-"}</dd>
      <dt>모은 자료</dt><dd>${n(s.total)}건</dd></dl>
      ${bad ? `<p class="err small">${esc(why(s.last_run))}</p>` : ""}
      <button class="btn" data-again="${esc(s.id)}" ${busy ? "disabled" : ""}>${busy === s.id ? "수집하고 있어요…" : "지금 다시 수집"}</button></article>`; }).join("")}</div></section>
    <section><h2>하루 수집 결과 (7일)</h2><div class="key small"><span>성공</span><span class="f">실패</span></div>
      <div class="chart">${D.days.map((d) => `<div title="${esc(d.day)}: 성공 ${d.ok}번, 실패 ${d.failed}번"><div class="col" role="img" aria-label="성공 ${d.ok}번, 실패 ${d.failed}번">${d.failed ? `<i class="f" style="height:${px(d.failed)}px"></i>` : ""}${d.ok ? `<i class="o" style="height:${px(d.ok)}px"></i>` : ""}</div><span class="small">${Number(d.day.slice(5, 7))}.${Number(d.day.slice(8))}<br>${d.ok + d.failed ? `${d.ok}/${d.ok + d.failed}` : "-"}</span></div>`).join("")}</div>
      <p class="small">날짜 아래 숫자는 성공한 횟수 / 전체 횟수예요.</p></section>
    <section><h2>수집 기록</h2><div class="tool"><button class="btn" data-bad="0" aria-pressed="${!onlyBad}">모두</button><button class="btn" data-bad="1" aria-pressed="${onlyBad}">오류만</button></div>
      <div class="scroll"><table><thead><tr><th>시작 (한국 시각)</th><th>곳</th><th>방식</th><th>결과</th><th>새로/바뀜/그대로</th><th>버림</th><th>재시도</th><th>걸린 시간</th><th>오류</th></tr></thead><tbody>${list.map((r) => `<tr><td class="n">${when(r.started_at)}</td><td>${esc(name[r.source_id] || r.source_id)}</td><td class="n">${TRIGGER[r.trigger] || ""}</td><td class="n">${STATUS[r.status] || ""}</td><td class="n">${n(r.inserted)} / ${n(r.updated)} / ${n(r.unchanged)}</td><td class="n">${n(r.rejected)}</td><td class="n">${n(r.retries)}</td><td class="n">${r.finished_at ? `${Math.round((new Date(r.finished_at) - new Date(r.started_at)) / 100) / 10}초` : "-"}</td><td class="e">${esc(why(r))}</td></tr>`).join("") || `<tr><td colspan="9">${onlyBad ? "오류가 없어요." : "아직 기록이 없어요."}</td></tr>`}</tbody></table></div>
      <p class="small">최근 100건이에요. 기록은 90일 뒤 자동으로 지워져요.</p></section>`;
}
function show(on) { $("login").hidden = on; $("board").hidden = $("tools").hidden = !on; }
async function load() {
  try {
    const t = await token();
    [D, RUNS] = await Promise.all([api("/rest/v1/rpc/collect_dashboard", {}, t), api("/rest/v1/collect_runs?select=id,source_id,trigger,status,started_at,finished_at,retries,rejected,inserted,updated,unchanged,error_code,error_message&order=started_at.desc,id.desc&limit=100", undefined, t)]);
    show(true); draw();
  } catch (e) {
    if (e.status === 403) { keep(null); show(false); say("이 계정은 관리자가 아니에요."); }
    else if (e.status === 401 || e.status === 400) { keep(null); show(false); say("로그인 시간이 끝났어요. 다시 로그인해 주세요."); }
    else { show(!!D); say(`불러오지 못했어요. (${e.message})`); }
  }
}
$("refresh").addEventListener("click", () => { say(""); load(); });
$("logout").addEventListener("click", () => { const t = S?.access; keep(null); D = null; $("board").innerHTML = ""; show(false); say(""); if (t) api("/auth/v1/logout?scope=local", {}, t).catch(() => {}); });
$("board").addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.bad) { onlyBad = b.dataset.bad === "1"; return draw(); }
  if (!b.dataset.again || busy) return;
  busy = b.dataset.again; say(""); draw();
  let text = "";
  try {
    const r = (await api("/functions/v1/collect", { action: "recollect", source: busy }, await token(), 150000)).results[0];
    text = r.status === "success" ? `수집했어요. 새로 ${n(r.inserted)}건, 바뀜 ${n(r.updated)}건, 그대로 ${n(r.unchanged)}건이에요.` : `수집하지 못했어요. (${CODE[r.error] || r.error})`;
  } catch (err) { text = REFUSED[err.body?.results?.[0]?.reason] || `수집하지 못했어요. (${err.message})`; }
  busy = ""; say(text); load();
});
if (S) load(); else show(false);
})();
