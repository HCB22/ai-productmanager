"use client";

import { useEffect, useRef, useState } from "react";
import { COST_DATE, COST_SOURCE, ITEMS, faultById, itemById, priceTable, repairCost, type Category } from "@/data/faults";
import { findModel } from "@/data/models";
import { costRows } from "@/lib/costs";
import { E_WASTE_SOURCE, REPLACE_NOTE, eWasteAnswer, eWasteRules, makerById, mapLinks, replaceLinks, repairLinks, brandsFor, resolveBrand, shoppingLinks, type Brand, type Link } from "@/data/repair-links";
import { PURCHASES, contactSteps, type ContactStep, type Purchase } from "@/lib/contacts";
import { OWNERSHIPS, OWNERSHIP_NOTICE, effectiveOwnership, landlordMessage, routeFor, type Ownership } from "@/lib/ownership";
import { buildShareText, shareText } from "@/lib/share";
import { AI_NOTICE } from "@/lib/ai-notice";
import { buildSpeech, koreanVoice, speak, stopSpeaking } from "@/lib/speech";
import { recommend } from "@/lib/recommend";
import { firstChecks, isDanger } from "@/lib/checks";
import { SYMPTOM_CHIPS } from "@/data/symptom-words";
import { decide, routeForVerdict, VERDICT_TEXT, type AgeBand, type Verdict } from "@/lib/verdict";
import { preparePhoto, prepareVideo, type Prepared } from "@/lib/media";
import type { DiagnoseResult } from "@/lib/diagnose";
import { newPriceLabel, parsePrice, pickPrice, PRICE_SOURCE_TEXT } from "@/lib/price";

type Step = "home" | "input" | "loading" | "result" | "error";

const AGES: { id: AgeBand; label: string }[] = [
  { id: "lt1", label: "1년 미만" },
  { id: "1to3", label: "1~3년" },
  { id: "3to5", label: "3~5년" },
  { id: "gt5", label: "5년 이상" },
];
const LIKELY = { high: "가능성 높음", medium: "가능성 보통", low: "가능성 낮음" } as const;
const DIY = { easy: "직접 가능 · 쉬움", normal: "직접 가능 · 보통", pro: "전문가 수리" } as const;
const ROUTE_TITLE = { service_center: "서비스센터에 맡기세요", local_shop: "동네 수리점·수선집에 맡기세요", diy: "직접 고쳐 볼 수 있어요" } as const;

// 글을 읽기 어려운 분도 고를 수 있게 그림과 함께
const ITEM_ICON: Record<string, string> = {
  earbuds: "🎧", kettle: "🫖", microwave: "📦", hairdryer: "💨", vacuum: "🧹", smartphone: "📱", rice_cooker: "🍚", fan: "🌀", airfryer: "🍟", heating_pad: "🛏️", humidifier: "💧",
  padding: "🧥", jeans: "👖", shirt: "👕", sneakers: "👟", dress_shoes: "👞", bag: "👜",
};
const BRAND_FROM = { chip: "고르신 회사", name: "적어 주신 제품 이름", photo: "사진(라벨·로고)에서 알아본 회사", none: "" } as const;

const won = (n: number) => (n === 0 ? "0원" : n < 10000 ? `${n.toLocaleString()}원` : `${(Math.round(n / 1000) / 10).toLocaleString()}만원`);
const range = (a: number, b: number) => (a === b ? won(a) : `${won(a)} ~ ${won(b)}`);

const SHARE_RESULT = {
  share: "보냈어요.",
  copy: "글을 복사했어요. 카카오톡이나 문자 창에 길게 눌러 붙여 넣어 주세요.",
  fail: "보내기가 안 돼요. 화면을 캡처해서 보내 주세요.",
} as const;

function send(kind: "helpful" | "next_action" | "share" | "wrong_number", body: Record<string, string>) {
  fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ...body }) }).catch(() => {});
}

function LinkList({ links, onClick }: { links: Link[]; onClick: (label: string) => void }) {
  return (
    <ul className="links">
      {links.map((l) => (
        <li key={l.url}>
          <a href={l.url} target="_blank" rel="noopener noreferrer" onClick={() => onClick(l.label)}>{l.label}</a>
          {l.tel && (
            <> · <a href={`tel:${l.tel}`} onClick={() => onClick(`tel ${l.label}`)}>전화 {l.tel}</a></>
          )}
        </li>
      ))}
    </ul>
  );
}

// 큰 버튼 하나: 전화가 있으면 전화 걸기, 아니면 링크 열기
function BigAction({ link, onClick }: { link: Link; onClick: (label: string) => void }) {
  const isTel = !!link.tel;
  return (
    <>
      <a className="btn btn-primary big" href={isTel ? `tel:${link.tel}` : link.url}
        {...(isTel ? {} : { target: "_blank", rel: "noopener noreferrer" })}
        onClick={() => onClick(isTel ? `tel ${link.label}` : link.label)}>
        {isTel ? `📞 전화 걸기 ${link.tel}` : link.label}
      </a>
      {isTel && <p className="small">{link.label} · <a href={link.url} target="_blank" rel="noopener noreferrer" onClick={() => onClick(link.label)}>홈페이지</a></p>}
    </>
  );
}

// 🔊 읽어 주기 (다시 누르면 멈춤). 한국어 음성이 없는 기기에서는 안내만
function ReadAloud({ text }: { text: string }) {
  const [playing, setPlaying] = useState(false);
  const [noVoice, setNoVoice] = useState(false);
  useEffect(() => () => stopSpeaking(), []);
  function toggle() {
    if (playing) { stopSpeaking(); setPlaying(false); return; }
    // 음성 목록이 늦게 오는 브라우저가 있어 한 번 더 기다림
    const go = () => { const ok = speak(text, () => setPlaying(false)); setPlaying(ok); setNoVoice(!ok); };
    if (koreanVoice()) go();
    else if (typeof window !== "undefined" && "speechSynthesis" in window) { window.speechSynthesis.getVoices(); setTimeout(go, 400); }
    else setNoVoice(true);
  }
  return (
    <div className="section">
      <button className="btn btn-primary big" onClick={toggle} aria-pressed={playing}>{playing ? "⏹ 그만 읽기" : "🔊 결과 읽어 주기"}</button>
      {noVoice && <p className="small" role="status">이 기기에는 한국어 읽기 음성이 없어요. 휴대폰 설정에서 &apos;텍스트 음성 변환&apos;에 한국어를 추가해 주세요.</p>}
    </div>
  );
}

interface Place { name: string; address: string; phone: string | null; url: string; distanceM: number | null }

// 내 위치로 가까운 서비스센터·수리점 찾기 (위치는 버튼을 누를 때만 묻고, 저장하지 않음)
function NearbyFinder({ brand, onClick }: { brand: Brand; onClick: (label: string) => void }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "fallback">("idle");
  const [places, setPlaces] = useState<Place[]>([]);
  function find() {
    onClick("nearby_find");
    if (!navigator.geolocation) return setState("fallback");
    setState("loading");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const q = new URLSearchParams({ brand, lat: pos.coords.latitude.toFixed(4), lng: pos.coords.longitude.toFixed(4) });
          const json = await (await fetch(`/api/centers?${q}`)).json();
          if (json.fallback || !json.places?.length) return setState("fallback");
          setPlaces(json.places);
          setState("done");
        } catch {
          setState("fallback");
        }
      },
      () => setState("fallback"),
      { timeout: 10000, maximumAge: 600000 },
    );
  }
  return (
    <div className="nearby">
      {state === "idle" && <button className="btn btn-secondary" onClick={find}>내 위치에서 가까운 곳 찾기</button>}
      {state === "loading" && <p className="small" role="status">가까운 곳을 찾고 있어요…</p>}
      {state === "done" && (
        <ul className="links">
          {places.map((p) => (
            <li key={p.url}>
              <a href={p.url} target="_blank" rel="noopener noreferrer" onClick={() => onClick("nearby_place")}>{p.name}</a>
              {p.distanceM !== null && <> · {p.distanceM < 1000 ? `${p.distanceM}m` : `${(p.distanceM / 1000).toFixed(1)}km`}</>}
              {p.phone && <> · <a href={`tel:${p.phone}`} onClick={() => onClick("nearby_tel")}>전화 {p.phone}</a></>}
              <div className="small">{p.address}</div>
            </li>
          ))}
        </ul>
      )}
      {state === "fallback" && (
        <p className="small" role="status">지금은 가까운 곳 목록을 불러오지 못했어요. 아래 지도 검색을 눌러 주세요.</p>
      )}
      {state === "done" && <p className="small">카카오맵 장소 정보예요. 영업시간은 전화로 확인해 주세요.</p>}
    </div>
  );
}

function ContactSteps({ steps, brand, onClick, onWrong }: { steps: ContactStep[]; brand: Brand; onClick: (label: string) => void; onWrong: () => void }) {
  const [reported, setReported] = useState(false);
  return (
    <>
      {steps.map((st) => (
        <div key={st.id} className="contact-step">
          <h3>{st.title}</h3>
          {st.note && <p className="small">{st.note}</p>}
          {st.id === "nearby" && <NearbyFinder brand={brand} onClick={onClick} />}
          {st.links.length > 0 && <LinkList links={st.links} onClick={onClick} />}
        </div>
      ))}
      {reported ? (
        <p className="small" role="status">알려 주셔서 고마워요. 확인해서 고칠게요.</p>
      ) : (
        <button className="btn btn-secondary" onClick={() => { setReported(true); onWrong(); }}>전화번호가 틀렸어요</button>
      )}
    </>
  );
}

export default function Home() {
  const [easy, setEasy] = useState(true);
  const [step, setStep] = useState<Step>("home");
  const [category, setCategory] = useState<Category>("appliance");
  const [itemId, setItemId] = useState("");
  const [brand, setBrand] = useState<Brand>("other");
  const [media, setMedia] = useState<Prepared | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [symptom, setSymptom] = useState("");
  const [age, setAge] = useState<AgeBand>("1to3");
  const [productName, setProductName] = useState("");
  const [purchase, setPurchase] = useState<Purchase>("unknown");
  const [labelPhoto, setLabelPhoto] = useState<Prepared | null>(null);
  const [priceText, setPriceText] = useState("");
  const [result, setResult] = useState<DiagnoseResult | null>(null);
  const [error, setError] = useState("");
  const [voted, setVoted] = useState("");
  const [ownership, setOwnership] = useState<Ownership>("own");
  const [shared, setShared] = useState<"" | keyof typeof SHARE_RESULT>("");
  const [copiedMsg, setCopiedMsg] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const labelRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // 주 사용자가 어르신이라 큰 글씨가 기본
    setEasy(localStorage.getItem("easy") !== "0");
  }, []);
  useEffect(() => {
    localStorage.setItem("easy", easy ? "1" : "0");
  }, [easy]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  const reset = (to: Step = "home") => {
    setStep(to);
    setItemId("");
    setMedia(null);
    setSymptom("");
    setProductName("");
    setPurchase("unknown");
    setLabelPhoto(null);
    setPriceText("");
    setResult(null);
    setError("");
    setVoted("");
    setOwnership("own");
    setShared("");
    setCopiedMsg(false);
  };

  async function onFile(f: File) {
    setError("");
    setPreparing(true);
    try {
      setMedia(f.type.startsWith("video/") ? await prepareVideo(f) : await preparePhoto(f));
    } catch (e) {
      setError(e instanceof Error ? e.message : "파일을 읽을 수 없어요.");
    } finally {
      setPreparing(false);
    }
  }

  async function onLabel(f: File) {
    setError("");
    try {
      setLabelPhoto(await preparePhoto(f));
    } catch (e) {
      setError(e instanceof Error ? e.message : "사진을 읽을 수 없어요.");
    }
  }

  const userPrice = parsePrice(priceText);

  async function run() {
    setStep("loading");
    setError("");
    try {
      const res = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, symptom, age, brand, productName, price: userPrice ?? undefined, ownership: effectiveOwnership(category, ownership), kind: media?.kind, media: [...(media?.images ?? []), ...(labelPhoto?.images.slice(0, 1).map((m) => ({ ...m, label: "제품 라벨(명판) 사진" })) ?? [])], audioSummary: media?.audioSummary }),
      });
      const json = await res.json().catch(() => null);
      // 사진이 너무 크거나 요청이 잘못됐을 때는 입력 화면에서 고칠 수 있게
      if (res.status === 400 || res.status === 413) {
        setError(json?.error ?? "사진을 다시 골라 주세요.");
        setStep("input");
        return;
      }
      if (!res.ok || !json || !Array.isArray(json.candidates)) throw new Error("server");
      setResult(json);
      setStep("result");
    } catch {
      // 인터넷이 끊겼거나 AI 진단이 실패: 값을 지어내지 않고 다시 시도 화면으로
      setResult(null);
      setStep("error");
    }
  }

  // 사진을 알아보지 못했을 때 사진만 지우고 다시 찍게
  const retake = () => {
    setResult(null);
    setMedia(null);
    setVoted("");
    setStep("input");
  };

  const item = itemById(itemId);
  // 회사: 고른 칩 > 적은 제품 이름 > 라벨의 제조원 > AI가 사진에서 알아본 제품
  const who = resolveBrand(brand, productName, [result?.label?.maker, result?.productGuess].filter(Boolean).join(" "));
  const top = result?.candidates[0] ? faultById(result.candidates[0].faultId) : undefined;
  const danger = !!item && isDanger(item.category, symptom); // 탄 냄새·불꽃이면 직접 고치라고 하지 않음
  const model = item ? findModel(item.id, productName, who.brand) ?? findModel(item.id, result?.productGuess, who.brand) : null; // 휴대폰·이어폰은 기종별 수리비
  const price = item ? pickPrice(priceTable(item, who.brand, model), userPrice, result?.priceGuess) : null;
  const cost = top ? repairCost(top, who.brand, model) : null;
  const verdict: Verdict | null =
    item && top && cost && price ? decide({ diy: danger ? "pro" : top.diy, repairMax: cost.max, newPriceMin: price.min, newPriceMax: price.max, age }) : null;
  const track = (label: string) => send("next_action", { itemId, verdict: verdict ?? "unsure", value: label });

  // 소유 형태는 결론 규칙보다 먼저 (월세 옵션 → 집주인, 렌탈 → 렌탈 회사 AS·직접 고치기 숨김)
  const own = item ? effectiveOwnership(item.category, ownership) : "own";
  const notice = own === "own" ? null : OWNERSHIP_NOTICE[own];
  // "지금 할 일"이 결론과 어긋나지 않게 맞춘 뒤, 렌탈이면 직접 고치기를 막음
  const route = result ? routeFor(verdict && top && item ? routeForVerdict(verdict, result.route, danger ? { diy: "pro" } : top, item.category) : result.route, own) : "service_center";
  const checks = item && result && own === "own" ? firstChecks({ category: item.category, itemId: item.id, symptom, fault: top }) : [];
  const shownVerdict: Verdict | null = verdict === "diy" && own === "rental_sub" ? "repair" : verdict;

  const steps = item ? contactSteps({ brand: who.brand, itemId: item.id, category: item.category, label: result?.label, purchase }) : [];

  const replacing = verdict === "replace" && own === "own";
  const title = notice ? notice.title : danger ? "바로 끄고 쓰지 마세요" : replacing ? "바꾸기 전에 먼저 확인해 보세요" : shownVerdict ? VERDICT_TEXT[shownVerdict].title : "사진을 다시 찍어 주세요";
  // 지금 할 일 한 줄 + 큰 버튼 하나
  const todo: { text: string; action?: Link } = !item || !result ? { text: "" }
    : own === "rental_option" ? { text: "고치기 전에 집주인에게 먼저 알려 주세요." }
    : replacing && item.category === "appliance" ? eWasteAnswer(item.id, item.name)
    : replacing ? { text: REPLACE_NOTE.clothing, action: replaceLinks("clothing")[0] }
    : route === "diy" && top ? { text: "직접 고쳐 볼 수 있어요. 위 확인부터 차례로 해 보세요." }
    : route === "service_center" && item.category === "appliance"
      ? steps[0].id === "maker" ? { text: `${steps[0].title.replace(/^[①-⑥]\s*/, "")}에 전화하세요.`, action: steps[0].links[0] }
      : steps[0].links[0]?.tel ? { text: `라벨에 적힌 ${result.label?.maker ?? "회사"}에 전화하세요. 라벨 번호와 맞는지 먼저 봐 주세요.`, action: steps[0].links[0] }
      : { text: "제품 뒤나 밑면 라벨에 적힌 회사 번호로 전화하세요. 라벨이 없으면 근처 수리점에 맡기세요.", action: mapLinks(item.id)[0] }
    : { text: ROUTE_TITLE[route], action: repairLinks(route, who.brand, item.id, item.category)[0] };
  // 진단이 안 될 때도 보여 줄 연결 버튼: 가전은 서비스센터, 옷·신발·가방은 수선집
  const helpLink: Link | undefined = !item ? undefined
    : item.category === "appliance" ? (steps[0]?.id === "maker" ? steps[0].links[0] : mapLinks(item.id)[0])
    : repairLinks("local_shop", who.brand, item.id, item.category)[0];
  const helpLabel = item?.category === "appliance" ? "서비스센터 연결" : "수선집 찾기";

  // 렌탈·월세 옵션은 연락할 곳이 따로 있어서 추천을 보여 주지 않음
  const rec = item && top && own === "own" ? recommend({ verdict, route, fault: top, itemId: item.id, danger }) : null;
  const speechText = item && result ? buildSpeech({
    title,
    detail: [rec && `${rec.title}. ${rec.reason}`, top?.safety && `조심하세요. ${top.safety}`, checks.length && `먼저 확인해 보세요. ${checks.join(" ")}`].filter(Boolean).join(" ") || undefined,
    action: replacing ? `그래도 그대로면, ${VERDICT_TEXT.replace.title}. ${todo.text}` : todo.text,
    contact: todo.action?.tel ? `${todo.action.label.replace(/\(.*?\)/g, "")}, 전화 ${todo.action.tel}` : undefined,
  }) : "";

  async function onShare() {
    if (!item) return;
    const maker = route === "service_center" && item.category === "appliance" ? makerById(who.brand) : undefined;
    const labelTel = route === "service_center" && item.category === "appliance" && !maker ? result?.label?.tel : null;
    const contact =
      own === "rental_option" ? { name: "집주인" }
      : own === "rental_sub" ? { name: "렌탈 회사 고객센터 (계약서·앱에 있어요)" }
      : maker ? { name: maker.center, tel: maker.verified ? maker.tel : undefined }
      : labelTel ? { name: `${result?.label?.maker ?? "제조원"} (라벨에서 읽은 번호)`, tel: labelTel }
      : undefined;
    const text = buildShareText({
      itemName: item.name,
      symptom,
      title: notice?.title ?? (shownVerdict ? VERDICT_TEXT[shownVerdict].title : "사진을 다시 찍어 주세요"),
      repairRange: cost ? range(cost.min, cost.max) : undefined,
      priceLabel: price ? newPriceLabel(price.source) : undefined,
      priceRange: top && price ? range(price.min, price.max) : undefined,
      cause: top?.name,
      note: checks.length ? `먼저 확인할 것: ${checks.join(" ")}` : undefined,
      contact,
      ai: result?.mode === "ai",
    });
    const r = await shareText(text);
    if (r === "cancel") return;
    setShared(r);
    if (r !== "fail") send("share", { itemId, verdict: verdict ?? "unsure", value: r });
  }

  return (
    <div className={easy ? "easy" : ""}>
      <nav className="nav">
        <button className="brand" onClick={() => reset()}>고칠지도</button>{" "}
        <button className="toggle" aria-pressed={easy} onClick={() => setEasy(!easy)}>
          {easy ? "글씨 작게" : "글씨 크게"}
        </button>
      </nav>

      <main>
        {step === "home" && (
          <section className="hero">
            <h1>고칠지도</h1>
            <p>고장 난 물건을 사진이나 동영상으로 찍어 보여 주세요. 고칠지 바꿀지 알려 드리고, 맡길 곳까지 이어 드려요.</p>
            <button className="btn btn-primary" onClick={() => setStep("input")}>진단 시작하기</button>
            <p className="small">지금은 소형 가전과 옷·신발·가방을 진단할 수 있어요.</p>
          </section>
        )}

        {step === "input" && (
          <>
            <h1>무엇이 고장 났나요?</h1>
            <div className="section">
              <div className="step">1. 종류를 골라 주세요</div>
              <div className="grid">
                {(["appliance", "clothing"] as Category[]).map((c) => (
                  <button key={c} className="chip" aria-pressed={category === c} onClick={() => { setCategory(c); setItemId(""); }}>
                    {c === "appliance" ? "소형 가전" : "옷·신발·가방"}
                  </button>
                ))}
              </div>
              <div className="grid">
                {ITEMS.filter((i) => i.category === category).map((i) => (
                  <button key={i.id} className="chip" aria-pressed={itemId === i.id} onClick={() => { if (i.id !== itemId) setSymptom(""); if (!brandsFor(i.id).some((b) => b.id === brand)) setBrand("other"); setItemId(i.id); }}><span aria-hidden="true">{ITEM_ICON[i.id]} </span>{i.name}</button>
                ))}
              </div>
            </div>

            {category === "appliance" && (
              <div className="section">
                <div className="step">2. 어느 회사 제품인가요?</div>
                <div className="chips">
                  {brandsFor(itemId).map((b) => (
                    <button key={b.id} className="chip" aria-pressed={brand === b.id} onClick={() => setBrand(b.id)}>{b.name}</button>
                  ))}
                </div>
              </div>
            )}

            {category === "appliance" && (
              <div className="section">
                <div className="step">3. 이 물건은요?</div>
                <div className="chips">
                  {OWNERSHIPS.map((o) => (
                    <button key={o.id} className="chip" aria-pressed={ownership === o.id} onClick={() => setOwnership(o.id)}>{o.label}</button>
                  ))}
                </div>
                <p className="small">월세 집에 딸린 가전이나 렌탈 제품이면 먼저 연락할 곳이 달라요.</p>
              </div>
            )}

            <div className="section">
              <div className="step">{category === "appliance" ? "4" : "2"}. 사진이나 동영상을 올려 주세요</div>
              <p className="small">{category === "clothing" ? "옷·신발·가방은 망가진 곳이 잘 보이게 사진 한 장이면 충분해요." : "이상한 소리가 나면 소리가 들리게 동영상(30초 이내)으로 찍어 주세요."}</p>
              <button className="drop" onClick={() => fileRef.current?.click()} disabled={preparing}>
                {preparing ? "동영상을 살펴보는 중이에요…" : media ? "다른 사진·동영상으로 바꾸기" : "사진·동영상 찍기 또는 고르기"}
              </button>
              <input ref={fileRef} type="file" accept="image/*,video/*" hidden
                onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
              {media && (
                <div className="preview">
                  {media.kind === "video" ? <video src={media.previewUrl} controls playsInline /> : <img src={media.previewUrl} alt="올린 사진" />}
                  {media.kind === "video" && (
                    <p className="small">
                      장면 {media.images.filter((m) => m.type === "image/jpeg").length}컷과 소리를 AI에게 보내요.
                      {media.audioSummary ? ` 소리: ${media.audioSummary}` : " 소리를 읽지 못했어요."}
                    </p>
                  )}
                </div>
              )}
              {category === "appliance" && (
                <>
                  <p className="small">제품 뒤나 밑면의 라벨(명판) 사진도 한 장 올려 주시면, 만든 회사·수입한 회사 연락처를 읽어 드려요. (선택)</p>
                  <button className="btn btn-secondary" onClick={() => labelRef.current?.click()}>{labelPhoto ? "라벨 사진 바꾸기" : "라벨 사진 올리기"}</button>
                  <input ref={labelRef} type="file" accept="image/*" hidden
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) onLabel(f); e.target.value = ""; }} />
                  {labelPhoto && <div className="preview"><img src={labelPhoto.previewUrl} alt="올린 라벨 사진" /></div>}
                </>
              )}
              <p className="small">사진·동영상은 진단에만 쓰고 저장하지 않아요. 원본 동영상은 보내지 않아요.</p>
            </div>

            <div className="section">
              <div className="step">{category === "appliance" ? "5" : "3"}. 어떤 증상인가요? (선택)</div>
              <div className="chips">
                {(SYMPTOM_CHIPS[itemId] ?? []).map((h) => (
                  <button key={h} className="chip" aria-pressed={symptom === h} onClick={() => setSymptom(h)}>{h}</button>
                ))}
              </div>
              <textarea value={symptom} maxLength={300} onChange={(e) => setSymptom(e.target.value)} placeholder="예: 세탁기 탈수할 때 덜컹덜컹 소리가 나요" />
            </div>

            <div className="section">
              <div className="step">{category === "appliance" ? "6" : "4"}. 산 지 얼마나 됐나요?</div>
              <div className="chips">
                {AGES.map((a) => (
                  <button key={a.id} className="chip" aria-pressed={age === a.id} onClick={() => setAge(a.id)}>{a.label}</button>
                ))}
              </div>
            </div>

            <div className="section">
              <div className="step">{category === "appliance" ? "7" : "5"}. 제품 이름과 산 가격 (선택, 건너뛰어도 돼요)</div>
              <p className="small">AI가 사진에서 제품을 먼저 알아보려고 해요. 알고 계시면 적어 주세요. 가격을 적으면 그 가격으로 수리비와 비교해요.</p>
              <label className="field">
                제품 이름·모델명
                <input type="text" maxLength={80} value={productName} onChange={(e) => setProductName(e.target.value)}
                  placeholder={category === "appliance" ? "예: 삼성 비스포크 제트 VS20A956" : "예: 나이키 에어포스 1"} />
              </label>
              <label className="field">
                산 가격
                <input type="text" inputMode="numeric" maxLength={12} value={priceText} onChange={(e) => setPriceText(e.target.value)} placeholder="예: 3만원" />
              </label>
              {priceText && (userPrice
                ? <p className="small">{userPrice.toLocaleString()}원으로 계산할게요.</p>
                : <p className="warn">가격을 읽지 못했어요. "3만원"이나 "30000"처럼 적어 주세요.</p>)}
              {category === "appliance" && (
                <>
                  <p>어디서 샀나요?</p>
                  <div className="chips">
                    {PURCHASES.map((p) => (
                      <button key={p.id} className="chip" aria-pressed={purchase === p.id} onClick={() => setPurchase(p.id)}>{p.label}</button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {error && <p className="warn">{error}</p>}
            {/* 버튼이 왜 안 눌리는지 한 줄로 */}
            {!preparing && (!itemId || (!media && !symptom)) && (
              <p className="small" role="status">
                {!itemId ? "고장 난 물건을 먼저 골라 주세요." : "사진을 올리거나 증상을 골라 주세요. 잘 모르겠으면 증상에 ‘잘 모르겠어요’라고 적어 주세요."}
              </p>
            )}
            <button className="btn btn-primary" disabled={!itemId || preparing || (!media && !symptom.trim())} onClick={run}>진단하기</button>
          </>
        )}

        {step === "loading" && <p className="spinner">{media?.kind === "video" ? "동영상 장면과 소리를 살펴보고 있어요…" : "사진을 살펴보고 있어요…"}</p>}

        {step === "error" && item && (
          <>
            <section className="verdict" role="alert">
              <h1>잠시 후 다시 시도해 주세요</h1>
              <p>인터넷이 잠깐 끊겼거나 진단이 늦어지고 있어요. 적어 주신 내용은 그대로 있어요.</p>
              <button className="btn btn-primary big" onClick={run}>다시 시도</button>
            </section>
            {helpLink && (
              <section className="section todo">
                <h2>바로 물어보고 싶다면</h2>
                <BigAction link={{ ...helpLink, label: helpLink.tel ? helpLink.label : helpLabel }} onClick={(l) => send("next_action", { itemId, verdict: "error", value: l })} />
              </section>
            )}
            <CostList itemId={item.id} brand={who.brand} model={model} />
            <button className="btn btn-secondary big" onClick={() => setStep("input")}>입력 화면으로 돌아가기</button>
          </>
        )}

        {step === "result" && result && item && (
          <>
            <ReadAloud text={speechText} />

            {shownVerdict && top ? (
              <section className="verdict">
                <div className="label">{item.name} 진단 결과</div>
                <h1>{title}</h1>
                {rec && <p className="rec"><strong>{rec.who === "self" ? "🔧" : "📞"} {rec.title}</strong><span>{rec.reason}</span></p>}
                {(notice || !(replacing || danger || verdict === "diy")) && <p>{notice ? notice.body : VERDICT_TEXT[shownVerdict].sub}</p>}
                <p>짐작한 원인: <strong>{top.name}</strong> ({LIKELY[result.candidates[0].likelihood]})</p>
                {result.mode === "ai" && <p><strong>🤖 {AI_NOTICE}</strong></p>}
                <div className="compare">
                  <div className="cell">고치는 값{cost!.basis && !cost!.more && ` (${cost!.basis} 기준)`}: <strong>{range(cost!.min, cost!.max)}</strong></div>
                  {cost!.more && <div className="cell">{cost!.more.label}{cost!.basis && ` (${cost!.basis} 기준)`}: <strong>{range(cost!.more.min, cost!.more.max)}</strong></div>}
                  <div className="cell">{newPriceLabel(price!.source)}: <strong>{range(price!.min, price!.max)}</strong></div>
                </div>
                {cost!.note && <p className="small">{cost!.note}</p>}
                {cost!.groups?.map((g) => <p key={g.name} className="small">{g.name}: {range(g.min, g.max)}</p>)}
                {top.safety && <p className="warn">⚠️ {top.safety}</p>}
              </section>
            ) : (
              <section className="verdict" role="alert">
                <h1>사진을 다시 찍어 주세요</h1>
                <p>고장 난 물건이 잘 보이지 않아요. 물건이 화면에 다 들어오게, 밝은 곳에서 다시 찍어 주세요.</p>
                {result.mode === "ai" && <p><strong>🤖 {AI_NOTICE}</strong></p>}
                <button className="btn btn-primary big" onClick={retake}>다시 시도</button>
              </section>
            )}
            {!top && <CostList itemId={item.id} brand={who.brand} model={model} />}

            {checks.length > 0 && (
              <section className="section">
                <h2>{danger ? "먼저 이것부터 하세요" : "먼저 확인해 보세요"}</h2>
                <ol className="list">{checks.map((c) => <li key={c}>{c}</li>)}</ol>
              </section>
            )}

            {/* 한 화면 한 행동: 지금 할 일 하나를 큰 버튼으로 */}
            <section className="section todo">
              <h2>{replacing ? `${danger ? "그다음" : "그래도 그대로면"}: ${VERDICT_TEXT.replace.title}` : danger ? "그다음 할 일" : "지금 할 일"}</h2>
              <p className="answer">{todo.text}</p>
              {todo.action && <BigAction link={todo.action} onClick={track} />}
              {who.from !== "none" && route === "service_center" && !replacing && (
                <p className="small">{BRAND_FROM[who.from]}: {makerById(who.brand)!.name}</p>
              )}
            </section>

            {own === "rental_option" && (
              <div className="section">
                <h2>집주인에게 보낼 문자</h2>
                <p className="quote">{landlordMessage(item.name, symptom)}</p>
                <button className="btn btn-secondary big" onClick={() => {
                  navigator.clipboard?.writeText(landlordMessage(item.name, symptom)).then(() => setCopiedMsg(true), () => {});
                  track("landlord_message_copy");
                }}>문자 복사하기</button>
                {copiedMsg && <p className="small" role="status">복사했어요. 문자 창에 붙여 넣어 주세요.</p>}
              </div>
            )}

            <div className="section share">
              <button className="btn btn-secondary big" onClick={onShare}>자녀·가족에게 보내기</button>
              {shared && <p className={shared === "fail" ? "warn" : "small"} role="status">{SHARE_RESULT[shared]}</p>}
            </div>

            <details className="section">
              <summary>다른 방법 보기</summary>
              {replacing ? (
                <>
                  {item.category === "appliance" ? (
                    <>
                      <ul className="list">{eWasteRules(item.id).map((r) => <li key={r}>{r}</li>)}</ul>
                      <LinkList links={replaceLinks(item.category)} onClick={track} />
                      <p className="small">출처: <a href={E_WASTE_SOURCE.url} target="_blank" rel="noopener noreferrer">{E_WASTE_SOURCE.label}</a></p>
                    </>
                  ) : (
                    <LinkList links={replaceLinks(item.category).slice(1)} onClick={track} />
                  )}
                </>
              ) : route === "diy" && top ? (
                <>
                  {top.supplies?.length ? (
                    <ul className="supplies">
                      {top.supplies.map((s) => (
                        <li key={s}><strong>{s}</strong> 사러 가기: <LinkInline links={shoppingLinks(s)} onClick={track} /></li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="small">직접 하기 어려우면 근처 {item.category === "clothing" ? (["sneakers", "dress_shoes"].includes(item.id) ? "구두 수선집" : "수선집") : "수리점"}에 맡기세요.</p>
                  <LinkList links={repairLinks("local_shop", who.brand, item.id, item.category)} onClick={track} />
                </>
              ) : route === "service_center" && item.category === "appliance" ? (
                <>
                  {own === "rental_sub" && <p className="small">렌탈 제품이면 렌탈 회사 고객센터에 먼저 연락하세요.</p>}
                  <ContactSteps steps={steps} brand={who.brand} onClick={track}
                    onWrong={() => send("wrong_number", { itemId, verdict: verdict ?? "unsure", value: who.brand !== "other" ? who.brand : result.label?.tel ? "label" : "map" })} />
                </>
              ) : (
                <LinkList links={repairLinks(route, who.brand, item.id, item.category).slice(1)} onClick={track} />
              )}
            </details>

            <details className="section">
              <summary>자세히 보기 (원인·제품)</summary>
              <p>
                {result.productGuess ? <>AI가 알아본 제품: <strong>{result.productGuess}</strong> (추정)</>
                  : productName ? <>적어 주신 제품: <strong>{productName}</strong></>
                  : result.mode === "ai" ? "사진만으로는 어떤 제품인지 몰라요." : "데모 모드에서는 사진으로 제품을 알아보지 않아요."}
              </p>
              {result.observation && <p>{result.mode === "ai" ? "AI가 보고 들은 것" : "분석 내용"}: {result.observation}</p>}
              {result.candidates.length > 0 && (
                <ul className="list">
                  {result.candidates.map((c) => {
                    const f = faultById(c.faultId)!;
                    return (
                      <li key={c.faultId}>
                        <div><strong>{f.name}</strong> · {LIKELY[c.likelihood]} · {DIY[f.diy]}</div>
                        <div>{c.reason}</div>
                        <div>확인 방법: {f.check}</div>
                        {f.safety && <div className="warn">⚠️ {f.safety}</div>}
                      </li>
                    );
                  })}
                </ul>
              )}
              {price && top && <p className="small">값 근거: {PRICE_SOURCE_TEXT[price.source]} · 고치는 값: {cost?.source ?? `${COST_SOURCE}, ${COST_DATE}`}</p>}
              <p className="small">
                {result.mode === "ai" ? "AI 추정이라" : "짐작한 결과라"} 실제와 다를 수 있어요. 전화번호는 공식 홈페이지에서 다시 확인해 주세요.
                {result.mode === "demo" && " 지금은 데모 모드라 증상 글자로만 추정했어요."}
              </p>
              <button className="btn btn-secondary" onClick={() => { setResult(null); setVoted(""); setShared(""); setCopiedMsg(false); setStep("input"); }}>제품 이름·가격 고쳐서 다시 진단</button>
            </details>

            <div className="section">
              <div>도움이 됐나요?</div>
              <div className="feedback">
                {["👍", "👎"].map((v) => (
                  <button key={v} className="chip big-chip" aria-pressed={voted === v} disabled={!!voted}
                    onClick={() => { setVoted(v); send("helpful", { itemId, verdict: verdict ?? "unsure", value: v === "👍" ? "up" : "down" }); }}>
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <button className="btn btn-secondary big" onClick={() => { track("restart"); reset("input"); }}>다른 물건 진단하기</button>
          </>
        )}
      </main>
      <footer>고칠지도 · AI 프로덕트 매니저 과정 팀 프로젝트</footer>
    </div>
  );
}

// 진단이 안 될 때도 보여 주는 고장별 고치는 값 (진단 결과가 아님)
function CostList({ itemId, brand, model }: { itemId: string; brand: Brand; model: ReturnType<typeof findModel> }) {
  return (
    <section className="section">
      <h2>고장별 고치는 값</h2>
      <p className="small">이 물건에서 자주 나는 고장의 보통 값이에요. 진단 결과가 아니에요.</p>
      <ul className="list">
        {costRows(itemId, brand, model).map((c) => (
          <li key={c.faultId}>
            <strong>{c.name}</strong>: {range(c.min, c.max)}{c.basis && !c.more && ` (${c.basis} 기준)`}
            {c.more && <div className="small">{c.more.label}: {range(c.more.min, c.more.max)}</div>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function LinkInline({ links, onClick }: { links: Link[]; onClick: (label: string) => void }) {
  return (
    <>
      {links.map((l, i) => (
        <span key={l.url}>
          {i > 0 && " · "}
          <a href={l.url} target="_blank" rel="noopener noreferrer" onClick={() => onClick(`buy ${l.label}`)}>{l.label}</a>
        </span>
      ))}
    </>
  );
}
