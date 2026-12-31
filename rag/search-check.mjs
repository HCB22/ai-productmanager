// 글자 겹침만으로 찾는 간단한 검색으로, 질문마다 맞는 청크가 앞 3개 안에 나오는지 확인해요 (AI·서버 없음).
//   node rag/search-check.mjs                  정해 둔 질문 모두
//   node rag/search-check.mjs "사진 저장되나요?"  직접 물어보기
import { readFileSync } from "node:fs";
const { chunks } = JSON.parse(readFileSync(new URL("./knowledge.json", import.meta.url), "utf8"));

const grams = (t) => { const s = t.toLowerCase().replace(/[^0-9a-z가-힣]/g, ""); return Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2)); };
// 권한은 점수를 매기기 전에 걸러요. role이 operator일 때만 운영자용 청크를 봐요
export function search(q, role = "public", k = 3) {
  const pool = chunks.filter((c) => c.access === "public" || role === "operator").map((c) => ({ c, head: new Set(grams(`${c.heading} ${c.tags.join(" ")}`)), body: new Set(grams(c.content)) }));
  const words = [...new Set(grams(q))];
  const weight = Object.fromEntries(words.map((w) => [w, Math.log(1 + pool.length / (1 + pool.filter((p) => p.head.has(w) || p.body.has(w)).length))]));
  return pool.map((p) => ({ id: p.c.id, heading: p.c.heading, status: p.c.status, score: words.reduce((n, w) => n + weight[w] * ((p.head.has(w) ? 2 : 0) + (p.body.has(w) ? 1 : 0)), 0) }))
    .filter((r) => r.score > 0).sort((a, b) => b.score - a.score).slice(0, k);
}

const CASES = [
  ["가입 안 하고 써도 돼요?", /#(signup|start)$/], ["사진 찍은 거 어디 저장돼요?", /#photo-storage$/], ["AI 하루에 몇 번까지 돼요?", /#(ai-limit|ai-quota)$/],
  ["밥솥에서 타는 냄새가 나는데 써도 되나요?", /#danger$/], ["글씨가 너무 작아요", /#easy-mode$/], ["세탁기는 왜 고칠지 바꿀지 결론이 없어요?", /#washer-fridge$/],
  ["에어컨도 진단할 수 있어요?", /#(items|step1-item)$/], ["헌옷 버릴 데 찾아줘", /#(disposal|clothing-bin)$/], ["삼성 서비스센터 번호 알려줘", /#repair-contact$/],
  ["무료인가요 유료인가요", /#fee$/], ["세탁기에 4C가 떠요", /#(error-code|samsung-washer-4c)$/], ["보증 기간 남았는지 알려줘", /#(warranty|warranty-period)$/],
  ["마이크가 안 돼요", /#mic$/], ["동영상이 안 올라가요", /#video$/], ["인터넷이 끊겼대요", /#offline$/], ["예전 기록 지우고 싶어요", /#(history|save-fail|retention)$/],
  ["바꾸라는 기준이 뭐예요? 몇 퍼센트?", /#verdict$/], ["AI가 붐빈다고 나와요", /#ai-busy$/], ["위치 동의 끄고 싶어요", /#settings$/], ["고객센터 이메일이 뭐예요?", /#contact$/],
  ["OE가 떠요", /#(lg-washer-oe|error-code)$/], ["산 지 8개월인데 무료로 고칠 수 있어요?", /#warranty-/], ["8년 된 냉장고 부품이 있을까요?", /#parts-keep$/], ["월세 집 세탁기인데 제가 고쳐야 해요?", /#rent-option$/],
  ["no_consent 403 오류", /#ai-codes$/, "operator"],
];
const ask = process.argv.slice(2).join(" ");
if (ask) console.log(search(ask));
else {
  let miss = 0, first = 0;
  for (const [q, want, role] of CASES) {
    const hit = search(q, role), at = hit.findIndex((h) => want.test(h.id));
    if (at < 0) { miss++; console.log(`못 찾음: ${q} → ${hit.map((h) => h.id).join(", ")}`); } else if (at === 0) first++;
  }
  const leak = ["no_consent 403 오류", "개인정보 유출 사고 대응", "모니터링 경고 기준", "접근 키 INVALID_INPUT"].flatMap((q) => search(q, "public", 99)).filter((h) => h.id.startsWith("GCJ-DOC-05"));
  console.log(`질문 ${CASES.length}개 가운데 앞 3개 안에 ${CASES.length - miss}개, 첫째로 ${first}개. 일반 사용자 검색에 나온 운영자용 청크 ${leak.length}개`);
  if (miss || leak.length) process.exit(1);
}
