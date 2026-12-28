import process from "node:process";
import { z } from "zod";
import { faultById, faultsForItem, itemById, type FaultType } from "../data/faults.ts";
import { fallbackRoute, type RepairRoute } from "../data/repair-links.ts";
import { cleanKc, cleanTel, type ProductLabel } from "./contacts.ts";
import { askRoute, demoDiagnose } from "./demo.ts";

export { askRoute, demoDiagnose };

export const PROMPT_VERSION = "v4";
// Google Gemini API (시험판 Edge Function ai-diagnose와 같은 회사·같은 키). 바꾸려면 환경변수 GEMINI_MODEL
export const MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models";

export interface Candidate {
  faultId: string;
  likelihood: "high" | "medium" | "low";
  reason: string;
}

export interface DiagnoseResult {
  candidates: Candidate[];
  unsure: boolean;
  route: RepairRoute;
  observation: string; // AI가 사진·동영상·소리에서 본 것 (쉬운 말 한두 문장)
  productGuess: string | null; // AI가 사진에서 알아본 브랜드·모델 (모르면 null)
  priceGuess: { min: number; max: number } | null; // 제품 이름으로 추정한 새 제품 가격 (모르면 null)
  label: ProductLabel | null; // 사진 속 라벨(명판)에 적힌 제조원·수입원, 전화번호, KC 인증번호 (적힌 것만)
  mode: "ai" | "demo";
}

export interface MediaInput {
  data: string;
  type: "image/jpeg" | "image/png";
  label: string;
}

const ResultSchema = z.object({
  observation: z.string(),
  candidates: z
    .array(z.object({ faultId: z.string(), likelihood: z.enum(["high", "medium", "low"]), reason: z.string() }))
    .max(3),
  unsure: z.boolean(),
  route: z.enum(["service_center", "local_shop", "diy"]),
  productGuess: z.string().nullable(),
  priceGuess: z.object({ min: z.number().int(), max: z.number().int() }).nullable(),
  label: z.object({ maker: z.string().nullable(), tel: z.string().nullable(), kcNumber: z.string().nullable() }).nullable(),
});

// Gemini에 답 모양을 알려 줌 ($schema 줄은 빼고 보냄)
const { $schema: _s, ...SCHEMA } = z.toJSONSchema(ResultSchema) as Record<string, unknown>;

const SYSTEM = `당신은 혼자 사는 어르신도 이해할 수 있게 고장 난 물건의 원인을 추정하는 수리 상담 도우미입니다.
- 사진, 또는 동영상에서 뽑은 장면들과 소리 스펙트로그램·소리 수치, 그리고 증상 설명을 봅니다.
- 소리 스펙트로그램은 가로가 시간, 세로가 소리 높이(아래가 낮은 소리, 위가 8kHz), 밝을수록 큰 소리입니다. 일정한 간격의 세로 줄무늬는 덜컹거림·두드림, 가로로 긴 밝은 줄은 윙·끼익 같은 지속음입니다.
- 주어진 "고장 유형 목록"에서만 가능성 높은 원인을 최대 3개 고릅니다. 목록에 없는 원인, 가격, 주소, 전화번호를 지어내지 않습니다.
- 사진·동영상이 해당 물건이 아니거나 근거가 부족하면 candidates를 비우고 unsure를 true로 합니다.
- observation: 사진·장면·소리에서 실제로 본 것과 들은 것을 쉬운 한국어 한두 문장으로 씁니다. 전문 용어는 피합니다.
- reason: 각 원인을 고른 근거를 쉬운 한국어 한 문장으로 씁니다. 확정 진단처럼 말하지 않습니다.
- productGuess: 사진·장면에서 로고, 모양, 라벨로 브랜드·모델을 알아볼 수 있으면 "나이키 에어포스 1"처럼 짧게 씁니다. 사용자가 제품 이름을 적었으면 그것을 우선하되 사진과 확실히 다르면 사진에서 본 것을 씁니다. 모르면 null.
- priceGuess: 제품 이름·모델명(사용자 입력 또는 productGuess)이 있고 그 제품(또는 같은 급의 후속 제품)을 지금 새로 사는 가격을 꽤 확신할 때만 원 단위 범위로 씁니다. 모르거나 제품 이름이 없으면 null. 지어내지 않습니다.
- label: 사진에 제품 라벨(명판, 스티커)이 보이면 거기 적힌 "제조원"·"수입원"·"제조자"·"수입자" 회사 이름(maker), 그 옆의 전화번호(tel), KC 인증번호(kcNumber)를 글자 그대로 옮깁니다. 라벨에 적혀 있지 않거나 글씨가 흐려 읽을 수 없는 칸은 null입니다. 회사 이름을 안다고 전화번호를 기억해서 채우면 안 됩니다. 라벨이 안 보이면 label 전체를 null로 합니다.
- route: 가장 알맞은 수리처를 고릅니다. 감전·화재 위험, 내부 분해, 보증 수리가 필요하면 service_center, 동네 수리점·수선집이 알맞으면 local_shop, 안전하고 쉽게 직접 고칠 수 있으면 diy.`;

function faultList(faults: FaultType[]) {
  return faults
    .map((f) => `- ${f.id}: ${f.name} (대표 증상: ${f.symptoms.join(", ")}; 직접 수리: ${f.diy}${f.safety ? "; 위험: 전문가만" : ""})`)
    .join("\n");
}

export async function diagnose(input: {
  itemId: string;
  symptom: string;
  media: MediaInput[];
  audioSummary?: string;
  productName?: string;
}): Promise<DiagnoseResult> {
  const item = itemById(input.itemId);
  if (!item) throw new Error("unknown item");
  const faults = faultsForItem(item.id);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || input.media.length === 0) {
    return demoDiagnose(faults, input.symptom, input.audioSummary);
  }

  // Gemini 형식: 글은 text, 사진은 inline_data. 지시문은 systemInstruction
  const parts: Array<{ text: string } | { inline_data: { mime_type: string; data: string } }> = [];
  for (const m of input.media) {
    parts.push({ text: m.label });
    parts.push({ inline_data: { mime_type: m.type, data: m.data } });
  }
  parts.push({
    text: [
      `물건: ${item.name}`,
      input.productName ? `제품 이름·모델명(사용자 입력): ${input.productName}` : "",
      `증상: ${input.symptom || "(입력 없음)"}`,
      input.audioSummary ? `소리 수치: ${input.audioSummary}` : "",
      `\n고장 유형 목록:\n${faultList(faults)}`,
    ].filter(Boolean).join("\n"),
  });

  const r = await fetch(`${GEMINI_URL}/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 2000,
        responseMimeType: "application/json",
        responseJsonSchema: SCHEMA,
      },
    }),
    signal: AbortSignal.timeout(40_000),
  });
  if (!r.ok) throw new Error(`gemini ${r.status}`); // route.ts가 500 → 화면 "잠시 후 다시 시도해 주세요"
  const body = await r.json();
  const text = (body?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
  let parsed: unknown = null;
  try { parsed = JSON.parse(text); } catch { parsed = null; }
  const res = ResultSchema.safeParse(parsed);
  const out = res.success ? res.data : null;
  if (!out) { // 안전 차단·형식 오류 → 모르겠음으로
    return { candidates: [], unsure: true, route: askRoute(item.category), observation: "", productGuess: null, priceGuess: null, label: null, mode: "ai" };
  }
  const valid = new Set(faults.map((f) => f.id));
  // 물건·고장을 알아보지 못했으면(unsure) 원인 후보를 버림: 화면이 수리비·새 제품 값을 지어내지 않게
  const candidates = out.unsure ? [] : out.candidates.filter((c) => valid.has(c.faultId));
  if (candidates.length === 0) {
    return { candidates: [], unsure: true, route: askRoute(item.category), observation: out.observation, productGuess: out.productGuess, priceGuess: null, label: readLabel(out.label), mode: "ai" };
  }
  const top = candidates[0] ? faultById(candidates[0].faultId) : undefined;
  // 위험한 고장인데 diy를 고르면 서비스센터로 바꿈 (안전 우선)
  let route = out.route;
  if (top && route === "diy" && (top.safety || top.diy === "pro")) route = fallbackRoute(item.category, top.diy, !!top.safety);
  return { candidates, unsure: false, route, observation: out.observation, productGuess: out.productGuess, priceGuess: out.priceGuess, label: readLabel(out.label), mode: "ai" };
}

// 라벨에서 읽은 글자 중 전화번호·KC번호 모양이 아닌 것은 버림
function readLabel(l: ProductLabel | null): ProductLabel | null {
  if (!l) return null;
  const out = { maker: l.maker?.trim().slice(0, 40) || null, tel: cleanTel(l.tel), kcNumber: cleanKc(l.kcNumber) };
  return out.maker || out.tel || out.kcNumber ? out : null;
}
