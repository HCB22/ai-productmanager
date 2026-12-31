# RAG용 지식베이스

고칠지도 서비스 자체를 설명하는 문서와, 검색에 바로 쓸 수 있게 나눈 `knowledge.json`이에요. 결과 화면의 [AI 도우미](assistant/README.md)가 이 자료를 찾아 답해요.

RAG를 어디에 어떻게 쓸지 분석한 7가지는 [PLAN.md](PLAN.md)에 있어요. 아직 만들지 않은 계획이라 `knowledge.json`에는 넣지 않았어요.

| ID | 제목 | 버전 | 접근 권한 | 청크 | 출처 |
|---|---|---|---|---:|---|
| GCJ-DOC-01 | [사용설명서](docs/01_user-guide.md) | 1.0.0 | public | 11 | 진단 화면 코드, 판정 규칙, 처리방침, 위치 이용약관 |
| GCJ-DOC-02 | [자주 묻는 질문](docs/02_faq.md) | 1.1.0 | public | 18 | 진단 화면 코드, 고장·수리점 자료, 처리방침, DB 규칙 |
| GCJ-DOC-03 | [주요 기능 설명서](docs/03_features.md) | 1.0.1 | public | 13 | 판정·추천 규칙, 고장·수리점 자료, docs/11, docs/14 |
| GCJ-DOC-04 | [오류 대응 안내서](docs/04_troubleshooting.md) | 1.0.0 | public | 17 | 진단 화면의 안내 문구, docs/11 |
| GCJ-DOC-05 | [운영자용 오류 대응 안내서](docs/05_operator-troubleshooting.md) | 1.0.0 | operator | 7 | docs/09, 11, 13, 14, 15, AI 진단 서버 코드 |
| GCJ-DOC-06 | [세탁기·냉장고 오류 코드](docs/06_error-codes.md) | 1.0.0 | public | 24 | LG전자, 삼성전자서비스 고객지원 |
| GCJ-DOC-07 | [보증·부품·빌린 제품](docs/07_warranty.md) | 1.0.0 | public | 9 | LG전자, 삼성전자서비스, 생활법령정보, 소유 형태 안내 |
| GCJ-DOC-08 | [고장별 확인 방법](docs/08_fault-checks.md) | 1.0.0 | public | 14 | 고장 자료(faults.ts) |

2026-12-31에 `main`의 c4ffa54를 읽고 확인했어요. 실제 서비스 화면을 열어 확인한 것은 아니에요. 파일 단위 출처는 `knowledge.json`에 있어요.

## 청크
- 문서의 `## 제목` 하나가 청크 하나예요. 한 가지 질문에 답할 만큼만 담았어요(본문 900자까지).
- 항목: `id`, `documentId`, `documentTitle`, `heading`, `content`, `version`, `access`, `status`, `needsCheck`, `tags`, `sources`, 필요하면 `item`, `brand`, `codes`(오류 코드)
- 바깥 자료는 글을 베끼지 않고 사실만 우리 말로 요약하고 원문 주소를 `sources`에 적어요. LG전자와 삼성전자서비스 고객지원 글의 이용 조건은 찾지 못해서 확인하지 못했어요.
- 임베딩할 때는 `documentTitle`, `heading`, `tags`, `content`를 이어 붙이세요. 벡터는 이 파일에 넣지 않고 Supabase에 저장해요([검색 모듈](search/README.md)).

| `status` | 뜻 | 답할 때 |
|---|---|---|
| `confirmed` | 자료에서 확인함 | 그대로 답해요 |
| `partial` | 일부가 확인되지 않음 | `needsCheck`의 내용은 단정하지 않아요 |
| `needs_check` | 답의 핵심이 확인되지 않음 | 확인이 필요하다고 답해요 |

## 접근 권한
- `public`은 누구나, `operator`는 운영자만이에요. 검색하기 **전에** 서버에서 `access`로 걸러야 해요.
- **이 표시만으로는 막히지 않아요.** 저장소가 공개라서 파일 자체는 누구나 볼 수 있어요. 운영자용 문서도 이미 공개된 docs의 내용만 담았어요. 비밀로 할 내용은 여기에 넣지 마세요.

## 고치는 방법
1. `docs/`의 글을 고치고 그 문서의 `version`과 `updated`를 올려요. 확인되지 않은 것은 `확인 필요: `로 시작하는 줄에 적어요.
2. `node rag/build-knowledge.mjs`로 `knowledge.json`을 다시 만들어요. 겹친 ID, 없는 출처, 키·이메일·휴대폰 번호·운영자 이름이 있으면 멈춰요.
3. 서버의 검색에도 반영하려면 [검색 모듈](search/README.md)의 "자료를 고쳤을 때"를 따라요.
4. `node rag/search-check.mjs`로 질문 25개가 맞는 청크를 찾는지 봐요. 질문과 문서를 같은 사람이 만들어서 실제 검색 정확도와는 달라요.
