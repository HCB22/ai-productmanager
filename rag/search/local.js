// DB가 없을 때 쓰는 저장소. 벡터를 JSON 파일 하나에 넣고 모두 비교해요 (수백 개까지는 이걸로 충분해요).
// DB 함수(supabase/migrations/*rag*)와 이름, 인자, 답이 같아서 core.js는 어느 쪽인지 몰라도 돼요.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { DIM } from "./core.js";

const EMPTY = { model: "", dimensions: 0, documents: [], chunks: [] };
const length = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
const cosine = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0) / (length(a) * length(b));

export function localStore(file) {
  const read = () => {
    let text;
    try { text = readFileSync(file, "utf8"); } catch (e) { if (e.code === "ENOENT") return EMPTY; throw e; }
    try { const x = JSON.parse(text); if (Array.isArray(x.documents) && Array.isArray(x.chunks)) return x; } catch { /* 깨진 파일 */ }
    return { ...EMPTY, broken: true };
  };
  const usable = (x, model) => x.model === model && x.dimensions === DIM;
  const calls = {
    rag_index_info() {
      const x = read(), groups = new Map();
      if (x.broken) return [{ model: "", dimensions: 0, chunks: 0 }];
      for (const c of x.chunks) for (const d of new Set([x.dimensions, c.embedding?.length ?? 0])) groups.set(d, (groups.get(d) ?? 0) + 1);
      return [...groups].map(([dimensions, chunks]) => ({ model: x.model, dimensions, chunks }));
    },
    rag_hashes({ p_model }) {
      const x = read();
      return usable(x, p_model) ? Object.fromEntries(x.chunks.filter((c) => c.embedding?.length === DIM).map((c) => [c.id, c.hash])) : {};
    },
    rag_save({ p_model, p_documents, p_chunks }) {
      if (!p_documents.length || !p_chunks.length) throw new Error("저장할 자료가 비어 있어요");
      const x = read(), old = new Map((usable(x, p_model) ? x.chunks : []).map((c) => [c.id, c])), ids = new Set(p_chunks.map((c) => c.id));
      const chunks = p_chunks.map((c) => {
        const before = old.get(c.id), embedding = c.embedding ? JSON.parse(c.embedding) : before?.hash === c.hash ? before.embedding : null;
        if (embedding?.length !== DIM) throw new Error(`${c.id}의 벡터가 ${DIM}차원이 아니에요`);
        return { ...c, embedding };
      });
      // 쓰다가 멈춰도 예전 파일이 깨지지 않게 다 쓴 뒤 이름을 바꿔요
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(`${file}.tmp`, JSON.stringify({ model: p_model, dimensions: DIM, documents: p_documents, chunks }));
      renameSync(`${file}.tmp`, file);
      return { saved: chunks.length, removed: x.chunks.filter((c) => !ids.has(c.id)).length };
    },
    // 권한은 순위를 매기기 전에 걸러요
    rag_search({ p_model, p_embedding, p_access, p_limit }) {
      const x = read(), q = JSON.parse(p_embedding), docs = new Map(x.documents.filter((d) => p_access.includes(d.access)).map((d) => [d.id, d]));
      if (!usable(x, p_model)) return [];
      return x.chunks.filter((c) => docs.has(c.document_id)).map((c) => {
        const d = docs.get(c.document_id);
        return { chunk_id: c.id, document_id: d.id, document_title: d.title, heading: c.heading, content: c.content, source: d.source, sources: c.sources, status: c.status, needs_check: c.needs_check, score: cosine(q, c.embedding) };
      }).sort((a, b) => b.score - a.score || (a.chunk_id < b.chunk_id ? -1 : 1)).slice(0, Math.min(Math.max(p_limit, 1), 20));
    },
  };
  return async (name, args) => calls[name](args);
}
