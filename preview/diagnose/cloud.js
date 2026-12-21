// 진단 기록·피드백을 Supabase에 저장 (사진·위치는 보내지 않음)
// 로그인 화면 없이 Supabase 익명 로그인으로 이 기기만의 사용자 ID를 만들고,
// 테이블의 RLS 정책이 "내 user_id 행만" 보고 쓰게 막아요.
// config.js에 SUPABASE_URL·SUPABASE_KEY(공개용 publishable 키)가 없으면 아무것도 하지 않아요.
(function () {
  const C = window.FOT_CONFIG || {};
  const URL = (C.SUPABASE_URL || "").replace(/\/$/, "");
  const KEY = C.SUPABASE_KEY || "";
  const SKEY = "fot-sb-session";
  if (!URL || !KEY) { window.FOTCloud = null; return; }

  const load = () => { try { return JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (_) { return null; } };
  const keep = (s) => { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (_) {} };

  async function call(path, opt = {}, token) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(URL + path, {
        ...opt, signal: ctl.signal,
        headers: { apikey: KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opt.headers || {}) },
      });
      const text = await r.text();
      const body = text ? JSON.parse(text) : null;
      if (!r.ok) throw new Error((body && (body.msg || body.message)) || `HTTP ${r.status}`);
      return body;
    } finally { clearTimeout(t); }
  }

  const toSession = (b) => ({ access: b.access_token, refresh: b.refresh_token, exp: b.expires_at || Math.floor(Date.now() / 1000) + (b.expires_in || 3600), uid: b.user.id });

  let pending = null;
  async function session() {
    const s = load();
    if (s && s.exp - 60 > Date.now() / 1000) return s;
    if (pending) return pending;
    pending = (async () => {
      let b = null;
      if (s && s.refresh) { try { b = await call("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: JSON.stringify({ refresh_token: s.refresh }) }); } catch (_) { b = null; } }
      if (!b) b = await call("/auth/v1/signup", { method: "POST", body: "{}" });
      const n = toSession(b); keep(n); return n;
    })();
    try { return await pending; } finally { pending = null; }
  }

  window.FOTCloud = {
    // 진단 1건 저장 → 새 행 id
    async save(row) {
      const s = await session();
      const r = await call("/rest/v1/diagnoses", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(row) }, s.access);
      return r[0].id;
    },
    // 내 진단 기록 최근 10건 (RLS가 남의 기록은 걸러 줌)
    async list() {
      const s = load();
      if (!s) return [];
      const n = await session();
      return call("/rest/v1/diagnoses?select=id,category,item,brand,symptom,age,verdict,created_at,feedback(helpful)&order=created_at.desc&limit=10", {}, n.access);
    },
    // 👍/👎 저장, 바꾸면 수정 (diagnosis_id 하나에 한 건)
    async vote(diagnosisId, helpful) {
      const s = await session();
      await call("/rest/v1/feedback?on_conflict=diagnosis_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ diagnosis_id: diagnosisId, helpful, updated_at: new Date().toISOString() }) }, s.access);
    },
    // 내 기록 모두 지우기 (피드백도 함께 지워짐)
    async clear() {
      const s = load();
      if (!s) return;
      const n = await session();
      await call(`/rest/v1/diagnoses?user_id=eq.${n.uid}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }, n.access);
    },
    uid: () => load()?.uid ?? null,
  };
})();
