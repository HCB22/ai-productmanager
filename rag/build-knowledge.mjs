// rag/docs/*.md → rag/knowledge.json. 설치할 것 없이 Node로 실행해요.
//   node rag/build-knowledge.mjs          만들기
//   node rag/build-knowledge.mjs --check  knowledge.json이 문서와 같은지만 확인
// "## 제목" 하나가 청크 하나예요. 규칙에 어긋나면 만들지 않고 멈춰요.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, "..");
const BASIS = { branch: "main", commit: "c4ffa54", checkedAt: "2026-12-31", method: "소스코드와 저장소 문서를 읽고 확인. 오류 코드와 보증은 제조사 공식 안내를 읽고 요약함. 실제 서비스 화면은 열어 보지 않음" };
const ACCESS = { public: "누구나. 일반 사용자 답변에 써도 됨", operator: "운영자만. 일반 사용자의 검색에서 반드시 제외" };
const STATUS = { "확인됨": "confirmed", "일부 확인 필요": "partial", "확인 필요": "needs_check" };
const MAX = 900;  // 청크 본문 글자 수 상한
// 넣으면 안 되는 것: 키·토큰, 이메일, 휴대폰 번호, 주민등록번호, Supabase 프로젝트 주소, 저장소에 적힌 운영자 이름
const SECRET = [/AIza[\w-]{20,}/, /sb_(publishable|secret)_\w+/, /\beyJ[\w-]{10,}/, /\bsk-[\w-]{10,}/, /\bgh[pousr]_\w{10,}/, /\b[a-f0-9]{32,}\b/i,
  /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, /\b01[016789][-\s]?\d{3,4}[-\s]?\d{4}\b/, /\b\d{6}-[1-4]\d{6}\b/, /\w+\.supabase\.co/];
const owner = readFileSync(join(root, "preview/diagnose/privacy.html"), "utf8").match(/개인정보 보호 책임자:\s*([가-힣]{2,4})/)?.[1];

const errors = [], documents = [], chunks = [];
const files = {};
const read = (p) => (files[p] ??= readFileSync(join(root, p), "utf8"));

for (const name of readdirSync(join(here, "docs")).filter((f) => f.endsWith(".md")).sort()) {
  const text = readFileSync(join(here, "docs", name), "utf8").replace(/\r\n/g, "\n"), bad = (m) => errors.push(`${name}: ${m}`);
  for (const re of SECRET) if (re.test(text)) bad(`넣으면 안 되는 값이 있어요 (${re})`);
  if (owner && text.includes(owner)) bad("운영자 이름이 있어요");
  const front = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!front) { bad("맨 위 문서 정보가 없어요"); continue; }
  const meta = Object.fromEntries(front[1].split("\n").map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]));
  for (const k of ["id", "title", "source", "version", "updated", "access"]) if (!meta[k]) bad(`${k}가 없어요`);
  if (!ACCESS[meta.access]) bad(`모르는 접근 권한: ${meta.access}`);
  if (documents.some((d) => d.id === meta.id)) bad(`문서 ID가 겹쳐요: ${meta.id}`);
  const mine = [];
  for (const part of text.slice(front[0].length).split(/^## /m).slice(1)) {
    const heading = part.slice(0, part.indexOf("\n")).trim();
    const m = part.match(/<!-- id: ([a-z0-9-]+) \| status: (.+?) \| tags: (.+?) \| src: (.+?)(?: \| for: (.+?))? -->\n/);
    if (!m) { bad(`"${heading}"의 청크 정보가 없어요`); continue; }
    const [all, key, status, tags, src, scope] = m, id = `${meta.id}#${key}`, content = part.slice(part.indexOf(all) + all.length).trim();
    const lines = content.split("\n"), open = lines.filter((l) => l.startsWith("확인 필요: ")).map((l) => l.slice(7));
    if (!STATUS[status]) bad(`${key}: 모르는 확인 상태 ${status}`);
    if ((status === "확인됨") !== (open.length === 0)) bad(`${key}: 확인 상태와 "확인 필요:" 줄이 맞지 않아요`);
    if (!content || content.length > MAX) bad(`${key}: 본문이 비었거나 ${MAX}자를 넘어요 (${content.length})`);
    if ([...chunks, ...mine].some((c) => c.id === id)) bad(`청크 ID가 겹쳐요: ${id}`);
    const sources = src.split(",").map((s) => s.trim()).map((s) => {
      const web = s.match(/^(.+?)=(https:\/\/\S+)$/);  // 바깥 자료는 "이름=주소"로 적어요
      if (web) return { title: web[1], url: web[2] };
      const [path, symbol] = s.split("#");
      if (!existsSync(join(root, path))) bad(`${key}: 출처 파일이 없어요 ${path}`);
      else if (symbol && !read(path).includes(symbol)) bad(`${key}: ${path}에 ${symbol}이 없어요`);
      return symbol ? { path, symbol } : { path };
    });
    // 어느 물건·회사의 글인지와 오류 코드 (없으면 모두에게 해당)
    const { item, brand, codes, ...rest } = Object.fromEntries((scope ?? "").split(" ").filter(Boolean).map((x) => x.split("=")));
    if (Object.keys(rest).length) bad(`${key}: 모르는 for 항목 ${Object.keys(rest)}`);
    mine.push({ id, documentId: meta.id, documentTitle: meta.title, heading, content, version: meta.version, access: meta.access, status: STATUS[status], needsCheck: open, tags: tags.split(",").map((t) => t.trim()), sources, ...(item ? { item } : {}), ...(brand ? { brand } : {}), ...(codes ? { codes: codes.split(",") } : {}) });
  }
  chunks.push(...mine);
  documents.push({ id: meta.id, title: meta.title, source: meta.source, version: meta.version, updated: meta.updated, access: meta.access, file: `rag/docs/${name}`,
    sourceFiles: [...new Set(mine.flatMap((c) => c.sources.map((s) => s.path ?? s.url)))].sort(), chunkCount: mine.length });
}
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const out = JSON.stringify({
  schemaVersion: "1.0", service: "고칠지도", language: "ko", basis: BASIS, accessLevels: ACCESS,
  statusLevels: { confirmed: "자료에서 확인함", partial: "일부는 확인되지 않음. needsCheck의 내용은 단정하지 말 것", needs_check: "답의 핵심이 확인되지 않음. 확인이 필요하다고 답할 것" },
  documents, chunks,
}, null, 2) + "\n";
const file = join(here, "knowledge.json");
if (process.argv.includes("--check")) {
  if (!existsSync(file) || readFileSync(file, "utf8") !== out) { console.error("knowledge.json이 문서와 달라요. node rag/build-knowledge.mjs를 실행하세요."); process.exit(1); }
} else writeFileSync(file, out);
const n = (s) => chunks.filter((c) => c.status === s).length, len = chunks.map((c) => c.content.length);
console.log(`문서 ${documents.length}개, 청크 ${chunks.length}개 (확인됨 ${n("confirmed")}, 일부 확인 필요 ${n("partial")}, 확인 필요 ${n("needs_check")}), 본문 ${Math.min(...len)}~${Math.max(...len)}자`);
for (const d of documents) console.log(d.id, d.access, d.chunkCount, d.title);
