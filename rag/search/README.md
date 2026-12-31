# RAG 검색 모듈

질문을 넣으면 지식베이스에서 가장 가까운 **상위 3개**를 문서 ID, 출처, 유사도 점수와 함께 돌려줘요. 기존 서비스 코드는 바꾸지 않은 별도 모듈이에요.

```
rag/docs/*.md → knowledge.json(청크 65개) → gemini-embedding-2 → Supabase pgvector
질문 → gemini-embedding-2 → rag_search() → 상위 3개 + 점수
```

| 파일 | 하는 일 |
|---|---|
| `rag/search/core.js` | 임베딩, 색인, 검색, 예외 처리. **모델과 차원, 점수 기준은 여기 한 곳에서만 정해요** |
| `supabase/functions/rag-search/index.ts` | 위 코드를 서버(Edge Function)에서 실행 |
| `supabase/migrations/20261231_rag_search.sql` | pgvector, 표 2개(`rag_documents`, `rag_chunks`), 검색 함수, 권한 |
| `tests/rag-search.test.cjs`, `tests/rag-search-db.test.cjs` | 테스트 18개. PR마다 `rag-check.yml`이 실행해요 |

## 정한 것
- **청크**: 문서의 `## 제목` 하나가 청크 하나예요. `rag/build-knowledge.mjs`가 나눠요.
- **임베딩**: 문서와 질문 모두 `gemini-embedding-2`, 768차원이에요. DB의 `vector(768)`은 다른 차원을 거절하고, 모델 이름이 다른 벡터는 비교하지 않아요.
- **벡터 검색**: Supabase가 있어서 pgvector를 써요. 그래서 로컬 벡터 검색은 만들지 않았어요.
- **상위 3개**: 문서를 나눈 청크 기준이에요. 문서가 5개뿐이라 문서 단위로 3개를 주면 거의 전부가 나와요. 그래서 문서 ID가 같은 결과가 함께 나올 수 있어요.
- **API 키**: Supabase Edge Function Secrets의 `GEMINI_API_KEY`에서만 읽어요. 코드, DB, 기록, 답에는 남지 않아요. 질문도 기록하지 않아요.
- **권한**: 관리자 로그인이나 Vault의 비밀 값이 있어야 해요. 운영자용 문서는 `"access":"operator"`를 넣을 때만 나와요.

## 실행 방법
Supabase [SQL Editor](https://supabase.com/dashboard/project/_/sql/new)에서 해요. 키나 비밀 값을 적을 일은 없어요.

1. 질문을 보내요. 번호가 하나 나와요.
   ```sql
   select public.rag_invoke('{"question":"사진 찍은 거 어디 저장돼요?"}');
   ```
2. 몇 초 뒤 그 번호를 넣어 결과를 봐요. 답은 몇 시간 뒤 저절로 지워져요.
   ```sql
   select r->>'documentId' 문서, r->>'title' 제목, r->>'heading' 부분, r->>'score' 점수, r->>'source' 출처
     from net._http_response, jsonb_array_elements(content::jsonb->'results') r where id = 번호;
   ```
   아무것도 안 나오면 `select status_code, content from net._http_response where id = 번호;`로 이유를 봐요.

프로그램에서는 `POST /functions/v1/rag-search`에 관리자 로그인 토큰(`Authorization: Bearer …`)과 `{"question":"…"}`를 보내요.

### 답의 모양
```json
{ "model": "gemini-embedding-2", "dimensions": 768,
  "results": [{ "documentId": "GCJ-DOC-02", "chunkId": "GCJ-DOC-02#photo-storage", "title": "고칠지도 자주 묻는 질문",
    "heading": "…", "score": 0.719, "source": "진단 화면 코드, …", "sourceFiles": [{ "path": "…" }], "status": "confirmed", "needsCheck": [], "content": "…" }] }
```

### 예외
| 상황 | 답 |
|---|---|
| 관련 자료가 없음 | 200, `results: []`, `reason: "no_match"`, 안내 문구 |
| 빈 질문 / 300자 넘음 | 400 `empty_question` / `too_long` |
| 로그인 없음 / 비밀 값 틀림 / 관리자 아님 | 401 `no_auth` / 401 `bad_secret` / 403 `not_admin` |
| 자료를 아직 안 넣음 / 키 없음 | 503 `not_indexed` / `no_key` |
| Gemini가 답하지 않음(한 번 더 물어본 뒤) | 502 `embedding_failed` |

## 테스트
```
node --test tests/rag-search.test.cjs tests/rag-search-db.test.cjs
```
진짜 Gemini와 Supabase에는 보내지 않아요. DB 테스트는 임시 PostgreSQL을 띄워서 하고, PostgreSQL과 pgvector가 없으면 건너뛰어요(`sudo apt-get install postgresql-16-pgvector`).

## 자료를 고쳤을 때
1. `rag/docs/`를 고치고 `node rag/build-knowledge.mjs`를 실행해 GitHub에 올려요.
2. `rag-search` 함수를 새 커밋 번호로 다시 배포해요. 함수는 정해 둔 커밋의 `knowledge.json`을 읽어요.
3. SQL Editor에서 `select public.rag_invoke('{"action":"index"}');`를 실행해요. 바뀐 청크만 다시 임베딩하고 없어진 것은 지워요.

## 실제로 재 본 결과 (2026-12-31, 배포된 서버)
"결과 없음" 기준 0.68은 아래 첫 줄의 질문으로 정하고, 둘째 줄의 새 질문으로 확인했어요.

| 질문 | 관련 있는 질문의 첫째 점수 | 관련 없는 질문의 첫째 점수 |
|---|---|---|
| 기준을 정할 때 | 20개, 0.70~0.83. 모두 맞는 청크가 앞 3개 안 | 13개, 0.54~0.67 |
| 새 질문 | 8개, 0.69~0.77. 모두 맞는 청크가 앞 3개 안 | 4개, 0.57~0.62. 모두 "결과 없음" |

- **두 점수의 사이가 좁아요.** "이 냉장고 중고로 얼마에 팔려요?"는 0.685로 기준을 넘어 관련 없는 자료가 나왔어요. 그래서 답을 만드는 쪽에서 자료에 정말 답이 있는지 한 번 더 봐야 해요.
- "탈퇴는 어떻게 해요?"는 문서에 "탈퇴"라는 말이 없어서, 가까운 가입과 보관 기간 안내만 나왔어요(0.698).
- 질문과 문서를 같은 사람이 만들어서 실제 사용자의 질문에서는 더 낮을 수 있어요.
- 한꺼번에 34개를 보냈을 때 2개가 Gemini의 분당 한도(429)에 걸렸어요.
