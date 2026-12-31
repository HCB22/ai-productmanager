// 진단 화면 미리보기. FX = entry.ts 번들
// 진단: AI 진단에 동의하면 사진이나 증상 설명을 Supabase Edge Function(ai-diagnose) → Google Gemini 무료 등급(막히면 OpenRouter 무료 모델), 아니면(또는 실패하면) 휴대폰 안 기본 진단(규칙)
// 세 단계: 1/3 물건 → 2/3 사진(촬영 도우미) → 3/3 증상(고르기·말하기) → 결과
{
const { REPLACE_NOTE, buildShareText, shareText, buildSpeech, eWasteAnswer, mapLinks, E_WASTE_SOURCE, eWasteRules, PURCHASES, contactSteps, makerById, resolveBrand, ITEMS, FAULTS, UNPRICED_ITEMS, hasNoPrice, repairCost, priceTable, COST_SOURCE, COST_DATE, REF_SOURCE, visitFeeText, MODELS, findModel, groupById, modelsFor, costRows, withPaid, OTHER_ITEM, anyFaultById: faultById, anyItemById: itemById, brandsFor, replaceLinks, repairLinks, shoppingLinks, decide, recommend, partText, routeForVerdict, firstChecks, isDanger, SYMPTOM_CHIPS, RULE_VERSION, VERDICT_TEXT, preparePhoto, prepareVideo, demoDiagnose, parsePrice, pickPrice, newPriceLabel, PRICE_SOURCE_TEXT, AI_NOTICE } = window.FX;

const AGES = [["lt1", "1년 미만"], ["1to3", "1~3년"], ["3to5", "3~5년"], ["gt5", "5년 이상"]];
const RUN_HINT = "증상을 골라 주세요. 잘 모르겠으면 ‘잘 모르겠어요’를 눌러 주세요.";
const MODEL_URL = "model/model.json";
const CAT_ICON = { appliance: "🔌", clothing: "👕" };
const LIKELY = { high: "가능성 높음", medium: "가능성 보통", low: "가능성 낮음" };
const LIKELY_ORDER = ["high", "medium", "low"];
const DIY = { easy: "직접 가능 · 쉬움", normal: "직접 가능 · 보통", pro: "전문가 수리" };
const ROUTE_TITLE = { service_center: "서비스센터에 맡기세요", local_shop: "동네 수리점에 맡기세요", diy: "직접 고쳐 볼 수 있어요" };
const ITEM_ICON = { earbuds: "🎧", kettle: "🫖", microwave: "📦", hairdryer: "💨", vacuum: "🧹", smartphone: "📱", rice_cooker: "🍚", fan: "🌀", airfryer: "🍟", heating_pad: "🛏️", humidifier: "💧", washer: "🧺", fridge: "🧊", padding: "🧥", jeans: "👖", shirt: "👕", sneakers: "👟", dress_shoes: "👞", bag: "👜", other_appliance: "🔧" };
// 촬영 도우미: 라벨(명판)이 보통 있는 곳. pos = 그림에서 라벨을 그릴 자리
const LABEL_SPOT = {
  kettle: { where: "포트를 뒤집은 바닥", pos: "bottom" },
  microwave: { where: "문을 열었을 때 안쪽 옆면, 또는 뒷면", pos: "side" },
  hairdryer: { where: "손잡이 아래쪽이나 전선 가까운 곳", pos: "bottom" },
  vacuum: { where: "본체 손잡이 아래, 또는 배터리를 뺀 자리", pos: "side" },
  washer: { where: "문 안쪽 테두리, 또는 옆면이나 뒷면", pos: "side" },
  fridge: { where: "냉장실 문을 열었을 때 안쪽 옆면", pos: "side" },
  earbuds: { where: "충전 케이스 뒷면이나 바닥", pos: "back" },
};
const BRAND_FROM = { chip: "고르신 회사", name: "적어 주신 제품 이름", photo: "사진에서 알아본 회사" };
const won = (n) => (n === 0 ? "0원" : n < 10000 ? `${n.toLocaleString()}원` : `${Math.round(n / 1000) / 10}만원`);
const range = (a, b) => (a === b ? won(a) : `${won(a)} ~ ${won(b)}`);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const link = (l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>${l.tel ? ` · <a href="tel:${l.tel}">전화 ${l.tel}</a>` : ""}`;
const linkList = (ls) => `<ul class="links">${ls.map((l) => `<li>${link(l)}</li>`).join("")}</ul>`;

// 읽어 주기 (미리보기용 고침)
// 1) 버튼을 누른 그 순간에 바로 읽기 시작 (기다렸다 읽으면 브라우저가 막음)
// 2) 한국어 음성을 못 찾아도 멈추지 않고 기본 음성으로 읽기 (lang=ko-KR)
// 3) 긴 글은 크롬에서 중간에 끊기므로 문장마다 나눠 읽기
// 4) 1.5초 안에 소리가 시작 안 되면 안내
const TTS = { onDone: null, timer: 0, started: false };
function ttsVoice() { try { return speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").toLowerCase().startsWith("ko")) ?? null; } catch (_) { return null; } }
try { speechSynthesis.getVoices(); speechSynthesis.addEventListener?.("voiceschanged", () => speechSynthesis.getVoices()); } catch (_) {}
function ttsStop() { clearTimeout(TTS.timer); try { speechSynthesis.cancel(); } catch (_) {} }
function ttsSpeak(text, onEnd, onFail) {
  if (!("speechSynthesis" in window)) { onFail(); return false; }
  ttsStop();
  const parts = text.split(/(?<=[.!?。])\s+/).map((t) => t.trim()).filter(Boolean);
  const voice = ttsVoice();
  TTS.started = false;
  parts.forEach((t, i) => {
    const u = new SpeechSynthesisUtterance(t);
    if (voice) u.voice = voice;
    u.lang = "ko-KR"; u.rate = 0.9;
    u.onstart = () => { TTS.started = true; };
    if (i === parts.length - 1) u.onend = () => { clearTimeout(TTS.timer); onEnd(); };
    u.onerror = (e) => { if (e.error !== "interrupted" && e.error !== "canceled") { ttsStop(); onFail(); } };
    speechSynthesis.speak(u);
  });
  try { speechSynthesis.resume(); } catch (_) {}
  TTS.timer = setTimeout(() => { if (!TTS.started && !speechSynthesis.speaking) { ttsStop(); onFail(); } }, 1500);
  return true;
}


// 가까운 곳 찾기 (카카오맵 JavaScript SDK, 서버 없이). 키는 config.js 한 곳에서만 읽음
const KAKAO_KEY = (window.FOT_CONFIG && window.FOT_CONFIG.KAKAO_JS_KEY) || "";
let kakaoReady = null;
function loadKakao() {
  if (kakaoReady) return kakaoReady;
  kakaoReady = new Promise((ok, no) => {
    const sc = document.createElement("script");
    sc.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(KAKAO_KEY)}&libraries=services&autoload=false`;
    sc.onload = () => { try { window.kakao.maps.load(() => ok(window.kakao)); } catch (e) { no(e); } };
    sc.onerror = () => { kakaoReady = null; no(new Error("sdk")); };
    document.head.appendChild(sc);
  });
  return kakaoReady;
}
const meters = (m) => (m == null ? "" : m < 1000 ? `${m}m` : `${(m / 1000).toFixed(1)}km`);
function searchPlaces(q, pos) {
  return loadKakao().then((kakao) => new Promise((ok, no) => {
    const ps = new kakao.maps.services.Places();
    const opt = { size: 3 };
    if (pos) { opt.location = new kakao.maps.LatLng(pos.lat, pos.lng); opt.sort = kakao.maps.services.SortBy.DISTANCE; opt.radius = 20000; }
    ps.keywordSearch(q, (data, status) => {
      if (status === kakao.maps.services.Status.OK) ok(data.slice(0, 3).map((d) => ({ name: d.place_name, address: d.road_address_name || d.address_name, phone: d.phone, dist: d.distance ? Number(d.distance) : null, x: d.x, y: d.y, url: d.place_url })));
      else if (status === kakao.maps.services.Status.ZERO_RESULT) ok([]);
      else no(new Error(String(status)));
    }, opt);
  }));
}
// 가까운 의류수거함: 이 기기 안에서 bins.json으로 찾고(bins.js), 카카오에서는 지도 그림과 동네 이름의 위치만 받아요
const BIN_Q = "의류수거함";
const findBins = (pos) => window.FXBins.find(pos).then(({ date, places }) => Object.assign(places.map((p) => ({ name: p.hint || p.address, address: p.hint ? p.address : "", dist: p.dist, x: p.lng, y: p.lat })), { date, me: pos }));
const lookup = (q, pos) => (q === BIN_Q ? findBins(pos) : searchPlaces(q, pos));
// 동네 이름으로 찾기. 수거함은 그 동네의 위치를 먼저 알아낸 다음 찾아요
const lookupByName = (q, name) => (q !== BIN_Q ? searchPlaces(`${name} ${q}`, null)
  : searchPlaces(name, null).then(([d]) => (d ? findBins({ lat: Number(d.y), lng: Number(d.x) }).then((places) => { places.me = null; places.forEach((p) => { p.dist = null; }); return places; }) : [])));
// 화면을 다시 그려도 지도는 새로 만들지 않고 옮겨 붙여요. 지도를 못 불러오면 목록만 보여요
let binMap = null;
function drawBinMap() {
  const slot = document.getElementById("binMap"), places = S.near?.places;
  if (!slot) return;
  if (binMap?.places === places) { slot.replaceWith(binMap.el); return; }
  const mine = binMap = { places, el: slot };
  loadKakao().then(({ maps }) => {
    if (binMap !== mine || !mine.el.isConnected) { if (binMap === mine) binMap = null; return; }
    const at = (p) => new maps.LatLng(Number(p.y), Number(p.x)), box = new maps.LatLngBounds();
    mine.el.hidden = false;
    // 화면을 넘기다 지도가 움직이지 않게 고정해요. 자세히 볼 때는 길찾기를 눌러요
    const map = new maps.Map(mine.el, { center: at(places[0]), level: 4, draggable: false, scrollwheel: false, disableDoubleClickZoom: true });
    const pin = (pos, cls, text) => { const el = document.createElement("span"); el.className = cls; el.textContent = text; box.extend(pos); new maps.CustomOverlay({ map, position: pos, content: el, yAnchor: 0.5, zIndex: cls === "pin" ? 2 : 1 }); };
    places.forEach((p, i) => pin(at(p), "pin", String(i + 1)));
    if (places.me) pin(at({ y: places.me.lat, x: places.me.lng }), "pin me", "나");
    map.setBounds(box, 40, 40, 40, 40);
  }).catch(() => { mine.el.hidden = true; });
}
// 위치 이용 동의 (위치 이용약관 v3: 의류수거함 추가): 처음 위치를 쓰는 버튼을 누를 때 여쭤보고, 동의한 사실만 이 기기에 적어 둬요.
// 동의하지 않은 것은 적어 두지 않아요(다시 누르면 다시 여쭤봄). 동의 전에는 브라우저에 위치를 요청하지 않아요.
const LOC_KEY = "fot-loc", LOC_VERSION = "v3";  // location-terms.html 버전과 같게
const locOk = () => { try { const c = JSON.parse(localStorage.getItem(LOC_KEY) || "null"); return c?.v === LOC_VERSION && c.ok === true; } catch (_) { return false; } };
const keepLoc = (ok) => { try { if (ok) localStorage.setItem(LOC_KEY, JSON.stringify({ v: LOC_VERSION, ok, at: new Date().toISOString() })); else localStorage.removeItem(LOC_KEY); } catch (_) {} };
const locTerms = () => `<ul class="list">
      <li><b>쓰는 것:</b> 이 기기의 현재 위치</li>
      <li><b>쓰는 까닭:</b> 가까운 서비스센터·수리점·의류수거함 찾기, 우리 동네 날씨로 가기 좋은 날 알려 주기</li>
      <li><b>받는 곳:</b> 수리점을 찾을 때와 수거함 지도를 그릴 때 카카오맵(주식회사 카카오), 날씨를 볼 때 Open-Meteo(스위스 회사). Open-Meteo에는 약 10km 단위로 뭉갠 위치만 보내요.</li>
      <li><b>쓰는 때:</b> 수리점과 수거함은 찾기를 누를 때, 날씨는 고칠지도를 열어 볼 때</li>
      <li><b>보관:</b> 고칠지도는 위치를 저장하지 않아요. 쓰고 나서 버려요. Open-Meteo는 접속 기록(IP, 뭉갠 위치)을 최대 90일 두었다가 지워요.</li>
      <li>동의하지 않아도 동네 이름으로 찾고, 지역을 골라 날씨를 볼 수 있어요. 동의는 처음 화면에서 언제든 끌 수 있어요.</li>
      <li>만 14세 미만은 위치 대신 동네 이름으로 찾아 주세요.</li>
    </ul>`;
const locMore = `<p class="small"><a href="location-terms.html" target="_blank" rel="noopener">위치 이용약관 자세히 보기</a></p>`;
// 처음 화면에서 여는 위치 이용 설정
function locView() {
  const on = locOk();
  return `<section class="section consent"><button class="back" data-go="locBack">← 이전</button><h1>내 위치를 써도 될까요?</h1>
    <p>지금 설정: <b>${on ? "동의함" : "동의 안 함"}</b></p>${locTerms()}
    ${on ? `<button class="btn btn-primary big" data-go="locOff">위치 이용 동의 끄기</button>` : `<button class="btn btn-primary big" data-go="locOn">만 14세 이상이고, 동의해요</button>`}
    <button class="btn btn-secondary big" data-go="locBack">그대로 두기</button>${locMore}</section>`;
}
function findNear(q) {
  if (!locOk()) { set({ near: { status: "ask", q, places: [] } }); document.getElementById("locAsk")?.focus(); return; }
  S.near = { status: "loading", q, places: [] }; render();
  const done = (places) => set({ near: { status: "list", q, places } });
  const fail = () => set({ near: { status: "error", q, places: [] } });
  if (!("geolocation" in navigator)) { set({ near: { status: "denied", q, places: [] } }); return; }
  navigator.geolocation.getCurrentPosition(
    (p) => {
      lookup(q, { lat: p.coords.latitude, lng: p.coords.longitude }).then(done, fail);
      if (!loadRegion() && WX.status === "none") wxLoad(p.coords.latitude, p.coords.longitude, "우리 동네");  // 방금 받은 위치로 날씨도 (위치를 두 번 묻지 않아요)
    },
    () => set({ near: { status: "denied", q, places: [] } }),
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
}
function nearView(q, fallback, danger) {
  const bins = q === BIN_Q, head = `<h2>${bins ? "가까운 의류수거함" : "가까운 곳 찾기"}</h2>${danger || bins ? "" : wxSlot("near")}`;
  const n = S.near?.q === q ? S.near : { status: "idle" };
  const links = fallback.map((l) => `<a class="btn btn-secondary big" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`).join("");
  if (!KAKAO_KEY) return `<section class="section near">${head}${links}</section>`;
  let body = "";
  if (n.status === "idle") body = `<button class="btn btn-primary big" data-near="${esc(q)}">📍 내 위치에서 ${bins ? "가까운 수거함" : "가까운 곳"} 찾기</button><button class="btn btn-secondary big" data-byname="${esc(q)}">동네 이름으로 찾기</button><p class="small">위치는 동의하실 때만, 검색에만 쓰고 저장하지 않아요.</p>`;
  else if (n.status === "ask") body = `<div class="consent"><h3 id="locAsk" tabindex="-1">내 위치를 써도 될까요?</h3>${locTerms()}
      <button class="btn btn-primary big" data-locyes="${esc(q)}">만 14세 이상이고, 동의해요</button>
      <button class="btn btn-secondary big" data-byname="${esc(q)}">동의하지 않고 동네 이름으로 찾기</button>${locMore}</div>`;
  else if (n.status === "loading") body = `<p class="answer">찾고 있어요…</p>`;
  else if (n.status === "denied") body = `<p>${n.byName ? "" : "위치를 쓸 수 없어요. "}사는 동네 이름을 적어 주세요.</p><label class="field">동네 이름<input id="dong" type="text" maxlength="30" placeholder="예: 대구 수성구 범어동"></label><button class="btn btn-primary big" data-dong="${esc(q)}">이 동네에서 찾기</button>`;
  else if (n.status === "error") body = `<p class="warn">지금은 찾을 수 없어요. 아래 지도에서 찾아 주세요.</p>${links}`;
  else if (!n.places.length && bins) body = `<p>이 근처는 수거함 자료가 아직 없어요. 지도에서 찾아 주세요.</p>${links}`;
  else if (bins) body = `<div id="binMap" class="bin-map" role="img" aria-label="가까운 의류수거함 ${n.places.length}곳을 표시한 지도" hidden></div>
      <ol class="places">${n.places.map((p, i) => `<li><div class="pl-h"><strong><span class="pin" aria-hidden="true">${i + 1}</span> ${esc(p.name)}</strong>${p.dist != null ? `<span class="pl-d">${meters(p.dist)}</span>` : ""}</div>${p.address ? `<p class="small">${esc(p.address)}</p>` : ""}
      <a class="btn btn-secondary big" href="https://map.kakao.com/link/to/${encodeURIComponent(`의류수거함 (${p.name})`)},${esc(p.y)},${esc(p.x)}" target="_blank" rel="noopener noreferrer">길찾기</a></li>`).join("")}</ol>
      <p class="small">${n.places.me ? "거리는 직선거리예요. " : "적어 주신 동네에서 가까운 순서예요. "}수거함이 옮겨졌거나 없어졌을 수 있어요. 출처: <a href="https://www.data.go.kr/data/15139214/standard.do" target="_blank" rel="noopener noreferrer">전국의류수거함표준데이터</a> (지방자치단체, ${esc(n.places.date)} 받음)</p>`;
  else if (!n.places.length) body = `<p>가까운 곳을 못 찾았어요. 지도에서 찾아 주세요.</p>${links}`;
  else body = `<ol class="places">${n.places.map((p) => `<li><div class="pl-h"><strong>${esc(p.name)}</strong>${p.dist != null ? `<span class="pl-d">${meters(p.dist)}</span>` : ""}</div><p class="small">${esc(p.address)}</p>
      <div class="pl-b">${p.phone ? `<a class="btn btn-primary" href="tel:${esc(p.phone)}">📞 ${esc(p.phone)}</a>` : `<span class="small">전화번호가 없어요</span>`}
      <a class="btn btn-secondary" href="https://map.kakao.com/link/to/${encodeURIComponent(p.name)},${esc(p.y)},${esc(p.x)}" target="_blank" rel="noopener noreferrer">길찾기</a></div></li>`).join("")}</ol>
      <p class="small">검색어: ${esc(q)} · 카카오맵 검색 결과예요. 가기 전에 전화로 확인해 주세요.</p>`;
  return `<section class="section near">${head}${body}</section>`;
}

// 날씨: 판단 규칙은 weather.js, 여기는 화면과 위치. 좌표는 저장하지 않고, 직접 고른 시·도만 이 기기에 적어 둬요.
// 날씨가 늦게 와도 입력 중인 글이나 펼친 칸이 닫히지 않게 [data-wx] 자리만 바꿔 그려요.
const W = window.FXWeather, REGION_KEY = "fot-region", WX_OLD = 30 * 60e3;
const WX = { status: "none", place: "", data: null, at: 0, id: 0, note: "", tried: false };
const loadRegion = () => { try { const r = localStorage.getItem(REGION_KEY); return r && Object.hasOwn(W.REGIONS, r) ? r : ""; } catch (_) { return ""; } };
const keepRegion = (r) => { try { if (r) localStorage.setItem(REGION_KEY, r); else localStorage.removeItem(REGION_KEY); } catch (_) {} };
const wxPaint = () => document.querySelectorAll("[data-wx]").forEach((n) => { n.innerHTML = wxHtml(n.dataset.wx); });
const wxSet = (patch) => { Object.assign(WX, patch); wxPaint(); };
const wxReset = (note = "") => wxSet({ id: WX.id + 1, status: "none", data: null, note, tried: true });
function wxLoad(lat, lng, place) {
  const id = WX.id + 1;  // 그사이 지역을 바꿨으면 늦게 온 답은 버려요
  wxSet({ id, status: "loading", place, note: "", tried: true });
  W.load(lat, lng).then((data) => { if (WX.id === id) wxSet({ status: "ready", data, at: Date.now() }); }, () => { if (WX.id === id) wxSet({ status: "error", data: null }); });
}
function wxGps() {
  if (!("geolocation" in navigator)) return wxReset("위치를 쓸 수 없어요. 지역을 골라 주세요.");
  const id = WX.id + 1;
  wxSet({ id, status: "loading", place: "우리 동네", note: "", tried: true });
  navigator.geolocation.getCurrentPosition(
    (p) => { if (WX.id === id) wxLoad(p.coords.latitude, p.coords.longitude, "우리 동네"); },
    () => { if (WX.id === id) wxReset("위치를 쓸 수 없어요. 지역을 골라 주세요."); },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 1800000 });
}
// 지역을 골라 뒀으면 그 지역, 아니면 위치 이용에 동의했을 때만 현재 위치
function wxStart() {
  const r = loadRegion();
  if (r) { const [name, lat, lng] = W.REGIONS[r]; wxLoad(lat, lng, name); } else if (locOk()) wxGps(); else wxReset();
}
// 화면을 열 때 자동으로. 브라우저가 위치 허락을 다시 물어야 하면 갑자기 묻지 않고 버튼을 보여 줘요
function wxAuto() {
  if (WX.status === "ready" ? Date.now() - WX.at < WX_OLD : WX.tried) return;
  WX.tried = true;
  if (loadRegion()) return wxStart();
  if (!locOk() || !navigator.permissions?.query) return;
  const id = WX.id;
  navigator.permissions.query({ name: "geolocation" }).then((p) => { if (WX.id === id && p.state === "granted" && locOk() && !loadRegion()) wxGps(); }, () => {});
}
const wxPick = () => `${WX.note ? `<p role="alert">${esc(WX.note)}</p>` : ""}<button class="btn btn-secondary big" data-go="wxGps">📍 내 위치 날씨 보기</button>
    <label class="field">또는 지역 고르기<select id="region"><option value="">시·도를 골라 주세요</option>${Object.entries(W.REGIONS).map(([id, [name]]) => `<option value="${id}">${name}</option>`).join("")}</select></label>`;
const wxFrom = () => `<p class="small">${esc(WX.place)} 날씨 · <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.ko" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>) 예보를 바탕으로 정리 · <button class="linkish" data-go="wxChange">지역 바꾸기</button></p>`;
function wxHtml(slot) {
  const ready = WX.status === "ready", p = ready ? W.plan(WX.data) : null;
  if (slot === "top") return ready ? `<div class="wx"><p class="wx-head">${p.icon} ${esc(p.head)}</p><p class="answer">${esc(p.advice)}</p><p>${esc(p.sub)}</p>${wxFrom()}</div>`
    : WX.status === "loading" ? `<div class="wx"><p>날씨를 보고 있어요…</p></div>`
    : WX.status === "error" ? `<div class="wx"><p>지금은 날씨를 불러오지 못했어요. 진단은 그대로 쓸 수 있어요.</p><button class="linkish" data-go="wxRetry">다시 불러오기</button> · <button class="linkish" data-go="wxChange">지역 바꾸기</button></div>` : "";
  if (slot === "ask") return WX.status === "none" ? `<div class="wx"><h2>수리점 가기 좋은 날</h2><p>날씨를 보고 언제 가면 좋은지 알려 드려요.</p>${wxPick()}</div>` : "";
  if (slot === "near") return ready && !p.goToday ? `<div class="wx"><p class="wx-head">${p.icon} ${esc(p.head)}</p><p><b>${esc(p.advice)}</b> ${esc(p.sub)}</p></div>` : "";
  // 결과 화면: 날씨 때문일 수 있는 증상에만. 결론은 바꾸지 않아요
  if (!S.wxKind) return "";
  if (WX.status === "none") return `<div class="wx"><p class="wx-head">🌡️ 날씨 때문일 수도 있어요</p><p>오늘 날씨도 함께 확인해 볼까요?</p>${wxPick()}</div>`;
  const text = ready ? W.hint(S.wxKind, WX.data) : "";
  return text ? `<div class="wx"><p class="wx-head">🌡️ 날씨도 확인해 보세요</p><p>${esc(text)}</p>${wxFrom()}</div>` : "";
}
const wxSlot = (slot) => `<div data-wx="${slot}"${slot === "top" ? ` role="status"` : ""}>${wxHtml(slot)}</div>`;
const wxKindOf = (item, top, danger) => (danger || S.past ? "" : W.hintKind({ category: item.category, itemId: item.id, faultId: top.id, symptom: S.symptom }));

// 전기 사용량(참고): 냉장고·김치냉장고·세탁기의 결과 화면에만. 누를 때만 찾고(세탁기는 이 기기 안에서), 늦게 와도 [data-energy] 자리만 바꿔 그려요
const E = window.FXEnergy;
const EN_NAME = { fridge: "냉장고", kimchi: "김치냉장고", washer: "세탁기" };
const enPaint = () => document.querySelectorAll("[data-energy]").forEach((n) => { n.innerHTML = enHtml(); });
const enBox = (model) => ({ model, status: "none", items: [], pick: null, note: "" });
const enBad = (text) => (text.trim() ? "모델명은 영문과 숫자가 섞인 글자예요. 라벨에 적힌 대로 적어 주세요." : "모델명을 적어 주세요.");
async function enFind(who) {
  const en = S.energy, box = en[who], model = E.modelIn(box.model);
  Object.assign(box, { items: [], pick: null, note: "" });
  if (!model) { box.status = "none"; box.note = enBad(box.model); return enPaint(); }
  const turn = (box.turn = {});  // 그사이 다시 찾았으면 늦게 온 답은 버려요
  box.status = "loading"; enPaint();
  let patch;
  try { const r = await E.find(en.kind, model); patch = { status: "done", items: r.items, pick: r.exact ? r.items[0] : null, note: r.items.length ? "" : `등록된 제품에서 찾지 못했어요. ${en.kind === "washer" ? "2017년 전이나 2026년 4월 뒤에 나온" : "오래된"} 제품은 없을 수 있어요. 모델명을 다시 확인해 주세요.` }; }
  catch (_) { patch = { status: "done", note: "지금은 전기 사용량을 불러오지 못했어요. 잠시 후 다시 눌러 주세요." }; }
  if (box.turn === turn) { Object.assign(box, patch); if (S.energy === en) enPaint(); }
}
function enPart(who, label, button) {
  const b = S.energy[who], x = b.pick;
  return `<label class="field">${label}<input data-model="${who}" type="text" maxlength="40" autocomplete="off" autocapitalize="characters" value="${esc(b.model)}" placeholder="라벨에 적힌 영문과 숫자"></label>
    <button class="btn btn-secondary big" data-enfind="${who}" ${b.status === "loading" ? "disabled" : ""}>${b.status === "loading" ? `찾고 있어요…${S.energy.kind === "washer" ? "" : " (20초쯤)"}` : button}</button>
    ${b.note ? `<p role="alert">${esc(b.note)}</p>` : ""}
    ${!x && b.items.length ? `<p>똑같은 모델인지 확인이 필요해요. 이 중에 있으면 눌러 주세요.</p><div class="chips">${b.items.map((i, n) => `<button class="chip" data-enpick="${who}:${n}">${esc(i.model)} · ${esc(i.type)}</button>`).join("")}</div>` : ""}
    ${x ? `<p class="answer">${E.useText(x)}</p><p>${esc(x.model)} · ${esc(x.type)}${x.size ? ` ${E.show(x.size)}${esc(x.sizeUnit)}` : ""}${x.grade ? ` · 등록된 등급 ${x.grade}등급` : ""}</p>` : ""}`;
}
function enHtml() {
  const { my, next } = S.energy, c = my.pick && next.pick ? E.compare(my.pick, next.pick) : null;
  return `${enPart("my", "지금 쓰는 제품의 모델명", "전기 사용량 찾기")}
    ${my.pick ? `<h3>새로 살 제품과 비교 (선택)</h3>${enPart("next", "새 제품의 모델명", "비교하기")}` : ""}
    ${c ? `<p class="answer">${esc(c.text)}</p>${c.size ? `<p>${esc(c.size)}</p>` : ""}` : ""}
    ${my.pick ? `<p class="small">새 제품일 때 정해진 방법으로 잰 값이라 실제 사용량과 달라요. 등급 기준은 그동안 바뀌어 와서, 등급보다 전기 사용량으로 비교하는 게 정확해요.</p>` : ""}
    ${S.energy.kind === "washer" ? `<p class="small">모델명은 밖으로 보내지 않고 이 기기 안에서 찾아요. 출처: <a href="https://www.data.go.kr/data/15083315/fileData.do" target="_blank" rel="noopener noreferrer">한국에너지공단 제품정보(2026년 4월)</a>의 이산화탄소 배출량으로 계산</p>`
    : `<p class="small">누르면 모델명만 보내서 찾고 저장하지 않아요. 출처: <a href="https://www.data.go.kr/data/15100647/openapi.do" target="_blank" rel="noopener noreferrer">한국에너지공단 효율등급 제품 정보</a></p>`}`;
}
function enSection(guess) {
  const fridge = S.itemId === "fridge";
  const kind = S.itemId === "washer" ? "washer" : fridge ? S.fridgeKind || (E.kindOf(`${S.productName} ${guess ?? ""}`) === "kimchi" ? "kimchi" : "fridge") : E.kindOf(S.otherName);
  if (!kind) return "";
  if (S.energy?.kind !== kind) S.energy = { kind, my: enBox(E.modelIn(S.productName) || E.modelIn(guess)), next: enBox("") };
  return `<section class="section energy"><h2>${EN_NAME[kind]} 전기 사용량 (참고)</h2><p>고칠지 바꿀지 고민될 때 참고하세요.</p>${fridge ? `<div class="chips">${["fridge", "kimchi"].map((k) => `<button class="chip" data-enkind="${k}" aria-pressed="${k === kind}">${EN_NAME[k]}</button>`).join("")}</div>` : ""}<div data-energy role="status">${enHtml()}</div></section>`;
}

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

const S = { step: "home", category: "", itemId: "", otherName: "", brand: "other", media: null, labelPhoto: null, preparing: false, symptom: "", age: "1to3", productName: "", priceText: "", purchase: "unknown", result: null, voted: "", error: "", reported: false, listening: false, micOff: !SR, shareMsg: "", shareFallback: "" };
const main = document.getElementById("main");
const callView = document.getElementById("callView");
const set = (patch) => { const stepChanged = patch.step && patch.step !== S.step; Object.assign(S, patch); render(); if (stepChanged) window.scrollTo({ top: 0 }); };
const fresh = { ask: null, report: null, repFault: "", repPaid: "", repMsg: "", at: 0, noGuess: false, energy: null, fridgeKind: "", past: false, wxKind: "", ai: null, aiNote: "", category: "", itemId: "", otherName: "", brand: "other", media: null, labelPhoto: null, symptom: "", age: "1to3", productName: "", priceText: "", purchase: "unknown", result: null, near: null, voted: "", error: "", reported: false, shareMsg: "", shareFallback: "", diagId: "", savePromise: null, saveFail: false, tries: 0 };

// 그 외 가전: 목록에 없는 제품. 이름을 직접 적고, 값·결론 없이 원인 짐작과 물어볼 곳만 알려 줘요.
const isOther = () => S.itemId === OTHER_ITEM.id;
// 값·결론이 없는 물건: "그 외"와 세탁기·냉장고(공개된 공식 수리비가 없음)
const noPrice = () => hasNoPrice(S.itemId);
const s1Ready = () => !!S.itemId && (!isOther() || !!S.otherName.trim());
const s1Hint = () => (S.itemId ? "어떤 제품인지 이름을 적어 주세요." : "고장 난 물건을 하나 골라 주세요. 없으면 ‘그 외’를 눌러 주세요.");
const itemName = () => (isOther() && S.otherName.trim()) || itemById(S.itemId)?.name || "";
// 회사 알아보기·AI에 쓰는 제품 이름: 그 외는 적은 이름 + 모델명
const fullName = () => (isOther() ? [S.otherName.trim(), S.productName].filter(Boolean).join(" ") : S.productName);

// 지난 진단: 이 기기에만 저장 (사진·동영상은 저장하지 않음)
const KEY = "fot-history";
const loadHist = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (_) { return []; } };
const saveHist = (h) => { try { localStorage.setItem(KEY, JSON.stringify(h.slice(0, 10))); } catch (_) {} };

// 서버(Supabase) 기록: config.js에 키가 있을 때만. 실패하면 이 기기 기록만 써요.
const CLOUD = window.FOTCloud;
// 기록 저장 동의 (개인정보 처리방침 v1). 동의하지 않아도 진단은 그대로 쓸 수 있고, 기록은 이 기기에만 남아요.
const CONSENT_KEY = "fot-consent", CONSENT_VERSION = "v2";  // v2: 닉네임 추가, 철회 시 익명 계정 삭제
const loadConsent = () => { try { const c = JSON.parse(localStorage.getItem(CONSENT_KEY) || "null"); return c && c.v === CONSENT_VERSION ? c : null; } catch (_) { return null; } };
const keepConsent = (save) => { try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ v: CONSENT_VERSION, save, at: new Date().toISOString() })); } catch (_) {} };
const cloudOn = () => !!CLOUD && loadConsent()?.save === true;  // 서버 기록은 동의한 기기에서만
// AI 진단 동의 (국외 이전 동의, 기록 저장 동의와 따로). 처음 사진이나 설명으로 진단할 때 한 번 여쭤봐요. v5: 결과 화면에서 적은 질문도 AI로 보냄
const AI_KEY = "fot-ai", AI_VERSION = "v5";  // cloud.js AI_V와 같게
const loadAi = () => { try { const c = JSON.parse(localStorage.getItem(AI_KEY) || "null"); return c && c.v === AI_VERSION ? c : null; } catch (_) { return null; } };
// 버전과 상관없이 전에 켠 적이 있는지: 끌 때 서버에 남은 예전 동의도 함께 철회하려고 봐요
const aiWasOn = () => { try { return JSON.parse(localStorage.getItem(AI_KEY) || "null")?.on === true; } catch (_) { return false; } };
const keepAi = (on) => { try { localStorage.setItem(AI_KEY, JSON.stringify({ v: AI_VERSION, on, at: new Date().toISOString() })); } catch (_) {} };
const aiReady = () => !!CLOUD && (window.FOT_CONFIG || {}).AI_ENABLED !== false;
const AI_FAIL = { busy: "AI가 지금 붐벼서 이번에는 기본 방식으로 살펴봤어요. 잠시 후 다시 진단하면 AI로 볼 수 있어요.", timeout: "AI 답이 너무 늦어서 이번에는 기본 방식으로 살펴봤어요. 잠시 후 다시 진단하면 AI로 볼 수 있어요.", offline: "인터넷이 끊겨서 AI를 쓰지 못했어요. 이번에는 기본 방식으로 살펴봤어요.", skipped: "AI 답을 기다리지 않고 기본 방식으로 살펴봤어요.", user_limit: "오늘 AI 분석을 다 쓰셨어요(하루 5번). 이번에는 기본 방식으로 살펴봤어요.", global_limit: "오늘 AI 분석이 모두 찼어요. 이번에는 기본 방식으로 살펴봤어요." };
// 닉네임: 화면 인사용 별명(로그인 수단 아님). 이 기기에 두고, 기록 저장에 동의했을 때만 서버에도 저장해요.
const NICK_KEY = "fot-nick";
const loadNick = () => { try { return localStorage.getItem(NICK_KEY) || ""; } catch (_) { return ""; } };
const keepNick = (n) => { try { localStorage.setItem(NICK_KEY, n); } catch (_) {} };
// 건너뛴 사람에게 지어 주는 별명: 앞말 10 × 사람 10 = 100가지. 낱말을 바꿀 때는 가장 긴 앞말 + 빈칸 + 가장 긴 사람이 12자를 넘지 않게 해요(아래 규칙)
const NICK_HOW = ["입으로 고친", "더 망가뜨린", "콧김으로 고친", "기합만 넣는", "폼만 잡는", "손만 대면 뚝", "나사 또 잃은", "왕년엔 잘한", "몰래 분해한", "혼나고 고치는"];
const NICK_WHO = ["옆집삼촌", "박반장", "한사장", "오이장", "김대리", "이과장", "최여사", "정선생", "조카", "막내"];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const autoNick = () => `${pick(NICK_HOW)} ${pick(NICK_WHO)}`;
// 예전 자동 별명("고칠이 1234")이 저장된 기기는 열 때 한 번 새 별명으로 바꿔요. 직접 지은 별명은 그대로 두고, 서버에는 다음 진단을 저장할 때 반영돼요
if (/^고칠이 [0-9]{4}$/.test(loadNick())) keepNick(autoNick());
// DB와 같은 규칙: 2~12자, 이메일·링크·숫자 7개 이상(전화번호 등) 안 됨
function nickProblem(n) {
  if (n.length < 2 || n.length > 12) return "2~12자로 적어 주세요.";
  if (/[@<>/\\]/.test(n) || /(https?:|www\.|\.com|\.kr|\.net)/i.test(n)) return "이메일이나 주소 말고 별명을 적어 주세요.";
  if (/[0-9]{7,}/.test(n.replace(/[^0-9]/g, ""))) return "전화번호처럼 보여요. 숫자는 6개까지만 써 주세요.";
  if (/[\u0000-\u001f\u007f]/.test(n)) return "쓸 수 없는 글자가 있어요.";
  return "";
}
const fb = (x) => (Array.isArray(x.feedback) ? x.feedback[0] : x.feedback);
const fromCloud = (x) => { const d = new Date(x.created_at); return { id: x.id, at: +d, category: x.category, itemId: x.item, brand: x.brand || "other", symptom: x.symptom, age: x.age, date: `${d.getMonth() + 1}월 ${d.getDate()}일`, title: VERDICT_TEXT[x.verdict]?.title ?? "", cause: (x.fault_ids && x.fault_ids[0] && faultById(x.fault_ids[0])?.name) || "", voted: fb(x)?.helpful === true ? "👍" : fb(x)?.helpful === false ? "👎" : "", report: (Array.isArray(x.repair_reports) ? x.repair_reports[0] : x.repair_reports) || null }; };
// 보여 줄 지난 진단: 서버 기록(이 기기에 있는 자세한 내용을 합침) + 서버에 없는 이 기기 기록("그 외", 저장에 실패했거나 동의하기 전에 한 진단)
// key: 저장할 때 브라우저가 만든 번호. 저장은 됐는데 답만 못 받은 기록이 두 번 보이지 않게 해요
const onlyHere = (l) => !l.id && !(S.cloudHist || []).some((c) => l.key && c.id === l.key);
function histView() {
  const mine = loadHist();
  if (!S.cloudOk || !S.cloudHist) return mine;
  const cloud = S.cloudHist.map((c) => ({ ...(mine.find((l) => (l.id || l.key) === c.id) || {}), ...c }));
  return [...cloud, ...mine.filter(onlyHere)].sort((a, b) => (b.at || 0) - (a.at || 0));
}
function refreshCloud() {
  if (!cloudOn()) { S.cloudOk = false; S.cloudFail = false; S.cloudHist = null; return; }
  CLOUD.list().then((rows) => { S.cloudHist = rows.map(fromCloud); S.cloudOk = true; S.cloudFail = false; if (S.step === "home") render(); }, () => { S.cloudOk = false; S.cloudFail = true; if (S.step === "home") render(); });
}

function progress(k, title) {
  return `<div class="prog" aria-label="${k}단계 중 3단계"><div class="prog-top"><button class="back" data-go="back">← 이전</button><span class="prog-n">${k} / 3</span></div>
    <div class="prog-bar">${[1, 2, 3].map((i) => `<span class="${i <= k ? "on" : ""}"></span>`).join("")}</div></div><h1>${title}</h1>`;
}

function labelGuide(id) {
  const g = LABEL_SPOT[id] ?? { where: "제품 뒷면이나 바닥", pos: "bottom" };
  const spot = { bottom: [70, 132, 100, 18], side: [150, 60, 22, 46], back: [80, 52, 80, 34] }[g.pos];
  return `<div class="guide"><svg viewBox="0 0 240 170" aria-hidden="true">
      <rect x="50" y="30" width="140" height="110" rx="14" fill="none" stroke="currentColor" stroke-width="5"/>
      ${g.pos === "bottom" ? `<rect x="50" y="128" width="140" height="22" rx="6" fill="currentColor" opacity=".15"/>` : ""}
      <rect x="${spot[0]}" y="${spot[1]}" width="${spot[2]}" height="${spot[3]}" rx="4" fill="#e5532d"/>
      <path d="M8 8h26M8 8v26M232 8h-26M232 8v26M8 162h26M8 162v-26M232 162h-26M232 162v-26" stroke="currentColor" stroke-width="4" fill="none"/></svg>
    <div><p class="guide-t">라벨(명판)은 보통 <b>${esc(g.where)}</b>에 있어요.</p><p class="small">회사 이름과 모델명이 적힌 작은 스티커예요. 찍어 두면 서비스센터에 알려 줄 때 편해요.</p></div></div>`;
}

function shot(m, alt) {
  if (!m) return "";
  return `<div class="preview framed">${m.kind === "video" ? `<video src="${m.previewUrl}" controls playsinline></video>` : `<img src="${m.previewUrl}" alt="${alt}">`}</div>
    ${m.kind === "video" ? `<p class="small">장면 ${m.images.filter((x) => x.type === "image/jpeg").length}컷과 소리를 분석했어요. ${m.audioSummary ? "소리: " + esc(m.audioSummary) : "소리를 읽지 못했어요."}</p>` : ""}`;
}

function priceNote() {
  if (!S.priceText) return "";
  const p = parsePrice(S.priceText);
  return p ? `<p class="small">${p.toLocaleString()}원으로 계산할게요.</p>` : `<p class="warn">가격을 읽지 못했어요. "3만원"이나 "30000"처럼 적어 주세요.</p>`;
}

function homeView() {
  const h = histView();
  const nick = loadNick();
  return `<section class="hero">
      <h1>고칠지도</h1>
      ${nick ? `<p class="hello"><b>${esc(nick)}</b>님, 반가워요.</p>` : ""}
      <p>고장 난 물건을 사진으로 찍어 보여 주세요. 고칠지 바꿀지 알려 드리고, 맡길 곳까지 이어 드려요.</p>
      <button class="btn btn-primary big" data-go="s1">${nick ? "진단 시작하기" : "비회원으로 시작하기"}</button>
      ${wxSlot("top")}
      <p class="small">${nick ? "" : "회원가입·로그인 없이 바로 써요. 이름·전화번호는 받지 않아요. "}세 단계면 끝나요. 가전제품과 옷·가방·신발을 진단할 수 있어요.</p></section>
    ${wxSlot("ask")}
    ${S.clearFail ? `<p class="warn" role="alert">이 기기의 기록은 지웠지만 서버 기록은 아직 지우지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.</p><button class="btn btn-secondary" data-go="clearHist">서버 기록 다시 지우기</button>` : S.cloudFail ? `<p class="warn" role="status">서버에 저장된 기록을 지금 불러오지 못했어요. 이 기기에 남은 기록만 보여 드려요.</p>` : ""}
    ${h.length ? `<section class="section hist"><h2>지난 진단 다시 보기</h2><ul class="hist-list">${h.map((x, i) => `<li><button class="hist-btn" data-hist="${i}"><span class="hist-d">${esc(x.date)}${S.cloudOk && !x.id ? " · 이 기기에만 있음" : ""}</span><strong>${esc(x.otherName || (itemById(x.itemId)?.name ?? ""))}</strong><span>${esc(x.title)}</span>${x.cause ? `<span class="small">추정 원인: ${esc(x.cause)}</span>` : ""}</button></li>`).join("")}</ul>
      <button class="btn btn-secondary" data-go="clearHist">기록 지우기</button><p class="small">${S.cloudOk ? `기록은 서버에 저장돼 이 기기에서만 다시 볼 수 있고, 1년이 지나면 자동으로 지워져요.${h.some((x) => !x.id) ? " ‘이 기기에만 있음’이라고 적힌 기록은 서버에 없어요." : ""}` : S.cloudFail ? "" : "기록은 이 기기에만 남아요."} 사진과 위치는 저장하지 않아요.</p></section>` : ""}
    <p class="small"><a href="privacy.html">개인정보 처리방침</a>${nick ? ` · <button class="linkish" data-go="nick">닉네임 바꾸기</button>` : ""} · <button class="linkish" data-go="consent">기록 저장 설정 (${loadConsent()?.save ? "서버에 저장" : loadConsent() ? "이 기기에만" : "아직 안 정함"})</button>${aiReady() ? ` · <button class="linkish" data-go="aiSet">AI 진단 (${loadAi()?.on ? "켬" : loadAi() ? "끔" : "아직 안 정함"})</button>` : ""} · <button class="linkish" data-go="locSet">위치 이용 (${locOk() ? "동의함" : "동의 안 함"})</button></p>`;
}

// 휴대폰·이어폰은 기종마다 고치는 값이 많이 달라서 기종을 고르거나 적게 해요. 고른 기종도 "제품 이름"(S.productName) 한 곳에 담아요
// 기종 찾는 순서: 적거나 고른 이름 > AI가 사진에서 알아본 제품. "잘 모르겠어요"를 고르면(noGuess) AI 짐작도 쓰지 않아요
function modelInfo() {
  const typed = findModel(S.itemId, S.productName, S.brand);
  if (typed) return { hit: typed, from: "name" };
  const g = S.noGuess ? null : findModel(S.itemId, S.result?.productGuess, S.brand);
  return g && (S.brand === "other" || groupById(g.group)?.brand === S.brand) ? { hit: g, from: "photo" } : { hit: null, from: "" };
}
function modelPick(label, hit) {
  const list = modelsFor(S.itemId, S.brand);
  if (!list.length) return "";
  const groups = [...new Set(list.map((m) => m.group))];
  return `<label class="field">${label}<select id="modelPick"><option value="">잘 모르겠어요</option>${groups.map((g) => `<optgroup label="${esc(groupById(g).name)}">${list.filter((m) => m.group === g)
    .map((m) => `<option value="${m.id}" ${hit?.model?.id === m.id ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</optgroup>`).join("")}</select></label>`;
}
function modelNote() {
  if (!S.productName.trim() || !modelsFor(S.itemId, S.brand).length) return "";
  const hit = findModel(S.itemId, S.productName, S.brand);
  return hit?.model ? `<b>${esc(hit.model.name)}</b> 값으로 알려 드릴게요.` : hit?.group ? `적어 주신 기종의 값은 아직 없어요. <b>${esc(groupById(hit.group).name)}</b> 기종들의 범위로 알려 드릴게요.`
    : `기종을 알아보지 못했어요. “${S.itemId === "earbuds" ? "에어팟 3세대”나 “갤럭시 버즈2" : "아이폰 15”나 “갤럭시 S24"}”처럼 적어 주세요.`;
}
const modelSection = () => (modelsFor(S.itemId, S.brand).length ? `<div class="section"><div class="step">기종을 알면 알려 주세요 (선택)</div>
      <p class="small">기종마다 고치는 값이 많이 달라요. 모르면 그냥 넘어가도 돼요.</p>
      ${modelPick("목록에서 고르기", findModel(S.itemId, S.productName, S.brand))}
      <label class="field">또는 모델명 적기<input id="productName" type="text" maxlength="80" autocomplete="off" value="${esc(S.productName)}" placeholder="${S.itemId === "earbuds" ? "예: 에어팟 3세대" : "예: 아이폰 15, 갤럭시 S24, SM-S921N"}"></label>
      <p class="small" id="modelNote" role="status">${modelNote()}</p>
      ${S.itemId === "smartphone" ? `<p class="small">기종 이름은 아이폰은 설정 → 일반 → 정보, 갤럭시는 설정 → 휴대전화 정보에 있어요.</p>` : ""}</div>` : "");

function s1View() {
  if (!S.category) return `${progress(1, "무엇이 고장 났나요?")}
    <div class="grid cats">${[["appliance", "가전제품", "밥솥·전자레인지·청소기 등"], ["clothing", "옷·가방·신발", "지퍼·단추·밑창·끈 등"]].map(([id, t, d]) => `<button class="chip cat" data-cat="${id}"><span aria-hidden="true" class="ico">${CAT_ICON[id]}</span><strong>${t}</strong><span class="small">${d}</span></button>`).join("")}</div>`;
  const app = S.category === "appliance";
  return `${progress(1, app ? "어떤 가전제품인가요?" : "어떤 물건인가요?")}
    <div class="grid items">${[...ITEMS, ...UNPRICED_ITEMS].filter((i) => i.category === S.category).map((i) => `<button class="chip" data-item="${i.id}" aria-pressed="${S.itemId === i.id}"><span aria-hidden="true" class="ico">${ITEM_ICON[i.id] ?? ""}</span>${i.name}</button>`).join("")}${app ? `<button class="chip" data-item="${OTHER_ITEM.id}" aria-pressed="${isOther()}"><span aria-hidden="true" class="ico">${ITEM_ICON[OTHER_ITEM.id]}</span>그 외 (목록에 없어요)</button>` : ""}</div>
    ${isOther() ? `<label class="field other-name">어떤 제품인가요?<input id="otherName" type="text" maxlength="30" autocomplete="off" value="${esc(S.otherName)}" placeholder="예: 공기청정기, 에어컨, 정수기"></label>` : ""}
    ${app ? `<div class="section"><div class="step">어느 회사 제품인가요?</div>
      <div class="chips">${brandsFor(S.itemId).map((b) => `<button class="chip" data-brand="${b.id}" aria-pressed="${S.brand === b.id}">${b.name}</button>`).join("")}</div></div>${modelSection()}` : ""}
    <p class="hint" id="s1Hint" role="status" ${s1Ready() ? "hidden" : ""}>${s1Hint()}</p>
    <button class="btn btn-primary big next" id="s1Next" data-go="s2" ${s1Ready() ? "" : "disabled"}>다음</button>`;
}

// 사진이 어디로 가는지: AI 진단 설정(켬·끔·아직 안 정함)에 맞게
function photoNote() {
  const ai = aiReady() ? loadAi() : { on: false };
  if (ai?.on) return "AI 진단이 켜져 있어요. 진단하기를 누르면 사진과 증상 설명을 미국에 있는 무료 AI로 보내고, AI 학습에 쓰일 수 있어요. 고칠지도는 저장하지 않아요. 처음 화면에서 끌 수 있어요.";
  if (ai) return "사진·동영상은 이 기기 안에서만 살펴보고 어디에도 보내지 않아요.";
  return "사진·동영상은 이 기기 안에서 살펴봐요. AI로 보낼지는 진단하기 전에 따로 여쭤보고, 동의하실 때만 보내요.";
}

function s2View() {
  const m = S.media;
  return `${progress(2, "고장 난 곳을 찍어 주세요")}
    <p class="small">${S.category === "clothing" ? "망가진 곳이 잘 보이게 가까이, 밝은 곳에서 찍어 주세요." : "물건이 네모 칸 안에 다 들어오게, 밝은 곳에서 찍어 주세요."}</p>
    ${m ? shot(m, "올린 사진") : ""}
    <button class="drop framed-drop" data-pick="file" ${S.preparing ? "disabled" : ""}>${S.preparing ? "살펴보는 중이에요…" : m ? "다시 찍기" : "사진 찍기"}</button>
    <input id="file" type="file" accept="image/*" capture="environment" hidden>
    ${S.category !== "appliance" ? "" : `<div class="section"><div class="step">라벨 사진 (선택)</div>
      ${labelGuide(S.itemId)}
      ${S.labelPhoto ? shot(S.labelPhoto, "올린 라벨 사진") : ""}
      <button class="btn btn-secondary big" data-pick="labelFile">${S.labelPhoto ? "라벨 다시 찍기" : "라벨 찍기"}</button>
      <input id="labelFile" type="file" accept="image/*" capture="environment" hidden></div>
    <details class="section"><summary>더 정확하게: 소리 동영상 올리기</summary>
      <p class="small">이상한 소리가 나면 소리가 들리게 30초 안으로 찍어 주세요.</p>
      <button class="btn btn-secondary big" data-pick="videoFile">동영상 고르기</button>
      <input id="videoFile" type="file" accept="video/*" hidden></details>`}
    <p class="small">${photoNote()}</p>
    ${S.error ? `<p class="warn">${esc(S.error)}</p>` : ""}
    <button class="btn btn-primary big next" data-go="s3" ${S.preparing ? "disabled" : ""}>${m ? "다음" : "사진 없이 다음"}</button>`;
}

// 증상은 서버에 200자까지 저장돼서(DB diagnoses.symptom) 화면에서도 200자까지만 받아요
const SYMPTOM_MAX = 200;
const cutSymptom = (t) => t.slice(0, SYMPTOM_MAX);
function symptomCount() {
  const n = document.getElementById("symCount"), full = document.getElementById("symFull");
  if (n) n.textContent = `${S.symptom.length} / ${SYMPTOM_MAX}자`;
  if (full) full.hidden = S.symptom.length < SYMPTOM_MAX;
}

// 띄어쓰기만 적은 것은 안 적은 것과 같아요
const hasSymptom = () => !!S.symptom.trim();

// AI에 물어볼 수 있는지: 사진이 있거나, 증상을 골랐거나 적었을 때 ("잘 모르겠어요"만으로는 물어볼 것이 없음)
const canAskAi = () => !!S.media || (hasSymptom() && S.symptom !== "잘 모르겠어요");
// 오늘 남은 AI 횟수: 3단계 화면을 열 때 서버에 물어보고 [data-aileft] 자리만 바꿔 그려요(적던 글이 지워지지 않게). 모르면 숫자를 지어내지 않아요
const AL = { n: null, at: 0, id: 0 }, AL_OLD = 5 * 60e3;
const aiLeftHtml = () => (AL.n === null ? "AI 진단은 하루 5번까지 쓸 수 있어요." : AL.n > 0 ? `AI 진단을 오늘 ${AL.n}번 더 쓸 수 있어요. (하루 5번)` : "오늘은 AI 진단을 더 쓸 수 없어요. 기본 방식으로 살펴봐 드려요. 내일 다시 쓸 수 있어요.");
const aiLeftPaint = () => document.querySelectorAll("[data-aileft]").forEach((n) => { n.textContent = aiLeftHtml(); });
const aiLeftOld = () => { Object.assign(AL, { n: null, at: 0, id: AL.id + 1 }); };
function aiLeftLoad() {
  if (!aiReady() || !loadAi()?.on || Date.now() - AL.at < AL_OLD) return;
  const id = ++AL.id; AL.at = Date.now();
  CLOUD.aiLeft().catch(() => null).then((n) => { if (AL.id === id) { AL.n = n; aiLeftPaint(); } });
}
function s3View() {
  return `${progress(3, "어떻게 고장 났나요?")}
    <div class="chips">${[...(SYMPTOM_CHIPS[S.itemId] ?? []), "잘 모르겠어요"].map((h) => `<button class="chip" data-hint="${h}" aria-pressed="${S.symptom === h}">${h}</button>`).join("")}</div>
    ${S.micOff ? "" : `<button class="btn ${S.listening ? "btn-primary" : "btn-secondary"} big mic" data-go="mic">${S.listening ? "듣고 있어요… 다 말하면 누르세요" : "🎤 말로 설명하기"}</button>`}
    ${S.micNote ? `<p class="small">${esc(S.micNote)}</p>` : ""}
    <label class="field">직접 적기 (선택)<textarea id="symptom" maxlength="${SYMPTOM_MAX}" placeholder="${S.category === "clothing" ? "예: 가방 끈 연결 부분이 뜯어졌어요" : "예: 스위치를 눌러도 불이 안 들어와요"}">${esc(S.symptom)}</textarea></label>
    <p class="small" id="symCount">${S.symptom.length} / ${SYMPTOM_MAX}자</p>
    <p class="warn" id="symFull" role="status" ${S.symptom.length < SYMPTOM_MAX ? "hidden" : ""}>${SYMPTOM_MAX}자까지만 적을 수 있어요. 중요한 내용만 짧게 적어 주세요.</p>
    <div class="section"><div class="step">산 지 얼마나 됐나요?</div>
      <div class="chips">${AGES.map(([id, l]) => `<button class="chip" data-age="${id}" aria-pressed="${S.age === id}">${l}</button>`).join("")}</div></div>
    <details class="section"><summary>${noPrice() ? "더 적기: 모델명·산 곳 (선택)" : "직접 고치기: 제품 이름·산 가격 (선택)"}</summary>
      <p class="small">알고 계시면 적어 주세요. ${noPrice() ? "서비스센터에 물어볼 때 편해요." : "가격을 적으면 그 가격으로 수리비와 비교해요."}</p>
      <label class="field">${noPrice() ? "모델명" : "제품 이름·모델명"}<input id="productName" type="text" maxlength="80" value="${esc(S.productName)}" placeholder="${noPrice() ? "라벨에 적힌 글자와 숫자" : S.category === "clothing" ? "예: 노스페이스 눕시" : "예: 쿠쿠 CK-E101"}"></label>
      ${noPrice() ? "" : `<label class="field">산 가격<input id="priceText" type="text" inputmode="numeric" maxlength="12" value="${esc(S.priceText)}" placeholder="예: 3만원"></label>
      <div id="priceNote">${priceNote()}</div>`}
      ${S.category === "appliance" ? `<p>어디서 샀나요?</p><div class="chips">${PURCHASES.map((p) => `<button class="chip" data-buy="${p.id}" aria-pressed="${S.purchase === p.id}">${p.label}</button>`).join("")}</div>` : ""}</details>
    <p class="hint" id="runHint" role="status" ${S.media || hasSymptom() ? "hidden" : ""}>${RUN_HINT}</p>
    ${aiReady() && loadAi()?.on ? `<p role="status" data-aileft>${aiLeftHtml()}</p><p class="small">AI 진단이 켜져 있어요. 사진이 없어도 적어 주신 설명을 미국에 있는 무료 AI로 보내고, AI 학습에 쓰일 수 있어요. 이름, 전화번호, 주소는 적지 마세요.</p>` : ""}
    <button class="btn btn-primary big next" id="run" ${S.media || hasSymptom() ? "" : "disabled"}>진단하기</button>`;
}

function compute() {
  const r = S.result, item = itemById(S.itemId), top = faultById(r.candidates[0].faultId);
  const { hit, from } = modelInfo();
  // 고른 회사와 다른 회사 기종을 적었으면 적은 기종의 회사를 따라요
  const who = from === "name" && hit.group ? { brand: groupById(hit.group).brand, from: "name" } : resolveBrand(S.brand, S.productName, r.productGuess ?? "");
  const cost = withPaid({ ...repairCost(top, who.brand, hit) }, top, PAID);  // 기종을 알면 그 기종 값, 여러 사람이 낸 돈이 모였으면 그 값
  const price = pickPrice(priceTable(item, who.brand, hit), parsePrice(S.priceText), r.priceGuess, MARKET.find((m) => m.item === item.id));
  // 탄 냄새·불꽃 같은 위험한 증상이면 쉬운 고장이어도 직접 고치라고 하지 않아요
  const danger = isDanger(item.category, S.symptom);
  // 위험하면 직접 하는 값 대신 맡길 때 드는 값으로
  if (danger && cost.more) { cost.min = cost.more.min; cost.max = cost.more.max; cost.more = undefined; }
  const v = decide({ diy: danger ? "pro" : top.diy, repairMax: cost.max, newPriceMin: price.min, newPriceMax: price.max, age: S.age });
  const steps = contactSteps({ brand: who.brand, itemId: item.id, category: item.category, label: r.label, purchase: S.purchase });
  const route = routeForVerdict(v, r.route, danger ? { diy: "pro" } : top, item.category);  // "지금 할 일"이 결론과 어긋나지 않게
  const checks = firstChecks({ category: item.category, itemId: item.id, symptom: S.symptom, fault: top });
  return { r: { ...r, route }, item, top, cost, price, v, who, steps, checks, danger, hit, hitFrom: from };
}

// 고친 사람들이 낸 돈의 통계. 못 읽거나 아직 모이지 않았으면 빈 채로 두고 원래 표의 값을 써요
let PAID = [];
if (CLOUD) CLOUD.paidStats().then((l) => { if (Array.isArray(l)) PAID = l; }, () => {});
// 새 제품의 온라인 판매 가격. 못 읽으면 원래처럼 예시 가격을 써요
let MARKET = [];
if (CLOUD) CLOUD.marketPrices().then((l) => { if (Array.isArray(l)) MARKET = l; }, () => {});

const costFrom = (c) => c.source ?? `${COST_SOURCE}, ${COST_DATE}`;
const onBasis = (c) => (c.basis ? ` (${esc(c.basis)} 기준)` : "");
const groupList = (gs) => `<ul class="cost-groups">${gs.map((g) => `<li><span>${esc(g.name)}</span><b>${range(g.min, g.max)}</b></li>`).join("")}</ul>`;
// 결과의 값 칸: 직접 할 때 값과 맡길 때 값을 섞지 않고 따로 적어요
function costCells(top, cost, price, danger) {
  const self = !danger && top.diy === "easy";
  return `<div class="compare"><div class="cell">${self ? "직접 고치는 값" : "고치는 값"}${cost.more ? "" : onBasis(cost)}: <strong>${range(cost.min, cost.max)}</strong></div>
      ${cost.more ? `<div class="cell">${esc(cost.more.label)}${onBasis(cost)}: <strong>${range(cost.more.min, cost.more.max)}</strong></div>` : ""}
      <div class="cell">${newPriceLabel(price.source)}: <strong>${range(price.min, price.max)}</strong></div></div>`;
}
// 고장별 고치는 값 표. 진단이 안 됐을 때(AI 횟수 소진·오류·인터넷 끊김·알아보지 못함)와 "다른 고장일 때" 칸에서 써요
function costTable() {
  const { hit } = modelInfo(), brand = hit?.group ? groupById(hit.group).brand : resolveBrand(S.brand, fullName(), "").brand;
  const rows = costRows(S.itemId, brand, hit).map((c) => (noPrice() ? c : { ...c, ...withPaid(c, faultById(c.faultId), PAID) }));
  if (!rows.length) return "";
  const line = (c) => { const self = faultById(c.faultId).diy === "easy" && !noPrice();
    if (c.groups && !c.more) return `<li><span><strong>${esc(c.name)}</strong></span>${groupList(c.groups)}</li>`;  // 기종을 모르면 묶음별로만
    return `<li><span>${esc(c.name)}${c.more ? "" : onBasis(c)}</span><b>${self ? "직접 하면 " : ""}${range(c.min, c.max)}</b>
      ${c.more ? `<span class="small">${esc(c.more.label)}${onBasis(c)} ${range(c.more.min, c.more.max)}</span>` : ""}${c.note ? `<span class="small">${esc(c.note)}</span>` : ""}
      ${c.groups ? groupList(c.groups) : ""}</li>`; };
  return `<ul class="cost-rows">${rows.map(line).join("")}</ul>
    <p class="small">${noPrice() ? `${REF_SOURCE}. ${visitFeeText(brand)}` : `실제 값은 점검한 뒤 달라질 수 있어요. 출처: ${esc([...new Set(rows.map(costFrom))].join(" · "))}`}</p>`;
}
const visitNote = (brand) => `<p>목록에 없는 제품이라 고치는 값은 알 수 없어요. 전화로 값을 먼저 물어보세요. ${visitFeeText(brand)}</p>`;
const costSection = () => { const t = costTable(); return !t && !isOther() ? "" : `<section class="section costs"><h2>${esc(itemName())} 고장별 고치는 값${noPrice() && t ? " (참고 범위, 공식 가격 아님)" : ""}</h2>
      ${t ? `<p class="small">이 물건에서 자주 나는 고장의 보통 값이에요. 진단 결과가 아니에요.</p>${modelPick("기종을 고르면 그 기종 값으로 알려 드려요", modelInfo().hit)}${t}` : visitNote(resolveBrand(S.brand, fullName(), "").brand)}</section>`; };
const otherCosts = () => { const t = costTable(); return t ? `<details class="section costs"><summary>다른 고장일 때 고치는 값 보기</summary>${t}</details>` : ""; };

// 큰 버튼 하나: 전화번호가 있으면 전화 걸기, 없으면 링크
const bigLink = (l) => l.tel
  ? `<a class="btn btn-primary big" href="tel:${l.tel}">📞 전화 걸기 ${l.tel}</a><p class="small">${esc(l.label)} · <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">홈페이지</a></p>`
  : `<a class="btn btn-primary big" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`;
const speakBtn = () => `<div class="section"><button class="btn btn-secondary big" data-go="speak">${S.speaking ? "⏹ 그만 읽기" : "🔊 결과 읽어 주기"}</button>${S.noVoice ? `<p class="small">이 화면에서는 소리가 나오지 않아요. 휴대폰이나 크롬·엣지 브라우저에서 열면 들을 수 있어요. 그래도 안 되면 기기 설정의 '텍스트 음성 변환'에 한국어를 추가해 주세요.</p>` : ""}</div>`;
const shareSection = () => `<section class="section"><button class="btn btn-secondary big" data-go="share">가족에게 결과 보내기</button>
      ${S.shareMsg ? `<p class="small">${esc(S.shareMsg)}</p>` : ""}
      ${S.shareFallback ? `<textarea id="shareBox" readonly>${esc(S.share)}</textarea>` : ""}</section>`;
// AI가 실제로 답한 결과에만 고지 문구를 붙여요 (기본 진단은 AI가 만든 답변이 아니에요)
const aiNotice = () => `<p class="ai-notice"><b>🤖 ${AI_NOTICE}</b></p>`;
const aiLine = (r) => (r.mode === "ai" ? `${aiNotice()}<p class="small">AI(${/^google\/gemini/.test(r.model || "") ? "Google Gemini" : "무료 모델"})가 ${r.seen === "text" ? "적어 주신 설명을" : "사진을"} 보고 짐작했어요.</p>` : S.aiNote ? `<p class="small">${esc(S.aiNote)}</p>` : "");
// 서비스센터에 맡길 때 할 일 한 줄 + 순서대로 물어볼 곳
const serviceTodo = (steps, itemId) => (steps[0].id === "maker" ? { text: `${steps[0].title.replace(/^[①-⑥]\s*/, "")}에 전화하세요.`, action: steps[0].links[0] }
  : { text: "제품 뒤나 밑면 라벨에 적힌 회사 번호로 전화하세요. 라벨이 없으면 근처 수리점에 맡기세요.", action: mapLinks(itemId)[0] });
// 어느 번호가 틀렸는지: 회사 ID, 라벨에서 읽은 번호(label), 지도(map) (정식 앱과 같은 값)
const wrongValue = (who, r) => (who.brand !== "other" ? who.brand : r.label?.tel ? "label" : "map");
// 틀린 번호 신고: 보낸 것이 확인됐을 때만 고맙다고 해요. 화면 전체를 다시 그리면 펼친 칸이 닫혀서 이 자리만 바꿔요
const wrongBody = () => (S.reported === "sent" ? `<p class="small">알려 주셔서 고마워요. 확인해서 고칠게요.</p>`
  : `${S.reported === "fail" ? `<p class="warn">신고를 보내지 못했어요. 인터넷을 확인하고 잠시 후 다시 눌러 주세요.</p>` : ""}
    <button class="btn btn-secondary" data-go="wrong" ${S.reported === "sending" ? "disabled" : ""}>${S.reported === "sending" ? "보내는 중이에요…" : "전화번호가 틀렸어요"}</button>
    <p class="small">누르면 물건 종류와 회사 이름만 보내요. 누가 보냈는지는 남기지 않아요.</p>`);
function reportWrong() {
  if (S.reported === "sending" || S.reported === "sent") return;
  const my = S.result;  // 그사이 다른 진단으로 넘어갔으면 그 화면은 건드리지 않아요
  const show = (v) => { if (S.result !== my) return; S.reported = v; const n = document.getElementById("wrongBox"); if (n) n.innerHTML = wrongBody(); };
  show("sending");
  CLOUD.reportWrong(S.itemId, S.wrongValue).then(() => show("sent"), () => show("fail"));
}
const serviceMore = (steps) => `${steps.map((st) => `<div class="contact-step"><h3>${esc(st.title)}</h3>${st.note ? `<p class="small">${esc(st.note)}</p>` : ""}${st.links.length ? linkList(st.links) : ""}</div>`).join("")}
      ${CLOUD ? `<div id="wrongBox" role="status">${wrongBody()}</div>` : ""}`;
const causeList = (r) => `<ul class="list">${r.candidates.map((c) => { const f = faultById(c.faultId);
        return `<li><div><strong>${f.name}</strong> · ${LIKELY[c.likelihood]} · ${DIY[f.diy]}</div><div>${esc(c.reason)}</div><div>확인 방법: ${f.check}</div>${f.safety ? `<div class="warn">⚠️ ${f.safety}</div>` : ""}</li>`; }).join("")}</ul>`;

// 값이 없는 가전(그 외·세탁기·냉장고)의 결론 한 줄 (값을 몰라서 "고치기/바꾸기"는 계산하지 않음)
const otherTitle = (top) => (top.diy === "easy" ? (top.itemId === OTHER_ITEM.id ? "먼저 청소해 보세요" : "먼저 직접 확인해 보세요") : "서비스센터에 먼저 물어보세요");
// 직접 고칠지, 맡길지 추천 한 가지 (결론 바로 아래)
const recBox = (rec) => (rec ? `<p class="rec" data-who="${rec.who}"><strong>${rec.who === "self" ? "🔧" : "📞"} ${esc(rec.title)}</strong><span>${esc(rec.reason)}</span></p>` : "");
const recSpeech = (rec) => (rec ? `${rec.title}. ${rec.reason} ` : "");
function otherView() {
  const r = S.result, name = itemName(), top = faultById(r.candidates[0].faultId), title = isDanger("appliance", S.symptom) ? "바로 끄고 서비스센터에 물어보세요" : otherTitle(top);
  const who = resolveBrand(S.brand, fullName(), r.productGuess ?? "");
  const steps = contactSteps({ brand: who.brand, itemId: S.itemId, category: OTHER_ITEM.category, label: r.label, purchase: S.purchase });
  const todo = serviceTodo(steps, S.itemId);
  const danger = isDanger("appliance", S.symptom);
  const checks = top.diy === "easy" && !danger ? [] : firstChecks({ category: "appliance", itemId: S.itemId, symptom: S.symptom, fault: top });
  S.wxKind = wxKindOf(itemById(S.itemId), top, danger);
  S.wrongValue = wrongValue(who, r);
  const rec = recommend({ verdict: null, route: top.diy === "easy" && !danger ? "diy" : "service_center", fault: top, itemId: S.itemId, danger });
  const part = rec.who === "self" ? partText(top, who.brand) : null;
  if (top.diy === "easy" && !danger) todo.text = `${top.check}. 그래도 같으면 ${steps[0].id === "maker" ? "서비스센터에 전화하세요." : "근처 수리점에 맡기세요."}`;
  S.speech = buildSpeech({ title, detail: `${recSpeech(rec)}${top.name}일 수 있어요. ${top.safety ? `조심하세요. ${top.safety} ` : ""}${checks.length ? `먼저 확인해 보세요. ${checks.join(" ")}` : ""}`, action: todo.text,
    contact: todo.action.tel ? `${todo.action.label.replace(/\(.*?\)/g, "")}, 전화 ${todo.action.tel}` : undefined });
  const ref = top.refCost && range(top.refCost.min, top.refCost.max);
  S.share = buildShareText({ ai: r.mode === "ai", itemName: name, symptom: S.symptom, title, cause: top.name, note: ref && `맡기면 드는 값: ${ref} (참고 범위, 공식 가격 아님. 출장비 따로)`, contact: { name: todo.action.label, tel: todo.action.tel } });
  S.call = { item: name, brand: who.from === "chip" || who.from === "photo" ? makerById(who.brand).name : "", model: S.productName || r.productGuess || "", symptom: S.symptom || "(증상 미입력)", age: AGES.find(([id]) => id === S.age)?.[1] ?? "", tel: todo.action.tel };
  return `${speakBtn()}
    <section class="verdict">
      <div class="label">${esc(name)} 진단 결과</div>
      <h1>${title}</h1>${recBox(rec)}<p>짐작한 원인: <b>${top.name}</b></p>
      ${aiLine(r)}
      ${ref ? `<div class="compare"><div class="cell">맡기면 드는 값 (참고 범위, 공식 가격 아님): <strong>${ref}</strong></div></div><p class="small">${REF_SOURCE}. ${visitFeeText(who.brand)}</p>`
    : isOther() ? visitNote(who.brand) : `<p>직접 확인해 보는 데는 돈이 들지 않아요. 기사를 부르면 ${visitFeeText(who.brand)}</p>`}
      ${part ? `<p class="part">${esc(part)} ${link({ label: "공식몰에서 보기", url: top.part.url })}</p>` : ""}
      ${top.safety ? `<p class="warn">⚠️ ${top.safety}</p>` : ""}</section>
    ${wxSlot("hint")}
    ${checkSection(danger ? "먼저 이것부터 하세요" : "맡기기 전에 먼저 확인해 보세요", checks)}
    <section class="section todo"><h2>${danger ? "그다음 할 일" : checks.length ? "그래도 그대로면" : "지금 할 일"}</h2><p class="answer">${esc(todo.text)}</p>${bigLink(todo.action)}
      <button class="btn btn-secondary big" data-go="callView">전화할 때 보여 줄 화면</button>
      ${who.from !== "none" ? `<p class="small">${BRAND_FROM[who.from]}: ${esc(makerById(who.brand).name)}</p>` : ""}</section>
    <section class="section"><h2>이렇게 물어보세요</h2><ul class="list">
      <li>고치는 값과 출장비가 모두 얼마예요?</li><li>무료로 고칠 수 있는 기간(보증 기간)이 남았나요?</li></ul>
      <p>고치는 값이 새 제품 값의 <b>${S.age === "gt5" ? "30%" : "60%"}</b>를 넘으면 바꾸는 게 나을 수 있어요.${S.age === "gt5" ? " (5년 넘게 쓴 제품 기준)" : ""}</p></section>
    ${otherCosts()}
    ${danger ? "" : enSection(r.productGuess)}
    ${nearView((who.from !== "none" && makerById(who.brand)?.centerQuery) || (isOther() ? "가전 수리" : `${name} 수리`), mapLinks(S.itemId), danger)}
    ${shareSection()}
    <details class="section"><summary>다른 방법 보기</summary>${serviceMore(steps)}</details>
    <details class="section"><summary>자세히 보기 (원인)</summary>
      ${r.productGuess ? `<p>AI가 사진에서 알아본 제품: <strong>${esc(r.productGuess)}</strong></p>` : ""}
      ${r.observation ? `<p>분석 내용: ${esc(r.observation)}</p>` : ""}
      ${causeList(r)}
      <p class="small">${r.mode === "ai" ? "AI 추정이라" : "짐작한 결과라"} 실제와 다를 수 있어요. 전화번호는 공식 홈페이지에서 다시 확인해 주세요.</p>
      <button class="btn btn-secondary" data-go="retry">고쳐서 다시 진단</button></details>
    ${askSection()}
    <button class="btn btn-secondary big" data-go="restart">다른 물건 진단하기</button>`;
}

// AI 도우미: 결과 화면에서 궁금한 점을 물으면 고칠지도 자료에서 찾아 근거와 함께 답해요 (rag/assistant). 접어 두고, 답은 [data-ask] 자리만 바꿔 그려요
const ASK_FAIL = { user_limit: "오늘은 도우미에게 다 물어보셨어요(하루 10번). 내일 다시 물어봐 주세요.", global_limit: "오늘은 도우미가 받을 수 있는 질문이 모두 찼어요. 내일 다시 물어봐 주세요." };
const askPaint = () => document.querySelectorAll("[data-ask]").forEach((n) => { n.innerHTML = askHtml(); });
const askSource = (s) => `<li><div><strong>${esc(s.title)}</strong></div><div>${esc(s.heading)}</div>${s.documentId ? `<div class="small">문서 ID: ${esc(s.documentId)}</div>` : ""}${s.content ? `<div>${esc(s.content)}</div>` : ""}${(s.links ?? []).filter((l) => /^https:\/\//.test(l.url)).map((l) => `<div class="small">출처: ${link({ label: l.title, url: l.url })}</div>`).join("")}</li>`;
function askHtml() {
  const a = S.ask ?? {}, r = a.res, busy = a.status === "loading";
  return `<button class="btn btn-secondary big" data-go="ask" ${busy ? "disabled" : ""}>${busy ? "자료를 찾고 있어요…" : "물어보기"}</button>
    ${a.note ? `<p role="alert">${esc(a.note)}</p>` : ""}
    ${a.needAi ? `<p>질문에 답하려면 AI 진단을 켜야 해요.</p><button class="btn btn-primary big" data-go="askConsent">AI 진단 켜기</button>` : ""}
    ${r?.kind === "answer" ? `<p class="ask-answer">${esc(r.answer)}</p>${aiNotice()}` : r ? `<p class="${r.kind === "danger" ? "warn" : ""}"><b>${esc(r.message)}</b></p>` : ""}
    ${r?.sources?.length ? `<h3>${r.kind === "answer" ? "답에 쓴 자료" : "찾은 자료"}</h3><ul class="list">${r.sources.map(askSource).join("")}</ul>` : ""}`;
}
const askSection = () => (aiReady() ? `<details class="section ask" ${S.ask ? "open" : ""}><summary>AI 도우미에게 물어보기</summary>
      <label class="field">궁금한 점<input id="askQ" type="text" maxlength="200" autocomplete="off" placeholder="예: OE가 떠요, 보증 기간이 얼마예요?" value="${esc(S.ask?.q ?? "")}"></label>
      <div data-ask role="status">${askHtml()}</div>
      <p class="small">고칠지도가 모아 둔 자료에서만 찾아 답해요. 질문은 AI(Google, 미국)로 보내고 고칠지도는 저장하지 않아요. 이름, 전화번호, 주소는 적지 마세요.</p></details>` : "");
async function askSend() {
  const q = (S.ask?.q ?? "").trim(), a = (S.ask = { q: S.ask?.q ?? "" }), show = (o) => { Object.assign(a, { status: "", ...o }); if (S.ask === a) askPaint(); };
  if (!q) return show({ note: "궁금한 점을 적어 주세요." });
  const item = itemById(S.itemId);
  if (isDanger(item?.category ?? "appliance", q)) return show({ res: { kind: "danger", message: "바로 전원을 끄고 코드를 뽑으세요. 고칠 때까지 다시 켜지 마세요. 뜯어보지 말고 서비스센터에 맡기세요." } });
  if (!loadAi()?.on) return show({ needAi: true });
  show({ status: "loading" });
  try { show({ res: await CLOUD.ask({ question: q, itemId: S.itemId, brand: resolveBrand(S.brand, fullName(), S.result?.productGuess ?? "").brand }) }); }
  catch (e) { show({ note: navigator.onLine === false ? "인터넷이 끊겨 있어요. 연결한 뒤 다시 물어봐 주세요." : ASK_FAIL[e?.code] ?? "지금은 답하지 못했어요. 잠시 후 다시 물어봐 주세요." }); }
}

// 먼저 해 볼 간단한 확인 (콘센트·충전선, 원인 확인 방법)
const checkSection = (title, checks) => (checks.length ? `<section class="section checks"><h2>${title}</h2><ol class="list">${checks.map((c) => `<li>${esc(c)}</li>`).join("")}</ol></section>` : "");

function resultView() {
  if (noPrice()) return otherView();
  const { r, item, top, cost, price, v, who, steps, checks: allChecks, danger, hit, hitFrom } = compute();
  const replacing = v === "replace";
  S.wxKind = wxKindOf(item, top, danger);
  let todo, more;
  if (replacing && item.category === "clothing") {
    todo = { text: REPLACE_NOTE.clothing, action: replaceLinks("clothing")[0] };
    more = linkList(replaceLinks("clothing").slice(1).filter((l) => !l.label.includes(BIN_Q)));  // 수거함은 바로 아래 "가까운 의류수거함"에
  } else if (replacing) {
    todo = eWasteAnswer(item.id, item.name);
    more = `<ul class="list">${eWasteRules(item.id).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${linkList(replaceLinks("appliance"))}<p class="small">출처: ${link(E_WASTE_SOURCE)}</p>`;
  } else if (r.route === "diy") {
    todo = { text: v === "diy" ? "아래처럼 직접 고쳐 보세요." : "직접 고쳐 볼 수 있어요. 아래를 먼저 확인해 보세요." };
    more = `${top.supplies?.length ? `<ul class="supplies">${top.supplies.map((s) => `<li><strong>${esc(s)}</strong> 사러 가기: ${shoppingLinks(s).map(link).join(" · ")}</li>`).join("")}</ul>` : ""}
      <p class="small">직접 하기 어려우면 근처 ${item.category === "clothing" ? (/sneakers|dress_shoes/.test(item.id) ? "구두 수선집" : item.id === "bag" ? "가방 수선집" : "수선집") : "수리점"}에 맡기세요.</p>${linkList(repairLinks("local_shop", who.brand, item.id, item.category))}`;
  } else if (r.route === "service_center" && item.category === "appliance") {
    todo = serviceTodo(steps, item.id);
    S.wrongValue = wrongValue(who, r);
    more = serviceMore(steps);
  } else {
    const ls = repairLinks(r.route, who.brand, item.id, item.category);
    todo = { text: item.category === "clothing" && r.route === "local_shop" ? (/sneakers|dress_shoes/.test(item.id) ? "동네 구두 수선집에 맡기세요" : item.id === "bag" ? "동네 가방 수선집에 맡기세요" : "동네 수선집에 맡기세요") : ROUTE_TITLE[r.route], action: ls[0] };
    more = linkList(ls.slice(1));
  }
  const diy = !replacing && r.route === "diy", calling = !replacing && !diy;
  const phoneView = calling && item.category === "appliance";
  // 직접 고치기면 확인 방법이 곧 할 일이라 "지금 할 일" 안에 넣고, 아니면 맡기거나 바꾸기 전에 먼저 보여 줘요
  const checks = diy ? [] : allChecks;
  const title = danger ? "바로 끄고 쓰지 마세요" : replacing ? "바꾸기 전에 먼저 확인해 보세요" : VERDICT_TEXT[v].title;
  const likely = r.candidates[0].likelihood;
  const rec = recommend({ verdict: v, route: r.route, fault: top, itemId: item.id, danger });
  S.speech = buildSpeech({ title, detail: `${recSpeech(rec)}${top.name}일 수 있어요. ${top.safety ? `조심하세요. ${top.safety} ` : ""}${allChecks.length ? `먼저 확인해 보세요. ${allChecks.join(" ")}` : ""}`,
    action: replacing ? `${danger ? "그다음" : "그래도 그대로면"}, ${VERDICT_TEXT[v].title}. ${todo.text}` : todo.text,
    contact: todo.action?.tel ? `${todo.action.label.replace(/\(.*?\)/g, "")}, 전화 ${todo.action.tel}` : undefined });
  S.share = buildShareText({ ai: r.mode === "ai", itemName: item.name, symptom: S.symptom, title: VERDICT_TEXT[v].title, repairRange: `${range(cost.min, cost.max)}${cost.more ? ` (${cost.more.label} ${range(cost.more.min, cost.more.max)})` : onBasis(cost)}`,
    priceLabel: newPriceLabel(price.source), priceRange: range(price.min, price.max), cause: top.name,
    note: allChecks.length ? `먼저 확인할 것: ${allChecks.join(" ")}` : undefined,
    contact: todo.action ? { name: todo.action.label, tel: todo.action.tel } : undefined });
  S.call = { item: item.name, brand: who.from !== "none" ? makerById(who.brand).name : "", model: S.productName || r.productGuess || "", symptom: S.symptom || "(증상 미입력)", age: AGES.find(([id]) => id === S.age)?.[1] ?? "", tel: todo.action?.tel };
  const compare = `${costCells(top, cost, price, danger)}
      ${cost.note ? `<p class="small">${esc(cost.note)}</p>` : ""}
      ${cost.basis && hit && hitFrom === "photo" ? `<p class="small">AI가 사진에서 짐작한 기종이에요. 다르면 아래에서 바꿔 주세요.</p>` : ""}
      ${cost.basis && hit && !hit.model ? `<p class="small">적어 주신 기종의 값은 아직 없어서 비슷한 기종의 범위예요.</p>` : ""}
      ${cost.groups?.length > 1 ? `<p>기종마다 값이 많이 달라요.${cost.more ? ` ${esc(cost.more.label)}:` : ""}</p>${groupList(cost.groups)}` : ""}
      ${cost.basis ? modelPick(hit?.model ? "기종 바꾸기" : "기종을 고르면 그 기종 값으로 알려 드려요", hit) : ""}
      <p class="small">고치는 값 출처: ${esc(costFrom(cost))}. 실제 값은 점검한 뒤 달라질 수 있어요.</p>`;
  return `${speakBtn()}
    <section class="verdict">
      <div class="label">${item.name} 진단 결과</div>
      <h1>${title}</h1>
      ${recBox(rec)}
      ${replacing || danger || v === "diy" ? "" : `<p>${VERDICT_TEXT[v].sub}</p>`}
      <p>짐작한 원인: <b>${top.name}</b> (${LIKELY[likely]})</p>
      ${likely === "low" ? `<p class="small">확실하지 않아요. 아래 ‘자세히 보기’에서 다른 원인도 확인해 주세요.</p>` : ""}
      ${aiLine(r)}
      ${replacing ? "" : compare}
      ${top.safety ? `<p class="warn">⚠️ ${top.safety}</p>` : ""}</section>
    ${wxSlot("hint")}
    ${checkSection(danger ? "먼저 이것부터 하세요" : replacing ? "간단한 확인" : "맡기기 전에 먼저 확인해 보세요", checks)}
    <section class="section todo"><h2>${replacing ? (danger ? "그다음 할 일" : "그래도 그대로면") : danger ? "그다음 할 일" : checks.length ? "그래도 그대로면" : "지금 할 일"}</h2>
      ${replacing ? `<p class="answer">${VERDICT_TEXT[v].title}</p><p>${VERDICT_TEXT[v].sub}</p>${compare}` : ""}
      <p class="answer">${esc(todo.text)}</p>${diy ? `<ol class="list">${allChecks.map((c) => `<li>${esc(c)}</li>`).join("")}</ol><p class="small">직접 하기 어려우면 아래 ‘다른 방법 보기’에서 가까운 ${item.category === "clothing" ? "수선집" : "수리점"}을 찾아보세요.</p>` : ""}${todo.action ? bigLink(todo.action) : ""}
      ${phoneView ? `<button class="btn btn-secondary big" data-go="callView">전화할 때 보여 줄 화면</button>` : ""}
      ${who.from !== "none" && r.route === "service_center" && !replacing ? `<p class="small">${BRAND_FROM[who.from]}: ${esc(makerById(who.brand).name)}</p>` : ""}</section>
    ${replacing && item.category === "clothing" ? nearView(BIN_Q, replaceLinks("clothing").filter((l) => l.label.includes(BIN_Q)), danger) : ""}
    ${calling ? nearView((item.category === "appliance" && r.route === "service_center" && who.from !== "none" && makerById(who.brand)?.centerQuery) || (item.id === "bag" ? "가방 수선" : mapLinks(item.id)[0].label.match(/"(.+)"/)?.[1] ?? "수리점"), mapLinks(item.id), danger) : ""}
    ${otherCosts()}
    ${shareSection()}
    <details class="section"><summary>다른 방법 보기</summary>${more}</details>
    <details class="section"><summary>자세히 보기 (원인·제품)</summary>
      ${S.productName ? `<p>적어 주신 제품: <strong>${esc(S.productName)}</strong></p>` : r.productGuess ? `<p>AI가 사진에서 알아본 제품: <strong>${esc(r.productGuess)}</strong></p>` : r.mode === "ai" ? `<p>${r.seen === "text" ? "사진 없이 설명만 보고 짐작해서 제품 이름은 알 수 없어요." : "AI가 사진에서 제품 이름은 알아보지 못했어요."}</p>` : `<p>기본 진단은 사진으로 제품을 알아보지 않아요. "AI 진단"을 켜고 사진을 올리면 알아볼 수 있어요.</p>`}
      ${r.observation ? `<p>분석 내용: ${esc(r.observation)}</p>` : ""}
      ${causeList(r)}
      <p class="small">값 근거: ${PRICE_SOURCE_TEXT[price.source]}${price.note ? `, ${esc(price.note)}` : ""} · 고치는 값: ${esc(costFrom(cost))}</p>
      <p class="small">${r.mode === "ai" ? "AI 추정이라" : "짐작한 결과라"} 실제와 다를 수 있어요. 전화번호는 공식 홈페이지에서 다시 확인해 주세요.</p>
      <button class="btn btn-secondary" data-go="retry">고쳐서 다시 진단</button></details>
    ${askSection()}
    <p class="warn" id="saveNote" role="status" ${S.saveFail ? "" : "hidden"}>이 진단을 서버에 저장하지 못했어요. 이 기기의 "지난 진단"에는 남아 있어요.</p>
    <div class="section"><div>도움이 됐나요?</div><div class="feedback">${["👍", "👎"].map((x) => `<button class="chip big-chip" data-vote="${x}" aria-pressed="${S.voted === x}">${x}</button>`).join("")}</div>
    ${S.voted ? `<p class="small">${S.voteFail ? "의견을 저장하지 못했어요. 잠시 후 다시 눌러 주세요." : "의견 고마워요! 바꾸려면 다른 쪽을 누르세요."}</p>` : ""}${reportForm()}</div>
    <button class="btn btn-secondary big" data-go="restart">다른 물건 진단하기</button>`;
}

// 지난 진단에서만: 실제 원인과 낸 돈을 알려 주는 칸. 새 칸을 늘리지 않게 "도움이 됐나요?" 안에 접어 둬요
function reportForm() {
  if (!S.past || !S.diagId || !cloudOn()) return "";
  const r = S.report, picked = S.repFault || r?.fault_id || "", paid = S.repPaid || (r?.paid != null ? String(r.paid) : "");
  const opt = (id, name) => `<option value="${esc(id)}" ${picked === id ? "selected" : ""}>${esc(name)}</option>`;
  return `<details class="rep" ${r || S.repMsg ? "open" : ""}><summary>수리하셨나요? 실제 원인과 낸 돈 알려 주기</summary>
    <label class="field">실제 고장 원인<select id="repFault">${opt("", "잘 모르겠어요")}${FAULTS.filter((f) => f.itemId === S.itemId).map((f) => opt(f.id, f.name)).join("")}${opt("other", "여기에 없어요")}</select></label>
    <label class="field">낸 돈 (출장비 포함, 모르면 비워 두세요)<input id="repPaid" type="text" inputmode="text" maxlength="20" placeholder="예: 6만원, 무료" value="${esc(paid)}"></label>
    <div class="feedback"><button class="btn btn-primary" data-rep="fixed">고쳤어요</button><button class="btn btn-secondary" data-rep="replaced">못 고치고 바꿨어요</button></div>
    <p class="small" role="status">${esc(S.repMsg || (r ? "알려 주셔서 고마워요. 고쳐서 다시 보낼 수 있어요." : ""))}</p>
    <p class="small">누르면 진단 기록과 함께 1년 동안 보관하고, 수리비와 진단을 더 정확하게 고치는 데만 써요. 5명 이상 모인 값만 이름 없이 보여 줘요. "기록 지우기"를 누르면 함께 지워져요.</p></details>`;
}
// "무료"·"0원"은 0, 빈칸은 null, 못 읽으면 undefined
const paidOf = (t) => (!t.trim() ? null : /^(0|0원|무료|무상|공짜)$/.test(t.replace(/\s/g, "")) ? 0 : parsePrice(t) ?? undefined);
function sendReport(outcome) {
  const repFault = document.getElementById("repFault").value, repPaid = document.getElementById("repPaid").value, id = S.diagId;
  const paid = outcome === "fixed" ? paidOf(repPaid) : null, back = (o) => { if (S.diagId === id) set(o); };
  if (paid === undefined || paid > 3000000) return set({ repFault, repPaid, repMsg: '낸 돈을 읽지 못했어요. "6만원"이나 "60000"처럼 적어 주세요.' });
  const report = { outcome, fault_id: repFault || null, paid };
  set({ repFault, repPaid, repMsg: "보내고 있어요…" });
  CLOUD.report(id, report).then(() => { back({ report, repFault: "", repPaid: "", repMsg: "" }); refreshCloud(); }, () => back({ repMsg: "보내지 못했어요. 잠시 후 다시 눌러 주세요." }));
}

// 진단이 안 될 때도 보여 줄 연결 버튼: 가전은 서비스센터, 옷·신발·가방은 수선집
function helpView() {
  const item = itemById(S.itemId);
  if (!item) return "";
  const who = resolveBrand(S.brand, fullName(), "");
  let l;
  if (item.category === "appliance") {
    const s0 = contactSteps({ brand: who.brand, itemId: item.id, category: item.category, label: null, purchase: S.purchase })[0];
    l = s0?.id === "maker" && s0.links[0] ? s0.links[0] : { ...mapLinks(item.id)[0], label: "서비스센터 찾기 (지도)" };
  } else l = { ...repairLinks("local_shop", who.brand, item.id, item.category)[0] };
  const btn = l.tel
    ? `<a class="btn btn-primary big" href="tel:${l.tel}">📞 서비스센터 연결 ${l.tel}</a><p class="small">${esc(l.label)} · <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">홈페이지</a></p>`
    : `<a class="btn btn-primary big" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`;
  return `<section class="section todo"><h2>${item.category === "appliance" ? "서비스센터에 바로 물어보기" : "수선집에 바로 물어보기"}</h2>${btn}</section>`;
}

// 사진이나 증상으로 물건·고장을 알아보지 못했을 때: 결론은 내지 않고, 이 물건의 고장별 고치는 값 표를 보여 줌
function unsureView() {
  const item = itemById(S.itemId);
  const photo = S.result.why === "photo", ai = S.result.why === "ai", fine = ai && S.result.unsureWhy === "looks_ok";  // fine: 물건은 보이는데 고장 난 곳이 안 보임
  const category = item?.category ?? S.category;
  const checks = canSkipPhoto() || photo ? firstChecks({ category, itemId: S.itemId, symptom: S.symptom }) : [];
  return `<section class="verdict" role="alert">
      <div class="label">${esc(itemName())} 진단</div>
      <h1>${photo ? "사진을 다시 찍어 주세요" : fine ? "사진에서는 고장이 안 보여요" : "어디가 고장 났는지 알아보지 못했어요"}</h1>
      ${ai && S.result.observation ? `<p>AI가 본 것: ${esc(S.result.observation)}</p>` : ""}
      ${ai ? aiNotice() : ""}
      <p>${fine ? "겉으로는 멀쩡해 보여요. 하지만 전원, 소리, 온도 고장은 사진에 안 보일 수 있어요. 어떤 점이 이상한지 증상을 골라 다시 시도해 주세요." : ai && S.result.seen === "text" ? "AI가 적어 주신 설명만으로는 원인을 짐작하지 못했어요. 언제, 어떻게 안 되는지 더 자세히 적거나 사진을 올려 다시 시도해 주세요." : ai ? "AI가 사진만으로는 원인을 짐작하지 못했어요. 고장 난 곳이 잘 보이게 다시 찍거나, 증상을 골라 다시 시도해 주세요." : photo ? "사진에서 고장 난 물건이 보이지 않아요. 물건이 화면에 다 들어오게, 밝은 곳에서 다시 찍어 주세요." : "증상을 하나 골라 주시면 다시 살펴볼게요. 잘 모르겠으면 아래 버튼으로 바로 물어보세요."}</p>
      ${S.aiNote ? `<p>${esc(S.aiNote)}</p>` : ""}
      <p>고장은 모르지만 고치는 값은 아래 표에서 미리 볼 수 있어요.</p></section>
    <button class="btn btn-primary big" data-go="${photo ? "retake" : "retry"}">다시 시도</button>
    ${S.media && canSkipPhoto() ? `<button class="btn btn-secondary big" data-go="basic">사진 확인 없이 증상만으로 보기</button>` : ""}
    ${checkSection(isDanger(category, S.symptom) ? "먼저 이것부터 하세요" : "그동안 먼저 확인해 보세요", checks)}
    ${askSection()}
    ${costSection()}
    ${helpView()}
    <button class="btn btn-secondary big" data-go="restart">다른 물건 진단하기</button>`;
}

// 진단을 못 했을 때: 무엇 때문인지, 지금 할 수 있는 일이 무엇인지 나눠서 알려 줌
const ERR = {
  offline: "인터넷이 끊겨 있어요. 와이파이나 데이터가 켜져 있는지 확인한 뒤 다시 시도해 주세요.",
  slow: "사진 확인이 너무 오래 걸려서 멈췄어요. 인터넷이 느릴 때 이럴 수 있어요.",
  photo: "사진을 확인하는 기능을 불러오지 못했어요. 인터넷은 연결돼 있으니 잠시 후 다시 시도해 주세요.",
  ai: "사진 확인과 AI가 모두 답하지 못했어요. 잠시 후 다시 시도해 주세요.",
};
const canSkipPhoto = () => hasSymptom() && S.symptom !== "잘 모르겠어요";
function errorView() {
  const back = S.errKind === "offline" && navigator.onLine !== false;
  return `<section class="verdict" role="alert">
      <h1>${back ? "인터넷이 다시 연결됐어요" : "잠시 후 다시 시도해 주세요"}</h1>
      <p>${back ? "아래 ‘다시 시도’를 눌러 주세요." : ERR[S.errKind] || ERR.photo}</p>
      ${S.tries > 1 && !back ? `<p><b>${S.tries}번 해 봤지만 아직 안 돼요.</b> ${canSkipPhoto() ? "아래에서 증상만으로 먼저 볼 수 있어요." : "아래 버튼으로 바로 물어보셔도 돼요."}</p>` : ""}
      <p class="small">고르신 물건, 사진, 증상은 그대로 있어요. 고치는 값은 아래 표에서 미리 볼 수 있어요.</p></section>
    <button class="btn btn-primary big" id="run">다시 시도</button>
    ${canSkipPhoto() ? `<button class="btn btn-secondary big" data-go="basic">${S.media ? "사진 확인 없이 증상만으로 보기" : "인터넷 없이 증상만으로 보기"}</button>` : ""}
    ${costSection()}
    ${helpView()}
    <button class="btn btn-secondary big" data-go="s3">앞 화면으로 돌아가기</button>`;
}
// 인터넷이 끊기거나 다시 연결되면 오류 화면의 안내를 바로 바꿔요
["online", "offline"].forEach((ev) => window.addEventListener(ev, () => { if (S.step === "error") { if (ev === "offline") S.errKind = "offline"; render(); } }));

// 기다리는 화면: 8초가 넘으면 늦어진다고 알리고, 기다리지 않을 방법을 보여 줌
function loadingView() {
  const what = S.aiBusy ? `AI가 ${S.media ? "사진을" : "적어 주신 설명을"} 살펴보고 있어요… (30초쯤 걸릴 수 있어요)` : S.media?.kind === "video" ? "동영상 장면과 소리를 살펴보고 있어요…" : "살펴보고 있어요…";
  return `<p class="spinner" role="status">${what}</p>
    ${S.slow ? `<div class="section" role="status"><p>평소보다 늦어지고 있어요. 인터넷이 느리거나 ${S.aiBusy ? "AI가" : "서버가"} 붐빌 때 그래요.</p>
      ${canSkipPhoto() ? `<button class="btn btn-secondary big" data-go="basic">${S.media ? "기다리지 않고 증상만으로 보기" : "기다리지 않고 AI 없이 보기"}</button>` : ""}
      <button class="btn btn-secondary big" data-go="stop">그만두고 앞 화면으로</button></div>` : ""}`;
}

function nickView() {
  const cur = S.nickDraft ?? loadNick();
  const p = cur ? nickProblem(cur.trim()) : "";
  return `<section class="section nick"><button class="back" data-go="home">← 처음으로</button>
    <h1>뭐라고 불러 드릴까요?</h1>
    <p>회원가입은 없어요. 화면에서 부를 <b>별명</b>만 정해 주세요.</p>
    <label class="field">닉네임 (2~12자)<input id="nickInput" type="text" maxlength="12" autocomplete="off" placeholder="${esc(S.nickHint)}" value="${esc(cur)}"></label>
    <p class="warn" id="nickWarn" ${p ? "" : "hidden"}>${esc(p)}</p>
    <p class="small">실명, 전화번호, 이메일은 넣지 마세요. 다른 사람과 같아도 괜찮아요.</p>
    <button class="btn btn-primary big" data-go="nickOk" id="nickOk" ${cur.trim() && !p ? "" : "disabled"}>이 닉네임으로 하기</button>
    <button class="btn btn-secondary big" data-go="nickSkip">건너뛰기 (자동 닉네임: ${esc(S.nickHint)})</button></section>`;
}

function consentView() {
  const c = loadConsent();
  return `<section class="section consent"><h1>시작하기 전에 알려 드려요</h1>
    <ul class="list">
      <li><b>사진과 동영상은 저장하지 않아요.</b> 기본으로는 이 휴대폰 안에서만 살펴봐요. 사진과 증상 설명은 "AI 진단"을 켤 때만, 따로 여쭤본 뒤 AI로 보내요.</li>
      <li>이름, 전화번호, 주소는 <b>받지 않아요.</b> 위치는 가까운 수리점을 찾을 때 따로 여쭤본 뒤 카카오맵 검색에만 쓰고, 저장하지 않아요.</li>
      <li><b>동의하시면</b> 진단 결과(물건 종류, 증상, 결론)와 닉네임을 "지난 진단 다시 보기"를 위해 서울에 있는 서버에 <b>1년 동안</b> 보관해요. 언제든 "기록 지우기"로 바로 지울 수 있어요.</li>
      <li>나중에 "기록 저장 없이"로 바꾸면 서버의 기록과 닉네임, 이 기기의 익명 번호를 <b>모두 지워요.</b></li>
      <li>동의하지 않아도 진단은 똑같이 쓸 수 있어요. 그때는 기록이 이 기기에만 남아요.</li>
    </ul>
    <button class="btn btn-primary big" data-go="agree">동의하고 시작하기</button>
    <button class="btn btn-secondary big" data-go="noSave">기록 저장 없이 시작하기</button>
    <p class="small"><a href="privacy.html">개인정보 처리방침 자세히 보기</a>${c ? ` · 지금 설정: ${c.save ? "서버에 저장" : "이 기기에만"}` : ""}</p></section>`;
}

// AI 진단 동의 화면 (국외 이전 동의: 항목·나라·받는 곳·시기와 방법·목적·보관·거부할 권리)
function aiAskView() {
  const c = loadAi();
  return `<section class="section consent"><h1>AI에게 진단을 맡길까요?</h1>
    <p>AI가 사진이나 적어 주신 설명을 보면 고장 원인을 더 잘 짐작할 수 있어요. 사진이 없어도 돼요. 보내기 전에 알려 드려요.</p>
    <p><b>🤖 AI 진단 결과는 ${AI_NOTICE}.</b></p>
    <p class="warn"><b>꼭 알아 두세요.</b> 무료 AI라서 보낸 사진과 글이 <b>AI 회사의 AI 학습(훈련)에 쓰일 수 있고</b>, <b>AI 회사 직원이 직접 볼 수도 있고</b>, 회사에 따라 <b>다른 사람에게 공개될 수도 있어요.</b> 고칠지도는 이것을 막을 수 없어요. 그러니 사진은 얼굴이나 서류가 나오지 않게 물건만 찍고, 설명에는 이름, 전화번호, 집 주소를 적지 마세요.</p>
    <ul class="list">
      <li><b>보내는 것:</b> 고르거나 적어 주신 증상, 물건 종류, 적어 주신 제품 이름, 결과 화면에서 적은 질문(AI 도우미), 그리고 사진을 올렸으면 그 사진(동영상이면 장면 몇 장과 소리 그림, 라벨 사진). 닉네임과 위치는 보내지 않아요.</li>
      <li><b>받는 곳:</b> Google의 Gemini AI(Google LLC, 미국)로 진단할 때마다 암호화해서 보내요. Google이 바쁘면 OpenRouter(미국)를 거쳐 다른 무료 AI(Google Gemma 또는 NVIDIA Nemotron, 미국)로 보내요.</li>
      <li><b>고칠지도는</b> AI에 보낸 사진을 저장하지 않아요. AI 회사 쪽 기록은 그 회사 방침을 따라요.</li>
      <li>진단은 하루 5번, 질문은 하루 10번까지 쓸 수 있어요. 횟수를 세려고 이 기기에 익명 번호를 만들어요(이름·전화번호 없음).</li>
      <li>동의하지 않아도 진단은 이 휴대폰 안에서 기본 방식으로 똑같이 쓸 수 있어요. 처음 화면에서 언제든 끌 수 있어요.</li>
    </ul>
    <button class="btn btn-primary big" data-go="aiYes">동의하고 AI로 살펴보기</button>
    <button class="btn btn-secondary big" data-go="aiNo">AI 없이 이 휴대폰에서만 살펴보기</button>
    <p class="small"><a href="privacy.html#ai">개인정보 처리방침 (국외 이전) 자세히 보기</a>${c ? ` · 지금 설정: ${c.on ? "켬" : "끔"}` : ""}</p></section>`;
}

function render() {
  main.innerHTML = S.step === "home" ? homeView() : S.step === "nick" ? nickView() : S.step === "consent" ? consentView() : S.step === "aiAsk" ? aiAskView() : S.step === "loc" ? locView() : S.step === "s1" ? s1View() : S.step === "s2" ? s2View() : S.step === "s3" ? s3View()
    : S.step === "loading" ? loadingView()
    : S.step === "error" ? errorView() : S.result && !S.result.candidates.length ? unsureView() : resultView();
  if (S.step === "home" || S.step === "result") wxAuto();
  if (S.step === "s3") aiLeftLoad();
  drawBinMap();
}

function openCall() {
  const c = S.call;
  callView.innerHTML = `<div class="call-in"><p class="call-k">서비스센터에 이렇게 말하세요</p>
    <dl><dt>제품</dt><dd>${esc([c.brand, c.item].filter(Boolean).join(" "))}</dd>
    ${c.model ? `<dt>모델명</dt><dd>${esc(c.model)}</dd>` : `<dt>모델명</dt><dd class="muted">라벨에 적혀 있어요</dd>`}
    <dt>증상</dt><dd>${esc(c.symptom)}</dd><dt>산 지</dt><dd>${esc(c.age)}</dd></dl>
    ${c.tel ? `<a class="btn btn-primary big" href="tel:${c.tel}">📞 ${c.tel}</a>` : ""}
    <button class="btn btn-secondary big" id="closeCall">닫기</button></div>`;
  callView.hidden = false;
  document.getElementById("closeCall").focus();
}
callView.addEventListener("click", (e) => { if (e.target.id === "closeCall") { callView.hidden = true; callView.innerHTML = ""; } });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !callView.hidden) { callView.hidden = true; } });

async function onFile(f, slot) {
  set({ preparing: true, error: "" });
  try {
    const m = f.type.startsWith("video/") ? await prepareVideo(f) : await preparePhoto(f);
    set({ [slot]: m, preparing: false });
    if (slot === "media" && m.kind === "photo") loadPhotoCheck().catch(() => {});
  } catch (e) {
    set({ preparing: false, error: e?.message || "파일을 읽을 수 없어요." });
  }
}

let rec = null;
function toggleMic() {
  if (S.listening) { rec?.stop(); return; }
  try {
    rec = new SR();
    rec.lang = "ko-KR"; rec.interimResults = true; rec.continuous = false;
    const before = S.symptom && S.symptom !== "잘 모르겠어요" ? S.symptom + " " : "";
    rec.onresult = (e) => {
      const t = [...e.results].map((x) => x[0].transcript).join("");
      S.symptom = cutSymptom(before + t);
      const box = document.getElementById("symptom"); if (box) box.value = S.symptom;
      symptomCount();
    };
    rec.onerror = (e) => set({ listening: false, micOff: e.error === "not-allowed" || e.error === "service-not-allowed", micNote: e.error === "no-speech" ? "말소리가 안 들렸어요. 다시 눌러 말해 주세요." : "이 화면에서는 말하기를 쓸 수 없어요. 아래에 적어 주세요." });
    rec.onend = () => set({ listening: false });
    rec.start();
    set({ listening: true, micNote: "" });
  } catch (_) { set({ micOff: true, micNote: "이 화면에서는 말하기를 쓸 수 없어요. 아래에 적어 주세요." }); }
}

// 사진 확인 기능(photo-check.js + model/)은 사진을 올릴 때 불러옴
let photoCheck = null;
function loadPhotoCheck() {
  if (!photoCheck) photoCheck = new Promise((ok, no) => {
    const sc = document.createElement("script");
    sc.src = "photo-check.js";
    sc.onload = () => window.FXPhoto ? ok(window.FXPhoto) : no(new Error("load"));
    sc.onerror = () => no(new Error("load"));
    document.head.appendChild(sc);
  }).then((P) => { P.preload(MODEL_URL).catch(() => {}); return P; }).catch((e) => { photoCheck = null; throw e; });
  return photoCheck;
}

// 사진이 물건 사진인지 확인. 엉뚱한 사진이면 false, 확인 자체가 실패하면 throw
async function photoLooksOk(m) {
  if (m?.kind !== "photo") return true;
  const P = await loadPhotoCheck();
  const img = m.images[0];
  const c = await P.checkPhoto(`data:${img.type};base64,${img.data}`, MODEL_URL);
  return c.ok;
}

// AI에 보낼 내용: 사진(동영상 장면·소리 그림)과 라벨 사진, 증상, 물건 종류, 제품 이름. 이름·전화번호·위치는 없음
function aiPayload() {
  const media = [...(S.media?.images ?? []), ...(S.labelPhoto?.images ?? []).map((m) => ({ ...m, label: "제품 라벨(명판) 사진" }))].slice(0, 6);
  return { itemId: S.itemId, symptom: S.symptom === "잘 모르겠어요" ? "" : S.symptom, audioSummary: S.media?.audioSummary || "", productName: fullName(), media };
}
// AI 요청은 한 번에 하나만. 기다리다 그만두고 같은 내용으로 다시 누르면 새로 보내지 않고 보낸 요청의 답을 이어서 기다려요
// (하루 횟수를 두 번 쓰지 않게). 사진이나 증상이 바뀌었으면 앞의 요청을 끊고 새로 보내요.
let aiJob = null;
function dropAi() { aiJob?.ctl.abort(); aiJob = null; }
function askAi() {
  const payload = aiPayload(), key = JSON.stringify(payload);
  if (aiJob?.key === key) return aiJob.promise;
  dropAi();
  const ctl = new AbortController();
  const job = aiJob = { key, ctl, promise: CLOUD.aiDiagnose(payload, ctl.signal) };
  job.promise.catch(() => { if (aiJob === job) aiJob = null; });  // 실패한 요청은 다시 쓰지 않아요
  return job.promise;
}
// 서버 답을 한 번 더 확인: 이 물건의 고장 목록에 있는 것만
function aiResult(x) {
  if (!x || !Array.isArray(x.candidates)) return null;
  const candidates = x.candidates.filter((c) => faultById(c.faultId)?.itemId === S.itemId)
    .sort((a, b) => LIKELY_ORDER.indexOf(a.likelihood) - LIKELY_ORDER.indexOf(b.likelihood));  // 결론은 첫째 원인으로 정하니 가능성이 높은 것부터
  return { candidates: x.unsure ? [] : candidates, unsure: !!x.unsure || !candidates.length, unsureWhy: x.unsureWhy === "looks_ok" ? "looks_ok" : null, route: x.route, observation: x.observation || "", productGuess: x.productGuess || null, priceGuess: null, label: x.label || null, mode: "ai", model: typeof x.model === "string" ? x.model.slice(0, 60) : null };
}

// 진단 번호: 기다리는 동안 그만두거나 처음 화면으로 가면, 늦게 온 답이 화면을 바꾸지 않게 해요
let runId = 0, slowTimer = 0;
const SLOW_MS = 8000, PHOTO_MS = 30000, AI_MS = 60000;
const stopRun = () => { runId++; clearTimeout(slowTimer); S.aiBusy = false; S.slow = false; };
function within(p, ms) {
  let t;
  return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error("timeout"), { code: "timeout" })), ms); })]).finally(() => clearTimeout(t));
}
function waitScreen(patch) {
  clearTimeout(slowTimer);
  set({ step: "loading", slow: false, ...patch });
  slowTimer = setTimeout(() => { if (S.step === "loading") set({ slow: true }); }, SLOW_MS);
}

// save: 새 진단(기록 남김) / basic: 사용자가 "증상만으로 보기"를 고름 (사진 확인·AI·인터넷 없이 규칙으로만)
async function runDiagnose(save, basic) {
  if (save && !basic && canAskAi() && aiReady() && !loadAi()) return set({ step: "aiAsk", afterAi: "run" });  // 처음 한 번: AI 분석 여쭤보기
  const waitedAi = S.aiBusy;  // AI 답을 기다리다가 "기다리지 않고 보기"를 눌렀는지
  stopRun();
  S.symptom = S.symptom.trim();
  S.reported = "";
  S.saveFail = false;
  if (save) S.past = false;
  const my = runId, gone = () => my !== runId;
  const fail = (errKind) => { stopRun(); set({ step: "error", errKind, tries: (S.tries || 0) + 1, result: null }); };
  const useAi = save && !basic && canAskAi() && aiReady() && !!loadAi()?.on;
  S.aiNote = basic && waitedAi ? AI_FAIL.skipped : basic && S.media ? "사진은 확인하지 않고 증상만으로 살펴봤어요." : "";
  // AI를 쓰면 사진은 AI가 직접 봐요. 휴대폰 안 사진 확인(첫 번째는 14MB를 받느라 오래 걸리고, 바지 사진 등을 잘못 거르기도 함)이
  // 길을 막지 않게 옆에서 같이 돌리고, AI가 답을 못 줬을 때만 그 결과를 봐요. AI를 안 쓰면 예전처럼 먼저 확인해요.
  let localCheck = null;
  if (save && !basic) {
    rec?.stop();
    waitScreen({ aiBusy: false });
    if (navigator.onLine === false) { await new Promise((r) => setTimeout(r, 900)); if (gone()) return; return fail("offline"); }
    localCheck = within(photoLooksOk(S.media), PHOTO_MS).then((ok) => ({ ok, kind: "" }),
      (e) => ({ ok: true, kind: navigator.onLine === false ? "offline" : e?.message === "timeout" ? "slow" : "photo" }));
    if (!useAi) {
      const [c] = await Promise.all([localCheck, new Promise((r) => setTimeout(r, 900))]);
      if (gone()) return;
      if (c.kind) return fail(c.kind);
      if (!c.ok) { stopRun(); return set({ step: "result", tries: 0, result: { candidates: [], unsure: true, why: "photo" } }); }
    }
  }
  let result = null;
  const seen = S.media || S.labelPhoto ? "photo" : "text";  // AI가 무엇을 보고 짐작했는지 (결과 화면 안내용)
  if (useAi) {
    waitScreen({ aiBusy: true });
    try { result = aiResult(await within(askAi(), AI_MS)); if (result) result.seen = seen; }
    catch (e) { result = null; S.aiNote = AI_FAIL[navigator.onLine === false ? "offline" : e?.name === "AbortError" ? "timeout" : e?.code] || ""; }
    if (gone()) return;
    aiLeftOld();  // 횟수가 줄었거나 돌려받았을 수 있어서 다음에 다시 물어봐요
    dropAi();  // 답을 받았거나 너무 늦어서 끝난 요청
    if (!result) {
      // AI가 답을 못 줬으면 휴대폰 안 사진 확인으로. 사진을 아무도 확인하지 못했으면 값을 지어내지 않아요
      waitScreen({ aiBusy: false });
      const c = await localCheck;
      if (gone()) return;
      if (c.kind) return fail(navigator.onLine === false ? "offline" : "ai");
      if (!c.ok) { stopRun(); return set({ step: "result", tries: 0, result: { candidates: [], unsure: true, why: "photo" } }); }
    }
    stopRun();
    if (result && !result.candidates.length) return set({ step: "result", ai: null, tries: 0, result: { ...result, why: "ai" } });
    if (!result && !S.aiNote) S.aiNote = "AI가 지금 답하지 못해서 기본 방식으로 살펴봤어요. 잠시 후 다시 진단하면 AI로 볼 수 있어요.";
  } else if (!save && S.ai) result = { ...S.ai, priceGuess: null, mode: "ai" };  // 지난 AI 진단 다시 보기
  stopRun();
  S.tries = 0;
  if (!result) result = demoDiagnose(S.itemId, S.symptom === "잘 모르겠어요" ? "" : S.symptom, S.media?.audioSummary);
  if (!result.candidates.length) return set({ step: "result", result: { ...result, why: "symptom" } });
  if (!noPrice()) { S.result = result; result = { ...result, route: compute().r.route }; }  // 저장하는 수리처도 화면과 같게
  S.ai = result.mode === "ai" ? { candidates: result.candidates, route: result.route, observation: result.observation, productGuess: result.productGuess, label: result.label, seen: result.seen, model: result.model } : null;
  set({ step: "result", result });
  if (save && noPrice()) {
    // 결론·값이 없어서 서버 진단 표(verdict 필수)에는 넣지 않고 이 기기에만 남겨요
    const d = new Date(), h = loadHist(), top = faultById(result.candidates[0].faultId);
    h.unshift({ at: +d, category: S.category, date: `${d.getMonth() + 1}월 ${d.getDate()}일`, title: otherTitle(top), cause: top.name, itemId: S.itemId, otherName: S.otherName.trim(), brand: S.brand, symptom: S.symptom, age: S.age, productName: S.productName, purchase: S.purchase, ai: S.ai });
    saveHist(h);
  } else if (save) {
    const { v } = compute();
    const d = new Date();
    const h = loadHist();
    S.at = +d;
    h.unshift({ at: +d, category: S.category, date: `${d.getMonth() + 1}월 ${d.getDate()}일`, title: VERDICT_TEXT[v].title, cause: faultById(S.result.candidates[0].faultId)?.name ?? "", itemId: S.itemId, brand: S.brand, symptom: S.symptom, age: S.age, productName: S.productName, priceText: S.priceText, purchase: S.purchase, ai: S.ai });
    saveHist(h);
    if (cloudOn()) {
      // 순서: ① 진단 UUID를 여기서 먼저 만들고 ② 진단을 저장한 뒤 ③ 그 ID로 diagnose 이벤트를 남겨요.
      // 저장이 실패하면 이벤트도 남기지 않아요(행이 없으면 DB가 거부). 서버가 있는 앱에서는 ID 없이 남겨요.
      const { item, price, cost } = compute();
      const r = S.result;
      const id = crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
      h[0].key = id; saveHist(h);
      const faultIds = r.candidates.map((c) => c.faultId).slice(0, 5);
      S.saveFail = false;
      const mine = S.savePromise = CLOUD.save({ id, category: item.category, item: S.itemId, brand: S.brand === "other" ? null : S.brand, symptom: cutSymptom(S.symptom || "(증상 없음)"), age: S.age, verdict: v,
        repair_min: cost.min, repair_max: cost.max, fault_ids: faultIds, route: r.route,
        new_price_min: price.min, new_price_max: price.max, price_source: price.source, ownership: "own", rule_version: RULE_VERSION }, loadNick())
        .then((saved) => {
          if (S.savePromise === mine) S.diagId = saved;
          // 저장을 기다리는 동안 새 진단이 생겼거나 기록을 지웠을 수 있어서, 지금 목록에서 찾아 고쳐요
          saveHist(loadHist().map((x) => (x.key === id ? { ...x, id: saved } : x))); refreshCloud();
          CLOUD.logDiagnose(saved, { item_id: S.itemId, verdict: v, route: r.route, fault_ids: faultIds, mode: r.mode === "ai" ? "ai" : "demo", input_kind: S.media ? S.media.kind : "text", age_band: S.age, price_source: price.source, rule_version: RULE_VERSION }).catch(() => {});
        }, () => { if (S.savePromise !== mine) return; S.saveFail = true; const n = document.getElementById("saveNote"); if (n) n.hidden = false; });  // 실패해도 이 기기 기록은 남아요
    }
  }
}

const BACK = { s1: "home", s2: "s1", s3: "s2" };
main.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  // 비회원으로 시작하기: 닉네임 → (처음이면) 동의 화면 → 진단. 로그인·가입 화면은 없어요.
  if (d.go === "s1" && S.step === "home" && !loadNick()) set({ step: "nick", nickDraft: null, nickHint: autoNick(), afterNick: loadConsent() ? "s1" : "consent", afterConsent: "s1" });
  else if (d.go === "s1" && S.step === "home" && !loadConsent()) set({ step: "consent", afterConsent: "s1" });
  else if (d.go === "s1" || d.go === "s2" || d.go === "s3") set({ step: d.go });
  else if (d.go === "home") set({ step: "home" });
  else if (d.go === "nick") set({ step: "nick", nickDraft: null, nickHint: loadNick() || autoNick(), afterNick: "home" });
  else if (d.go === "nickOk" || d.go === "nickSkip") {
    const n = d.go === "nickSkip" ? (loadNick() || S.nickHint) : (S.nickDraft ?? loadNick()).trim();
    if (nickProblem(n)) return;
    keepNick(n);
    if (cloudOn()) CLOUD.setNickname(n).catch(() => {});
    set({ step: S.afterNick || "home", nickDraft: null });
  }
  else if (d.go === "consent") set({ step: "consent", afterConsent: "home" });
  else if (d.go === "locSet") set({ step: "loc", afterLoc: "home" });
  else if (d.go === "locOn" || d.go === "locOff") {
    keepLoc(d.go === "locOn");
    if (d.go === "locOn") { if (WX.status !== "ready") wxStart(); } else if (!loadRegion()) wxReset();
    set({ step: S.afterLoc || "home" });
  }
  else if (d.go === "locBack") set({ step: S.afterLoc || "home" });
  else if (d.go === "wxGps") { if (locOk()) wxStart(); else set({ step: "loc", afterLoc: S.step }); }
  else if (d.go === "wxRetry") wxStart();
  else if (d.go === "wxChange") { keepRegion(""); wxReset(); document.getElementById("region")?.focus(); }
  else if (d.locyes) { keepLoc(true); findNear(d.locyes); }
  else if (d.byname) { set({ near: { status: "denied", q: d.byname, places: [], byName: true } }); document.getElementById("dong")?.focus(); }
  else if (d.go === "ask") askSend();
  else if (d.go === "askConsent") set({ step: "aiAsk", afterAi: "ask" });
  else if (d.go === "aiSet") set({ step: "aiAsk", afterAi: "home" });
  else if (d.go === "aiYes" || d.go === "aiNo") {
    const was = aiWasOn();
    keepAi(d.go === "aiYes");
    if (d.go === "aiNo") dropAi();
    if (d.go === "aiNo" && was && CLOUD) CLOUD.aiWithdraw().catch(() => {});  // 서버 동의 기록에 철회 시각 남김
    if (S.afterAi === "run") runDiagnose(true); else if (S.afterAi === "ask") { set({ step: "result" }); askSend(); } else set({ step: "home" });
  }
  else if (d.go === "agree") {
    keepConsent(true); set({ step: S.afterConsent || "s1" });
    // 동의한 지금: 이 기기 세션이 있으면 다시 쓰고, 없을 때만 익명 로그인 (동의하지 않으면 계정을 만들지 않아요)
    if (CLOUD) CLOUD.start(loadNick()).then(refreshCloud, refreshCloud);
  }
  else if (d.go === "noSave") {
    // 이미 서버 저장에 동의했던 기기면: 동의를 철회하고 서버 기록을 지워요(이 기기 기록은 남김)
    const was = loadConsent()?.save === true;
    keepConsent(false); S.cloudOk = false; S.cloudHist = null;
    if (was && CLOUD) CLOUD.withdraw().catch(() => {});  // 익명 계정째 삭제 (실패하면 다음에 열 때 다시)
    set({ step: S.afterConsent || "s1" });
  }
  else if (d.go === "basic") runDiagnose(true, true);
  else if (d.go === "stop") { stopRun(); set({ step: "s3" }); }
  else if (d.go === "back") { rec?.stop(); if (S.step === "s1" && S.category) set({ category: "", itemId: "" }); else set({ step: BACK[S.step] ?? "home" }); }
  else if (d.go === "restart") { ttsStop(); dropAi(); set({ ...fresh, speaking: false, noVoice: false, step: "s1" }); }
  else if (d.go === "retry") set({ step: "s3", result: null, voted: "" });
  else if (d.go === "retake") set({ step: "s2", result: null, media: null, voted: "" });
  else if (d.go === "clearHist") { saveHist([]); S.cloudHist = []; S.clearFail = false; render(); if (cloudOn()) CLOUD.clear().then(refreshCloud, () => { S.clearFail = true; if (S.step === "home") render(); }); }
  else if (d.hist) { const x = histView()[+d.hist]; if (x) { Object.assign(S, fresh, x, { past: true, diagId: x.id || "", voted: x.voted || "" }); if (!S.category) S.category = itemById(S.itemId)?.category ?? "appliance"; runDiagnose(false); } }
  else if (d.cat) set({ category: d.cat, itemId: "", otherName: "", brand: "other", symptom: "" });
  else if (d.item) { set({ itemId: d.item, ...(d.item === S.itemId ? {} : { symptom: "", productName: "", noGuess: false }), ...(brandsFor(d.item).some((b) => b.id === S.brand) ? {} : { brand: "other" }) }); if (isOther()) document.getElementById("otherName")?.focus(); }
  else if (d.brand) set({ brand: d.brand });
  else if (d.buy) set({ purchase: d.buy });
  else if (d.go === "wrong") reportWrong();
  else if (d.go === "callView") openCall();
  else if (d.enfind) enFind(d.enfind);
  else if (d.enkind) set({ fridgeKind: d.enkind });
  else if (d.enpick) { const [who, n] = d.enpick.split(":"), b = S.energy[who]; b.pick = b.items[+n] ?? null; enPaint(); }
  else if (d.near) findNear(d.near);
  else if (d.dong) { const v = document.getElementById("dong")?.value.trim(); if (v) { set({ near: { status: "loading", q: d.dong, places: [] } }); lookupByName(d.dong, v).then((places) => set({ near: { status: "list", q: d.dong, places } }), () => set({ near: { status: "error", q: d.dong, places: [] } })); } }
  else if (d.go === "mic") toggleMic();
  else if (d.go === "share") {
    shareText(S.share).then((how) => set({ shareMsg: how === "share" ? "보냈어요." : how === "copy" ? "복사했어요. 카카오톡이나 문자에 붙여 넣으세요." : how === "cancel" ? "" : "아래 글을 길게 눌러 복사해 보내 주세요.", shareFallback: how === "fail" }));
  }
  else if (d.go === "speak") {
    if (S.speaking) { ttsStop(); set({ speaking: false }); }
    else {
      const ok = ttsSpeak(S.speech, () => set({ speaking: false }), () => set({ speaking: false, noVoice: true }));
      set({ speaking: ok, noVoice: !ok });
    }
  }
  else if (d.hint) set({ symptom: d.hint });
  else if (d.age) set({ age: d.age });
  else if (d.rep) sendReport(d.rep);
  else if (d.vote) {
    set({ voted: d.vote, voteFail: false });
    // 진단 저장이 아직 끝나지 않았으면 끝날 때까지 기다렸다가 보내요. 저장이 실패했으면 "저장하지 못했어요"를 보여요.
    if (cloudOn()) (S.diagId ? Promise.resolve() : (S.savePromise || Promise.resolve()))
      .then(() => { if (!S.diagId) throw new Error("not saved"); return CLOUD.vote(S.diagId, d.vote === "👍"); })
      .then(refreshCloud, () => set({ voteFail: true }));
  }
  else if (d.pick) document.getElementById(d.pick).click();
  else if (b.id === "run") runDiagnose(true);
});
main.addEventListener("input", (e) => {
  if (e.target.id === "askQ") { (S.ask ??= {}).q = e.target.value; return; }
  if (e.target.dataset.model) { S.energy[e.target.dataset.model].model = e.target.value; return; }
  if (e.target.id === "productName") {
    S.productName = e.target.value; S.noGuess = false;
    const n = document.getElementById("modelNote"), p = document.getElementById("modelPick");
    if (n) n.innerHTML = modelNote();
    if (p) p.value = findModel(S.itemId, S.productName, S.brand)?.model?.id ?? "";
  }
  if (e.target.id === "otherName") {
    S.otherName = e.target.value;
    document.getElementById("s1Next").disabled = !s1Ready();
    document.getElementById("s1Hint").hidden = s1Ready();
  }
  if (e.target.id === "nickInput") {
    S.nickDraft = e.target.value;
    const p = S.nickDraft.trim() ? nickProblem(S.nickDraft.trim()) : "";
    const w = document.getElementById("nickWarn"); if (w) { w.textContent = p; w.hidden = !p; }
    const ok = document.getElementById("nickOk"); if (ok) ok.disabled = !S.nickDraft.trim() || !!p;
  }
  if (e.target.id === "priceText") { S.priceText = e.target.value; document.getElementById("priceNote").innerHTML = priceNote(); }
  if (e.target.id === "symptom") {
    S.symptom = cutSymptom(e.target.value);
    symptomCount();
    const run = document.getElementById("run");
    if (run) run.disabled = !(S.media || hasSymptom());
    const hint = document.getElementById("runHint");
    if (hint) hint.hidden = !!S.media || hasSymptom();
  }
});
main.addEventListener("change", (e) => {
  if (e.target.id === "region") { if (e.target.value) { keepRegion(e.target.value); wxStart(); } return; }
  if (e.target.id === "modelPick") {
    S.productName = MODELS.find((m) => m.id === e.target.value)?.name ?? "";
    S.noGuess = !S.productName;
    // 이 기기의 지난 진단에도 고른 기종을 남겨요
    if (S.step === "result") saveHist(loadHist().map((x) => ((S.at && x.at === S.at) || (S.diagId && (x.id || x.key) === S.diagId) ? { ...x, productName: S.productName, noGuess: S.noGuess } : x)));
    render();
    document.getElementById("modelPick")?.focus({ preventScroll: true });
    return;
  }
  const f = e.target.files?.[0];
  if (!f) return;
  if (e.target.id === "file" || e.target.id === "videoFile") onFile(f, "media");
  if (e.target.id === "labelFile") onFile(f, "labelPhoto");
});

const root = document.getElementById("root");
const easyBtn = document.getElementById("easyBtn");
function applyEasy(on) {
  root.className = on ? "easy" : "";
  easyBtn.textContent = on ? "글씨 작게" : "글씨 크게";
  easyBtn.setAttribute("aria-pressed", on);
  try { localStorage.setItem("easy", on ? "1" : "0"); } catch (_) {}
}
easyBtn.onclick = () => applyEasy(root.className !== "easy");
document.getElementById("brand").onclick = () => { ttsStop(); stopRun(); dropAi(); set({ ...fresh, step: "home", speaking: false }); refreshCloud(); };
let easy = true;
try { easy = localStorage.getItem("easy") !== "0"; } catch (_) {}
applyEasy(easy);
render();
// 지난번 동의 철회 때 인터넷이 끊겨 계정 삭제가 안 됐으면 지금 다시 해요
if (CLOUD && CLOUD.pendingWithdraw() && loadConsent()?.save !== true) CLOUD.withdraw().catch(() => {});
refreshCloud();
}
