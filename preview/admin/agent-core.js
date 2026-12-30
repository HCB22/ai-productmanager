// 모니터링 Agent의 판단 규칙과 반복 구조. 화면·인터넷 없이 돌아서 node로 시험해요 (tests/agent.test.cjs).
// 설계: docs/superpowers/specs/2026-12-30-monitoring-agent-design.md
(() => {
const LIMIT = { calls: 11, ms: 60000, callMs: 10000, adviseMs: 20000, slowMs: 5000, known: 10, match: 0.7, lateMin: 75, stuckMin: 10 };
// 도구 허용 목록. 여기에 없는 이름은 실행하지 않고, approval은 사람이 승인해야만 실행해요
const TOOLS = {
  check_db: { label: "DB 응답 확인" }, check_ai: { label: "AI 진단 서버 확인" }, check_verdict: { label: "판정 API 시험" }, read_collect: { label: "수집 기록 읽기" },
  find_response: { label: "대응 방안 찾기" }, advise: { label: "AI에게 원인과 먼저 할 일 묻기" }, recollect: { label: "요금표 다시 확인", approval: true },
};
const LEVEL = { ok: "정상", warn: "주의", danger: "위험", unknown: "확인 못 함" }, RANK = { danger: 0, warn: 1 };
const AI_NOTICE = "AI가 만든 답변이며 틀릴 수 있습니다";  // app/src/lib/ai-notice.ts와 같게
const NAMES = { db: "DB 연결", ai: "AI 진단 서버", verdict: "판정 API", collect: "요금표 수집", price: "요금표 변경", accuracy: "진단 정확도" };
const END = {
  done: "점검을 마쳤어요.", calls: "도구를 정해 둔 횟수만큼 써서 멈췄어요.", time: "60초가 지나서 멈췄어요.", stopped: "점검을 중지했어요.",
  offline: "인터넷이 끊겨서 점검하지 못했어요.", login: "로그인 시간이 끝나서 멈췄어요. 관리 화면에서 다시 로그인해 주세요.", not_admin: "이 계정은 관리자가 아니라서 멈췄어요.",
};
const REFUSED = { running: "지금 다른 확인이 진행 중이에요.", too_soon: "방금 확인했어요. 2분 뒤에 다시 해 주세요.", daily_limit: "직접 확인은 하루 20번까지예요." };

// 대응 방안: 이상 종류 → 할 일. 여기 적힌 것만 제안해요
const FIX = {
  db_down: ["이 기기의 인터넷이 되는지 다른 사이트를 열어 확인하세요.", "Supabase 대시보드에서 프로젝트가 일시정지(Paused)됐는지 보고, 그렇다면 Restore를 누르세요.", "일시정지가 아니면 status.supabase.com에서 장애 공지를 확인하세요.", "그동안 진단 화면은 기록 저장과 AI 진단이 안 될 수 있어요."],
  db_slow: ["몇 분 뒤 다시 점검해 일시적인지 확인하세요.", "계속 느리면 Supabase 대시보드의 Reports에서 사용량을 확인하세요."],
  ai_down: ["Supabase 대시보드 > Edge Functions에서 ai-diagnose가 켜져 있는지 확인하세요.", "ai-diagnose의 Logs에서 오류 내용을 확인하세요.", "최근에 배포했다면 그 전 버전으로 다시 배포하세요.", "그동안 진단은 AI 없이 기본 방식으로 나와요."],
  ai_no_key: ["Supabase 대시보드 > Edge Functions > Secrets에 GEMINI_API_KEY가 있는지 확인하세요.", "없으면 Google AI Studio에서 키를 만들어 넣으세요. 키는 채팅이나 GitHub에 적지 마세요.", "그동안 진단은 AI 없이 기본 방식으로 나와요."],
  verdict_down: ["Supabase 대시보드 > Edge Functions에서 api-v1이 켜져 있는지 확인하세요.", "api-v1의 Logs에서 오류 내용을 확인하세요.", "최근에 배포했다면 그 전 버전으로 다시 배포하세요."],
  verdict_wrong: ["최근에 app/src/lib/verdict.ts의 판정 기준이나 api-v1 배포를 바꿨는지 확인하세요.", "의도한 변경이 아니면 이전 버전으로 되돌리세요.", "의도한 변경이면 이 Agent의 시험 정답(agent-ui.js)도 고치세요."],
  collect_down: ["몇 분 뒤 다시 점검하세요.", "계속되면 Supabase 대시보드의 Logs에서 collect_dashboard 오류를 확인하세요."],
  all_stale: ["Supabase 대시보드 > Integrations > Cron에서 collect-hourly가 켜져 있는지 확인하세요.", "Edge Functions > collect의 Logs에서 오류를 확인하세요.", "고친 뒤 관리 화면에서 한 곳을 ‘지금 다시 확인’해 보세요."],
  all_failed: ["Supabase 대시보드 > Edge Functions > collect의 Logs에서 오류를 확인하세요.", "최근에 collect를 배포했다면 그 전 버전으로 다시 배포하세요.", "고친 뒤 관리 화면에서 한 곳을 ‘지금 다시 확인’해 보세요."],
  stale: ["아래 버튼으로 이곳만 다시 확인해 보세요.", "성공해도 다음 날 또 멈추면 collect 함수의 Logs를 확인하세요."],
  stuck: ["도중에 꺼진 수집일 수 있어요. 아래 버튼으로 다시 확인해 보세요.", "되풀이되면 collect 함수의 Logs를 확인하세요."],
  retry: ["잠깐 생긴 오류일 수 있어요. 아래 버튼으로 다시 확인해 보세요.", "계속 실패하면 요금표를 직접 열어 사이트가 되는지 확인하세요."],
  blocked: ["다시 시도해도 같은 결과일 가능성이 높아요. 요금표를 직접 열어 확인하세요.", "계속 막히면 이곳의 자동 수집을 끄고 정해 둔 날에 직접 확인하세요."],
  moved: ["요금표를 열어 화면이나 주소가 바뀌었는지 확인하세요.", "바뀌었으면 supabase/functions/collect/core.js의 주소와 확인 조건을 고쳐 배포하세요."],
  other: ["관리 화면의 확인 기록에서 오류 내용을 확인하세요.", "collect 함수의 Logs에서 같은 시각의 오류를 확인하세요."],
  changed: ["요금표를 열어 바뀐 값을 확인하세요.", "app/src/data의 수리비를 고치고 시험판을 다시 만드세요.", "끝나면 관리 화면에서 ‘값을 확인했어요’를 누르세요."],
  accuracy: ["어떤 물건에서 자주 틀리는지 수리 결과를 확인하세요.", "app/src/data/symptom-words.ts의 증상 낱말과 faults.ts의 고장 목록을 점검하세요.", "고친 뒤 tests/accuracy.mjs로 다른 증상이 나빠지지 않았는지 확인하세요."],
};
const RETRY = new Set(["timeout", "network", "http", "upstream", "rate_limit", "db", "stopped"]);
const WHY = { timeout: "답이 너무 늦음", network: "연결하지 못함", http: "사이트 오류", upstream: "사이트 오류", rate_limit: "너무 자주 부름", db: "저장하지 못함", stopped: "도중에 멈춤", bad_key: "사이트가 접속을 막음", no_key: "API 키가 없음", quota: "하루 한도를 넘음", format: "화면 모양이 다름" };

async function use(tools, name, arg, approved = false) {
  if (!Object.hasOwn(TOOLS, name)) throw new Error(`허용하지 않은 도구: ${name}`);
  if (TOOLS[name].approval && !approved) throw new Error(`사람 승인이 필요한 도구: ${name}`);
  return tools[name](arg);
}

const min = (now, t) => (Date.parse(now) - Date.parse(t)) / 60000;
const span = (m) => (m < 60 ? `${Math.max(0, Math.round(m))}분` : m < 2880 ? `${Math.floor(m / 60)}시간` : `${Math.floor(m / 1440)}일`);
const errText = (e) => (e.code === "timeout" ? "답이 너무 늦어요" : e.code === "network" ? "연결하지 못했어요" : e.status ? `오류 응답 (HTTP ${e.status})` : "답을 읽지 못했어요");
const goodDash = (d) => !!d && Number.isFinite(Date.parse(d.now)) && Array.isArray(d.sources) && !!d.reports && typeof d.reports === "object";

// 관찰: 도구가 돌려준 값이 괜찮은지. again이면 한 번 더 확인할 까닭
function observe(name, f) {
  if (f.error) return { again: true, text: errText(f.error) };
  if (name === "check_db") return f.value.ms > LIMIT.slowMs ? { again: true, text: `응답이 ${(f.value.ms / 1000).toFixed(1)}초 걸렸어요` } : { text: f.value.ms < 1000 ? "1초 안에 답했어요" : `${(f.value.ms / 1000).toFixed(1)}초 만에 답했어요` };
  if (name === "check_ai") return f.value.ok ? { text: "서버가 답하고 AI 키도 있어요" } : { again: true, text: "서버는 답하지만 AI 키가 없어요" };
  if (name === "check_verdict") return f.value.ok ? { text: "시험 문제의 판정이 정답과 같아요" } : { again: true, text: "시험 문제의 판정이 정답과 달라요" };
  if (!goodDash(f.value)) return { again: true, text: "답의 모양이 달라요" };
  return { text: `수집하는 곳 ${f.value.sources.filter((s) => s.enabled).length}곳의 기록을 읽었어요` };
}

// 켜 둔 곳 하나의 이상. 정상이면 null
function sourceIssue(s, now) {
  const r = s.last_run, base = { item: "collect", level: "warn", ...(/^https:\/\//.test(s.page?.url ?? "") ? { link: s.page.url } : {}) };
  if (r?.status === "running") return min(now, r.started_at) > LIMIT.stuckMin ? { ...base, kind: "stuck", title: `${s.name}: 수집이 끝나지 않아요`, evidence: `${span(min(now, r.started_at))}째 수집 중이에요`, recollect: s.id } : null;
  if (r?.status === "failed" || r?.status === "skipped") {
    const code = r.error_code, gone = code === "http" && (r.http_status === 404 || r.http_status === 410);
    const kind = gone || code === "format" ? "moved" : code === "bad_key" ? "blocked" : RETRY.has(code) ? "retry" : "other";
    return { ...base, kind, title: `${s.name}: 마지막 수집에 실패했어요`, evidence: `${WHY[code] ?? "원인을 알 수 없는 오류"}${r.http_status ? ` (HTTP ${r.http_status})` : ""}, ${span(min(now, r.started_at))} 전`, ...(kind === "retry" ? { recollect: s.id } : {}) };
  }
  if (isStale(s, now)) return { ...base, kind: "stale", title: `${s.name}: 수집이 멈췄어요`, evidence: s.last_success ? `마지막 성공이 ${span(min(now, s.last_success))} 전이에요 (원래 ${s.every_hours}시간마다)` : "아직 성공한 적이 없어요", recollect: s.id };
  return null;
}
const isStale = (s, now) => !s.last_success || min(now, s.last_success) > s.every_hours * 60 + LIMIT.lateMin;

// 자동 수집 전체가 멈췄는지: 제때 성공하지 못한 곳은 매시간 다시 시도해요. 그런데 최근 시도가 하나도 없으면 Cron이 멈춘 거예요.
// 사람이 누른 재수집은 Cron이 돈다는 증거가 아니라서 빼요
const byHand = (s) => s.last_run?.trigger === "manual";
const allDead = (on, now) => on.length > 1 && on.some((s) => isStale(s, now)) && on.every((s) => (isStale(s, now) || byHand(s)) && (byHand(s) || !s.last_run || min(now, s.last_run.started_at) > LIMIT.lateMin));
// 모든 곳이 같은 까닭으로 실패하면 사이트가 아니라 우리 쪽 문제일 가능성이 커요
const allFailed = (on) => on.length > 1 && on.every((s) => s.last_run?.status === "failed" && s.last_run.error_code === on[0].last_run.error_code);

// 이상 감지: 모은 사실 → 6가지 상태와 이상 목록
function judge(facts) {
  const items = [], issues = [];
  const add = (id, level, evidence) => items.push({ id, name: NAMES[id], level, evidence });
  const issue = (x) => issues.push(x);
  const db = facts.check_db, vd = facts.check_verdict, ai = facts.check_ai, co = facts.read_collect;
  if (!db) add("db", "unknown", "확인하기 전에 멈췄어요");
  else {
    const o = observe("check_db", db), level = db.error ? "danger" : o.again ? "warn" : "ok"; add("db", level, o.text);
    if (o.again) issue({ item: "db", level, kind: db.error ? "db_down" : "db_slow", title: db.error ? "DB가 답하지 않아요" : "DB가 느려요", evidence: o.text });
  }
  if (!ai) add("ai", "unknown", db?.error ? "DB가 답하지 않아 확인하지 못했어요" : "확인하기 전에 멈췄어요");
  else if ([401, 403].includes(ai.error?.status)) add("ai", "unknown", "로그인을 확인하지 못했어요");
  else {
    const o = observe("check_ai", ai); add("ai", o.again ? "danger" : "ok", o.text);
    if (o.again) issue({ item: "ai", level: "danger", kind: ai.error ? "ai_down" : "ai_no_key", title: ai.error ? "AI 진단 서버가 답하지 않아요" : "AI 진단에 쓰는 키가 없어요", evidence: o.text });
  }
  if (!vd) add("verdict", "unknown", "확인하기 전에 멈췄어요");
  else {
    const o = observe("check_verdict", vd); add("verdict", o.again ? "danger" : "ok", o.text);
    if (o.again) issue({ item: "verdict", level: "danger", kind: vd.error ? "verdict_down" : "verdict_wrong", title: vd.error ? "판정 API가 답하지 않아요" : "판정 결과가 틀려요", evidence: o.text });
  }
  const rest = (why) => ["collect", "price", "accuracy"].forEach((id) => add(id, "unknown", why));
  if (!co) rest(db?.error ? "DB가 답하지 않아 확인하지 못했어요" : "확인하기 전에 멈췄어요");
  else if (co.error || !goodDash(co.value)) {
    const o = observe("read_collect", co); rest(o.text);
    if (![401, 403].includes(co.error?.status)) issue({ item: "collect", level: "warn", kind: "collect_down", title: "수집 기록을 읽지 못했어요", evidence: o.text });
  } else {
    const { now, sources, reports } = co.value, on = sources.filter((s) => s.enabled);
    const late = on.filter((s) => isStale(s, now) && !["failed", "skipped", "running"].includes(s.last_run?.status));
    const off = sources.length - on.length, note = off ? ` (꺼 둔 ${off}곳은 보지 않아요)` : "";
    if (on.length > 1 && (late.length === on.length || allDead(on, now))) {
      add("collect", "danger", `켜 둔 ${on.length}곳의 자동 수집이 모두 멈췄어요${note}`);
      issue({ item: "collect", level: "danger", kind: "all_stale", title: "자동 수집 전체가 멈췄어요", evidence: `켜 둔 ${on.length}곳 모두 자동으로 확인한 지 오래됐어요` });
    } else if (allFailed(on)) {
      const why = WHY[on[0].last_run.error_code] ?? "원인을 알 수 없는 오류";
      add("collect", "danger", `켜 둔 ${on.length}곳이 모두 같은 까닭으로 실패했어요${note}`);
      issue({ item: "collect", level: "danger", kind: "all_failed", title: "모든 곳의 수집이 실패했어요", evidence: `${on.length}곳 모두 ${why}. 사이트보다 우리 서버 쪽 문제일 가능성이 커요` });
    } else {
      const bad = on.map((s) => sourceIssue(s, now)).filter(Boolean); bad.forEach(issue);
      if (!on.length) add("collect", "unknown", "켜 둔 수집이 없어요");
      else add("collect", bad.length ? "warn" : "ok", (bad.length ? `${on.length}곳 가운데 ${bad.length}곳에 이상이 있어요` : `${on.length}곳 모두 제때 확인했어요`) + note);
    }
    const changed = sources.filter((s) => s.page?.to_review);
    if (!sources.some((s) => s.page)) add("price", "unknown", "아직 확인한 요금표가 없어요");
    else add("price", changed.length ? "warn" : "ok", changed.length ? `${changed.length}곳의 요금이 바뀌었고 아직 확인하지 않았어요` : "확인하지 않은 변경이 없어요");
    for (const s of changed) issue({ item: "price", level: "warn", kind: "changed", title: `${s.name}: 요금이 바뀌었어요`, evidence: "바뀐 뒤 아직 확인하지 않았어요", ...(/^https:\/\//.test(s.page.url ?? "") ? { link: s.page.url } : {}) });
    const known = Number(reports.known) || 0, matched = Number(reports.matched) || 0;
    if (known < LIMIT.known) add("accuracy", "unknown", `원인을 아는 답이 ${known}건이라 판단하지 않아요 (${LIMIT.known}건부터)`);
    else {
      const low = matched / known < LIMIT.match, text = `원인을 아는 ${known}건 가운데 ${matched}건이 맞았어요 (${Math.floor((matched / known) * 100)}%)`;
      add("accuracy", low ? "warn" : "ok", text);
      if (low) issue({ item: "accuracy", level: "warn", kind: "accuracy", title: "진단이 자주 틀려요", evidence: text });
    }
  }
  return { items, issues: issues.sort((a, b) => RANK[a.level] - RANK[b.level]) };
}

// 계획·재계획: 지금까지 안 사실로 다음 도구를 고름. 더 할 일이 없으면 null
function next(facts, tries) {
  const need = (n) => !facts[n] || (observe(n, facts[n]).again && tries[n] < 2);
  if (need("check_db")) return "check_db";
  if (!facts.check_db.error && need("check_ai")) return "check_ai";
  if (need("check_verdict")) return "check_verdict";
  if (!facts.check_db.error && need("read_collect")) return "read_collect";
  return null;
}

// AI의 답은 그대로 믿지 않아요: 우리가 찾은 이상과 적어 둔 할 일 가운데 하나를 고른 것만 받아요
function checkAdvice(a, issues) {
  const t = (v) => (typeof v === "string" ? v.trim().slice(0, 200) : ""), i = issues[a?.issue], step = i?.steps[a?.step];
  return step && t(a.cause) ? { cause: t(a.cause), why: t(a.why), n: a.issue + 1, step } : null;
}

async function run({ tools, now = Date.now, onStep = () => {}, signal, online = true, approved = null, maxCalls = LIMIT.calls }) {
  const facts = {}, tries = {}; let calls = 0, end = "", recollect = null;
  const say = (phase, text) => onStep({ phase, text });
  say("목표", "서비스 6가지의 상태를 확인하고, 이상이 있으면 대응 방안을 찾아요.");
  if (!online) end = "offline";
  else say("계획", `${approved ? "승인한 곳을 다시 확인한 뒤, " : ""}DB → AI 진단 → 판정 API → 수집 기록 순서로 확인해요.`);
  if (!end && approved) {
    say("행동", `${TOOLS.recollect.label} (승인함)`); calls++;
    try {
      const r = await use(tools, "recollect", approved, true), ok = r?.status === "success";
      recollect = { ok, text: ok ? (r.updated ? "다시 확인했어요. 요금이 바뀌었어요." : "다시 확인했어요.") : REFUSED[r?.reason] ?? "다시 확인했지만 이번에도 실패했어요." };
    } catch (e) { recollect = { ok: false, text: `다시 확인하지 못했어요. ${errText(e)}` }; if (e.status === 401) end = "login"; else if (e.status === 403) end = "not_admin"; }
    say("관찰", recollect.text);
  }
  const until = now() + LIMIT.ms;  // 재수집은 바깥 사이트를 기다려야 해서 60초에 넣지 않아요
  while (!end) {
    if (signal?.aborted) { end = "stopped"; break; }
    const name = next(facts, tries);
    if (!name) { end = "done"; break; }
    if (calls >= maxCalls - 2) { end = "calls"; break; }  // 마지막 두 번은 대응 방안 찾기와 AI에게 묻기에 남겨 둬요
    const left = until - now();
    if (left <= 0) { end = "time"; break; }
    if (tries[name]) say("재판단", `이상이 보여서 ${TOOLS[name].label}만 한 번 더 해요.`);
    say("행동", TOOLS[name].label);
    tries[name] = (tries[name] || 0) + 1; calls++;
    let got; const ms = Math.min(LIMIT.callMs, left);
    try { got = { value: await use(tools, name, { ms, signal }) }; } catch (error) { got = { error }; }
    if (got.error && signal?.aborted) { end = "stopped"; break; }                                   // 우리가 끊은 것은 이상이 아니에요
    if (got.error?.code === "timeout" && ms < LIMIT.callMs) { end = "time"; break; }
    facts[name] = got;
    say("관찰", observe(name, got).text);
    if (["check_ai", "read_collect"].includes(name) && got.error?.status === 401) end = "login";
    else if (name === "read_collect" && got.error?.status === 403) end = "not_admin";
    else if (name === "check_db" && got.error && tries[name] > 1) say("재판단", "DB가 답하지 않아 AI 진단과 수집 기록은 건너뛰어요.");
  }
  const { items, issues } = judge(facts); let advice = null;
  if (issues.length) {
    say("행동", TOOLS.find_response.label); calls++;
    await use({ find_response: () => { for (const i of issues) i.steps = FIX[i.kind]; } }, "find_response");
    say("관찰", `이상 ${issues.length}건의 대응 방안을 찾았어요.`);
    // AI는 이상이 있을 때만 한 번. 관리자 확인에 DB가 필요해서 DB가 멈췄으면 묻지 않아요. 실패해도 위의 안내는 그대로예요
    if (end === "done" && facts.check_db.error) say("재판단", "DB가 답하지 않아 AI에게는 묻지 않아요.");
    else if (end === "done" && !signal?.aborted) {
      say("행동", TOOLS.advise.label); calls++;
      try {
        advice = checkAdvice(await use(tools, "advise", { issues: issues.map(({ title, level, evidence, steps }) => ({ title, level: LEVEL[level], evidence, steps })), items: items.map((i) => ({ name: i.name, level: LEVEL[i.level], evidence: i.evidence })), ms: LIMIT.adviseMs, signal }), issues);
      } catch (_) { /* 아래에서 알려 줘요 */ }
      say("관찰", advice ? "AI가 원인과 먼저 할 일을 골랐어요." : "AI가 답하지 못해 정해 둔 안내만 보여 줘요.");
    }
  }
  const has = (l) => items.some((i) => i.level === l);
  const level = has("danger") ? "danger" : has("warn") ? "warn" : has("unknown") ? "unknown" : "ok";
  say("종료", END[end]);
  return { end, endText: END[end], level, items, issues, calls, recollect, advice };
}

// 맨 위 한 줄 요약. 확인하지 못한 것을 정상처럼 말하지 않아요
function headline(r) {
  const n = (l) => r.items.filter((i) => i.level === l).length, miss = n("unknown") ? ` ${n("unknown")}가지는 확인하지 못했어요.` : "";
  if (r.issues.length) return `이상 ${r.issues.length}건을 찾았어요.${miss}`;
  if (n("unknown") === r.items.length) return "아무것도 확인하지 못했어요.";
  return miss ? `확인한 ${n("ok")}가지는 정상이에요.${miss}` : "6가지 모두 정상이에요.";
}
const toText = (r, when = "") => [`고칠지도 점검 결과${when ? ` (${when})` : ""}`, headline(r), r.end === "done" ? "" : r.endText, "",
  ...r.items.map((i) => `[${LEVEL[i.level]}] ${i.name}: ${i.evidence}`),
  ...(r.advice ? ["", `AI 판단 (${AI_NOTICE})`, `가장 그럴듯한 원인: ${r.advice.cause}`, `먼저 할 일: ${r.advice.step} (${r.advice.n}번)`, ...(r.advice.why ? [`까닭: ${r.advice.why}`] : [])] : []),
  ...r.issues.flatMap((i, k) => ["", `${k + 1}. ${i.title} (${LEVEL[i.level]})`, `근거: ${i.evidence}`, ...i.steps.map((s) => `- ${s}`), ...(i.link ? [i.link] : [])])].filter((l, k, a) => l || a[k - 1]).join("\n");

globalThis.FXAgent = { AI_NOTICE, LIMIT, LEVEL, TOOLS, use, run, headline, toText };
})();
