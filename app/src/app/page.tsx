"use client";

import { useEffect, useRef, useState } from "react";
import { COST_DATE, COST_SOURCE, ITEMS, faultById, itemById, type Category } from "@/data/faults";
import { BRANDS, REPLACE_NOTE, SERVICE_CENTERS, replaceLinks, repairLinks, shoppingLinks, type Brand, type Link } from "@/data/repair-links";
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

const won = (n: number) => (n === 0 ? "0원" : n < 10000 ? `${n.toLocaleString()}원` : `${(Math.round(n / 1000) / 10).toLocaleString()}만원`);
const range = (a: number, b: number) => (a === b ? won(a) : `${won(a)} ~ ${won(b)}`);

const SHARE_RESULT = {
  share: "보냈어요.",
  copy: "글을 복사했어요. 카카오톡이나 문자 창에 길게 눌러 붙여 넣어 주세요.",
  fail: "보내기가 안 돼요. 화면을 캡처해서 보내 주세요.",
} as const;

function send(kind: "helpful" | "next_action" | "share", body: Record<string, string>) {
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
  const [priceText, setPriceText] = useState("");
  const [result, setResult] = useState<DiagnoseResult | null>(null);
  const [error, setError] = useState("");
  const [voted, setVoted] = useState("");
  const [ownership, setOwnership] = useState<Ownership>("own");
  const [shared, setShared] = useState<"" | keyof typeof SHARE_RESULT>("");
  const [copiedMsg, setCopiedMsg] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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

  const userPrice = parsePrice(priceText);

  async function run() {
    setStep("loading");
    setError("");
    try {
      const res = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, symptom, age, brand, productName, price: userPrice ?? undefined, ownership: effectiveOwnership(category, ownership), kind: media?.kind, media: media?.images ?? [], audioSummary: media?.audioSummary }),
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

  async function onShare() {
    if (!item) return;
    const center = route === "service_center" && item.category === "appliance" && brand !== "other" ? SERVICE_CENTERS[brand] : undefined;
    const contact =
      own === "rental_option" ? { name: "집주인" }
      : own === "rental_sub" ? { name: "렌탈 회사 고객센터 (계약서·앱에 있어요)" }
      : center ? { name: center.name, tel: center.tel }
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
                  <button key={i.id} className="chip" aria-pressed={itemId === i.id} onClick={() => setItemId(i.id)}>{i.name}</button>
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
                  <LinkList links={repairLinks("local_shop", brand, item.id, item.category)} onClick={track} />
                </>
              ) : (
                <LinkList links={repairLinks(route, brand, item.id, item.category)} onClick={track} />
              )}
              {category === "appliance" && brand === "other" && route === "service_center" && (
                <p className="small">제조사를 고르시면 그 회사 서비스센터 전화번호를 바로 알려 드려요.</p>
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
