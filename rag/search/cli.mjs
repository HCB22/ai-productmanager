// DB 없이 내 컴퓨터에서 검색하기. 설명: rag/search/README.md
//   node --env-file=.env rag/search/cli.mjs index
//   node --env-file=.env rag/search/cli.mjs "보증 기간이 얼마예요?" [--top 5] [--operator]
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { run } from "./core.js";
import { localStore } from "./local.js";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const stop = (why) => { console.error(why); process.exit(1); };
let args;
try { args = parseArgs({ allowPositionals: true, options: { top: { type: "string" }, operator: { type: "boolean" } } }); } catch (e) { stop(e.message); }
const { values, positionals: [first] } = args;
if (!first) stop('사용법: node --env-file=.env rag/search/cli.mjs index   또는   node --env-file=.env rag/search/cli.mjs "질문" [--top 5] [--operator]');

// 처음 색인할 때는 청크가 무료 한도(1분에 100개쯤)보다 많아서, 막히면 1분 쉬고 이어서 해요
const sleep = (ms) => {
  if (first === "index") { ms = 61_000; console.error("Gemini가 잠깐 막혔어요. 1분 쉬고 이어서 할게요."); }
  return new Promise((ok) => setTimeout(ok, ms));
};
const { status, body } = await run(
  first === "index" ? { action: "index" } : { question: first, topK: values.top === undefined ? undefined : Number(values.top), access: values.operator ? "operator" : "public" },
  {
    fetch, env: (n) => process.env[n], sleep, log: (x) => console.error(JSON.stringify(x)),
    knowledge: JSON.parse(readFileSync(at("../knowledge.json"), "utf8")), rpc: localStore(process.env.RAG_INDEX_FILE || at("local-index.json")),
  });
if (status !== 200) stop(body.message ?? body.error);
if (first === "index") console.log(`색인 완료: 전체 ${body.total}개, 새로 만든 벡터 ${body.embedded}개, 지운 것 ${body.removed}개 (${body.model}, ${body.dimensions}차원)`);
else if (!body.results.length) console.log(`${body.message} (가장 높은 점수 ${body.bestScore})`);
else for (const [i, r] of body.results.entries()) console.log(`${i + 1}. ${r.score.toFixed(3)}  ${r.documentId}  ${r.title} > ${r.heading}\n   출처: ${r.sourceFiles.map((s) => s.url ?? s.path).join(", ")}`);
