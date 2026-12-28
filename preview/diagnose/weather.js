// 날씨: 수리점에 가기 좋은 날과, 날씨 때문일 수 있는 증상을 골라요. 화면은 ui.js에 있어요.
// 날씨 정보: Open-Meteo (https://open-meteo.com, CC BY 4.0). 키 없음, 비상업용 하루 1만 회 미만 무료.
(() => {
const REGIONS = {
  seoul: ["서울", 37.57, 126.98], busan: ["부산", 35.18, 129.08], daegu: ["대구", 35.87, 128.6], incheon: ["인천", 37.46, 126.71],
  gwangju: ["광주", 35.16, 126.85], daejeon: ["대전", 36.35, 127.38], ulsan: ["울산", 35.54, 129.31], sejong: ["세종", 36.48, 127.29],
  gyeonggi: ["경기", 37.27, 127.01], gangwon: ["강원", 37.88, 127.73], chungbuk: ["충북", 36.64, 127.49], chungnam: ["충남", 36.66, 126.67],
  jeonbuk: ["전북", 35.82, 127.15], jeonnam: ["전남", 34.82, 126.46], gyeongbuk: ["경북", 36.57, 128.73], gyeongnam: ["경남", 35.23, 128.68], jeju: ["제주", 33.5, 126.53],
};
const OPEN = 9, CLOSE = 18, LAST = 17;  // 수리점에 다녀올 만한 시간. 오늘은 17시부터 권하지 않아요
// 날짜가 늘 같은 공휴일만. 설·추석·대체공휴일은 해마다 달라서 "전화로 확인" 문구로 대신해요
const HOLIDAYS = new Set(["01-01", "03-01", "05-05", "06-06", "08-15", "10-03", "10-09", "12-25"]);
const WEEK = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

// 위치는 소수 첫째 자리(약 10km)로 뭉개서만 보내요
const url = (lat, lng) => `https://api.open-meteo.com/v1/forecast?latitude=${Number(lat).toFixed(1)}&longitude=${Number(lng).toFixed(1)}&current=temperature_2m,relative_humidity_2m&hourly=temperature_2m,precipitation_probability,precipitation,snowfall&timezone=Asia%2FSeoul&forecast_days=7`;

// 한국 시각의 날짜와 시 (기기 시간대와 상관없이)
function seoul(now) {
  const d = new Date(+now + 9 * 3600e3).toISOString();
  return { date: d.slice(0, 10), hour: +d.slice(11, 13) };
}

function kindOf(hours) {
  const sum = (k) => hours.reduce((a, h) => a + h[k], 0), max = (k) => Math.max(...hours.map((h) => h[k]));
  const rain = sum("rain"), top = max("temp");
  if (sum("snow") >= 0.5) return { kind: "snow", top };
  if (rain >= 1 || (max("prob") >= 60 && rain >= 0.3)) return { kind: "rain", top };
  if (top >= 33) return { kind: "hot", top };
  if (top <= -5) return { kind: "cold", top };
  return { kind: "good", top };
}

// Open-Meteo 답 → { temp, humidity, days }. 모양이 다르면 오류로 처리해 틀린 안내를 하지 않아요
function parse(json, now = Date.now()) {
  const h = json?.hourly, c = json?.current, today = seoul(now);
  const num = (v) => { if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("weather format"); return v; };
  if (!Array.isArray(h?.time)) throw new Error("weather format");
  const by = new Map();
  h.time.forEach((t, i) => {
    const date = String(t).slice(0, 10), hour = +String(t).slice(11, 13);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today.date || hour < OPEN || hour >= CLOSE || (date === today.date && hour < today.hour)) return;
    if (!by.has(date)) by.set(date, []);
    by.get(date).push({ temp: num(h.temperature_2m?.[i]), rain: num(h.precipitation?.[i]), snow: num(h.snowfall?.[i]), prob: h.precipitation_probability?.[i] ?? 0 });
  });
  const at = Date.parse(today.date + "T00:00:00Z"), days = [];
  for (let n = 0; n < 7; n++) {
    const d = new Date(at + n * 864e5), date = d.toISOString().slice(0, 10), hours = by.get(date);
    if (!hours) { if (n === 0) continue; break; }
    const dow = d.getUTCDay();
    days.push({ n, dow, name: n === 0 ? "오늘" : n === 1 ? "내일" : n === 2 ? "모레" : WEEK[dow], closed: dow === 0 ? "일요일" : HOLIDAYS.has(date.slice(5)) ? "공휴일" : "", ...kindOf(hours) });
  }
  if (!days.length) throw new Error("weather format");
  return { temp: num(c?.temperature_2m), humidity: num(c?.relative_humidity_2m), late: today.hour >= LAST, days };
}

const deg = (t) => { const r = Math.round(t); return r < 0 ? `영하 ${-r}도` : `${Math.abs(r)}도`; };
const SKY = { rain: ["🌧️", "오늘은 비 소식이 있어요"], snow: ["🌨️", "오늘은 눈 소식이 있어요"], hot: ["🥵", "오늘은 많이 더워요"], cold: ["🥶", "오늘은 많이 추워요"], good: ["🌤️", "오늘은 날씨가 괜찮아요"] };

// 첫 화면과 가까운 곳 찾기에 쓰는 말. goToday: 오늘 다녀와도 되는지
function plan(w) {
  const today = w.days.find((d) => d.n === 0), good = (d) => d.kind === "good" && !d.closed;
  const goToday = !!today && !w.late && good(today);
  const best = goToday ? today : w.days.find((d) => d.n > 0 && good(d)) || null;
  let icon, head;
  if (!today || w.late) [icon, head] = ["🌙", "오늘은 다녀오기에 늦었어요"];
  else {
    [icon, head] = SKY[today.kind];
    if (today.kind === "hot" || today.kind === "cold") head += ` (낮 최고 ${deg(today.top)})`;
    if (today.kind === "good" && today.closed) head = `오늘은 ${today.closed}이라 쉬는 곳이 많아요`;
  }
  const sat = best?.dow === 6 ? " 토요일은 일찍 닫는 곳이 많아요." : "";
  const canCall = !!today && !w.late && !today.closed;
  const advice = goToday ? "수리점에 다녀오기 좋아요." : best ? `${best.name}${best.name === "모레" ? "가" : "이"} 가기 좋아요.` : "당분간 나가기 좋은 날이 없어요.";
  const sub = goToday ? `가기 전에 전화로 문을 열었는지 확인하세요.${sat}`
    : !best ? "급하면 전화로 출장 수리가 되는지 물어보세요."
    : `${canCall ? "오늘은 집에서 진단하고, 전화로 먼저 물어보세요." : "오늘은 집에서 진단만 해 두세요. 가기 전에 전화로 문을 열었는지 확인하세요."}${sat}`;
  return { icon, head, advice, sub, goToday };
}

// 날씨 때문일 수 있는 증상인지 (날씨를 몰라도 판단). 없으면 ""
const BATTERY = new Set(["phone-battery", "vacuum-battery", "other-battery"]), SOLE = new Set(["sneakers-sole", "shoes-sole"]);
function hintKind({ category, itemId, faultId, symptom = "" }) {
  const s = symptom.replace(/\s/g, "");
  if (category === "clothing") return SOLE.has(faultId) ? "sole" : /곰팡|눅눅|축축|습기|젖|덜마/.test(s) ? "damp" : "";
  return BATTERY.has(faultId) || (itemId === "earbuds" && /배터리|금방(꺼|닳)/.test(s)) ? "battery" : "";
}
// 오늘 날씨가 정말 그 조건일 때만 안내
function hint(kind, w) {
  if (kind === "battery") return w.temp <= 5 ? `지금 바깥이 ${deg(w.temp)}예요. 추우면 배터리가 평소보다 빨리 닳을 수 있어요. 추운 곳에서 썼다면 따뜻한 방에 두었다가 다시 확인해 보세요.` : "";
  const wet = w.humidity >= 80 || w.days.some((d) => d.n === 0 && (d.kind === "rain" || d.kind === "snow"));
  if (!wet) return "";
  if (kind === "damp") return "오늘은 습해서 잘 안 마를 수 있어요. 젖었다면 바람이 통하는 그늘에서 완전히 말린 뒤 다시 확인해 보세요.";
  if (kind === "sole") return "오늘은 습해서 신발이 잘 안 마를 수 있어요. 밑창을 붙이기 전에 완전히 말려 주세요.";
  return "";
}

async function load(lat, lng) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);
  try {
    const r = await fetch(url(lat, lng), { signal: stop.signal, credentials: "omit", referrerPolicy: "no-referrer" });
    if (!r.ok) throw new Error(`weather ${r.status}`);
    return parse(await r.json());
  } finally { clearTimeout(timer); }
}

globalThis.FXWeather = { REGIONS, url, parse, plan, hintKind, hint, load };
})();
