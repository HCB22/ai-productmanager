// 서비스 모니터링의 판단 규칙. 화면·인터넷 없이 돌아서 node로 시험해요 (tests/monitor.test.cjs). 설명: docs/15_monitoring.md
(() => {
// 기준은 여기 한 곳에만 있어요. 화면의 기준 글도 이 숫자로 만들어요
const RULE = { usage: 80, fail: 20, failMin: 10, priceDays: 14 };
// 새 제품 가격을 자동으로 받는 물건 (supabase/functions/collect/core.js의 PRICE_ITEMS와 같게)
const ITEMS = { hairdryer: "드라이기", fan: "선풍기", padding: "패딩·점퍼", jeans: "청바지·바지", sneakers: "운동화", dress_shoes: "구두" };
const LEVEL = { ok: "정상", warn: "경고", unknown: "확인 못 함" };
const DAY = 86400000, num = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0, date = (v) => (/^\d{4}-\d\d-\d\d$/.test(v ?? "") ? Date.parse(v) : NaN);
const INFO = {
  usage: { name: "AI 진단 사용량", why: "하루 한도를 다 쓰면 그날은 모두 AI 없이 기본 방식으로 진단해요.", ok: `하루 한도의 ${RULE.usage}% 미만`, warn: `하루 한도의 ${RULE.usage}% 이상` },
  fail: { name: "AI 답변 실패율", why: "AI가 답하지 못하면 사용자는 덜 정확한 기본 진단을 받아요.", ok: `지난 7일 실패 ${RULE.fail}% 미만`, warn: `지난 7일 실패 ${RULE.fail}% 이상 (물어본 횟수 ${RULE.failMin}번부터 판단)` },
  price: { name: "새 제품 가격의 최신성", why: "가격이 오래되면 고칠지 바꿀지 결론이 틀릴 수 있어요.", ok: `물건 ${Object.keys(ITEMS).length}가지의 가격이 모두 ${RULE.priceDays}일 이내`, warn: `${RULE.priceDays}일을 넘었거나 가격이 없는 물건이 있음` },
};
const pct = (a, b) => Math.floor((a / b) * 100);
const unknown = (value) => ({ level: "unknown", value });

function usage(d) {
  const t = d.days.at(-1), past = d.days.slice(0, -1);
  if (!num(d.limit) || !d.limit) return unknown("하루 한도를 읽지 못했어요");
  const p = pct(t.used, d.limit), avg = past.reduce((s, x) => s + x.used, 0) / (past.length || 1), value = `오늘 ${d.limit}번 가운데 ${t.used}번 (${p}%)`;
  if (t.used * 100 < d.limit * RULE.usage) return { level: "ok", value };
  const surge = t.used >= avg * 2, mean = Math.round(avg * 10) / 10;
  return { level: "warn", value,
    cause: `${surge ? `오늘 갑자기 늘었어요. 지난 7일은 하루 평균 ${mean}번이었는데 오늘은 ${t.used}번이에요 (${t.people}명).` : `사용이 꾸준히 많아요. 지난 7일도 하루 평균 ${mean}번이에요.`}${t.used >= d.limit ? " 한도를 다 써서 지금은 모두 기본 방식으로 진단해요." : ""}`,
    fix: [...(surge ? ["발표나 시험으로 직접 많이 쓴 것인지 먼저 확인하세요. 그렇다면 내일 0시에 저절로 돌아와요."] : []),
      "Google AI Studio의 사용량 화면에서 무료 한도가 남았는지 확인하세요.",
      "한도가 남았으면 Supabase SQL Editor에서 ai_quota_take와 ai_quota_left의 하루 한도를 함께 올리세요.",
      ...(surge ? [] : ["계속 늘면 유료 등급으로 바꾸는 것을 검토하세요."])] };
}

function fail(d) {
  const week = d.days.slice(-7), sum = (l, k) => l.reduce((s, x) => s + x[k], 0), failed = sum(week, "failed"), all = sum(week, "used") + failed;
  if (all < RULE.failMin) return unknown(`지난 7일에 ${all}번만 물어봐서 아직 판단하지 않아요 (${RULE.failMin}번부터)`);
  const value = `지난 7일 ${all}번 가운데 ${failed}번 실패 (${pct(failed, all)}%)`;
  if (failed * 100 < all * RULE.fail) return { level: "ok", value };
  const t = week.at(-1), dead = t.failed > 0 && t.used === 0, today = t.failed * 2 >= failed;
  return { level: "warn", value,
    cause: dead ? `오늘은 ${t.failed}번 모두 실패했어요. AI 키나 서버 설정에 문제가 있을 가능성이 커요.` : today ? `실패의 절반 이상이 오늘 생겼어요 (${t.failed}번). Google AI가 잠깐 붐비거나 무료 한도를 넘었을 수 있어요.` : `실패가 여러 날에 걸쳐 있어요 (${week.filter((x) => x.failed).length}일). 지금 쓰는 AI 모델이 자주 붐비거나 늦을 가능성이 커요.`,
    fix: ["Supabase 대시보드 > Edge Functions > ai-diagnose의 Logs에서 ai_failed를 찾아 까닭을 확인하세요.",
      ...(dead ? ["Secrets에 GEMINI_API_KEY가 있는지, Google AI Studio에서 그 키가 살아 있는지 확인하세요."] : today ? ["429(한도·붐빔)나 503이면 한두 시간 뒤 다시 확인하세요."] : ["Secrets의 GEMINI_MODELS에서 실패가 적은 모델을 맨 앞에 적으세요."]),
      "그동안 진단은 기본 방식으로 계속돼요."] };
}

const CODE = { no_key: "API 키가 없음", bad_key: "API 키가 거절됨", quota: "하루 호출 한도를 넘음", rate_limit: "너무 자주 부름", timeout: "답이 너무 늦음", network: "연결하지 못함", http: "바깥 사이트 오류", upstream: "바깥 사이트 오류", format: "자료의 모양이 바뀜", validation: "자료 검사를 통과하지 못함", empty: "자료가 비어 있음", db: "저장하지 못함", stopped: "도중에 멈춤" };
function price(d) {
  const today = date(d.today), by = Object.fromEntries(d.prices.map((p) => [p.item, (today - date(p.price_date)) / DAY]));
  const missing = Object.keys(ITEMS).filter((i) => !Number.isFinite(by[i])), old = Object.keys(ITEMS).filter((i) => by[i] > RULE.priceDays), ages = Object.keys(ITEMS).map((i) => by[i]).filter(Number.isFinite);
  const names = (l) => l.map((i) => ITEMS[i]).join(", ");
  if (!missing.length && !old.length) return { level: "ok", value: `가장 오래된 가격이 ${Math.max(...ages)}일 전 것이에요` };
  const r = d.price_run, value = [old.length ? `${old.length}가지가 오래됨 (가장 오래된 것 ${Math.max(...ages)}일 전)` : "", missing.length ? `${missing.length}가지는 가격이 없음` : ""].filter(Boolean).join(", ");
  const which = `해당 물건: ${names([...old, ...missing])}.`, again = "관리 화면의 ‘새 제품 가격’에서 ‘지금 다시 확인’을 누르세요.";
  const [cause, fix] = !r?.enabled ? ["가격 수집이 꺼져 있어요.", ["Supabase의 collect_sources 표에서 price_online의 enabled를 켜세요.", again]]
    : r.status === "failed" || r.status === "skipped" ? [`마지막 가격 수집이 실패했어요 (${CODE[r.error_code] ?? "원인을 알 수 없는 오류"}).`, [["no_key", "bad_key"].includes(r.error_code) ? "Supabase Secrets의 DATA_GO_KR_KEY와 공공데이터포털의 활용신청 기간을 확인하세요." : "공공데이터포털이 점검 중인지 확인하세요.", again, "계속 실패하면 collect 함수의 Logs를 확인하세요."]]
    : !r.status || r.hours_ago > 26 ? [r.status ? `가격 수집이 ${r.hours_ago}시간째 돌지 않았어요 (원래 하루 한 번).` : "가격을 아직 한 번도 수집하지 않았어요.", ["Supabase 대시보드 > Integrations > Cron에서 collect-hourly가 켜져 있는지 확인하세요.", again]]
    : missing.length && !old.length ? ["수집은 되지만 상품이 너무 적어 저장하지 못한 물건이 있을 수 있어요.", ["관리 화면의 확인 기록에서 버린 자료가 있는지 보세요.", "계속 없으면 그 물건은 예시 가격으로 두세요."]]
    : ["수집은 잘 되고 있어요. 국가데이터처가 새 자료를 늦게 올리고 있을 가능성이 커요.", ["공공데이터포털의 ‘온라인 수집 가격 정보’에 공지가 있는지 확인하세요.", "며칠 더 기다려도 그대로면 문의하세요. 우리 쪽에서 고칠 것은 없어요."]];
  return { level: "warn", value, cause: `${cause} ${which}`, fix };
}

// 서버가 준 값의 모양이 다르면 정상이라고 하지 않아요
function judge(d) {
  const days = Array.isArray(d?.days) && d.days.length > 0 && d.days.every((x) => num(x?.used) && num(x?.failed) && num(x?.people));
  const prices = Array.isArray(d?.prices) && Number.isFinite(date(d?.today));
  const bad = () => unknown("서버가 준 자료의 모양이 달라요"), out = { usage: days ? usage(d) : bad(), fail: days ? fail(d) : bad(), price: prices ? price(d) : bad() };
  return Object.entries(out).map(([id, r]) => ({ id, ...INFO[id], rule: { ok: INFO[id].ok, warn: INFO[id].warn }, level: r.level, value: r.value, cause: r.cause ?? "", fix: r.fix ?? [] }));
}
function headline(list) {
  const n = (l) => list.filter((x) => x.level === l).length;
  return [n("warn") ? `경고 ${n("warn")}건이 있어요.` : n("ok") === list.length ? `${list.length}가지 모두 정상이에요.` : n("ok") ? `확인한 ${n("ok")}가지는 정상이에요.` : "", n("unknown") ? `${n("unknown")}가지는 확인하지 못했어요.` : ""].filter(Boolean).join(" ");
}
globalThis.FXMonitor = { RULE, ITEMS, LEVEL, judge, headline };
})();
