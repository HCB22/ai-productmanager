# 11. AI 사진 분석 연결 (OpenRouter 무료 모델)

> 2026-12-21 · 고칠지도 시험판(`preview/diagnose/`) · 1인 프로젝트(변희철)

## 1. 한 줄 요약

사진으로 진단할 때 **사용자가 따로 동의하면** 사진·증상을 **Supabase Edge Function `ai-diagnose`** 로 보내고, 함수가 **OpenRouter 무료 비전 모델**에게 물어본 뒤 **결과를 검사해서** 돌려준다. 동의하지 않았거나 AI가 실패하면 지금까지처럼 **휴대폰 안 기본 진단(규칙)** 으로 보여 준다.

```mermaid
sequenceDiagram
  participant U as 휴대폰 (preview/diagnose)
  participant F as Edge Function ai-diagnose
  participant D as Supabase DB
  participant O as OpenRouter (무료 모델)
  U->>U: 사진 확인 (기기 안 MobileNet) — 엉뚱한 사진이면 여기서 멈춤
  U->>F: 사진·증상·물건 (사용자 토큰)
  F->>D: ai_quota_take() — 동의 확인 + 하루 횟수
  F->>O: 사진 + 고장 유형 목록 (키는 Supabase 비밀 값)
  O-->>F: JSON 답
  F->>F: 목록 밖 원인 버림 · 위험 고장 diy→서비스센터 · 모르면 후보 비움 · 가격 추정 버림
  F-->>U: 결과 (실패하면 U가 기본 진단으로)
```

## 2. 왜 이렇게 했나

| 선택 | 이유 |
|---|---|
| **Edge Function을 거쳐서** 부름 | 시험판은 GitHub Pages(정적)라 브라우저에 키를 넣으면 누구나 훔쳐 쓸 수 있음. 키는 Supabase 비밀 값에만 둠 |
| **OpenRouter 무료 모델** | 희철 결정(12-21): 먼저 무료로 연결해 보기. 크레딧 없이 하루 50번, 10크레딧 이상 충전하면 하루 1,000번 |
| 모델 2개 순서대로 | `google/gemma-4-31b-it:free` → 막히면 `nvidia/nemotron-3.5-super-vl:free` (둘 다 사진 입력 가능, 무료). 바꾸려면 비밀 값 `AI_MODELS`에 쉼표로 적기 |
| 하루 횟수 제한 | 한 사람 5번, 전체 40번 (무료 한도 50번 안쪽). DB 함수 `ai_quota_take()` 숫자만 바꾸면 됨 |
| 새 제품 가격 추정은 안 받음 | 무료 모델의 가격 추정은 믿기 어려움 → 화면은 표의 가격 범위 사용 (기존 규칙: 모를 때 값을 지어내지 않음) |
| 기기 안 사진 확인은 그대로 | 음식·동물·풍경 사진은 AI에 보내기 전에 걸러서 횟수와 개인정보를 아낌 |

## 3. 개인정보 (국외 이전)

- 동의 화면: 처음 사진으로 진단할 때 한 번 "사진을 AI로 살펴볼까요?" — 보내는 것, 받는 곳(OpenRouter·Google·NVIDIA, 미국), 무료 모델이라 제공사가 기록·학습에 쓸 수 있음, 얼굴·주소 찍지 않기, 하루 5번, 거부해도 진단 가능.
- 동의 기록: `consents` 표 `purpose = 'ai_analysis'`, `version = 'v1'`. 끄면 `withdrawn_at`이 남고 함수가 거절함.
- 처리방침 v3 6장: 이전 항목·나라·받는 곳·시기와 방법·목적·보관·거부 방법.
- 사진·증상 원문은 DB에도, 함수 로그에도 남기지 않음 (로그는 모델 이름·걸린 시간·성공 여부만).
- 새 표 `ai_usage`(날짜·익명 번호·횟수)는 30일 뒤 자동 삭제, 화면에서는 읽기·쓰기 불가.

## 4. 처음 설정 (희철이 할 일)

1. **OpenRouter 키 만들기**: openrouter.ai 로그인 → 오른쪽 위 메뉴 **Keys** → **Create Key** → 이름 `gochiljido`, Credit limit은 `0`(무료 모델만) → 만든 키를 복사(채팅에 붙여 넣지 말 것).
2. **무료 모델 허용**: openrouter.ai/settings/privacy 에서 무료 모델(free endpoints)이 입력을 학습에 쓸 수 있는 제공사도 허용하는 설정을 켜기. 꺼져 있으면 무료 모델을 못 찾는다는 오류가 나고 화면은 기본 진단으로 넘어감.
3. **Supabase에 비밀 값 넣기**: supabase.com → 프로젝트 `gochiljido` → 왼쪽 **Edge Functions** → **Secrets** → **Add new secret** → Name `OPENROUTER_API_KEY`, Value에 1번 키 → **Save**.
4. 휴대폰에서 시험판 진단 → 동의 → 결과 위에 "🤖 AI(무료 모델)가 사진을 보고 짐작한 결과예요"가 보이면 성공.

## 5. 비용

- 무료 모델(`:free`)은 **0원**. 대신 OpenRouter 계정 전체가 하루 50번(충전 안 했을 때), 느리거나 혼잡하면 실패할 수 있음 → 그때는 기본 진단.
- 유료 모델로 바꾸면 (예: Claude) 사진 1장 진단에 대략 수십 원. 그때는 OpenRouter 키의 Credit limit을 정해 두기.

## 6. 시험 (TC-AI)

| ID | 상황 | 기대 결과 | 확인 |
|---|---|---|---|
| TC-AI-01 | 처음 사진 진단 | AI 동의 화면이 먼저 나옴 | 로컬 Playwright ✅ |
| TC-AI-02 | 동의 → AI 정상 답 | "🤖 AI…짐작한 결과" + 추정 원인, 사진에서 알아본 제품 | 로컬(가짜 서버) ✅ |
| TC-AI-03 | AI가 "모르겠음" | "어디가 고장 났는지 알아보지 못했어요" + AI가 본 것, 값 숨김 | 로컬 ✅ |
| TC-AI-04 | 하루 5번 넘음 | "오늘 AI 분석을 다 쓰셨어요" + 기본 진단 | 로컬 ✅ / DB 함수 6번째 `user_limit` ✅ |
| TC-AI-05 | 키 없음·혼잡·시간 초과·엉뚱한 답 | 기본 진단으로 넘어감 (no_key 503 / busy 429 / bad_answer 502) | 함수 로컬 시험 ✅ |
| TC-AI-06 | 동의 없이 함수 직접 호출 | 403 `no_consent` | 함수·DB 로컬 ✅ |
| TC-AI-07 | 목록에 없는 원인, 위험 고장인데 diy | 버림 / 서비스센터로 바꿈 | 함수 로컬 ✅ |
| TC-AI-08 | "AI 없이"를 고름 | AI로 보내지 않음, 기본 진단 | — |
| TC-AI-09 | 실제 OpenRouter로 사진 진단 | 30초 안에 결과 | 키 등록 후 휴대폰에서 |

## 7. 파일

- `supabase/functions/ai-diagnose/index.ts` — 함수 본문 (프롬프트 `or-v1`)
- `supabase/functions/ai-diagnose/_shared.js` — `app/src`의 고장 목록·안전 규칙에서 필요한 것만 뽑은 파일 (`build.sh` → `gen.mjs`로 생성, 직접 고치지 않음)
- `supabase/migrations/20261221_ai_analysis.sql` — 동의 목적 추가, `ai_usage`, `ai_quota_take()`
- `preview/diagnose/cloud.js` (`aiDiagnose`, `aiWithdraw`), `index.html` (동의 화면·결과 표시), `privacy.html` (v3)
