# 11. AI 진단 연결 (Google Gemini 무료 등급 + OpenRouter 무료 모델)

> 2026-12-21 · 고칠지도 시험판(`preview/diagnose/`) · 1인 프로젝트(변희철)

## 1. 한 줄 요약

진단할 때 **사용자가 따로 동의하면** 증상 설명과 (있으면) 사진을 **Supabase Edge Function `ai-diagnose`** 로 보내고, 함수가 **Google Gemini API(무료 등급)** 에게 먼저 물어보고(막히면 예비로 **OpenRouter 무료 비전 모델**) 그 답을 **결과를 검사해서** 돌려준다. 동의하지 않았거나 AI가 실패하면 지금까지처럼 **휴대폰 안 기본 진단(규칙)** 으로 보여 준다.

```mermaid
sequenceDiagram
  participant U as 휴대폰 (preview/diagnose)
  participant F as Edge Function ai-diagnose
  participant D as Supabase DB
  participant O as Google Gemini (먼저) / OpenRouter (예비)
  U->>U: 사진 확인 (기기 안 MobileNet, AI와 동시에) — AI가 답을 못 줄 때만 결과를 봄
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
| **Google Gemini 먼저** (12-22) | OpenRouter 무료 모델이 몇 시간째 혼잡(429/503)이라, 희철이 Google AI Studio 키를 비밀 값 `GEMINI_API_KEY`에 넣음. 함수가 `gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemini-2.5-flash` → `gemini-2.5-flash-lite` 순서로 Gemini API(`generateContent`, 사진은 `inline_data`)를 먼저 부르고, 모두 실패하면 아래 OpenRouter 모델로 넘어감. 바꾸려면 비밀 값 `GEMINI_MODELS`. `GEMINI_API_KEY`와 `OPENROUTER_API_KEY` 중 하나만 있어도 동작(둘 다 없으면 no_key) |
| 모델 5개 차례로 (OpenRouter, 예비) | (예비) `google/gemma-4-31b-it:free` → `google/gemma-4-26b-a4b-it:free` → `nvidia/nemotron-3.5-super-vl:free` → `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` → `openrouter/free` (모두 사진 입력 가능, 무료). 서버가 하나씩 시도하고, 모두 실패하면 모델별 실패 이유를 `detail`에 담아 돌려줘요. 지시문은 user 메시지 맨 앞에 넣어요(Gemma는 system 역할을 받지 않음). 바꾸려면 비밀 값 `AI_MODELS`에 쉼표로 적기 |
| OpenRouter 계정 설정 | Privacy에서 무료 모델 허용 + **ZDR(데이터 무보관) 전용 끄기**가 필요해요. 켜져 있으면 404 "ZDR violation"으로 모든 무료 모델이 걸러져요 |
| 무료 모델 혼잡 | 무료 모델은 여럿이 나눠 써서 429(upstream rate-limited)가 자주 나요. 자기 Google AI Studio 키를 OpenRouter BYOK에 넣으면 자기 한도로 쓸 수 있어요 |
| 하루 횟수 제한 | 한 사람 5번, 전체 40번 (무료 한도 50번 안쪽). DB 함수 `ai_quota_take()` 숫자만 바꾸면 됨. AI가 답을 못 주면(붐빔·늦음·오류·엉뚱한 답) `ai_quota_refund()`로 돌려줌(한 사람 하루 5번까지, 서버만 호출) |
| 새 제품 가격 추정은 안 받음 | 무료 모델의 가격 추정은 믿기 어려움 → 화면은 표의 가격 범위 사용 (기존 규칙: 모를 때 값을 지어내지 않음) |
| 기기 안 사진 확인은 AI의 예비 (12-23) | 전에는 AI에 보내기 전에 먼저 걸렀는데, 첫 사진은 모델 14MB를 받느라 최대 30초 기다리고 멀쩡한 물건 사진도 286장 중 6장(바지는 25장 중 5장)을 돌려보냄. 이제 AI를 켠 사람은 AI가 바로 보고, AI가 답을 못 줄 때만 기기 안 확인을 씀. 대신 엉뚱한 사진도 하루 횟수를 1번 씀 |
| 모델 순서 (12-23) | `gemini-3.5-flash`를 먼저 불러 봤지만 실제 서버에서 두 번 모두 18초 안에 답하지 않아(전체 약 20초) 기본 목록에서 뺌. `gemini-3.1-flash-lite`부터 차례로 물음. JSON이 아닌 답도 다음 모델에 다시 물음 |
| 남은 횟수 보여 주기 (12-28) | 3단계 화면을 열 때 DB 함수 `ai_quota_left()`로 물어봄(내 남은 횟수와 전체 남은 횟수 중 작은 쪽). 한도 숫자는 `ai_quota_take()`와 같게 맞춤. 못 물어보면 숫자 없이 "하루 5번까지"만 보여 줌 |
| 멀쩡해 보이는 물건 (12-28, or-v4) | 원인을 못 고른 까닭 `unsureWhy`를 받음. 사진이 있고 `looks_ok`일 때만 제목이 "사진에서는 고장이 안 보여요", 나머지는 "알아보지 못했어요" |
| 결론과 할 일 맞추기 (12-23) | 결론은 규칙(`decide`), 수리처(route)는 AI가 따로 골라 "직접 고쳐 보세요" + "수선집에 맡기세요"가 함께 나옴 → `routeForVerdict()`가 결론에 맞춤 |

## 2-1. API 명세 (요청·응답 JSON)

`POST https://mxyagiomvtgwhjmnpfuq.supabase.co/functions/v1/ai-diagnose`

| 헤더 | 값 |
|---|---|
| `Authorization` | `Bearer <익명 로그인 access token>` (Supabase가 먼저 검증, 없으면 401) |
| `apikey` | 공개용 publishable 키 (config.js) |
| `Content-Type` | `application/json` |

**요청**

```json
{
  "itemId": "kettle",                 // 필수. app/src/data/faults.ts의 물건 id
  "symptom": "전원이 안 켜져요",        // 사진이 없으면 필수(12-23부터 설명만으로도 진단). 300자까지. 이메일·전화번호는 서버가 가린 뒤 AI로 보냄
  "productName": "쿠쿠 CK-E101",       // 선택. 80자까지. 같은 규칙으로 가림
  "audioSummary": "1.2kHz 지속음 ...", // 선택. 동영상일 때 소리 수치 400자까지
  "media": [                           // 선택. 0~6장, base64 합계 8,000,000자까지
    { "data": "<base64>", "type": "image/jpeg", "label": "사진" }  // type: image/jpeg | image/png
  ]
}
```

보내지 않는 것: 이름·전화번호·위치·익명 번호·닉네임·진단 기록. 사진은 휴대폰에서 긴 변 1024px로 다시 그려서 보내므로 사진 속 촬영 위치(EXIF GPS)도 빠짐.

**성공 응답 (200)**

```json
{
  "candidates": [ { "faultId": "kettle-switch", "likelihood": "high", "reason": "쉬운 말 한 문장" } ], // 최대 3개, 이 물건의 고장 목록 안에서만
  "unsure": false,             // true면 candidates는 [] → 화면은 수리비·새 제품 값을 보여 주지 않음
  "route": "service_center",   // service_center | local_shop | diy (위험 고장이면 diy가 서비스센터로 바뀜)
  "observation": "흰 전기포트가 보여요.",
  "productGuess": "쿠쿠 전기포트", // 모르면 null
  "priceGuess": null,          // 무료 모델의 가격 추정은 받지 않음 (항상 null)
  "label": { "maker": "쿠쿠전자", "tel": "1588-8899", "kcNumber": null }, // 라벨에서 읽은 것만, 없으면 null
  "mode": "ai",
  "model": "google/gemini-3.1-flash-lite",
  "promptVersion": "or-v3"
}
```

**오류 응답** — 모두 `{ "error": "<코드>" }` 모양. 화면은 어떤 오류든 기본 진단(규칙)으로 넘어가고 한 줄 안내를 보여 줌.

| HTTP | error | 뜻 | 화면 안내 |
|---|---|---|---|
| 400 | `bad_request` | 물건 id가 없음, 사진도 설명도 없음, 보낸 사진을 쓸 수 없거나 너무 큼 | AI가 지금 답하지 못해서 기본 방식으로 살펴봤어요 |
| 401 | `no_user` | 로그인 토큰 없음·무효 | 〃 |
| 403 | `no_consent` | AI 분석 동의가 없거나 철회됨 | 〃 |
| 429 | `user_limit` / `global_limit` | 하루 5번 / 전체 하루 40번 넘음 | 오늘 AI 분석을 다 쓰셨어요 / 모두 찼어요 |
| 429 | `busy` | 무료 등급 한도·혼잡 (마지막 모델이 429) | AI가 지금 붐벼서 이번에는 기본 방식으로 살펴봤어요 |
| 502 | `upstream` (+ `upstreamStatus`, `detail`) | Gemini·OpenRouter 오류 (예: 400 키 오류, 404 없는 모델). `detail`에 모델마다 이유 | AI가 지금 답하지 못해서… |
| 502 | `timeout` / `bad_answer` | 40초 안에 답 없음 / JSON이 아닌 답 | AI 답이 너무 늦어서… / AI가 지금 답하지 못해서… |
| 503 | `no_key` | 서버에 GEMINI_API_KEY도 OPENROUTER_API_KEY도 없음 | AI가 지금 답하지 못해서… |

### 2-2. Gemini 무료 등급 조건 (공개 서비스에 걸리는 것, 12-22 확인)

출처: [Gemini API 추가 약관](https://ai.google.dev/gemini-api/terms), [가격](https://ai.google.dev/gemini-api/docs/pricing)

| 조건 | 고칠지도에 미치는 영향 |
|---|---|
| 무료 등급 입력은 Google 제품 개선(학습)에 쓰이고, **사람 검토자가 읽을 수 있음** | 동의 화면·처리방침 v5에 적음. 얼굴·주소 찍지 않기 안내 |
| 무료 등급에 **민감·기밀·개인 정보를 보내지 말 것** | 연락처 가리기(maskContact) + 물건만 찍기 안내. 사진에 사람이 찍히면 막을 수 없음 → 정식 출시 땐 유료 등급 권장 |
| 사용자는 **만 18세 이상**, 18세 미만 대상이거나 이용될 만한 서비스에 쓰지 말 것 | 시험판에는 나이 확인이 없음. 정식 공개 전 동의 화면에 "만 18세 이상" 확인을 넣거나 유료 등급으로 |
| 이용 가능 지역에서만, EEA·영국·스위스 사용자에게는 **유료만** | 한국 사용자 대상이라 영향 작음 (지역 목록은 공개 전 다시 확인) |
| 의료 등 전문 조언 금지, 소비자용은 회색지대 | 수리 짐작은 해당 없음. 무료 등급은 개발·시험용 성격이라 정식 출시 땐 유료 등급(사진 1장 약 1원 미만) 권장 |

## 3. 개인정보 (국외 이전)

- 동의 화면: 처음 사진이나 설명으로 진단할 때 한 번 "AI에게 진단을 맡길까요?" — 보내는 것, 받는 곳(먼저 Google Gemini API, 막히면 OpenRouter·Google Gemma·NVIDIA, 모두 미국), 사람 검토 가능, 무료 모델이라 제공사가 기록·학습에 쓸 수 있음, 얼굴·주소 찍지 않기, 하루 5번, 거부해도 진단 가능.
- 동의 기록: `consents` 표 `purpose = 'ai_analysis'`, `version = 'v5'` (12-31: 결과 화면의 AI 도우미에 적은 질문도 AI에 보내게 되어 v4에서 올림 → 모두 다시 동의, [rag/assistant](../rag/assistant/README.md). v4, 12-23: 사진 없이 설명만으로도 AI에 보내게 되어 v3에서 올림 → 모두 다시 동의. v3, 12-22: 받는 곳에 Google Gemini API를 더해 v2에서 올림 → 모두 다시 동의. v2: AI 학습·공개 가능성을 더 분명히 적음). 끄면 `withdrawn_at`이 남고 함수가 거절함.
- 처리방침 v7 6장: 이전 항목·나라·받는 곳·시기와 방법·목적·보관·거부 방법.
- 사진·증상 원문은 DB에도, 함수 로그에도 남기지 않음 (로그는 모델 이름·걸린 시간·성공 여부만).
- 새 표 `ai_usage`(날짜·익명 번호·횟수)는 30일 뒤 자동 삭제, 화면에서는 읽기·쓰기 불가.
- 하루 전체 횟수는 `quota_days`(날짜·횟수만, 누가 썼는지 없음)에 따로 셈 (2027-01-02). 계정을 지워도 줄지 않아서 가입·탈퇴를 되풀이해 40번을 넘길 수 없음.

## 4. 처음 설정 (희철이 할 일)

**Gemini (12-22부터 1순위, 완료)**: aistudio.google.com → **Get API key** → 키 만들기(채팅에 붙여 넣지 말 것) → Supabase `gochiljido` → **Edge Functions** → **Secrets** → Name `GEMINI_API_KEY` → **Save**. 무료 한도는 aistudio.google.com/rate-limit 에서 봐요. 이 키만 있어도 돼요.

**OpenRouter (예비, 아래는 12-21 설정 기록)**: 키를 지우면 Gemini만 써요.

1. **OpenRouter 키 만들기**: openrouter.ai 로그인 → 오른쪽 위 메뉴 **Keys** → **Create Key** → 이름 `gochiljido`, Credit limit은 `0`(무료 모델만) → 만든 키를 복사(채팅에 붙여 넣지 말 것).
2. **무료 모델 허용**: openrouter.ai/settings/privacy 에서 무료 모델(free endpoints)이 입력을 학습에 쓸 수 있는 제공사도 허용하는 설정을 켜기. 꺼져 있으면 무료 모델을 못 찾는다는 오류가 나고 화면은 기본 진단으로 넘어감.
3. **Supabase에 비밀 값 넣기**: supabase.com → 프로젝트 `gochiljido` → 왼쪽 **Edge Functions** → **Secrets** → **Add new secret** → Name `OPENROUTER_API_KEY`, Value에 1번 키 → **Save**.
4. 휴대폰에서 시험판 진단 → 동의 → 결과 위에 "🤖 AI(무료 모델)가 사진을 보고 짐작한 결과예요"가 보이면 성공.

## 5. 비용

- Gemini 무료 등급은 **0원**. 프로젝트 전체 하루 한도가 있어서, 넘으면 429 → 예비 OpenRouter → 그래도 안 되면 기본 진단.
- Gemini 유료 등급으로 바꾸면 사진 1장 진단에 대략 1원 안팎(flash-lite 기준). Google AI Studio에서 결제를 켜면 같은 키로 바로 유료가 되고, 유료 등급은 입력을 학습에 쓰지 않아요.
- OpenRouter 무료 모델(`:free`)도 **0원**. 대신 OpenRouter 계정 전체가 하루 50번(충전 안 했을 때), 느리거나 혼잡하면 실패할 수 있음 → 그때는 기본 진단.
- 정식 앱(`app/`)도 12-22부터 같은 Gemini API를 써요(환경변수 `GEMINI_API_KEY`, 모델 `GEMINI_MODEL`).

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
| TC-AI-09 | 증상에 전화번호·이메일을 적음 | AI로 가는 글에서 "[전화번호 가림]" "[이메일 가림]"으로 바뀜 | 함수 로컬 ✅ |
| TC-AI-10 | 실제 OpenRouter로 사진 진단 | 30초 안에 결과 | 12-22 OpenRouter: 무료 모델 모두 혼잡(429/503) → 기본 진단으로 넘어감 확인 |
| TC-AI-11 | 실제 Google Gemini로 사진 진단 (함수 v13) | 결과가 옴 | 12-22 ✅ 전자레인지 그림 + "돌아가는데 안 데워져요" → `google/gemini-3.1-flash-lite`, 마그네트론 고장(high)·서비스센터, 5.9초. 하늘 그림 → unsure, "전자레인지가 아니라 하늘과 들판 그림" |
| TC-AI-12 | 사진 없이 설명만 적고 진단 (12-23) | AI에 증상만 보내고 "적어 주신 설명을 보고 짐작한 결과"로 표시. 모델이 사진을 본 것처럼 적은 내용은 서버가 버림 | 자동 시험(가짜 서버) ✅ |
| TC-AI-13 | "잘 모르겠어요"만 고름, 사진 없음 | AI에 보내지 않음(물어볼 내용이 없음) | 자동 시험 ✅ |

## 7. 파일

- `supabase/functions/ai-diagnose/index.ts` — 함수 본문 (프롬프트 `or-v3`)
- `supabase/functions/ai-diagnose/_shared.js` — `app/src`의 고장 목록·안전 규칙에서 필요한 것만 뽑은 파일 (`build.sh` → `gen.mjs`로 생성, 직접 고치지 않음)
- `supabase/migrations/20261221_ai_analysis.sql` — 동의 목적 추가, `ai_usage`, `ai_quota_take()`
- `supabase/migrations/20261223_ai_quota_refund.sql` — 실패한 횟수 돌려주기 `ai_quota_refund()`
- `preview/diagnose/cloud.js` (`aiDiagnose`, `aiWithdraw`), `index.html` (동의 화면·결과 표시), `privacy.html`
