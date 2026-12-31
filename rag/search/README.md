# RAG 검색 모듈

질문을 넣으면 지식베이스에서 가장 가까운 **상위 k개**(기본 3개)를 문서 ID, 출처, 유사도 점수와 함께 돌려줘요. 서버에서는 Supabase pgvector를, DB가 없는 내 컴퓨터에서는 JSON 파일을 써요. 기존 서비스 코드는 바꾸지 않은 별도 모듈이에요.

```
rag/docs/*.md → knowledge.json(청크 113개) → gemini-embedding-2 → Supabase pgvector 또는 local-index.json
질문 → 모델 ID·차원 확인 → gemini-embedding-2 → rag_search → 상위 k개 + 점수
```

| 파일 | 하는 일 |
|---|---|
| `rag/search/core.js` | 임베딩, 색인, 검색, 예외 처리. **모델과 차원, 점수 기준은 여기 한 곳에서만 정해요** |
| `rag/search/local.js` | DB 대신 쓰는 JSON 파일 저장소. DB 함수와 이름과 답이 같아요 |
| `rag/search/cli.mjs` | 내 컴퓨터에서 색인하고 검색하는 명령 |
| `supabase/functions/rag-search/index.ts` | 위 코드를 서버(Edge Function)에서 실행 |
| `supabase/migrations/20261231_rag_search.sql` | pgvector, 표 2개(`rag_documents`, `rag_chunks`), 검색 함수, 권한 |
| `supabase/migrations/20261231_rag_index_info.sql` | 저장된 벡터의 모델 ID와 차원을 알려 주는 함수 |
| `tests/rag-search*.test.cjs` | 규칙, 로컬 저장소, DB 테스트. PR마다 `rag-check.yml`이 실행해요 |

## 정한 것
- **청크**: 문서의 `## 제목` 하나가 청크 하나예요. `rag/build-knowledge.mjs`가 나눠요.
- **임베딩**: 문서와 질문 모두 `gemini-embedding-2`, 768차원이에요. 검색하기 전에 저장된 벡터의 모델 ID와 차원이 코드와 같은지 확인하고, 다르면 `index_mismatch`로 멈춰요. Gemini가 돌려준 벡터의 차원도 확인해요.
- **벡터 검색**: 공개된 서비스는 pgvector를 써요. 로컬 JSON 검색은 DB 없이 연습하고 시험할 때 써요. 둘 다 코사인 유사도라서 같은 벡터면 순서와 점수가 같아요(테스트로 확인).
- **상위 k개**: 안 적으면 3개이고, `topK`로 1~20개를 골라요. 문서를 나눈 청크 기준이라 문서 ID가 같은 결과가 함께 나올 수 있어요.
- **API 키**: 환경변수 `GEMINI_API_KEY`에서만 읽어요. 서버는 Supabase Edge Function Secrets, 내 컴퓨터는 GitHub에 올라가지 않는 `.env` 파일이에요. 코드, 색인 파일, DB, 기록, 답에는 남지 않아요. 질문도 기록하지 않아요.
- **권한**: 서버는 관리자 로그인이나 Vault의 비밀 값을 확인해요. 운영자용 문서는 `"access":"operator"`를 넣을 때만 나오고, 순위를 매기기 전에 걸러요. 로컬 명령에는 로그인이 없어요. 내 컴퓨터의 파일을 읽는 것이라 `--operator`는 잠금이 아니라 거르기예요.

## 실행 방법 1: 내 컴퓨터에서 (DB 없이)
Node 22 이상이 필요하고 따로 설치할 것은 없어요. 저장소 맨 위 폴더에서 해요.

1. [Google AI Studio](https://aistudio.google.com/apikey)에서 만든 키를 `.env` 파일에 한 줄로 적어요: `GEMINI_API_KEY=내 키`
2. 색인해요. 자료를 고친 뒤에도 같은 명령을 쓰고, 바뀐 청크만 다시 만들어요.
   ```
   node --env-file=.env rag/search/cli.mjs index
   ```
3. 물어봐요. 개수는 `--top 5`, 운영자용 문서까지 보려면 `--operator`를 붙여요.
   ```
   node --env-file=.env rag/search/cli.mjs "보증 기간이 얼마예요?"
   ```

벡터는 `rag/search/local-index.json`에 저장되고 GitHub에는 올라가지 않아요. 무료 한도가 1분에 100개쯤이라 처음 색인할 때(청크 113개) 한도에 걸릴 수 있어요. 그러면 명령이 1분 쉬고 저절로 이어서 해요.

## 실행 방법 2: 서버에서 (Supabase)
처음 한 번은 마이그레이션 두 개를 순서대로 실행하고 `rag-search` 함수를 배포해요. 그다음은 Supabase [SQL Editor](https://supabase.com/dashboard/project/_/sql/new)에서 해요. 키나 비밀 값을 적을 일은 없어요.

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

프로그램에서는 `POST /functions/v1/rag-search`에 관리자 로그인 토큰(`Authorization: Bearer …`)과 `{"question":"…","topK":5}`를 보내요.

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
| `topK`가 1~20의 정수가 아님 | 400 `bad_top_k` |
| 로그인 없음 / 비밀 값 틀림 / 관리자 아님 | 401 `no_auth` / 401 `bad_secret` / 403 `not_admin` |
| 자료를 아직 안 넣음 / 키 없음 | 503 `not_indexed` / `no_key` |
| 저장된 벡터의 모델 ID나 차원이 코드와 다름 | 503 `index_mismatch`. 다시 색인하면 돼요 |
| Gemini가 답하지 않음(한 번 더 물어본 뒤) | 502 `embedding_failed` |

## 테스트
```
node --test tests/rag-search.test.cjs tests/rag-search-local.test.cjs tests/rag-search-db.test.cjs
```
진짜 Gemini와 Supabase에는 보내지 않아요. 로컬 검색은 가짜 벡터로만 확인했고, 진짜 키로는 아직 실행해 보지 못했어요. DB 테스트는 임시 PostgreSQL을 띄워서 하고, PostgreSQL과 pgvector가 없으면 건너뛰어요(`sudo apt-get install postgresql-16-pgvector`).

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
