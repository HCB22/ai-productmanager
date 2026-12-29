// HTML 프로토타입 화면 (서버 없음, 데모 진단). FX = entry.ts 번들
{
const { buildSpeech, koreanVoice, speak, stopSpeaking, eWasteAnswer, mapLinks, E_WASTE_SOURCE, eWasteRules, PURCHASES, contactSteps, makerById, resolveBrand, ITEMS, COST_SOURCE, COST_DATE, faultById, itemById, repairCost, priceTable, findModel, brandsFor, E_WASTE_PICKUP, REPLACE_NOTE, replaceLinks, repairLinks, shoppingLinks, decide, VERDICT_TEXT, preparePhoto, prepareVideo, demoDiagnose, parsePrice, pickPrice, newPriceLabel, PRICE_SOURCE_TEXT } = window.FX;

const AGES = [["lt1", "1년 미만"], ["1to3", "1~3년"], ["3to5", "3~5년"], ["gt5", "5년 이상"]];
const HINTS = {
  appliance: ["전원이 안 켜져요", "이상한 소리가 나요", "금방 꺼져요", "소리가 안 나요", "안 데워져요"],
  clothing: ["지퍼가 벌어져요", "구멍이 났어요", "밑창이 떨어졌어요", "단추가 떨어졌어요", "끈이 끊어졌어요"],
};
const LIKELY = { high: "가능성 높음", medium: "가능성 보통", low: "가능성 낮음" };
const DIY = { easy: "직접 가능 · 쉬움", normal: "직접 가능 · 보통", pro: "전문가 수리" };
const ROUTE_TITLE = { service_center: "서비스센터에 맡기세요", local_shop: "동네 수리점·수선집에 맡기세요", diy: "직접 고쳐 볼 수 있어요" };

const ITEM_ICON = { earbuds: "🎧", kettle: "🫖", microwave: "📦", hairdryer: "💨", vacuum: "🧹", smartphone: "📱", rice_cooker: "🍚", fan: "🌀", airfryer: "🍟", heating_pad: "🛏️", humidifier: "💧", padding: "🧥", jeans: "👖", shirt: "👕", sneakers: "👟", dress_shoes: "👞", bag: "👜" };
const BRAND_FROM = { chip: "고르신 회사", name: "적어 주신 제품 이름", photo: "사진에서 알아본 회사" };
const won = (n) => (n === 0 ? "0원" : n < 10000 ? `${n.toLocaleString()}원` : `${Math.round(n / 1000) / 10}만원`);
const range = (a, b) => (a === b ? won(a) : `${won(a)} ~ ${won(b)}`);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const link = (l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>${l.tel ? ` · <a href="tel:${l.tel}">전화 ${l.tel}</a>` : ""}`;
const linkList = (ls) => `<ul class="links">${ls.map((l) => `<li>${link(l)}</li>`).join("")}</ul>`;

const S = { step: "home", category: "appliance", itemId: "", brand: "other", media: null, preparing: false, symptom: "", age: "1to3", productName: "", priceText: "", purchase: "unknown", result: null, voted: "", error: "", reported: false };
const main = document.getElementById("main");
const set = (patch) => { const stepChanged = patch.step && patch.step !== S.step; Object.assign(S, patch); render(); if (stepChanged) window.scrollTo({ top: 0 }); };
const reset = (step = "home") => set({ step, itemId: "", media: null, symptom: "", productName: "", priceText: "", purchase: "unknown", result: null, voted: "", error: "", reported: false });
const n = (k) => (S.category === "appliance" ? k : k - 1);

function priceNote() {
  if (!S.priceText) return "";
  const p = parsePrice(S.priceText);
  return p ? `<p class="small">${p.toLocaleString()}원으로 계산할게요.</p>` : `<p class="warn">가격을 읽지 못했어요. "3만원"이나 "30000"처럼 적어 주세요.</p>`;
}

function render() {
  if (S.step === "home") {
    main.innerHTML = `<section class="hero">
      <h1>고칠지도</h1>
      <p>고장 난 물건을 사진이나 동영상으로 찍어 보여 주세요. 고칠지 바꿀지 알려 드리고, 맡길 곳까지 이어 드려요.</p>
      <button class="btn btn-primary" data-go="input">진단 시작하기</button>
      <p class="small">지금은 소형 가전과 옷·신발·가방을 진단할 수 있어요.</p></section>`;
  } else if (S.step === "input") {
    const m = S.media;
    main.innerHTML = `<h1>무엇이 고장 났나요?</h1>
      <div class="section"><div class="step">1. 종류를 골라 주세요</div>
        <div class="grid">
          <button class="chip" data-cat="appliance" aria-pressed="${S.category === "appliance"}">소형 가전</button>
          <button class="chip" data-cat="clothing" aria-pressed="${S.category === "clothing"}">옷·신발·가방</button>
        </div>
        <div class="grid">${ITEMS.filter((i) => i.category === S.category).map((i) => `<button class="chip" data-item="${i.id}" aria-pressed="${S.itemId === i.id}"><span aria-hidden="true">${ITEM_ICON[i.id] ?? ""} </span>${i.name}</button>`).join(" ")}</div>
      </div>
      ${S.category === "appliance" ? `<div class="section"><div class="step">2. 어느 회사 제품인가요?</div>
        <div class="chips">${brandsFor(S.itemId).map((b) => `<button class="chip" data-brand="${b.id}" aria-pressed="${S.brand === b.id}">${b.name}</button>`).join(" ")}</div></div>` : ""}
      <div class="section"><div class="step">${n(3)}. 사진이나 동영상을 올려 주세요</div>
        <p class="small">${S.category === "clothing" ? "옷·신발·가방은 망가진 곳이 잘 보이게 사진 한 장이면 충분해요." : "이상한 소리가 나면 소리가 들리게 동영상(30초 이내)으로 찍어 주세요."}</p>
        <button class="drop" data-pick="1" ${S.preparing ? "disabled" : ""}>${S.preparing ? "동영상을 살펴보는 중이에요…" : m ? "다른 사진·동영상으로 바꾸기" : "사진·동영상 찍기 또는 고르기"}</button>
        <input id="file" type="file" accept="image/*,video/*" hidden>
        ${m ? `<div class="preview">${m.kind === "video" ? `<video src="${m.previewUrl}" controls playsinline></video>` : `<img src="${m.previewUrl}" alt="올린 사진">`}
          ${m.kind === "video" ? `<p class="small">장면 ${m.images.filter((x) => x.type === "image/jpeg").length}컷과 소리를 분석했어요. ${m.audioSummary ? "소리: " + esc(m.audioSummary) : "소리를 읽지 못했어요."}</p>
          ${m.images.filter((x) => x.type === "image/png").map((x) => `<p class="small">${esc(x.label)}</p><img class="spec" src="data:image/png;base64,${x.data}" alt="소리 스펙트로그램">`).join("")}` : ""}</div>` : ""}
        <p class="small">사진·동영상은 이 기기 안에서만 분석하고 어디에도 보내지 않아요.</p>
      </div>
      <div class="section"><div class="step">${n(4)}. 어떤 증상인가요? (선택)</div>
        <div class="chips">${HINTS[S.category].map((h) => `<button class="chip" data-hint="${h}" aria-pressed="${S.symptom === h}">${h}</button>`).join(" ")}</div>
        <textarea id="symptom" maxlength="300" placeholder="예: 세탁기 탈수할 때 덜컹덜컹 소리가 나요">${esc(S.symptom)}</textarea>
      </div>
      <div class="section"><div class="step">${n(5)}. 산 지 얼마나 됐나요?</div>
        <div class="chips">${AGES.map(([id, l]) => `<button class="chip" data-age="${id}" aria-pressed="${S.age === id}">${l}</button>`).join(" ")}</div>
      </div>
      <div class="section"><div class="step">${n(6)}. 제품 이름과 산 가격 (선택, 건너뛰어도 돼요)</div>
        <p class="small">AI가 사진에서 제품을 먼저 알아보려고 해요. 알고 계시면 적어 주세요. 가격을 적으면 그 가격으로 수리비와 비교해요.</p>
        <label class="field">제품 이름·모델명<input id="productName" type="text" maxlength="80" value="${esc(S.productName)}" placeholder="${S.category === "appliance" ? "예: 삼성 비스포크 제트 VS20A956" : "예: 나이키 에어포스 1"}"></label>
        <label class="field">산 가격<input id="priceText" type="text" inputmode="numeric" maxlength="12" value="${esc(S.priceText)}" placeholder="예: 3만원"></label>
        <div id="priceNote">${priceNote()}</div>
        ${S.category === "appliance" ? `<p>어디서 샀나요?</p><div class="chips">${PURCHASES.map((p) => `<button class="chip" data-buy="${p.id}" aria-pressed="${S.purchase === p.id}">${p.label}</button>`).join(" ")}</div>` : ""}
      </div>
      ${S.error ? `<p class="warn">${esc(S.error)}</p>` : ""}
      <button class="btn btn-primary" id="run" ${S.itemId && !S.preparing && (S.media || S.symptom) ? "" : "disabled"}>진단하기</button>`;
  } else if (S.step === "loading") {
    main.innerHTML = `<p class="spinner">${S.media?.kind === "video" ? "동영상 장면과 소리를 살펴보고 있어요…" : "살펴보고 있어요…"}</p>`;
  } else {
    const r = S.result, item = itemById(S.itemId), top = faultById(r.candidates[0].faultId);
    const who = resolveBrand(S.brand, S.productName, r.productGuess ?? "");
    const model = findModel(item.id, S.productName, who.brand) ?? findModel(item.id, r.productGuess, who.brand);
    const cost = repairCost(top, who.brand, model);
    const price = pickPrice(priceTable(item, who.brand, model), parsePrice(S.priceText), r.priceGuess);
    const v = decide({ diy: top.diy, repairMax: cost.max, newPriceMin: price.min, newPriceMax: price.max, age: S.age });
    const steps = contactSteps({ brand: who.brand, itemId: item.id, category: item.category, label: r.label, purchase: S.purchase });
    const replacing = v === "replace";
    let todo, more;
    if (replacing && item.category === "appliance") {
      todo = eWasteAnswer(item.id, item.name);
      more = `<ul class="list">${eWasteRules(item.id).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${linkList(replaceLinks("appliance"))}<p class="small">출처: ${link(E_WASTE_SOURCE)}</p>`;
    } else if (replacing) {
      todo = { text: REPLACE_NOTE.clothing, action: replaceLinks("clothing")[0] };
      more = linkList(replaceLinks("clothing").slice(1));
    } else if (r.route === "diy") {
      todo = { text: `직접 고쳐 볼 수 있어요. ${top.check}` };
      more = `${top.supplies?.length ? `<ul class="supplies">${top.supplies.map((s) => `<li><strong>${esc(s)}</strong> 사러 가기: ${shoppingLinks(s).map(link).join(" · ")}</li>`).join("")}</ul>` : ""}
        <p class="small">직접 하기 어려우면 근처 ${item.category === "clothing" ? (["sneakers", "dress_shoes"].includes(item.id) ? "구두 수선집" : "수선집") : "수리점"}에 맡기세요.</p>${linkList(repairLinks("local_shop", who.brand, item.id, item.category))}`;
    } else if (r.route === "service_center" && item.category === "appliance") {
      const s0 = steps[0];
      todo = s0.id === "maker" ? { text: `${s0.title.replace(/^[①-⑥]\s*/, "")}에 전화하세요.`, action: s0.links[0] }
        : { text: "제품 뒤나 밑면 라벨에 적힌 회사 번호로 전화하세요. 라벨이 없으면 근처 수리점에 맡기세요.", action: mapLinks(item.id)[0] };
      more = `${steps.map((st) => `<div class="contact-step"><h3>${esc(st.title)}</h3>${st.note ? `<p class="small">${esc(st.note)}</p>` : ""}${st.links.length ? linkList(st.links) : ""}</div>`).join("")}
        ${S.reported ? `<p class="small">알려 주셔서 고마워요. 확인해서 고칠게요.</p>` : `<button class="btn btn-secondary" data-go="wrong">전화번호가 틀렸어요</button>`}
        <p class="small">실제 앱에서는 "내 위치에서 가까운 곳 찾기"로 근처 센터 목록을 보여 줘요.</p>`;
    } else {
      const ls = repairLinks(r.route, who.brand, item.id, item.category);
      todo = { text: ROUTE_TITLE[r.route], action: ls[0] };
      more = linkList(ls.slice(1));
    }
    const big = (l) => l.tel
      ? `<a class="btn btn-primary big" href="tel:${l.tel}">📞 전화 걸기 ${l.tel}</a><p class="small">${esc(l.label)} · <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">홈페이지</a></p>`
      : `<a class="btn btn-primary big" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`;
    S.speech = buildSpeech({ title: VERDICT_TEXT[v].title, detail: top.safety ? `조심하세요. ${top.safety}` : undefined, action: todo.text,
      contact: todo.action?.tel ? `${todo.action.label.replace(/\(.*?\)/g, "")}, 전화 ${todo.action.tel}` : undefined });
    main.innerHTML = `<div class="section"><button class="btn btn-primary big" data-go="speak">${S.speaking ? "⏹ 그만 읽기" : "🔊 결과 읽어 주기"}</button>${S.noVoice ? `<p class="small">이 기기에는 한국어 읽기 음성이 없어요. 휴대폰 설정에서 '텍스트 음성 변환'에 한국어를 추가해 주세요.</p>` : ""}</div>
      <section class="verdict">
        <div class="label">${item.name} 진단 결과</div>
        <h1>${VERDICT_TEXT[v].title}</h1><p>${VERDICT_TEXT[v].sub}</p>
        <div class="compare"><div class="cell">고치는 값${cost.basis && !cost.more ? ` (${cost.basis} 기준)` : ""}: <strong>${range(cost.min, cost.max)}</strong></div>${cost.more ? `<div class="cell">${cost.more.label}: <strong>${range(cost.more.min, cost.more.max)}</strong></div>` : ""}
        <div class="cell">${newPriceLabel(price.source)}: <strong>${range(price.min, price.max)}</strong></div></div>
        ${top.safety ? `<p class="warn">⚠️ ${top.safety}</p>` : ""}</section>
      <section class="section todo"><h2>지금 할 일</h2><p class="answer">${esc(todo.text)}</p>${todo.action ? big(todo.action) : ""}
        ${who.from !== "none" && r.route === "service_center" && !replacing ? `<p class="small">${BRAND_FROM[who.from]}: ${esc(makerById(who.brand).name)}</p>` : ""}</section>
      <details class="section"><summary>다른 방법 보기</summary>${more}</details>
      <details class="section"><summary>자세히 보기 (원인·제품)</summary>
        ${r.productGuess ? `<p>AI가 알아본 제품: <strong>${esc(r.productGuess)}</strong> (추정)</p>` : S.productName ? `<p>적어 주신 제품: <strong>${esc(S.productName)}</strong></p>` : `<p>이 프로토타입은 사진으로 제품을 알아보지 않아요.</p>`}
        ${r.observation ? `<p>분석 내용: ${esc(r.observation)}</p>` : ""}
        <ul class="list">${r.candidates.map((c) => { const f = faultById(c.faultId);
          return `<li><div><strong>${f.name}</strong> · ${LIKELY[c.likelihood]} · ${DIY[f.diy]}</div><div>${esc(c.reason)}</div><div>확인 방법: ${f.check}</div>${f.safety ? `<div class="warn">⚠️ ${f.safety}</div>` : ""}</li>`; }).join("")}</ul>
        <p class="small">값 근거: ${PRICE_SOURCE_TEXT[price.source]} · 고치는 값: ${cost.source ?? `${COST_SOURCE}, ${COST_DATE}`}</p>
        <p class="small">AI 추정이라 실제와 다를 수 있어요. 전화번호는 공식 홈페이지에서 다시 확인해 주세요. 이 HTML 프로토타입은 서버 없이 증상 글자와 소리 수치로만 추정해요.</p>
        <button class="btn btn-secondary" data-go="retry">제품 이름·가격 고쳐서 다시 진단</button></details>
      <div class="section"><div>도움이 됐나요?</div><div class="feedback">${["👍", "👎"].map((x) => `<button class="chip big-chip" data-vote="${x}" aria-pressed="${S.voted === x}" ${S.voted ? "disabled" : ""}>${x}</button>`).join(" ")}</div>
      ${S.voted ? `<p class="small">의견 고마워요!</p>` : ""}</div>
      <button class="btn btn-secondary big" data-go="restart">다른 물건 진단하기</button>`;
  }
}

async function onFile(f) {
  set({ preparing: true, error: "" });
  try {
    set({ media: f.type.startsWith("video/") ? await prepareVideo(f) : await preparePhoto(f), preparing: false });
  } catch (e) {
    set({ preparing: false, error: e?.message || "파일을 읽을 수 없어요." });
  }
}

main.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.go === "input") set({ step: "input" });
  else if (d.go === "restart") { stopSpeaking(); set({ speaking: false, noVoice: false }); reset("input"); }
  else if (d.go === "retry") set({ step: "input", result: null, voted: "" });
  else if (d.cat) set({ category: d.cat, itemId: "", symptom: "" });
  else if (d.item) set({ itemId: d.item, ...(brandsFor(d.item).some((b) => b.id === S.brand) ? {} : { brand: "other" }) });
  else if (d.brand) set({ brand: d.brand });
  else if (d.buy) set({ purchase: d.buy });
  else if (d.go === "wrong") set({ reported: true });
  else if (d.go === "speak") {
    if (S.speaking) { stopSpeaking(); set({ speaking: false }); }
    else {
      const go = () => { const ok = speak(S.speech, () => set({ speaking: false })); set({ speaking: ok, noVoice: !ok }); };
      if (koreanVoice()) go(); else if ("speechSynthesis" in window) { speechSynthesis.getVoices(); setTimeout(go, 400); } else set({ noVoice: true });
    }
  }
  else if (d.hint) set({ symptom: d.hint });
  else if (d.age) set({ age: d.age });
  else if (d.vote) set({ voted: d.vote });
  else if (d.pick) document.getElementById("file").click();
  else if (b.id === "run") {
    set({ step: "loading" });
    setTimeout(() => set({ step: "result", result: demoDiagnose(S.itemId, S.symptom, S.media?.audioSummary) }), 900);
  }
});
main.addEventListener("input", (e) => {
  if (e.target.id === "productName") S.productName = e.target.value;
  if (e.target.id === "priceText") { S.priceText = e.target.value; document.getElementById("priceNote").innerHTML = priceNote(); }
  if (e.target.id === "symptom") {
    S.symptom = e.target.value;
    const run = document.getElementById("run");
    if (run) run.disabled = !(S.itemId && !S.preparing && (S.media || S.symptom));
  }
});
main.addEventListener("change", (e) => {
  if (e.target.id === "file" && e.target.files[0]) onFile(e.target.files[0]);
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
document.getElementById("brand").onclick = () => reset();
let easy = true;
try { easy = localStorage.getItem("easy") !== "0"; } catch (_) {}
applyEasy(easy);
render();
}
