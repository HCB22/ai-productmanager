"use client";

import { useEffect, useRef, useState } from "react";
import { COST_DATE, COST_SOURCE, ITEMS, faultById, itemById, type Category } from "@/data/faults";
import { BRANDS, REPLACE_NOTE, makerById, replaceLinks, repairLinks, resolveBrand, shoppingLinks, type Brand, type Link } from "@/data/repair-links";
import { PURCHASES, contactSteps, type ContactStep, type Purchase } from "@/lib/contacts";
import { OWNERSHIPS, OWNERSHIP_NOTICE, effectiveOwnership, landlordMessage, routeFor, type Ownership } from "@/lib/ownership";
import { buildShareText, shareText } from "@/lib/share";
import { decide, VERDICT_TEXT, type AgeBand, type Verdict } from "@/lib/verdict";
import { preparePhoto, prepareVideo, type Prepared } from "@/lib/media";
import type { DiagnoseResult } from "@/lib/diagnose";
import { parsePrice, pickPrice, PRICE_SOURCE_TEXT } from "@/lib/price";

type Step = "home" | "input" | "loading" | "result";

const AGES: { id: AgeBand; label: string }[] = [
  { id: "lt1", label: "1년 미만" },
  { id: "1to3", label: "1~3년" },
  { id: "3to5", label: "3~5년" },
  { id: "gt5", label: "5년 이상" },
];
const SYMPTOM_HINTS: Record<Category, string[]> = {
  appliance: ["전원이 안 켜져요", "이상한 소리가 나요", "금방 꺼져요", "소리가 안 나요", "안 데워져요"],
  clothing: ["지퍼가 벌어져요", "구멍이 났어요", "밑창이 떨어졌어요", "단추가 떨어졌어요", "끈이 끊어졌어요"],
};
const LIKELY = { high: "가능성 높음", medium: "가능성 보통", low: "가능성 낮음" } as const;
const DIY = { easy: "직접 가능 · 쉬움", normal: "직접 가능 · 보통", pro: "전문가 수리" } as const;
const ROUTE_TITLE = { service_center: "서비스센터에 맡기세요", local_shop: "동네 수리점·수선집에 맡기세요", diy: "직접 고쳐 볼 수 있어요" } as const;

// 글을 읽기 어려운 분도 고를 수 있게 그림과 함께
const ITEM_ICON: Record<string, string> = {
  earbuds: "🎧", kettle: "🫖", microwave: "📦", hairdryer: "💨", vacuum: "🧹",
  padding: "🧥", jeans: "👖", shirt: "👕", sneakers: "👟", bag: "👜",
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
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setResult(json);
      setStep("result");
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "문제가 생겼어요.");
      setStep("input");
    }
  }

  const item = itemById(itemId);
  const top = result?.candidates[0] ? faultById(result.candidates[0].faultId) : undefined;
  const price = item ? pickPrice(item, userPrice, result?.priceGuess) : null;
  const verdict: Verdict | null =
    item && top && price ? decide({ diy: top.diy, repairMax: top.repairMax, newPriceMin: price.min, newPriceMax: price.max, age }) : null;
  const track = (label: string) => send("next_action", { itemId, verdict: verdict ?? "unsure", value: label });

  // 소유 형태는 결론 규칙보다 먼저 (월세 옵션 → 집주인, 렌탈 → 렌탈 회사 AS·직접 고치기 숨김)
  const own = item ? effectiveOwnership(item.category, ownership) : "own";
  const notice = own === "own" ? null : OWNERSHIP_NOTICE[own];
  const route = result ? routeFor(result.route, own) : "service_center";
  const shownVerdict: Verdict | null = verdict === "diy" && own === "rental_sub" ? "repair" : verdict;

  // 회사: 고른 칩 > 적은 제품 이름 > 라벨의 제조원 > AI가 사진에서 알아본 제품
  const who = resolveBrand(brand, productName, [result?.label?.maker, result?.productGuess].filter(Boolean).join(" "));
  const steps = item ? contactSteps({ brand: who.brand, itemId: item.id, category: item.category, label: result?.label, purchase }) : [];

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
      title: notice?.title ?? (shownVerdict ? VERDICT_TEXT[shownVerdict].title : "판단하기 어려워요"),
      repairRange: top ? range(top.repairMin, top.repairMax) : undefined,
      priceLabel: price?.source === "user" ? "산 가격" : "새 제품 가격",
      priceRange: price ? range(price.min, price.max) : undefined,
      cause: top?.name,
      contact,
    });
    const r = await shareText(text);
    if (r === "cancel") return;
    setShared(r);
    if (r !== "fail") send("share", { itemId, verdict: verdict ?? "unsure", value: r });
  }

  return (
    <div className={easy ? "easy" : ""}>
      <nav className="nav">
        <button className="brand" onClick={() => reset()}>고칠까 버릴까</button>{" "}
        <button className="toggle" aria-pressed={easy} onClick={() => setEasy(!easy)}>
          {easy ? "글씨 작게" : "글씨 크게"}
        </button>
      </nav>

      <main>
        {step === "home" && (
          <section className="hero">
            <h1>고칠까, 버릴까?</h1>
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
                  <button key={i.id} className="chip" aria-pressed={itemId === i.id} onClick={() => setItemId(i.id)}><span aria-hidden="true">{ITEM_ICON[i.id]} </span>{i.name}</button>
                ))}
              </div>
            </div>

            {category === "appliance" && (
              <div className="section">
                <div className="step">2. 어느 회사 제품인가요?</div>
                <div className="chips">
                  {BRANDS.map((b) => (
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
                {SYMPTOM_HINTS[category].map((h) => (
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
            <button className="btn btn-primary" disabled={!itemId || preparing || (!media && !symptom)} onClick={run}>진단하기</button>
          </>
        )}

        {step === "loading" && <p className="spinner">{media?.kind === "video" ? "동영상 장면과 소리를 살펴보고 있어요…" : "사진을 살펴보고 있어요…"}</p>}

        {step === "result" && result && item && (
          <>
            {shownVerdict && top ? (
              <section className="verdict">
                <div className="label">{item.name} 진단 결과</div>
                {notice ? (
                  <>
                    <h1>{notice.title}</h1>
                    <p>{notice.body}</p>
                    <p className="small">비용만 보면: {VERDICT_TEXT[shownVerdict].title}</p>
                  </>
                ) : (
                  <>
                    <h1>{VERDICT_TEXT[shownVerdict].title}</h1>
                    <p>{VERDICT_TEXT[shownVerdict].sub}</p>
                  </>
                )}
                <div className="compare">
                  <div className="cell">예상 수리비: <strong>{range(top.repairMin, top.repairMax)}</strong></div>
                  <div className="cell">{price!.source === "user" ? "산 가격" : "새 제품 가격"}: <strong>{range(price!.min, price!.max)}</strong></div>
                </div>
                <p className="small">제품 가격: {PRICE_SOURCE_TEXT[price!.source]} · 수리비: {COST_SOURCE}, {COST_DATE}</p>
              </section>
            ) : (
              <section className="verdict">
                <h1>{notice ? notice.title : "판단하기 어려워요"}</h1>
                <p>{notice ? notice.body : "사진이나 동영상만으로는 원인을 찾기 어려워요. 서비스센터 점검을 권해요."}</p>
              </section>
            )}

            <div className="section share">
              <button className="btn btn-primary" onClick={onShare}>자녀·가족에게 결과 보내기</button>
              <p className="small">카카오톡이나 문자로 결과를 글로 보내요. 사진은 보내지 않아요.</p>
              {shared && <p className={shared === "fail" ? "warn" : "small"} role="status">{SHARE_RESULT[shared]}</p>}
            </div>

            {own === "rental_option" && (
              <div className="section">
                <h2>집주인에게 보낼 문자 예시</h2>
                <p className="quote">{landlordMessage(item.name, symptom)}</p>
                <button className="btn btn-secondary" onClick={() => {
                  navigator.clipboard?.writeText(landlordMessage(item.name, symptom)).then(() => setCopiedMsg(true), () => {});
                  track("landlord_message_copy");
                }}>문자 복사하기</button>
                {copiedMsg && <p className="small" role="status">복사했어요. 문자 창에 붙여 넣어 주세요.</p>}
              </div>
            )}

            <div className="section">
              <h2>어떤 제품인가요?</h2>
              {result.productGuess ? (
                <p>AI가 알아본 제품: <strong>{result.productGuess}</strong> (추정)</p>
              ) : productName ? (
                <p>적어 주신 제품: <strong>{productName}</strong></p>
              ) : (
                <p>{result.mode === "ai" ? "사진만으로는 어떤 제품인지 알아보지 못했어요." : "데모 모드에서는 사진으로 제품을 알아보지 않아요."}</p>
              )}
              <p className="small">틀렸거나 산 가격을 알면 고쳐서 다시 진단해 보세요. 더 정확해져요.</p>
              <button className="btn btn-secondary" onClick={() => { setResult(null); setVoted(""); setShared(""); setCopiedMsg(false); setStep("input"); }}>제품 이름·가격 고쳐서 다시 진단</button>
            </div>

            {result.observation && (
              <div className="section">
                <h2>{result.mode === "ai" ? "AI가 보고 들은 것" : "분석 내용"}</h2>
                <p>{result.observation}</p>
              </div>
            )}

            <div className="section">
              <h2>
                {own === "rental_option" ? "집주인이 직접 맡기라고 하면"
                  : verdict === "replace" && own === "own" ? "바꾸신다면"
                  : ROUTE_TITLE[route]}
              </h2>
              {own === "rental_sub" && (
                <p className="small">삼성·LG 같은 제조사 구독이면 아래 서비스센터로, 다른 렌탈 회사면 그 회사 고객센터로 연락하세요.</p>
              )}
              {verdict === "replace" && own === "own" ? (
                <>
                  <p>{REPLACE_NOTE[item.category]}</p>
                  <LinkList links={replaceLinks(item.category)} onClick={track} />
                </>
              ) : route === "diy" && top ? (
                <>
                  {top.supplies?.length ? (
                    <>
                      <p>이런 제품이 필요해요.</p>
                      <ul className="supplies">
                        {top.supplies.map((s) => (
                          <li key={s}>
                            <strong>{s}</strong> — 사러 가기: <LinkInline links={shoppingLinks(s)} onClick={track} />
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                  <p>방법: {top.check}</p>
                  <p className="small">직접 하기 어려우면 근처 {item.category === "clothing" ? (item.id === "sneakers" ? "구두 수선집" : "수선집") : "수리점"}에 맡기세요.</p>
                  <LinkList links={repairLinks("local_shop", who.brand, item.id, item.category)} onClick={track} />
                </>
              ) : route === "service_center" && item.category === "appliance" ? (
                <>
                  {who.from !== "none" && <p className="small">{BRAND_FROM[who.from]}: <strong>{makerById(who.brand)!.name}</strong>. 아니면 다시 진단에서 회사를 골라 주세요.</p>}
                  <p className="small">위에서부터 차례로 연락해 보세요.</p>
                  <ContactSteps steps={steps} brand={who.brand} onClick={track}
                    onWrong={() => send("wrong_number", { itemId, verdict: verdict ?? "unsure", value: who.brand !== "other" ? who.brand : result.label?.tel ? "label" : "map" })} />
                </>
              ) : (
                <LinkList links={repairLinks(route, who.brand, item.id, item.category)} onClick={track} />
              )}
            </div>

            {result.candidates.length > 0 && (
              <div className="section">
                <h2>예상 원인</h2>
                <ul className="list">
                  {result.candidates.map((c) => {
                    const f = faultById(c.faultId)!;
                    return (
                      <li key={c.faultId}>
                        <div><span className="tag">{LIKELY[c.likelihood]}</span>{" · "}<span className="tag">{DIY[f.diy]}</span></div>
                        <div><strong>{f.name}</strong></div>
                        <div>{c.reason}</div>
                        <div>확인 방법: {f.check}</div>
                        {f.safety && <div className="warn">⚠️ {f.safety}</div>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="section notice small">
              AI 추정 결과는 참고용이며 실제 고장 원인과 다를 수 있어요. 링크와 전화번호는 공식 정보를 다시 확인해 주세요.
              {result.mode === "demo" && " 지금은 데모 모드라 증상 키워드로만 추정했어요."}
            </div>

            <div className="section">
              <div>결정에 도움이 됐나요?</div>
              <div className="feedback">
                {["👍", "👎"].map((v) => (
                  <button key={v} className="chip" aria-pressed={voted === v} disabled={!!voted}
                    onClick={() => { setVoted(v); send("helpful", { itemId, verdict: verdict ?? "unsure", value: v === "👍" ? "up" : "down" }); }}>
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <button className="btn btn-secondary" onClick={() => { track("restart"); reset("input"); }}>다른 물건 진단하기</button>
          </>
        )}
      </main>
      <footer>고칠까 버릴까 · AI 프로덕트 매니저 과정 팀 프로젝트</footer>
    </div>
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
