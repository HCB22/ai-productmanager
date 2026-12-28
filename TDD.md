# 🛠️ 고칠지도 기술 설계서 (TDD)

> 작성: 2026-12-21 · 기준 문서: [PRD v0.4](docs/02_PRD.md) · [성공 지표](docs/03_metrics.md) · [Day 04 기술 설계(Supabase 저장)](docs/TECH_DESIGN.md)
>
> 이 문서는 **초기 MVP를 실제로 만들고 배포하는 데 필요한 기술만** 고르고, 고른 이유를 적은 문서예요. `docs/TECH_DESIGN.md`(Day 04, 진단 기록·피드백 저장)는 이 문서의 4장·7장에 그대로 들어 있고, 앞으로는 이 문서를 기준으로 고쳐요.
>
> 표시: ✅ 지금 저장소에 구현됨 · 🟡 일부 구현 · ⬜ 앞으로 할 일

---

## 0. 한눈에 보기

| 항목 | MVP 선택 | 한 줄 이유 |
|---|---|---|
| 화면 | Next.js(App Router) 모바일 웹 + PWA | 화면과 서버 API를 한 프로젝트에서 만들고, 설치 없이 휴대폰에서 바로 씀 |
| 서버 | Next.js API Routes (Vercel 서버리스) | AI·카카오 키를 브라우저에 두지 않으려면 서버가 필요한데, 따로 서버를 운영할 인력이 없음 |
| DB | Supabase PostgreSQL (서울 리전) | 진단 기록·👍/👎·지표 이벤트 저장. 인증·보안 규칙(RLS)·대시보드가 같이 옴 |
| 인증 | Supabase 익명 로그인 + 닉네임(별명) | PRD 비목표 "회원가입 없음"을 지키면서 기기별 내 기록만 보게 함. "비회원으로 시작하기" → 닉네임 → 동의 |
| AI | 시험판: Supabase Edge Function `ai-diagnose` → Google Gemini API 무료 등급(막히면 OpenRouter 무료 모델, 동의한 사람만, [docs/11](docs/11_ai-openrouter.md)) / 앱: Google Gemini API(이미지 입력) + 코드 규칙 | 사진 속 고장·라벨 글자를 읽고, 결론(고치기/바꾸기)은 코드가 계산 |
| 외부 연동 | 카카오 지도·로컬 검색, Web Speech API, 공유(Web Share) | 시니어가 "전화 한 번·버튼 한 번"으로 끝내게 |
| 배포 | Vercel(정식) + GitHub Pages(시험판) | 무료, GitHub에 올리면 자동 배포 |

**MVP에서 쓰지 않는 기술**: 별도 백엔드 서버(Spring·Express 등), 자체 회원가입·소셜 로그인, 결제, 사진 저장소(Storage), 자체 AI 모델 학습, 네이티브 앱 스토어 출시(Capacitor 준비만 해 둠). 이유는 각 장에 적었어요.

---

## 1. 시스템 아키텍처

### 1-1. 전체 구조

```mermaid
flowchart LR
  subgraph Phone["사용자 휴대폰 (브라우저 · PWA)"]
    UI["진단 화면<br/>Next.js 페이지"]
    MEDIA["사진 줄이기 · 동영상 4컷<br/>소리 그림 만들기"]
    TTS["결과 읽어 주기<br/>Web Speech API"]
    SHARE["가족에게 보내기<br/>Web Share"]
    LS[("이 기기 기록<br/>localStorage")]
  end

  subgraph Vercel["Vercel (Next.js 서버)"]
    DX["/api/diagnose"]
    CT["/api/centers"]
    FB["/api/feedback"]
    RULE["결론 규칙 · 가격 계산<br/>verdict.ts · price.ts"]
    DATA["고장 유형 · 수리처 표<br/>faults.ts · repair-links.ts"]
  end

  subgraph Supa["Supabase (서울)"]
    AUTH["Auth<br/>익명 로그인"]
    REST["PostgREST API"]
    PG[("PostgreSQL<br/>diagnoses · feedback · events")]
  end

  GEMINI["Google Gemini API<br/>이미지 이해"]
  KAKAO["카카오 로컬 검색<br/>카카오맵"]

  UI --> MEDIA --> DX
  DX --> GEMINI
  DX --> RULE
  RULE --> DATA
  UI --> CT --> KAKAO
  UI --> FB
  DX -. "이벤트 기록" .-> PG
  FB -. "이벤트 기록" .-> PG
  UI -- "익명 토큰" --> AUTH
  UI -- "내 진단 기록 저장·조회" --> REST --> PG
  UI --> TTS
  UI --> SHARE
  UI --> LS
```

### 1-2. 구성 요소별 역할

| 구성 요소 | 위치(저장소) | 역할 | 상태 |
|---|---|---|:---:|
| 정식 앱 | `app/` | 진단 입력 → AI 진단 → 결과 → 수리처 연결. API Routes 포함 | 🟡 P0 기능 구현, 배포 전 |
| 시험판 | `preview/`, `preview/diagnose/` | 시니어용 3단계 화면·말로 설명·큰 글씨 결과를 휴대폰에서 먼저 시험. 서버 없이 기기 안 규칙 진단 | ✅ GitHub Pages |
| 진단 기록 저장 | `preview/diagnose/cloud.js` → 앱으로 옮길 예정 | Supabase 익명 로그인 + 내 기록 저장·조회·삭제 | ✅ 시험판 / ⬜ 앱 |
| DB 스키마 | `supabase/schema.sql` | 테이블·RLS 정책·보유기간 파기 | ✅ |
| 모바일 포장 | `mobile/` (Capacitor) | 배포 주소를 앱 껍데기로 감싸 스토어용 빌드 | 🟡 준비만, MVP 이후 |
| HTML 프로토타입 | `prototype/` | 발표·시연용 한 파일 (`app/src`에서 빌드) | ✅ |

### 1-3. 왜 이 구조인가
- **서버를 따로 두지 않음**: 1인 프로젝트이고 기간이 15일이라 서버 운영(배포·보안 패치·모니터링)을 할 여력이 없어요. Next.js API Routes는 화면 코드와 같은 저장소에 있고 Vercel이 알아서 실행해 줘요.
- **사진은 기기 안에서 줄이고, 원본은 어디에도 저장하지 않음**: PRD 비목표(사진·동영상 저장 안 함)와 개인정보 리스크(얼굴·집 내부) 때문이에요. 서버는 줄인 사진을 Gemini에 넘기고 바로 버려요.
- **시험판과 정식 앱을 나눔**: 시니어 화면은 실제 휴대폰에서 자주 고쳐 봐야 해서, 서버 없이 바로 올라가는 정적 시험판으로 빠르게 확인하고, 확정된 화면을 `app/`으로 옮겨요.

---

## 2. 프론트엔드 및 백엔드 개발 기술

### 2-1. 프론트엔드

| 기술 | 쓰는 곳 | 고른 이유 |
|---|---|---|
| **Next.js 16 (App Router) + React 19** | `app/src/app` | 화면과 API를 한 프로젝트에서. Vercel 배포가 가장 쉬움. 수업 계획 스택과 같음 |
| **TypeScript** | 전체 | 고장 유형·결론 규칙처럼 값이 많은 데이터를 실수 없이 다루려고 |
| **기본 CSS (globals.css)** | 화면 | 디자인은 새로 시작하는 중이라 UI 라이브러리를 묶지 않음. 큰 글씨·큰 버튼만 기본값 |
| **PWA (manifest + service worker)** | `app/public/sw.js`, `manifest.ts` | 앱 스토어 없이 "홈 화면에 추가"로 앱처럼 씀. 인터넷이 끊기면 안내 화면(`offline.html`) |
| **Canvas API** | `app/src/lib/media.ts` | 사진을 긴 변 1024px로 줄이고, 동영상에서 장면 4컷과 소리 그림(스펙트로그램)을 만듦. 동영상 원본을 보내면 비용·시간·개인정보 부담이 커서 장면과 소리 그림만 보냄 |
| **Web Speech API** | `lib/speech.ts` | 결과 읽어 주기(ko-KR, 0.85배). 무료이고 서버로 소리를 보내지 않음 |
| **Web Share API** | `lib/share.ts` | "가족에게 보내기" → 카카오톡·문자 공유 창. 안 되는 기기는 글 복사 |

**시니어 접근성 기본값 (PRD F7)**: 큰 글씨 기본 켬, 한 화면 한 행동, 쉬운 말("고치는 값", "새로 사는 값"), 전화 버튼은 크게 + 번호를 글자로 같이, 버튼 누를 수 없을 때 이유 한 줄.

### 2-2. 백엔드

| API | 하는 일 | 입력 → 출력 | 상태 |
|---|---|---|:---:|
| `POST /api/diagnose` | AI 원인 추정 + 수리처 종류 + 제품·라벨 읽기 | 품목, 증상, 사진(또는 장면 4컷·소리 그림), 브랜드, 연식, 소유 형태 → 원인 후보 ≤3, route, productGuess, label | ✅ |
| `GET /api/centers` | 내 위치 근처 서비스센터·수리점 검색 | 위도·경도, 브랜드 → 장소 3~5곳 (키 없으면 지도 링크) | ✅ |
| 다른 팀용 API v1: `diagnose`, `verdict`, `centers` | 다른 팀에 여는 API. 진단과 판정을 나눔 ([docs/13](docs/13_api-v1.md)) | 사진 → 원인 후보 / 금액·기간·난이도 → 판정 / 동네 이름 또는 좌표 → 수리점 ≤5곳 | ✅ Supabase Edge Function `api-v1` |
| `energy-info` (Supabase Edge Function) | 냉장고·김치냉장고 전기 사용량 조회 (참고 정보. 세탁기는 함수 없이 `washers.json`에서 찾음) | 품목·모델명 → 등록된 전기 사용량·등급 ≤5개 (한국에너지공단 공공 API) | ✅ 배포, 냉장고·김치냉장고 실제 조회 확인(12-28) |
| `POST /api/feedback` | 👍/👎, 행동 클릭, 공유, 번호 틀림 신고 | kind, itemId, verdict, value → ok | ✅ |
| Supabase REST | 내 진단 기록 저장·조회·삭제, 피드백 | 익명 토큰 + 진단 결과 텍스트 | ✅ 시험판 |

| 기술 | 고른 이유 |
|---|---|
| **Next.js API Routes (Node 런타임)** | 키 보호용 얇은 서버로 충분. 별도 서버 불필요 |
| **zod** | AI 응답을 정해진 JSON 형태로 검사. 형식이 틀리면 화면에 내보내지 않음 |
| **Gemini API (fetch 직접 호출)** | SDK 없이 REST `generateContent` 한 번. zod 스키마를 JSON Schema로 바꿔 `responseJsonSchema`로 보내고, 받은 답을 zod로 다시 검사 |
| **Supabase REST (fetch 직접 호출)** | 시험판은 SDK 없이 `fetch`만으로 충분해서 파일이 가벼움. 앱으로 옮길 때 `@supabase/supabase-js`로 바꿔도 됨 |

**데모 모드**: `GEMINI_API_KEY`가 없거나 사진이 없으면 `lib/demo.ts`의 증상 글자 규칙으로 진단해요. 키 없이도 시연·테스트가 되고, 증상이 어떤 고장과도 맞지 않으면 값을 지어내지 않고 "알아보지 못했어요"를 보여 줘요.

---

## 3. 데이터베이스 구조 및 ERD

### 3-1. DB가 필요한가?
**필요해요.** 다만 MVP에서 DB에 넣는 건 **사용자가 만드는 데이터**만이에요.

| 데이터 | 어디에 | 이유 |
|---|---|---|
| 진단 기록, 👍/👎 | **Supabase DB** | 다른 기기·다시 방문 시 "지난 진단 다시 보기", 결정 도움 비율(👍 70%) 지표 |
| 지표 이벤트 (진단, 행동 클릭, 공유, 번호 틀림) | **Supabase DB** | North Star(행동으로 이어진 진단 수)와 관리자 화면(F6) 집계 |
| 고장 유형 71개·수리비 범위·새 제품 가격·제조사 연락처 | **코드 안 표** (`app/src/data/*.ts`) | 직접 검수하고 고치는 "참고표"라 Git으로 바뀐 이력·리뷰를 남기는 게 더 안전. 사용자 요청마다 DB를 읽을 필요도 없음. 검수가 끝나고 운영자가 화면에서 고치게 되면 DB로 옮김 (MVP 이후) |
| 사진·동영상·정확한 위치·이름·연락처·IP | **저장 안 함** | PRD 비목표·개인정보 최소화 |

### 3-2. ERD

```mermaid
erDiagram
  AUTH_USERS ||--o{ DIAGNOSES : "만든다"
  AUTH_USERS ||--o{ FEEDBACK : "남긴다"
  DIAGNOSES ||--o| FEEDBACK : "1건에 1개"
  DIAGNOSES |o--o{ EVENTS : "이어진 행동 (NULL 허용)"
  AUTH_USERS ||--o{ CONSENTS : "동의·철회"
  AUTH_USERS ||--o| PROFILES : "닉네임 0~1개"

  AUTH_USERS {
    uuid id PK "Supabase 익명 사용자"
    timestamptz created_at
  }
  DIAGNOSES {
    uuid id PK
    uuid user_id FK "auth.users.id"
    text category "appliance | clothing"
    text item "품목 ID (예: kettle)"
    text brand "브랜드 ID, 모르면 null"
    text symptom "증상 (200자 이내)"
    text age "lt1 | 1to3 | 3to5 | gt5"
    text verdict "repair | diy | replace | consider"
    int repair_min "고치는 값 하한"
    int repair_max "고치는 값 상한"
    text_array fault_ids "고장 후보 (왜 그 결론인지)"
    text route "service_center | local_shop | diy"
    int new_price_min "결론에 쓴 새 제품 가격"
    int new_price_max
    text price_source "user | ai | table"
    text ownership "own | rental_option | rental_sub"
    text rule_version "결론 규칙 버전"
    timestamptz created_at
  }
  FEEDBACK {
    uuid diagnosis_id PK "FK diagnoses.id"
    uuid user_id FK "auth.users.id"
    boolean helpful "👍 true / 👎 false"
    timestamptz updated_at
  }
  EVENTS {
    bigint id PK
    text type "diagnose | helpful | next_action | share | wrong_number | quote_check"
    jsonb data "품목, 결론, route, 지연시간, 프롬프트 버전 등 (사진·증상 원문 없음)"
    uuid diagnosis_id FK "선택"
    timestamptz created_at
  }
  CONSENTS {
    uuid user_id PK "FK auth.users.id"
    text purpose PK "history_storage"
    text version PK "처리방침 버전 (v2)"
    timestamptz agreed_at
    timestamptz withdrawn_at
  }
  PROFILES {
    uuid user_id PK "FK auth.users.id"
    text nickname "2~12자, 중복 허용, 로그인 수단 아님"
    timestamptz created_at
    timestamptz updated_at
  }
```

### 3-3. 테이블 설명
- `diagnoses`, `feedback`: ✅ `supabase/schema.sql`에 있고 실제 Supabase 프로젝트(gochiljido, 서울)에 만들어져 있어요. 진단을 지우면 피드백도 같이 지워져요(cascade).
- `events`: ✅ `app/src/lib/log.ts`가 쓰는 지표 테이블. 서버(service role)만 쓰고, 사용자는 읽지도 쓰지도 못해요. 전체 정의는 `supabase/schema.sql`, 테이블 정의서·개인정보 점검표는 [`docs/08_db-privacy-checklist.md`](docs/08_db-privacy-checklist.md).
- 진단 → 이벤트 순서: 브라우저가 진단 UUID를 먼저 만들고 → 진단 저장 → 그 ID로 diagnose 이벤트(진단당 1건). 저장 실패 시 서버는 ID 없이 남겨요. 👍/👎 집계 기준은 `feedback` 하나예요. 자세한 결정은 [`docs/08`](docs/08_db-privacy-checklist.md) 6장.
- `consents`, `profiles`: 기록 저장 동의 이력과 닉네임. 동의가 살아 있어야 진단·닉네임을 서버에 저장할 수 있어요(RLS). 익명 계정을 지우면 함께 지워져요. 정의는 [`docs/08`](docs/08_db-privacy-checklist.md) 2장.
- 보유기간: 진단·이벤트 1년, 1년간 안 쓴 익명 계정은 삭제(`pg_cron` 매일 03:00 KST). 증상의 전화번호·이메일은 저장 전에 가려요.
- PRD v0.3에서 추가된 `ownership`(내 것/월세 옵션/렌탈), `no_media`(사진 없이 진단)는 지금 `events.data`에 남기고, 진단 기록 화면에 필요해지면 `diagnoses` 열로 옮겨요. 견적 금액은 저장하지 않고 범위 판정(`quote_band`)만 남겨요.

---

## 4. 데이터 처리 흐름

### 4-1. 진단 한 번의 흐름

```mermaid
sequenceDiagram
  actor U as 사용자
  participant B as 브라우저
  participant S as /api/diagnose
  participant C as Gemini API
  participant R as 결론 규칙(코드)
  participant D as Supabase

  U->>B: 품목·브랜드 고르기, 사진(또는 동영상) 찍기, 증상 버튼
  B->>B: 사진 1024px로 줄이기 / 동영상 → 장면 4컷 + 소리 그림 + 소리 수치
  B->>S: 품목, 증상, 줄인 이미지, 연식, 소유 형태
  S->>C: 시스템 프롬프트 + 그 품목의 고장 유형 목록 + 이미지
  C-->>S: JSON (원인 후보 ≤3, route, productGuess, label, unsure)
  S->>S: zod 검사, 목록에 없는 고장 ID·라벨 번호 모양 아닌 값 버리기
  S->>D: events 기록 (사진·증상 원문 제외)
  S-->>B: 진단 결과
  B->>R: 수리비 범위 · 새 제품 가격 · 연식 · 소유 형태
  R-->>B: 결론 (직접 고치기 / 고치기 / 바꾸기 / 고민해 볼 만해요)
  B->>U: 결론 한 줄 + 지금 할 일 버튼 1개 + 🔊 읽어 주기
  B->>D: 익명 토큰으로 diagnoses 저장 (실패하면 이 기기에만)
  U->>B: 👍/👎, 전화 걸기, 가족에게 보내기
  B->>D: feedback 저장 / events 기록
```

### 4-2. 단계별 규칙
1. **입력**: 사진 1장 또는 동영상 1개(30초 이내). 사진 없이 증상만으로도 진단 가능(P1, 결과에 "사진이 없어 덜 정확해요").
2. **전처리(기기 안)**: 이미지 축소로 전송량·API 비용을 줄여요. 동영상 원본은 서버로 보내지 않아요.
3. **AI 추정(서버)**: 그 품목의 고장 유형 목록 안에서만 고르게 해요. 근거가 부족하면 `unsure=true`, 후보를 비워요.
4. **결론 계산(코드)**: AI가 아니라 `verdict.ts`가 계산해요. 순서는 ① 소유 형태(월세 옵션 → 집주인, 렌탈 → 렌탈 회사) ② DIY 쉬움 → 직접 고치기 ③ 수리비 ≥ 새 제품가 60% → 바꾸기 ④ 수리비 상한 ≤ 40% → 고치기 ⑤ 5년 이상 + ≥30% → 바꾸기 ⑥ 그 외 고민해 볼 만해요.
5. **새 제품 가격 우선순위**: 사용자가 적은 가격 > AI가 제품 이름으로 추정한 가격(평균표의 1/3~3배일 때만) > 품목 평균표.
6. **알아보지 못한 경우**: 고치는 값·새로 사는 값을 보여 주지 않고 "사진을 다시 찍어 주세요" + 서비스센터 연결 버튼만.
7. **저장**: 결과 텍스트만 `diagnoses`에. 저장 실패·오프라인이면 진단은 그대로 보여 주고 `localStorage`에만 남겨요.

---

## 5. 외부 API 연동 방법

| API | 용도 | 연동 방식 | 키 위치 | 실패할 때 | 상태 |
|---|---|---|---|---|:---:|
| **Google Gemini API** | 사진·장면·소리 그림 이해, 라벨 글자 읽기 | 앱: 서버 `lib/diagnose.ts`에서 REST `generateContent` + JSON 스키마. 시험판: Supabase Edge Function `ai-diagnose` (Gemini 먼저, 막히면 OpenRouter 무료 모델 예비) | 앱: 서버 환경변수 `GEMINI_API_KEY` / 시험판: Supabase 비밀 값 `GEMINI_API_KEY`(+예비 `OPENROUTER_API_KEY`) | 데모 규칙 진단, 500이면 "잠시 후 다시 시도해 주세요" | ✅ 시험판 실제 동작 확인(12-22) |
| **카카오 로컬 REST** | 근처 서비스센터·수리점 검색 (정식 앱) | 서버 `/api/centers`에서 `dapi.kakao.com/v2/local/search/keyword.json` | `KAKAO_REST_API_KEY` | `{fallback:true}` → 카카오맵 검색 링크 | ✅ 코드 / ⬜ 키 |
| **카카오맵 JS SDK** | 근처 장소 검색 (시험판) | 브라우저 `kakao.maps.services.Places.keywordSearch` | `preview/diagnose/config.js` `KAKAO_JS_KEY` (도메인 제한) | 지도 검색 링크 | ✅ 실제 동작 확인 |
| **Supabase Auth + REST** | 익명 로그인, 진단 기록, 동의, 닉네임, 계정 삭제 | `/auth/v1/signup`, `/rest/v1/diagnoses`·`consents`·`profiles`, `/rest/v1/rpc/delete_my_account` (fetch, 8초 타임아웃) | 공개용 publishable 키만 브라우저에 | 이 기기 기록만 | ✅ 시험판 |
| **Web Speech API** | 결과 읽어 주기, 말로 증상 설명(시험판) | 브라우저 내장 | 없음 | 한국어 음성 설치 안내 | ✅ |
| **Web Share API** | 가족에게 보내기 | `navigator.share` | 없음 | 글 복사 | ✅ |
| **전화·링크** | 서비스센터 전화, 폐가전 수거(1599-0903), 기부처 | `tel:` 링크, 직접 확인한 고정 표 | 없음 | — | ✅ (번호 검수 필요) |

**원칙**
- 비밀 키(Gemini, 카카오 REST, Supabase service role)는 **서버 환경변수에만**. 브라우저에는 도메인 제한이 걸린 공개 키(카카오 JS, Supabase publishable)만.
- 주소·전화번호는 AI가 만들지 않고 공식 홈페이지에서 직접 확인한 표(`repair-links.ts`)에서만 꺼내요. 사진 라벨에서 읽은 번호는 "라벨에 적힌 번호"로 따로 표시해요.
- 위치(위도·경도)는 검색 요청에만 쓰고 저장·로그하지 않아요.

**왜 이 API들인가**: 카카오는 국내 장소 데이터가 가장 풍부하고 무료 한도가 MVP에 충분해요. 시니어 사용자가 가장 많이 쓰는 앱(카카오톡·카카오맵)과 이어져 익숙해요. 음성·공유는 브라우저 기능이라 비용과 개인정보 부담이 없어요.

---

## 6. AI 기술 적용 방법

### 6-1. AI가 하는 일과 하지 않는 일 (PRD 7장)

| AI(Gemini)가 하는 일 | 코드가 하는 일 | 아무도 하지 않는 일 |
|---|---|---|
| 사진·장면·소리 그림 + 증상 → 고장 유형 목록에서 후보 ≤3 | 결론(고치기/바꾸기) 계산 | 목록에 없는 원인·가격·주소·번호 지어내기 |
| 수리처 종류(route) 고르기 | 수리비·새 제품가 비교, 소유 형태 우선 규칙 | 위험한 DIY 안내 (전자레인지 내부, 220V 분해) |
| 사진에서 브랜드·모델 알아보기, 라벨 글자 그대로 읽기 | 라벨 번호 모양 검사, KC 번호 정리 | 확정 진단·보증 판단 |
| 쉬운 말로 관찰·근거 설명 | 연락처 순서(제조사 → 라벨 → 구매처 → 근처 수리점 → 1372) | |

### 6-2. 사용 기술

| 기술 | 어디서 | 고른 이유 |
|---|---|---|
| **Google Gemini API (이미지 입력 모델)** | 앱 서버 `lib/diagnose.ts` (기본 `gemini-3.1-flash-lite`, 프롬프트 v4), 시험판 Edge Function `ai-diagnose` | 희철 결정(12-22): 무료 등급으로 시작, 사진 1장 진단이 1원 안팎이라 유료로 바꿔도 부담이 작음. 한국어 답과 JSON 출력이 안정적이고 자체 학습 없이 바로 씀 |
| **구조화 출력 (zod 스키마 → JSON Schema)** | 응답 형식 고정 | 화면이 깨지지 않게, 후보 수·값 범위를 코드로 강제 |
| **프롬프트 안에 고장 유형 목록 넣기 (작은 RAG)** | 품목별 `faultsForItem()` | 원인을 고장 유형 DB 안에서만 고르게 해서 지어내기를 막음. 벡터 DB가 필요 없을 만큼 목록이 작음(품목당 3~6개) |
| **동영상 → 장면 4컷 + 스펙트로그램** | 브라우저 `media.ts` | 동영상 원본 대신 가벼운 장면과 "소리 그림"만 보내 덜컹·윙 소리를 보게 함 (비용·개인정보 절약) |
| **MobileNet v2 (기기 안, TensorFlow.js)** | 시험판 `photo-check.js` | 서버 없이 풍경·음식·동물 같은 엉뚱한 사진을 거름. 정식 앱은 AI(Gemini)의 `unsure`로 같은 일을 함 |

**쓰지 않는 것**: 자체 모델 학습·파인튜닝(데이터 없음, 기간 부족), 벡터 DB(목록이 작음), 동영상 원본 전송(비용·개인정보).

### 6-3. 품질 관리
- **프롬프트 버전**: `PROMPT_VERSION`을 모든 진단 이벤트에 남겨 버전별 👍 비율·판단 불가율을 비교해요. 바뀐 내용은 `prompts/prompt-log.md`(⬜)에 기록해요.
- **테스트 세트 30개**: 품목별 실제 고장 사진 + 정답 고장 ID. 목표: 정답이 후보 3개 안에 80% 이상, 판단 불가 20% 이하, 응답 15초 이내(p90, 동영상 포함).
- **모델 선택**: 지금은 무료 등급의 가벼운 모델(`gemini-3.1-flash-lite`)을 쓰고, 테스트 세트로 더 큰 Gemini 모델과 비교해 정확도 차이가 크면 바꿔요. 정식 출시 땐 유료 등급으로 (무료 등급은 입력이 학습·사람 검토에 쓰이고 만 18세 이상 조건이 있음, [docs/11](docs/11_ai-openrouter.md) 2-2).
- **비용 관리**: 이미지 축소(긴 변 1024px), 하루 진단 횟수 제한(⬜, 사용자별 10회 제안), 키 없으면 데모 모드.

---

## 7. 회원관리 및 보안

### 7-1. 회원관리
- **회원가입·로그인 화면 없음** (PRD 비목표). 이메일·비밀번호 로그인은 처음부터 없어요. 시니어가 아이디·비밀번호에서 막히지 않게 해요.
- **비회원으로 시작하기 → 닉네임 → 동의**: 첫 화면 버튼은 "비회원으로 시작하기". 닉네임(2~12자 별명, 건너뛰면 "콧김으로 고친 최여사"처럼 자동)을 정하고, 처음이면 기록 저장 동의 화면이 나와요.
- **Supabase 익명 로그인 (UUID)**: 기록 저장에 **동의한 순간** 이 기기의 세션을 확인해서, 있으면 다시 쓰고 없을 때만 익명 로그인을 해요(`FOTCloud.start`). 동의하지 않으면 익명 계정을 아예 만들지 않아요. 토큰은 `localStorage`에 두고 만료되면 refresh 토큰으로 다시 받아요.
- **닉네임**: 화면 인사용 별명일 뿐 로그인 수단이 아니에요(비밀번호 없음, 중복 허용). 동의한 사람만 `profiles`에 저장, 아니면 이 기기에만.
- **중복 계정 방지**: ① 기기에 세션이 있으면 재사용 ② 동시에 여러 번 요청해도 1번만 생성(진행 중 요청 공유) ③ 인터넷·서버 오류면 새 계정을 만들지 않고 다음에 다시 연장(토큰이 무효인 400·401일 때만 새로 만듦) ④ 새 계정을 만들 때만 캡차(Turnstile) ⑤ Supabase Auth의 IP당 익명 가입 횟수 제한 ⑥ 계정당 하루 저장 50건.
- **보유·삭제**: 1년 동안 안 쓴 익명 계정은 매일 03:00 자동 삭제(`purge_expired_data`, 마지막 사용 = 가입·로그인·로그인 연장 중 가장 늦은 시각). "기록 저장 없이"로 바꾸면 `delete_my_account()`로 **익명 계정째 삭제**(진단·👍/👎·동의·닉네임 함께). 실패하면 다음에 열 때 다시 시도해요. "기록 지우기"는 진단·👍/👎만 지워요.
- **관리자**: 관리자는 Supabase 대시보드에 로그인한 프로젝트 소유자뿐이에요. 익명 사용자에게 관리자 역할·정책·함수 권한을 주지 않아요.
- **한계와 다음 단계**: 브라우저 데이터를 지우거나 기기를 바꾸면 기록이 이어지지 않아요(닉네임만으로는 찾을 수 없음). 필요해지면 같은 익명 계정에 카카오 로그인을 "연결"해서 옮겨요(Supabase identity linking). 앱(`app/`, Next.js)은 아직 배포 전이라 로그인·기록 저장이 없고, 배포할 때 시험판의 `cloud.js` 흐름을 그대로 옮겨요.
- 변경 전후와 테스트 방법: [`docs/10_anonymous-nickname.md`](docs/10_anonymous-nickname.md)

### 7-2. 보안

| 위협 | 대책 | 상태 |
|---|---|:---:|
| 다른 사람 기록 보기·고치기 | 모든 테이블 RLS 켬, 정책 `auth.uid() = user_id`, anon 역할 권한 없음 | ✅ |
| 남의 진단에 피드백 달기 | feedback insert 정책에서 그 진단이 내 것인지 확인 | ✅ |
| 익명 계정 남발 | 세션 재사용, 동의할 때만 생성, 오류 시 새로 안 만듦, 캡차, IP당 가입 제한 | ✅ |
| 익명 사용자가 관리자 권한 얻기 | 관리자 역할·정책 없음, 보안 함수(`purge_expired_data` 등) 실행 권한 없음, `delete_my_account()`는 자기 익명 계정만 | ✅ |
| 관리자 권한 남용·유출 | 관리자 = 프로젝트 소유자(변희철)뿐, Supabase 대시보드로만 접근. 앱 내 관리자 기능은 MVP 제외(만들 때 admin 역할 + 전용 RLS 정책) | ✅ |
| 비밀 키 유출 | Gemini·카카오 REST·service role 키는 Vercel 환경변수(시험판은 Supabase 비밀 값)에만. 브라우저에는 publishable·도메인 제한 키만. `.env`는 Git에 올리지 않음 | ✅ |
| 개인정보 | 사진·동영상·위치·증상 원문은 저장·로그 안 함. 업로드 화면에 "사진은 저장하지 않아요" 안내 | ✅ |
| 이상한 입력 | 서버에서 길이 자르기(증상 300자, 제품명 80자), 좌표 범위 검사, DB check 제약(글자 수·허용 값) | ✅ |
| 악성 스크립트 끼워 넣기(XSS) | 바깥 글자는 모두 `esc()`(앱은 React)로 글자 처리, 허락한 스크립트·주소만 쓰는 CSP, PR마다 브라우저 자동 점검 ([docs/12](docs/12_xss-security.md)) | ✅ |
| AI 응답 조작·환각 | zod 검사, 목록에 없는 고장 ID·번호 모양 아닌 라벨 값 버림, 연락처는 고정 표에서만 | ✅ |
| DB 저장 남용 | 사용자당 하루 50건(지워도 줄지 않는 카운터), 저장 시각은 DB가 정함, 이벤트는 정해진 항목만 | ✅ |
| API 남용(비용 폭탄) | 시험판 AI: 사용자 하루 5번·전체 하루 40번(DB 함수 `ai_quota_take`), 무료 등급만 사용. 앱: 유료로 바꾸면 Google Cloud 결제 예산 알림·한도 설정 | 🔶 시험판 ✅ |
| 통신 도청 | HTTPS만 (Vercel·GitHub Pages·Supabase 기본) | ✅ |

---

## 8. 팀원별 개발 역할 (1인 프로젝트)

**1인 프로젝트**예요. 변희철이 모든 역할을 맡고, AI 도구(Claude Code)를 개발 보조로 써요.

| 역할 | 맡을 일 | 비중 |
|---|---|:---:|
| PM | PRD·지표 관리, 기능 우선순위, 수리비·가격·서비스센터 번호 **검수**, 사용자 테스트(1인 가구·시니어), 발표 | 30% |
| UI/UX · 프론트엔드 | 시니어 화면(큰 글씨·한 화면 한 행동), 시험판 화면을 `app/`으로 옮기기, 접근성 점검 | 30% |
| 데이터 · AI · 백엔드 | 고장 유형·가격 데이터, 프롬프트 개선과 테스트 30개 정확도 측정, Supabase(events·횟수 제한), API Routes, 배포 | 40% |

**혼자 하기 때문에 정한 원칙**
- **하루 한 기능**: 한 번에 한 기능만 열고, 끝나면 PR로 머지해서 언제든 동작하는 상태를 유지해요.
- **코드 리뷰 대신 자동 검사**: 리뷰해 줄 사람이 없으니 PR마다 `npm test`·`typecheck`·`build`가 통과해야 머지해요. AI 리뷰를 보조로 써요.
- **검수는 사람이 직접**: 수리비·가격·전화번호처럼 틀리면 사용자가 손해 보는 값은 AI에 맡기지 않고 공식 출처를 직접 열어 확인해요.
- **운영 일을 만들지 않기**: 서버·DB 관리가 적은 관리형 서비스(Vercel, Supabase)만 써요. 1-3의 "서버를 따로 두지 않음"도 같은 이유예요.

---

## 9. 기능별 개발 순서

PRD 일정(Day 1~15)에 맞춰, **P0만으로 MVP가 성립**하도록 순서를 정했어요.

| 순서 | 기능 (PRD) | 할 일 | 역할 | 상태 |
|:---:|---|---|---|:---:|
| 1 | 데이터 기반 | 고장 유형·수리비·새 제품 가격 표, 제조사 연락처 표 검수 | PM | 🟡 예시값, 검수 필요 |
| 2 | F1 진단 입력 | 3단계 화면(품목·브랜드 → 사진·라벨 → 증상), 소유 형태 | 프론트 | ✅ |
| 3 | F2 AI 원인 추정 | `/api/diagnose`, 프롬프트 v4, 데모 모드, 알아보지 못함 처리 | AI | ✅ |
| 4 | F3 비용 비교·결론 | `verdict.ts`, `price.ts`, 결과 화면 | AI · 프론트 | ✅ |
| 5 | F4 수리처 연결 | 연락 순서, 카카오 장소 검색, 폐가전·기부 안내 | 백엔드 · 프론트 | ✅ (카카오 REST 키 ⬜) |
| 6 | F7 접근성 · F8 가족에게 보내기 | 큰 글씨, 읽어 주기, 공유 | 프론트 | ✅ |
| 7 | F5 피드백·기록 | Supabase 저장(시험판 ✅) → **앱으로 옮기기**, `events` 테이블 | 백엔드 | 🟡 |
| 8 | 배포 | Vercel 연결, 환경변수, 도메인 | 백엔드 | ⬜ |
| 9 | 품질 | 테스트 30개 정확도, 프롬프트 개선, 하루 횟수 제한 | AI | ⬜ |
| 10 | F9 견적 확인 · 사진 없이 진단 (P1) | 견적 입력·비교, "사진 없이 할게요" | 프론트 · AI | ⬜ |
| 11 | F6 관리자 화면 (P1) | 일별 진단 수, 결론 비율, 👍 비율, 프롬프트 버전별 비교 (Supabase SQL 뷰 + 간단한 페이지) | 백엔드 | ⬜ |
| 12 | 사용자 테스트 · 발표 | 시니어·1인 가구 5명 이상 실제 사용, 지표 정리 | PM | ⬜ |

**왜 이 순서인가**: 혼자 하기 때문에 한 번에 한 기능씩, 앞 단계가 끝나야 다음으로 가요. 사용자가 가치를 느끼는 최소 흐름(입력 → 원인 → 결론 → 연결)을 먼저 끝내고, 그다음 지표를 잴 수 있게(피드백·이벤트) 만든 뒤 배포해요. 관리자 화면과 견적 확인은 없어도 MVP가 성립해서 뒤로 뺐어요.

---

## 10. 테스트 및 배포 계획

### 10-1. 테스트

| 종류 | 대상 | 도구·방법 | 언제 |
|---|---|---|---|
| 단위 테스트 | 결론 규칙, 가격 읽기("3만5천"), 연락처 순서, 데모 진단, 읽어 주기 문장 | `node --test` (`app/src/lib/*.test.ts`, `npm test`) | PR마다 |
| 타입 검사·빌드 | 전체 | `npm run typecheck`, `npm run build` | PR마다 |
| AI 정확도 | 테스트 사진 30개 | 스크립트로 `/api/diagnose` 호출 → 정답이 후보 3개 안인지, 판단 불가율, 응답 시간 | 프롬프트·모델 바꿀 때 |
| 기능 테스트 (TC) | 수업 TC-01~06 (정상 진단, 버튼 비활성 안내, 엉뚱한 사진, 인터넷 끊김, 기록 저장·조회·삭제, 피드백) | 실제 휴대폰 + 시험판·앱 | 기능 추가 때 |
| 보안 테스트 | RLS | 다른 익명 사용자 토큰으로 남의 기록·닉네임 조회·등록·수정·삭제가 막히는지, 익명 사용자가 관리자 함수를 못 쓰는지, Supabase Advisors 경고 0 (TC는 docs/10) | DB 바꿀 때 |
| 사용자 테스트 | 1인 가구·시니어 | 직접 써 보게 하고 막힌 곳·걸린 시간 기록, 👍 비율 | Day 12~13 |

### 10-2. 배포

```mermaid
flowchart LR
  DEV["작업 브랜치"] --> PR["Pull Request<br/>리뷰 + 테스트"]
  PR --> MAIN["main 머지"]
  MAIN --> PAGES["GitHub Pages<br/>시험판 preview/"]
  MAIN --> VERCEL["Vercel<br/>정식 앱 app/"]
  VERCEL --> PROD["배포 주소<br/>휴대폰에서 홈 화면에 추가"]
```

| 환경 | 무엇 | 어떻게 | 상태 |
|---|---|---|:---:|
| 시험판 | `preview/` | main에 머지하면 GitHub Pages가 자동 배포 (https://hcb22.github.io/ai-productmanager/preview/) | ✅ |
| 정식 앱 | `app/` | Vercel에 저장소 연결, Root Directory = `app`, main 머지 시 자동 배포. PR마다 미리보기 주소 | ⬜ |
| 환경변수 (Vercel) | `GEMINI_API_KEY`, `KAKAO_REST_API_KEY`, `PARTNER_API_KEY`(다른 팀용 API), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, 공개용 `NEXT_PUBLIC_SUPABASE_URL`·`NEXT_PUBLIC_SUPABASE_KEY` | Vercel 프로젝트 설정 | ⬜ |
| DB | Supabase gochiljido (서울, 무료) | `supabase/schema.sql`을 SQL 편집기 또는 마이그레이션으로 적용 | ✅ |
| 모바일 앱 | `mobile/` Capacitor | 배포 주소를 감싸 Android·iOS 빌드. MVP 이후 | ⬜ |

**왜 Vercel인가**: Next.js를 만든 회사라 설정이 거의 없고, 무료 플랜으로 MVP 트래픽이 충분하며, PR마다 미리보기 주소가 생겨 머지 전에 휴대폰으로 바로 확인할 수 있어요.

**모니터링**: Vercel 로그(서버 오류), Supabase 대시보드(테이블·Auth), `events` 테이블 SQL로 일별 진단 수·👍 비율·판단 불가율·p90 응답 시간 확인. 관리자 화면(F6)이 생기면 거기로 옮겨요.

**되돌리기**: 문제가 생기면 Vercel에서 이전 배포로 즉시 되돌리고(Instant Rollback), 코드는 해당 PR을 revert해요.

---

## 11. 남은 위험과 결정할 것

| 항목 | 내용 | 담당 |
|---|---|---|
| 수리비·가격 검수 | `faults.ts` 값은 예시. 출처·기준일을 붙여 검수해야 결론을 믿을 수 있음 | 변희철 |
| 서비스센터 번호 검수 | 코웨이·위니아·필립스 등 "확인 필요" 번호 | 변희철 |
| 카카오 REST 키 | 정식 앱 근처 수리점 검색용 키 발급 | 변희철 |
| 시험판 → 앱 통합 | 시니어 화면·Supabase 저장을 `app/`으로 옮기는 범위 | 변희철 |
