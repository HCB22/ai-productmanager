# 🗄️ 고칠지도 DB 설계·개인정보 점검 (Day 05)

> 강의자료 「데이터베이스 테이블 설계와 개인정보 보호」의 제출물 3가지(ERD, 테이블 정의서, 접근 권한표·개인정보 체크리스트)를 고칠지도에 맞춰 채운 문서예요.
> 실제 스키마: [`supabase/schema.sql`](../supabase/schema.sql) · 이번 변경: [`supabase/migrations/20261221_privacy_db_review.sql`](../supabase/migrations/20261221_privacy_db_review.sql) · 전체 기술 설계: [`TDD.md`](../TDD.md)
> 작성: 변희철 (1인 프로젝트) · 2026-12-21

## 0. 설계 전 결정 사항

| 항목 | 고칠지도의 결정 |
|---|---|
| 서비스 기능 | 사진·증상 → AI 진단 → 고칠지 버릴지 판단 → A/S·수리점 연결. DB는 **지난 진단 다시 보기**와 **👍/👎 지표**에만 씀 |
| 엔티티와 관계 | 사용자(익명) 1:N 진단, 진단 1:0..1 피드백, 진단 1:N 이벤트 |
| 필수 정보 | 품목, 증상, 사용 기간, 결론, 수리비 범위. **이름·이메일·전화·주소·사진·위치는 수집 안 함** |
| 무결성·보안 | 모든 테이블 PK, FK + cascade, CHECK(허용 값·글자 수), RLS(본인 행만) |
| 운영 계획 | 조회는 "최근 10건" 하나뿐 → `(user_id, created_at desc)` 인덱스. 보유 1년 후 자동 파기 |

명명 규칙: 테이블은 복수형 영어 소문자(`diagnoses`, `feedback`, `events`), 컬럼은 `snake_case`, 시각은 `_at` + `timestamptz`, 금액은 원 단위 `int`(컬럼 주석에 KRW 표기).

## 1. ERD (제출물 1)

```mermaid
erDiagram
  AUTH_USERS ||--o{ DIAGNOSES : "만든다 (cascade)"
  AUTH_USERS ||--o{ FEEDBACK : "남긴다 (cascade)"
  DIAGNOSES ||--o| FEEDBACK : "1건에 0~1개 (cascade)"
  DIAGNOSES |o--o{ EVENTS : "이어진 행동 (NULL 허용, 삭제 시 set null)"
  AUTH_USERS ||--o{ CONSENTS : "동의·철회 (cascade)"
  AUTH_USERS ||--o| PROFILES : "닉네임 0~1개 (cascade)"

  AUTH_USERS {
    uuid id PK "Supabase Auth 익명 사용자"
    boolean is_anonymous
    timestamptz last_sign_in_at
  }
  DIAGNOSES {
    uuid id PK
    uuid user_id FK
    text category
    text item
    text brand
    text symptom
    text age
    text verdict
    int repair_min
    int repair_max
    text_array fault_ids "고장 후보"
    text route
    int new_price_min
    int new_price_max
    text price_source
    text ownership
    text rule_version
    timestamptz created_at
  }
  FEEDBACK {
    uuid diagnosis_id PK "FK diagnoses.id"
    uuid user_id FK
    boolean helpful
    timestamptz updated_at
  }
  EVENTS {
    bigint id PK
    text type
    jsonb data
    uuid diagnosis_id FK "선택"
    timestamptz created_at
  }
  CONSENTS {
    uuid user_id PK "FK auth.users.id"
    text purpose PK "history_storage"
    text version PK "v2"
    timestamptz agreed_at
    timestamptz withdrawn_at
  }
  PROFILES {
    uuid user_id PK "FK auth.users.id"
    text nickname "2~12자, 중복 허용"
    timestamptz created_at
    timestamptz updated_at
  }
```

인증 정보(토큰)는 Supabase Auth(`auth.users`)가 관리하고, 서비스 테이블에는 이메일·비밀번호를 복제하지 않아요. 익명 로그인이라 이메일·비밀번호 자체가 없어요.

## 2. 테이블 정의서 (제출물 2)

### `public.diagnoses` — 진단 기록 · 보유 1년 또는 사용자가 지울 때 즉시

| 컬럼명 | 자료형 | 제약조건 | 개인정보 | 수집 목적 |
|---|---|---|:---:|---|
| id | UUID | PK, DEFAULT gen_random_uuid() | 아니오 | 진단 식별 |
| user_id | UUID | NOT NULL, FK auth.users ON DELETE CASCADE, DEFAULT auth.uid() | 예 (기기 식별 익명 ID) | 본인 기록만 보여 주기 |
| category | TEXT | NOT NULL, CHECK in (appliance, clothing) | 아니오 | 분류 |
| item | TEXT | NOT NULL, 1~40자 | 아니오 | 품목 ID (예: kettle) |
| brand | TEXT | 40자 이하, NULL 허용 | 아니오 | 브랜드 A/S 연결 |
| symptom | TEXT | NOT NULL, 1~200자, **전화번호·이메일 자동 가림(트리거)** | 주의 (자유 입력) | 지난 진단 다시 보기 |
| age | TEXT | NOT NULL, CHECK in (lt1, 1to3, 3to5, gt5) | 아니오 | 사용 기간 (구간만, 구매일 저장 안 함) |
| verdict | TEXT | NOT NULL, CHECK in (repair, diy, replace, consider) | 아니오 | 결론 |
| repair_min / repair_max | INTEGER | ≥ 0, **repair_min ≤ repair_max** | 아니오 | 예상 수리비(원) |
| fault_ids | TEXT[] | NOT NULL, DEFAULT '{}', 최대 5개 | 아니오 | **왜 그 결론인지**: 고장 후보 ID(가능성 높은 순) |
| route | TEXT | CHECK in (service_center, local_shop, diy), NULL 허용(이전 기록) | 아니오 | 추천 수리처 |
| new_price_min / new_price_max | INTEGER | ≥ 0, min ≤ max | 아니오 | 결론 재현: 계산에 쓴 새 제품 가격(원) |
| price_source | TEXT | CHECK in (user, ai, table) | 아니오 | 새 제품 가격 출처 |
| ownership | TEXT | NOT NULL, DEFAULT 'own', CHECK in (own, rental_option, rental_sub) | 아니오 | 소유 형태(결론보다 먼저 적용) |
| rule_version | TEXT | 20자 이하 | 아니오 | 결론 규칙 버전(`verdict.ts` RULE_VERSION) |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | 아니오 | 정렬·보유기간 계산 |

### `public.feedback` — 👍/👎 · 진단이 지워지면 함께 삭제

| 컬럼명 | 자료형 | 제약조건 | 개인정보 | 수집 목적 |
|---|---|---|:---:|---|
| diagnosis_id | UUID | PK, FK diagnoses ON DELETE CASCADE (진단 1건에 1개) | 아니오 | 어떤 진단의 평가인지 |
| user_id | UUID | NOT NULL, FK auth.users ON DELETE CASCADE | 예 (익명 ID) | RLS 판단용 |
| helpful | BOOLEAN | NOT NULL | 아니오 | 결정 도움 비율(목표 70%) |
| updated_at | TIMESTAMPTZ | NOT NULL, **DB 트리거가 now()로 갱신** | 아니오 | 마지막 평가 시각 |

`feedback.user_id`는 `diagnoses.user_id`와 같은 값이라 엄밀히는 중복이지만, RLS 조건을 단순하고 빠르게 하려고 일부러 남겨요. insert 정책이 "그 진단이 내 것인지"를 확인해서 값이 어긋날 수 없어요.

### `public.events` — 지표 이벤트 · 보유 1년

| 컬럼명 | 자료형 | 제약조건 | 개인정보 | 수집 목적 |
|---|---|---|:---:|---|
| id | BIGINT | PK, IDENTITY | 아니오 | 이벤트 식별 |
| type | TEXT | NOT NULL, CHECK in (diagnose, helpful, next_action, share, wrong_number, quote_check) | 아니오 | 지표 종류 |
| data | JSONB | NOT NULL, 객체만, 4KB 이하 | 아니오 (사진·증상 원문·user_id 넣지 않음) | 품목, 결론, 응답 시간, 프롬프트 버전 |
| diagnosis_id | UUID | FK diagnoses ON DELETE SET NULL, NULL 허용, diagnose 이벤트는 진단당 1건(부분 UNIQUE) | 아니오 | 진단과 이어진 행동 집계(North Star) |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT now() | 아니오 | 일별 집계 |

### `public.consents` — 수집·이용 동의 이력 · 사용자 삭제 시 함께 삭제

| 컬럼명 | 자료형 | 제약조건 | 개인정보 | 수집 목적 |
|---|---|---|:---:|---|
| user_id | UUID | PK(복합), FK auth.users ON DELETE CASCADE, DEFAULT auth.uid() | 예 (익명 ID) | 누가 동의했는지 |
| purpose | TEXT | PK(복합), CHECK in (history_storage) | 아니오 | 동의 항목: 진단 기록 서버 보관 |
| version | TEXT | PK(복합), 1~20자 | 아니오 | 처리방침 버전 (v1 → 12-21 닉네임 추가로 v2) |
| agreed_at / withdrawn_at | TIMESTAMPTZ | DB 트리거가 now()로 기록 | 아니오 | 동의·철회 시각 |

동의가 살아 있지 않으면(`withdrawn_at` 있음 또는 행 없음) diagnoses 등록 정책이 저장을 거부해요.

### `public.profiles` — 닉네임 · 익명 계정 삭제 시 함께 삭제

| 컬럼명 | 자료형 | 제약조건 | 개인정보 | 수집 목적 |
|---|---|---|:---:|---|
| user_id | UUID | PK, FK auth.users ON DELETE CASCADE, DEFAULT auth.uid() | 예 (익명 ID) | 누구의 닉네임인지 |
| nickname | TEXT | NOT NULL, 2~12자, 앞뒤 공백·`@ < > / \`·링크·숫자 7개 이상·제어문자 거부, 중복 허용 | 낮음 (별명) | 화면 인사("○○님, 반가워요") |
| created_at / updated_at | TIMESTAMPTZ | DB 트리거가 now()로 기록 | 아니오 | 언제 정했는지 |

- 닉네임은 **로그인 수단이 아니에요**(비밀번호 없음, 다른 기기에서 기록을 찾는 데 쓰지 않음). 그래서 중복을 허용하고, 남이 닉네임으로 계정을 찾을 방법도 없어요.
- 기록 저장에 **동의한 사람만** 서버에 저장돼요(등록·수정 정책이 살아 있는 동의를 확인). 동의하지 않으면 이 기기(localStorage)에만 있어요.

**저장하지 않는 것**: 사진·동영상 원본, 정확한 위치(카카오 검색은 브라우저에서만), 이름·연락처, IP, 생년월일·주민번호, 견적 금액 원문.

## 3. 접근 권한표 (제출물 3-1)

| 역할 | diagnoses | feedback | events |
|---|---|---|---|
| 비로그인 (anon 키만) | ❌ 권한 없음 | ❌ 권한 없음 | ❌ |
| 익명 로그인 사용자 (authenticated) | 본인 행만 조회·등록·삭제 (수정 없음) | 본인 행만 조회·등록·수정·삭제, 남의 진단엔 등록 불가 | **내 진단의 diagnose 이벤트 1건만 등록**, 조회 불가 |
| 서버 (service role, Vercel 환경변수) | 전체 | 전체 | 등록·조회 |
| consents (동의 기록) | 익명 사용자: 본인 행 조회·등록·수정(철회) / 비로그인: 권한 없음 | | |
| profiles (닉네임) | 익명 사용자: 본인 행 조회·등록·수정(동의 있을 때만), 삭제는 계정 삭제로만 / 비로그인: 권한 없음 | | |
| `delete_my_account()` 함수 | 익명 사용자: **자기 익명 계정 1개만** 삭제 / 비로그인: 실행 권한 없음 / 이메일 등 일반 계정은 이 함수로 못 지움 | | |
| **관리자 = 프로젝트 소유자 (변희철)** | Supabase 대시보드(Table Editor·SQL 편집기)로만 전체 조회·수정 | 같음 | 같음 |

- **앱 안의 관리자 기능은 MVP에서 제외**해요. 관리자 화면(수리비 표 수정, 제휴 수리점 관리, 통계)을 만들 때 관리자 계정에 역할(예: `app_metadata.role = admin`)을 붙이고, 그 역할만 전체 조회하도록 RLS 정책을 추가해요.
- service role(서버용 비밀) 키는 앱·브라우저 코드와 Git에 절대 넣지 않고, 서버 환경변수에만 둬요.

**테스트 시나리오** (TC-01~06, Day 04 시트에서 실제 프로젝트로 확인 ✅)

| 시나리오 | 기대 결과 |
|---|---|
| 사용자 A가 본인 진단 조회 | 성공 |
| 사용자 B가 A의 진단 조회 | 0건 (RLS 차단) |
| 사용자 B가 A의 진단에 👍 등록 | 거부 |
| 비로그인으로 diagnoses 조회 | 권한 없음 |
| A가 "기록 지우기" | A의 진단·피드백 모두 삭제, B 기록은 그대로 |
| 증상에 "010-1234-5678"을 적고 저장 | `[전화번호 가림]`으로 저장 |
| 👍 저장 시 브라우저가 옛 시각을 보냄 | updated_at은 DB 시각(now())으로 저장 |

12-21 마이그레이션 적용 후 SQL로 다시 확인(테스트 사용자 A/B를 만들고 끝나면 되돌림): 연락처 가림 ✅, updated_at 자동 ✅, B가 A 진단 조회 0건 ✅, authenticated의 events 조회 권한 없음 ✅, anon의 diagnoses 조회 권한 없음 ✅, 파기 작업(cron) 등록 ✅.

## 4. 개인정보·DB 점검표 (제출물 3-2)

**구조 및 무결성**
- [x] PK·FK와 관계 설정이 적절한가? — 3개 테이블 모두 PK, FK 삭제 규칙(cascade / set null) 명시
- [x] 자료형, 필수값, 중복 제약을 정했는가? — NOT NULL, CHECK(허용 값·글자 수·수리비 범위), feedback PK로 진단당 1개
- [x] 불필요한 중복 컬럼을 제거했는가? — feedback.user_id만 RLS용으로 의도적으로 남김(위 설명)
- [x] ERD와 실제 테이블 정의가 일치하는가? — 이 문서·`schema.sql`·Supabase gochiljido 동일

**개인정보 및 보안**
- [x] 수집 목적과 적법한 근거가 있는가? — 이름·연락처 등 식별 정보를 받지 않고, 익명 ID와 진단 결과만 "지난 진단 다시 보기"(사용자가 요청한 기능)를 위해 저장. 기록 화면에 "사진과 위치는 저장하지 않아요", "1년이 지나면 자동으로 지워져요" 안내와 "기록 지우기" 버튼. 별도 동의 테이블(`consents`)은 카카오 로그인 등 선택 정보를 받게 될 때 추가
- [x] 비밀번호 평문 저장 및 비밀키 노출이 없는가? — 비밀번호 없음(익명 로그인). 브라우저에는 publishable 키만, service role·Gemini·카카오 REST 키는 서버 환경변수(시험판 AI 키는 Supabase 비밀 값)에만, `.env`는 Git 제외
- [x] 사용자별 접근 정책을 테스트했는가? — 위 시나리오(A/B/비로그인) 실제 프로젝트에서 통과
- [x] 보유 기간 및 삭제 방식을 정했는가? — 진단·이벤트 1년, 1년간 안 쓴 익명 계정은 계정째 삭제(기록도 cascade). `pg_cron`이 매일 03:00(KST) `purge_expired_data()` 실행. 논리 삭제(deleted_at) 대신 실제 삭제

**외부 AI·운영**
- [x] 외부 AI API에 필요한 정보만 보내는가? — 기기에서 줄인 사진과 증상만 Google Gemini API로 전송(증상 속 전화번호·이메일은 가려서), 이름·연락처 없음. 서버는 받은 사진을 저장하지 않음
- [x] 국외 이전 고지 — 12-21부터 시험판도 "AI 사진 분석"에 따로 동의한 사람만 사진을 Google Gemini API(미국)로 보냄(막히면 OpenRouter(미국)→무료 모델(Google·NVIDIA, 미국)). 12-22 받는 곳 변경으로 동의 v3·처리방침 v5. 12-23 설명만으로도 AI에 보내게 되어 동의 v4·처리방침 v7. 처리방침 6장에 이전 항목·국가·받는 곳·시기·방법·목적·보관·거부 방법, 동의 기록은 consents(purpose ai_analysis). [docs/11](11_ai-openrouter.md)
- [x] 로그에 개인정보가 남지 않는가? — events에 사진·증상 원문·user_id 없음
- [x] 개발·테스트는 가상 데이터로 — DB에 남은 진단은 모두 테스트 사이트에서 직접 만든 가상 진단

## 5. 이번에 바꾼 것 (강의 기준 점검 결과)

| 점검에서 나온 문제 | 고친 방법 |
|---|---|
| 증상 칸에 전화번호·이메일을 적으면 그대로 저장됨 (최소 수집) | 저장 직전 트리거가 가림 |
| 수리비 하한이 상한보다 커도 저장됨 (무결성) | CHECK 제약 추가 |
| 👍/👎 수정 시각을 브라우저가 보냄 (갱신 규칙) | DB 트리거가 now()로 채움 |
| events 테이블이 ERD에만 있고 실제로 없음 (ERD 불일치) | 테이블 생성, 서버만 접근 |
| 보유기간·파기 규칙 없음 | 1년 자동 파기 + 오래된 익명 계정 삭제 |
| 테이블 정의가 문서에만 있음 | 테이블·컬럼 주석(COMMENT)으로 DB 안에도 기록 |

### 5-1. DB 점검 후속 (12-21, `supabase/migrations/20261221_db_hardening.sql`)

| 점검 결과 | 고친 방법 | 확인 |
|---|---|---|
| 진단 저장 횟수 제한 없음 (봇 대량 저장 → 무료 용량 초과) | 한 사용자당 하루(KST) 50건까지, 넘으면 저장 거부(트리거). 2차 점검에서 지워도 줄지 않는 카운터로 바꿈(7장) | 51번째 거부 ✅ |
| 로그인 사용자에게 수정·TRUNCATE 등 불필요 권한 | diagnoses는 조회·등록·삭제, feedback은 조회·등록·수정·삭제만 남김 | 진단 수정 시 권한 없음 ✅ |
| 👍/👎 수정 때 진단 소유 확인 없음 | 수정 정책에도 "그 진단이 내 것인지" 확인 추가 | 남의 진단으로 옮기기 거부 ✅, 👍→👎 바꾸기 정상 ✅ |
| 무료 프로젝트 7일 미사용 시 일시정지 | GitHub Actions가 월·목 09:00(KST)에 가벼운 요청 (`.github/workflows/supabase-keepalive.yml`) | 실행 기록은 Actions 탭 |
| 익명 가입 봇 | Supabase 공격 방지에서 Cloudflare Turnstile 캡차 켬(12-21), 사이트는 가입할 때 토큰 전송 | 토큰 없는 가입 거부 ✅ (`captcha_failed`, Actions "Captcha check"로 언제든 다시 확인) |

## 6. DB 설계 리뷰 반영 (12-21, `supabase/migrations/20261221_diagnosis_reason_events_link.sql`)

**우선 고칠 것 → 모두 반영**

| 리뷰 | 반영 |
|---|---|
| 진단 원인이 없음 | `fault_ids`(고장 후보), `route`(수리처) 추가. "지난 진단 다시 보기"에 **추정 원인** 표시 |
| 진단–이벤트를 연결할 수 없는 순서 | 브라우저가 진단 UUID를 **먼저 만들고 → 진단 저장 → 성공하면 그 ID로 diagnose 이벤트**. 진단당 1건만(부분 UNIQUE), 내 진단에만(RLS). 서버 `logEvent`는 진단 행이 없으면(FK 오류 23503) **ID 없이 다시 남겨** 이벤트가 사라지지 않음. 앱(app/)은 아직 진단을 DB에 저장하지 않아 diagnose 이벤트를 ID 없이 남기고, 저장 기능을 붙일 때 같은 순서를 따름 |
| 관계선 표기 | `DIAGNOSES \|\|--o{ EVENTS` → `DIAGNOSES \|o--o{ EVENTS` (진단 없는 이벤트 허용. 이 문서, TDD.md, Day 04 시트) |

**검토할 것 → 결정**

| 항목 | 결정 |
|---|---|
| category는 item으로 알 수 있음 | 열은 유지(카테고리별 조회·RLS와 무관한 편의). 대신 **코드가 item 표에서 category를 정해 저장**하고 사용자 선택값은 쓰지 않음 → 어긋날 수 없음 |
| verdict를 재현할 수 없음 | `new_price_min/max`, `price_source`, `ownership`, `rule_version` 추가. `decide()` 입력(고장 수리비·새 제품 가격·사용 기간)이 모두 남음 |
| item·brand가 참조 테이블 없는 코드 ID | 규칙: **한 번 쓴 품목·브랜드·고장 ID는 바꾸거나 지우지 않음**(이름만 바꾸고 ID 유지, 없앨 땐 목록에서 숨김). 컬럼 주석에도 기록 |
| feedback.user_id 중복 | 유지. RLS 등록·수정 정책이 진단 소유자를 확인해 어긋날 수 없음 |
| 👍/👎가 두 곳에 | **집계 기준은 feedback 테이블 하나**(진단당 최신 1개). events의 `helpful`은 앱이 진단 저장을 붙이기 전까지의 클릭 기록이라 지표에 쓰지 않음 |

## 7. 2차 점검 반영 (12-21, `supabase/migrations/20261221_audit2_fixes.sql`)

| 점검 결과 | 고친 방법 | 확인 (실제 DB, 테스트 후 되돌림) |
|---|---|---|
| 저장 시각(created_at)을 옛날로 보내면 하루 제한 우회 | diagnoses·events의 created_at은 트리거가 항상 now()로 덮어씀 | 2000-01-01로 보내도 지금 시각 저장 ✅ |
| 인터넷이 잠깐 끊기면 새 익명 계정이 생겨 지난 기록과 끊김 | `cloud.js`: 연장 토큰이 무효(400·401)일 때만 새로 가입, 네트워크·서버 오류면 실패 후 다음에 재시도 | 네트워크 오류 → 기존 ID 유지, 무효 토큰 → 새 가입 ✅ |
| "기록 지우기" 반복으로 events가 무한히 쌓임 | `usage_daily`(사용자·날짜별 저장 횟수) — 지워도 줄지 않음, RLS 켜고 정책 없음(사용자 접근 불가), 7일 뒤 파기 | 49건 저장·전부 삭제 후 51번째 거부 ✅ |
| 사용자가 남기는 이벤트 data에 아무 값이나 | diagnose 이벤트는 정해진 9개 항목만, 1KB 이하 | 다른 키 거부 ✅ |
| 저장이 끝나기 전 누른 👍/👎가 조용히 사라짐 | 저장이 끝날 때까지 기다렸다 보냄, 저장 실패 시 "저장하지 못했어요" 표시 | 느린 저장 중 👍 → 저장 뒤 전송 ✅ |
| `+82 10-…` 전화번호는 안 가려짐 | 국가번호 형식도 가림 | ✅ (모델 번호·날짜는 그대로) |
| 문서·화면 불일치 | Day 04 "5 Supabase 보안" 갱신, 사이트 하단 "1인 프로젝트" | ✅ |
| 새 테이블은 기본으로 anon·authenticated 권한 열림 | `postgres`가 public에 만드는 테이블·시퀀스의 기본 권한 회수 (필요할 때 명시적으로 grant) | 새 테이블 권한 0건 ✅ |

## 8. 법정 관리 항목 대응 (12-21)

### 8-1. 개인정보 관리 항목

| 관리 항목 | 고칠지도 | 상태 |
|---|---|---|
| 수집 | 품목·증상·결론만. 이름·연락처·사진·위치 없음, 증상 속 연락처 자동 가림 | 충족 |
| 동의 | 진단 시작 전 안내 화면. **선택 동의**(거부해도 진단 가능, 기록은 기기에만). 동의 이력은 `consents` 표, 동의 없으면 DB가 진단 저장 거부 | 충족 |
| 저장 | Supabase 서울, 테이블 정의서(2장) | 충족 |
| 암호화 | 비밀번호 없음, HTTPS, 저장 시 기본 암호화 | 충족 |
| 접근 권한 | RLS 본인 행만, 남의 기록 0건 | 충족 |
| 관리자 권한 | 운영자 1명, 대시보드로만 | 충족 |
| 외부 API | AI 사진 분석은 별도 동의(국외 이전 동의) 후에만 Google Gemini API 무료 등급(예비 OpenRouter 무료 모델)으로 전송, 사진 저장 안 함. 카카오·Cloudflare·Supabase·Google·OpenRouter를 처리방침에 공개. 무료 등급은 학습·사람 검토에 쓰일 수 있음을 동의 화면에 명시 | 충족(시험판) / 정식 전 Gemini 유료 등급(학습에 안 씀)으로 교체 권장 |
| 보유 기간 | 1년, 처리방침·화면에 안내, 매일 자동 파기 | 충족 |
| 삭제 | 기록 지우기, 동의 철회 시 서버 기록 삭제, 자동 파기 | 충족 |
| 로그 | Supabase 기본 로그(무료 플랜은 짧게 보관) + 운영자 접속 수기 기록 ([docs/09](09_privacy-admin.md) 3장) | 보완(정식 전 1년 보관 필요) |
| 백업 | 무료 플랜 자동 백업 없음 → 발표 전 `supabase db dump`로 수동 백업 | 보완 |
| 테스트 | 가상 사용자로 시험, 데이터 되돌림 | 충족 |
| GitHub | 공개 키만, 비밀키 없음 | 충족 |
| 현행화 | ERD·정의서·활동지·처리방침을 실제 DB에 맞춤 | 충족 |

### 8-2. 법적으로 관리해야 하는 문서 및 기록

| 문서·기록 | 고칠지도 | 상태 |
|---|---|---|
| 개인정보 처리방침 | [`preview/diagnose/privacy.html`](../preview/diagnose/privacy.html) — 화면 하단·첫 화면·동의 화면에서 연결, 버전·시행일 표기 | 충족 |
| 수집·이용 동의 기록 | `consents` 표: 익명 ID, 항목(history_storage), 버전, 동의·철회 시각(DB가 기록). 사용자 삭제 시 함께 삭제 | 충족 |
| 내부 관리계획 | [docs/09](09_privacy-admin.md) 1장 (MVP 규모 요약) | 충족(MVP) |
| 접근 권한 관리 기록 | [docs/09](09_privacy-admin.md) 2장 — 부여·변경·말소 이력 | 충족 |
| 접속기록 (1년 이상) | 무료 플랜 로그는 짧게 보관 → 운영자 접속은 수기 기록, 정식 출시 때 유료 플랜·로그 외부 보관 | 보완 |
| 민감정보 등 대규모 시스템 접속기록 (2년) | 민감정보·대규모 처리 없음 | 해당 없음 |
| 처리 위탁 문서 | [docs/09](09_privacy-admin.md) 4장 — 업체·업무·정보·위치·약관 링크. OpenRouter·Google·NVIDIA 국외 이전 추가(12-21), Google Gemini API 추가(12-22) | 충족(시험판) |
