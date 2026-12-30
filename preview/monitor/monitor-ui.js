// 서비스 모니터링 화면: 관리자로 로그인해 monitor_status를 읽고 그려요. 판단은 monitor-core.js가 해요.
// 자료를 지키는 것은 이 화면이 아니라 DB 함수예요. 관리자가 아니면 아무것도 오지 않아요.
(() => {
const C = window.FOT_CONFIG || {}, M = window.FXMonitor, KEY = "fot-admin", $ = (id) => document.getElementById(id);  // KEY: 관리 화면과 같은 로그인 (이 탭에만)
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ICON = { ok: "✓", warn: "!", unknown: "?" };
let S = null; try { S = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (_) {}
const keep = (s) => { S = s; try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch (_) {} };
const say = (t) => { $("msg").textContent = t || ""; $("msg").hidden = !t; };
const show = (on) => { $("login").hidden = on; $("tools").hidden = !on; if (!on) $("board").innerHTML = ""; };

async function api(path, body, token) {
  const r = await fetch(C.SUPABASE_URL + path, { method: "POST", headers: { apikey: C.SUPABASE_KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  const b = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
  return b;
}
const session = (b) => ({ access: b.access_token, refresh: b.refresh_token, exp: b.expires_at || Date.now() / 1000 + (b.expires_in || 3600) });
async function token() {
  if (S.exp - 60 <= Date.now() / 1000) {
    try { keep(session(await api("/auth/v1/token?grant_type=refresh_token", { refresh_token: S.refresh }))); } catch (e) { throw e.status === 400 ? Object.assign(e, { status: 401 }) : e; }
  }
  return S.access;
}
// 로그인에는 Turnstile 확인이 필요해요 (Supabase에서 캡차를 켜 둠)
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

const when = () => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
function draw(list) {
  $("board").innerHTML = `<p class="level">${esc(M.headline(list))} <span class="small">${esc(when())} 기준</span></p><div class="cards">${list.map((x) => `<article class="card ${x.level}" data-id="${x.id}">
    <h2>${esc(x.name)}</h2><p class="st ${x.level}"><i aria-hidden="true">${ICON[x.level]}</i>${M.LEVEL[x.level]}</p><p class="value">${esc(x.value)}</p><p class="small">${esc(x.why)}</p>
    <dl><dt>정상 기준</dt><dd>${esc(x.rule.ok)}</dd><dt>경고 기준</dt><dd>${esc(x.rule.warn)}</dd></dl>
    ${x.level === "warn" ? `<div class="alert"><h3>원인</h3><p>${esc(x.cause)}</p><h3>개선 방법</h3><ol>${x.fix.map((f) => `<li>${esc(f)}</li>`).join("")}</ol></div>` : ""}</article>`).join("")}</div>`;
}
let busy = false;
async function load() {
  if (busy) return;
  busy = true; show(true); say(""); $("board").innerHTML = ""; $("refresh").disabled = true; $("refresh").textContent = "확인하고 있어요…";
  try { draw(M.judge(await api("/rest/v1/rpc/monitor_status", {}, await token()))); } catch (e) {
    if (e.status === 401 || e.status === 403) { keep(null); show(false); say(e.status === 403 ? "이 계정은 관리자가 아니에요." : "로그인 시간이 끝났어요. 다시 로그인해 주세요."); }
    else if (e.status === 404) say("서버에 모니터링 함수(monitor_status)가 아직 없어요. docs/15_monitoring.md의 배포 순서를 확인해 주세요.");
    else say(`상태를 확인하지 못했어요. ${e.status ? `서버가 오류로 답했어요. (${e.message})` : "인터넷이나 서버 연결을 확인해 주세요."}`);
  } finally { busy = false; $("refresh").disabled = false; $("refresh").textContent = "새로 고침"; }
}
$("login").addEventListener("submit", async (e) => {
  e.preventDefault(); say(""); $("go").disabled = true; $("go").textContent = "확인하고 있어요…";
  try {
    const t = await captcha().catch(() => null);
    keep(session(await api("/auth/v1/token?grant_type=password", { email: $("email").value.trim(), password: $("pw").value, ...(t ? { gotrue_meta_security: { captcha_token: t } } : {}) })));
    $("pw").value = ""; await load();
  } catch (err) { say(err.status === 400 ? "이메일이나 비밀번호가 맞지 않아요." : "로그인하지 못했어요. 잠시 후 다시 해 주세요."); }
  finally { $("go").disabled = false; $("go").textContent = "로그인"; }
});
$("refresh").addEventListener("click", load);
$("logout").addEventListener("click", () => { const t = S?.access; keep(null); show(false); say(""); if (t) api("/auth/v1/logout?scope=local", {}, t).catch(() => {}); });
if (S) load(); else show(false);
})();
