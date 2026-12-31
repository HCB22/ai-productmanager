// 진단 기록·피드백을 Supabase에 저장 (사진·위치는 보내지 않음)
// 로그인 화면 없이("비회원으로 시작하기") Supabase 익명 로그인으로 이 기기만의 사용자 ID(UUID)를 만들고,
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
    const t = setTimeout(() => ctl.abort(), opt.timeout || 8000);
    try {
      const { timeout, signal, ...rest } = opt;
      if (signal?.aborted) ctl.abort();
      signal?.addEventListener("abort", () => ctl.abort(), { once: true });
      const r = await fetch(URL + path, {
        ...rest, signal: ctl.signal,
        headers: { apikey: KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opt.headers || {}) },
      });
      const text = await r.text();
      // 장애 때는 JSON이 아닌 오류 페이지가 올 수 있어요. 그래도 상태 코드는 그대로 알려 줘요.
      let body = null;
      try { body = text ? JSON.parse(text) : null; } catch (e) { if (r.ok) throw e; }
      if (!r.ok) { const e = new Error((body && (body.msg || body.message || body.error)) || `HTTP ${r.status}`); e.status = r.status; e.code = body && body.error; throw e; }
      return body;
    } finally { clearTimeout(t); }
  }

  // 봇이 익명 계정을 마구 만들지 못하게 Cloudflare Turnstile 캡차를 붙여요.
  // config.js의 TURNSTILE_SITE_KEY(공개용 사이트 키)가 비어 있으면 캡차 없이 예전처럼 동작해요.
  // 사이트 키를 넣은 뒤에 Supabase > Authentication > Attack Protection에서 캡차를 켜고 비밀 키를 넣으세요.
  // 캡차는 새 익명 계정을 만들 때만 해요. 이미 만든 기기는 refresh 토큰으로 이어 가서 다시 묻지 않아요.
  const SITEKEY = C.TURNSTILE_SITE_KEY || "";
  let tsLoading = null;
  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (tsLoading) return tsLoading;
    tsLoading = new Promise((ok, no) => {
      const sc = document.createElement("script");
      sc.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      sc.async = true;
      sc.onload = () => (window.turnstile ? ok(window.turnstile) : no(new Error("captcha load failed")));
      sc.onerror = () => { tsLoading = null; no(new Error("captcha load failed")); };
      document.head.appendChild(sc);
    });
    return tsLoading;
  }
  async function captchaToken() {
    if (!SITEKEY) return null;
    const ts = await loadTurnstile();
    // 보통은 화면에 아무것도 안 보이고, Cloudflare가 확인이 더 필요하다고 볼 때만 화면 아래에 상자가 떠요.
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999";
    document.body.appendChild(box);
    let id = null;
    try {
      return await new Promise((ok, no) => {
        const timer = setTimeout(() => no(new Error("captcha timeout")), 60000);
        id = ts.render(box, {
          sitekey: SITEKEY,
          appearance: "interaction-only",
          language: "ko",
          callback: (token) => { clearTimeout(timer); ok(token); },
          "error-callback": () => { clearTimeout(timer); no(new Error("captcha failed")); return true; },
        });
      });
    } finally {
      try { if (id != null) ts.remove(id); } catch (_) {}
      box.remove();
    }
  }

  const toSession = (b) => ({ access: b.access_token, refresh: b.refresh_token, exp: b.expires_at || Math.floor(Date.now() / 1000) + (b.expires_in || 3600), uid: b.user.id });

  let pending = null;
  async function session() {
    const s = load();
    if (s && s.exp - 60 > Date.now() / 1000) return s;
    if (pending) return pending;
    pending = (async () => {
      let b = null;
      if (s && s.refresh) {
        // 연장 토큰이 "무효"(400·401)일 때만 새 계정을 만들어요. 인터넷 끊김·서버 오류면 그대로 실패시켜
        // 다음에 다시 연장하게 해요(새 계정이 생기면 이 기기의 지난 기록과 연결이 끊기니까요).
        try { b = await call("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: JSON.stringify({ refresh_token: s.refresh }) }); }
        catch (e) { if (e.status !== 400 && e.status !== 401) throw e; b = null; }
      }
      if (!b) {
        // 캡차가 실패해도(광고 차단, 시간 초과 등) 토큰 없이 가입을 시도해요.
        // Supabase에서 캡차를 켜 두면 토큰 없는 가입은 Supabase가 막으니 보안은 그대로예요.
        let token = null;
        try { token = await captchaToken(); } catch (_) { token = null; }
        b = await call("/auth/v1/signup", { method: "POST", body: JSON.stringify(token ? { gotrue_meta_security: { captcha_token: token } } : {}) });
      }
      const n = toSession(b); keep(n); return n;
    })();
    try { return await pending; } finally { pending = null; }
  }

  // 기록 저장 동의를 서버(consents 표)에도 남겨요. DB는 동의가 살아 있는 사용자만 진단을 저장하게 막아요.
  const CKEY = "fot-consent-db", CONSENT_V = "v2";  // 처리방침·동의 문구 버전 (ui.js CONSENT_VERSION과 같게)
  async function ensureConsent(s) {
    if (localStorage.getItem(CKEY) === s.uid + ":" + CONSENT_V) return;
    await call("/rest/v1/consents?on_conflict=user_id,purpose,version", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ purpose: "history_storage", version: CONSENT_V, withdrawn_at: null }) }, s.access);
    try { localStorage.setItem(CKEY, s.uid + ":" + CONSENT_V); } catch (_) {}
  }

  // 닉네임: 기록 저장에 동의한 사람만 서버 profiles 표에 저장 (화면 인사용 별명, 로그인 수단 아님)
  const NKEY = "fot-nick-db";
  async function ensureProfile(s, nickname) {
    if (!nickname || localStorage.getItem(NKEY) === s.uid + ":" + nickname) return;
    await call("/rest/v1/profiles?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ nickname }) }, s.access);
    try { localStorage.setItem(NKEY, s.uid + ":" + nickname); } catch (_) {}
  }
  // AI 진단 동의(국외 이전 동의)도 서버 consents 표에 남겨요. Edge Function은 이 동의가 살아 있을 때만 AI를 불러요.
  const AKEY = "fot-ai-db", AI_V = "v5";  // ui.js AI_VERSION과 같게
  async function ensureAiConsent(s) {
    if (localStorage.getItem(AKEY) === s.uid + ":" + AI_V) return;
    await call("/rest/v1/consents?on_conflict=user_id,purpose,version", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ purpose: "ai_analysis", version: AI_V, withdrawn_at: null }) }, s.access);
    try { localStorage.setItem(AKEY, s.uid + ":" + AI_V); } catch (_) {}
  }
  const forget = () => { try { [SKEY, CKEY, NKEY, AKEY].forEach((k) => localStorage.removeItem(k)); } catch (_) {} };

  window.FOTCloud = {
    // 기록 저장에 동의한 직후: 이 기기의 세션이 있으면 다시 쓰고, 없을 때만 익명 로그인 → 동의 기록 → 닉네임
    async start(nickname) {
      const s = await session();
      await ensureConsent(s);
      await ensureProfile(s, nickname).catch(() => {});
      return s.uid;
    },
    async setNickname(nickname) {
      const s = await session();
      await ensureConsent(s);
      await ensureProfile(s, nickname);
    },
    // 진단 1건 저장 → 행 id (row.id는 브라우저가 미리 만든 UUID)
    async save(row, nickname) {
      const s = await session();
      await ensureConsent(s);
      await ensureProfile(s, nickname).catch(() => {});
      const r = await call("/rest/v1/diagnoses", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(row) }, s.access);
      return r[0].id;
    },
    // 진단이 "저장된 뒤에" 그 ID로 diagnose 이벤트 1건 남기기 (RLS: 내 진단에만, 진단당 1건, 조회 불가)
    async logDiagnose(diagnosisId, data) {
      const s = await session();
      await call("/rest/v1/events", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ type: "diagnose", diagnosis_id: diagnosisId, data }) }, s.access);
    },
    // 내 진단 기록 최근 10건 (RLS가 남의 기록은 걸러 줌)
    async list() {
      const s = load();
      if (!s) return [];
      const n = await session();
      return call("/rest/v1/diagnoses?select=id,category,item,brand,symptom,age,verdict,fault_ids,route,created_at,feedback(helpful),repair_reports(outcome,fault_id,paid)&order=created_at.desc&limit=10", {}, n.access);
    },
    // 👍/👎 저장, 바꾸면 수정 (diagnosis_id 하나에 한 건)
    async vote(diagnosisId, helpful) {
      const s = await session();
      await call("/rest/v1/feedback?on_conflict=diagnosis_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ diagnosis_id: diagnosisId, helpful, updated_at: new Date().toISOString() }) }, s.access);
    },
    // 고친 뒤 알려 준 실제 원인과 낸 돈 (진단 1건에 한 건, 다시 보내면 고침)
    async report(diagnosisId, r) {
      const s = await session();
      await call("/rest/v1/repair_reports?on_conflict=diagnosis_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ diagnosis_id: diagnosisId, outcome: r.outcome, fault_id: r.fault_id, paid: r.paid, updated_at: new Date().toISOString() }) }, s.access);
    },
    // 여러 사람이 낸 돈의 통계. 로그인 없이 읽는 공개 값이고, 무엇을 진단하는지는 보내지 않아요
    paidStats: () => call("/rest/v1/rpc/repair_stats", { method: "POST", body: "{}" }),
    // 새 제품의 온라인 판매 가격. 위와 같이 공개 값이고 모든 물건을 한 번에 읽어요
    marketPrices: () => call("/rest/v1/market_prices?select=item,price_date,products,price_min,price_max", {}),
    // 내 기록 모두 지우기 (피드백도 함께 지워짐)
    async clear() {
      const s = load();
      if (!s) return;
      const n = await session();
      await call(`/rest/v1/diagnoses?user_id=eq.${n.uid}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }, n.access);
    },
    // 동의 철회: 익명 계정을 통째로 지워요 (진단·👍/👎·동의 기록·닉네임이 함께 지워짐). 이 기기의 세션도 버려요.
    // 다시 동의하면 새 익명 계정이 만들어져요. 인터넷이 끊겨 실패하면 다음에 열 때 다시 시도해요.
    async withdraw() {
      const s = load();
      if (!s) { forget(); return; }
      try { localStorage.setItem("fot-withdraw-pending", "1"); } catch (_) {}
      const n = await session();
      await call("/rest/v1/rpc/delete_my_account", { method: "POST", body: "{}" }, n.access);
      forget();
      try { localStorage.removeItem("fot-withdraw-pending"); } catch (_) {}
    },
    // AI 진단: 증상·물건 종류와 (있으면) 사진·장면을 Edge Function(ai-diagnose)으로 보내 Google Gemini(막히면 OpenRouter 무료 모델) 결과를 받아요.
    // 기록 저장에 동의하지 않은 기기도 쓸 수 있게, 필요할 때 익명 계정을 만들어요(하루 사용 횟수를 세기 위해).
    // 실패하면 throw (e.code: no_key·no_consent·user_limit·global_limit·busy·timeout·upstream·bad_answer) → 화면은 기본 진단으로.
    async aiDiagnose(payload, signal) {
      const s = await session();
      await ensureAiConsent(s);
      return call("/functions/v1/ai-diagnose", { method: "POST", body: JSON.stringify(payload), timeout: 50000, signal }, s.access);
    },
    // AI 도우미: 질문과 물건·회사 ID만 보내고, 자료에서 찾은 답과 출처를 받아요. 실패하면 throw (e.code: no_consent·user_limit·global_limit·upstream…)
    async ask(payload) {
      const s = await session();
      await ensureAiConsent(s);
      return call("/functions/v1/rag-assistant", { method: "POST", body: JSON.stringify(payload), timeout: 40000 }, s.access);
    },
    // 오늘 남은 AI 진단 횟수. 아직 익명 계정이 없으면(동의 직후 처음) 계정을 만들지 않고 null. 서버가 모르면 throw
    async aiLeft() {
      if (!load()) return null;
      const s = await session();
      const n = await call("/rest/v1/rpc/ai_quota_left", { method: "POST", body: "{}" }, s.access);
      return Number.isInteger(n) && n >= 0 ? n : null;
    },
    // AI 분석 동의 철회: 서버 동의 기록에 철회 시각을 남겨요(시각은 DB가 정함). 계정이 없으면 할 일 없음.
    async aiWithdraw() {
      const s = load();
      try { localStorage.removeItem(AKEY); } catch (_) {}
      if (!s) return;
      const n = await session();
      await call(`/rest/v1/consents?purpose=eq.ai_analysis&user_id=eq.${n.uid}`, { method: "PATCH", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ withdrawn_at: new Date().toISOString() }) }, n.access);
    },
    // 틀린 전화번호 신고: 물건·회사 ID만. 로그인 없이 보내서 누가 보냈는지 남지 않아요. 서버가 받지 않으면 throw
    async reportWrong(item, value) {
      const ok = await call("/rest/v1/rpc/report_wrong_number", { method: "POST", body: JSON.stringify({ p_item: item, p_value: value }) });
      if (ok !== true) throw new Error("not accepted");
    },
    pendingWithdraw: () => { try { return localStorage.getItem("fot-withdraw-pending") === "1"; } catch (_) { return false; } },
    uid: () => load()?.uid ?? null,
  };
})();
