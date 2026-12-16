"use client";

import { useEffect, useRef, useState } from "react";
import { COST_DATE, COST_SOURCE, ITEMS, faultById, itemById, type Category } from "@/data/faults";
import { decide, VERDICT_TEXT, type AgeBand, type Verdict } from "@/lib/verdict";
import type { DiagnoseResult } from "@/lib/diagnose";

type Step = "home" | "input" | "loading" | "result";

const AGES: { id: AgeBand; label: string }[] = [
  { id: "lt1", label: "1년 미만" },
  { id: "1to3", label: "1~3년" },
  { id: "3to5", label: "3~5년" },
  { id: "gt5", label: "5년 이상" },
];
const SYMPTOM_HINTS: Record<Category, string[]> = {
  appliance: ["전원이 안 켜져요", "소리가 안 나요", "금방 꺼져요", "소음이 커요", "안 데워져요"],
  clothing: ["지퍼가 벌어져요", "구멍이 났어요", "밑창이 떨어졌어요", "단추가 떨어졌어요", "끈이 끊어졌어요"],
};
const LIKELY = { high: "가능성 높음", medium: "가능성 보통", low: "가능성 낮음" } as const;
const DIY = { easy: "직접 가능 · 쉬움", normal: "직접 가능 · 보통", pro: "전문가 수리" } as const;

const won = (n: number) => (n === 0 ? "0원" : n < 10000 ? `${n.toLocaleString()}원` : `${(Math.round(n / 1000) / 10).toLocaleString()}만원`);
const range = (a: number, b: number) => (a === b ? won(a) : `${won(a)} ~ ${won(b)}`);

async function resizeImage(file: File): Promise<{ data: string; url: string }> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = url;
  });
  const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const dataUrl = c.toDataURL("image/jpeg", 0.85);
  return { data: dataUrl.split(",")[1], url };
}

function send(kind: "helpful" | "next_action", body: Record<string, string>) {
  fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ...body }) }).catch(() => {});
}

export default function Home() {
  const [easy, setEasy] = useState(false);
  const [step, setStep] = useState<Step>("home");
  const [category, setCategory] = useState<Category>("appliance");
  const [itemId, setItemId] = useState<string>("");
  const [image, setImage] = useState<{ data: string; url: string } | null>(null);
  const [symptom, setSymptom] = useState("");
  const [age, setAge] = useState<AgeBand>("1to3");
  const [result, setResult] = useState<DiagnoseResult | null>(null);
  const [error, setError] = useState("");
  const [voted, setVoted] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setEasy(localStorage.getItem("easy") === "1");
  }, []);
  useEffect(() => {
    localStorage.setItem("easy", easy ? "1" : "0");
    window.scrollTo({ top: 0 });
  }, [easy, step]);

  const reset = () => {
    setStep("home");
    setItemId("");
    setImage(null);
    setSymptom("");
    setResult(null);
    setError("");
    setVoted("");
  };

  async function run() {
    setStep("loading");
    setError("");
    try {
      const res = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, symptom, age, imageBase64: image?.data, imageType: "image/jpeg" }),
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
  const verdict: Verdict | null =
    item && top ? decide({ diy: top.diy, repairMax: top.repairMax, newPriceMin: item.newPriceMin, newPriceMax: item.newPriceMax, age }) : null;

  return (
    <div className={easy ? "easy" : ""}>
      <nav className="nav">
        <button className="brand" onClick={reset}>고칠까 버릴까</button>
        <button className="toggle" aria-pressed={easy} onClick={() => setEasy(!easy)}>
          {easy ? "기본 글씨" : "큰 글씨"}
        </button>
      </nav>

      <main>
        {step === "home" && (
          <section className="hero">
            <h1>고칠까, 버릴까?</h1>
            <p className="muted">고장 난 물건 사진 한 장이면 1분 안에 알려 드려요.</p>
            <div className="actions">
              <button className="btn btn-primary" onClick={() => setStep("input")}>사진으로 진단하기</button>
            </div>
            <p className="small" style={{ marginTop: 48 }}>지금은 소형 가전과 의류·신발을 진단할 수 있어요.</p>
          </section>
        )}

        {step === "input" && (
          <>
            <h1>무엇이 고장 났나요?</h1>
            <div className="section">
              <div className="step">1. 종류</div>
              <div className="grid">
                {(["appliance", "clothing"] as Category[]).map((c) => (
                  <button key={c} className="chip" aria-pressed={category === c} onClick={() => { setCategory(c); setItemId(""); }}>
                    {c === "appliance" ? "소형 가전" : "의류·신발·가방"}
                  </button>
                ))}
              </div>
              <div className="grid" style={{ marginTop: 8 }}>
                {ITEMS.filter((i) => i.category === category).map((i) => (
                  <button key={i.id} className="chip" aria-pressed={itemId === i.id} onClick={() => setItemId(i.id)}>
                    {i.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="section">
              <div className="step">2. 고장 난 부분 사진</div>
              <div className="drop" onClick={() => fileRef.current?.click()} role="button" aria-label="사진 올리기">
                {image ? <img src={image.url} alt="올린 사진" /> : <span className="muted">눌러서 사진 찍기 또는 고르기</span>}
              </div>
              <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden
                onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImage(await resizeImage(f)); }} />
              <p className="small">사진은 진단에만 쓰고 저장하지 않아요.</p>
            </div>

            <div className="section">
              <div className="step">3. 증상 (선택)</div>
              <div className="chips" style={{ marginBottom: 8 }}>
                {SYMPTOM_HINTS[category].map((h) => (
                  <button key={h} className="chip" aria-pressed={symptom === h} onClick={() => setSymptom(h)}>{h}</button>
                ))}
              </div>
              <textarea value={symptom} maxLength={300} onChange={(e) => setSymptom(e.target.value)} placeholder="예: 한쪽 이어폰만 소리가 안 나요" />
            </div>

            <div className="section">
              <div className="step">4. 산 지 얼마나 됐나요?</div>
              <div className="chips">
                {AGES.map((a) => (
                  <button key={a.id} className="chip" aria-pressed={age === a.id} onClick={() => setAge(a.id)}>{a.label}</button>
                ))}
              </div>
            </div>

            {error && <p className="warn section">{error}</p>}
            <div className="actions">
              <button className="btn btn-primary" disabled={!itemId || (!image && !symptom)} onClick={run}>진단하기</button>
            </div>
          </>
        )}

        {step === "loading" && <p className="spinner">사진을 살펴보고 있어요…</p>}

        {step === "result" && result && item && (
          <>
            {verdict && top ? (
              <section className="verdict">
                <div className="label">{item.name} 진단 결과</div>
                <h1>{VERDICT_TEXT[verdict].title}</h1>
                <p className="muted">{VERDICT_TEXT[verdict].sub}</p>
                <div className="compare">
                  <div className="cell"><div className="muted">예상 수리비</div><div className="num">{range(top.repairMin, top.repairMax)}</div></div>
                  <div className="cell"><div className="muted">새 제품 가격</div><div className="num">{range(item.newPriceMin, item.newPriceMax)}</div></div>
                </div>
                <p className="small">가격 기준: {COST_SOURCE}, {COST_DATE}</p>
              </section>
            ) : (
              <section className="verdict">
                <h1>판단하기 어려워요</h1>
                <p className="muted">사진이나 증상만으로는 원인을 찾기 어려워요. 서비스센터 점검을 권해요.</p>
              </section>
            )}

            {result.candidates.length > 0 && (
              <div className="section">
                <h2>예상 원인</h2>
                <ul className="list">
                  {result.candidates.map((c) => {
                    const f = faultById(c.faultId)!;
                    return (
                      <li key={c.faultId}>
                        <div style={{ marginBottom: 4 }}>
                          <span className="tag">{LIKELY[c.likelihood]}</span>
                          <span className="tag">{DIY[f.diy]}</span>
                        </div>
                        <div style={{ color: "var(--title)", fontWeight: 500 }}>{f.name}</div>
                        <div className="muted">{c.reason}</div>
                        <div>확인 방법: {f.check}</div>
                        {f.safety && <div className="warn">⚠️ {f.safety}</div>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="section notice small">
              AI 추정 결과는 참고용이며 실제 고장 원인과 다를 수 있어요.
              {result.mode === "demo" && " 지금은 데모 모드라 증상 키워드로만 추정했어요."}
            </div>

            <div className="section" style={{ textAlign: "center" }}>
              <div className="muted">결정에 도움이 됐나요?</div>
              <div className="feedback">
                {["👍", "👎"].map((v) => (
                  <button key={v} className="chip" aria-pressed={voted === v} disabled={!!voted}
                    onClick={() => { setVoted(v); send("helpful", { itemId, verdict: verdict ?? "unsure", value: v === "👍" ? "up" : "down" }); }}>
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <div className="actions">
              <button className="btn btn-secondary" onClick={() => { send("next_action", { itemId, verdict: verdict ?? "unsure", value: "restart" }); reset(); setStep("input"); }}>
                다른 물건 진단하기
              </button>
            </div>
          </>
        )}
      </main>
      <footer>고칠까 버릴까 · AI 프로덕트 매니저 과정 팀 프로젝트</footer>
    </div>
  );
}
