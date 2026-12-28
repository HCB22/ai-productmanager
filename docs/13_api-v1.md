# 고칠지도 API 명세서 (v1)

사진 진단, 수리·교체 판정, 주변 수리점 검색을 서로 떨어진 API 3개로 나눴어요. 진단 API는 원인 후보까지만 알려 주고, 고칠지 바꿀지는 판정 API만 정해요.

| 순서 | API | 하는 일 | 쓰는 것 | 접근 키 |
|:---:|---|---|---|:---:|
| 1 | `POST /api/v1/diagnose` | 사진 → 원인 후보 최대 3개 | Google Gemini | 필요 |
| 2 | `POST /api/v1/verdict` | 수리/교체 판정 | 코드 규칙만 (AI 없음) | 없음 |
| 3 | `GET /api/v1/centers` | 주변 수리점 검색, 최대 5곳 | 카카오 장소 검색 | 필요 |

셋은 따로 쓸 수 있어요. 이어서 쓸 때는 1번 응답의 값을 2번에 넣고, 같은 `itemId`를 3번에 넣어요.

## 공통 약속

- 응답은 JSON이고 금액은 원(KRW) 정수, 거리는 미터(m)예요.
- 접근 키가 필요한 API는 `X-API-Key` 헤더로 받아요. 키를 웹페이지 코드에 넣으면 누구나 볼 수 있으니 서버에서만 불러요.
- 판정 API만 다른 사이트의 웹페이지에서 바로 부를 수 있어요(CORS 허용).
- 사진, 증상, 위치는 저장하거나 이벤트 로그에 남기지 않아요. 진단은 사진과 증상을 Google에, 수리점 검색은 검색어와 위치를 카카오에 보내요.
- 표에 없는 항목이 있으면 400으로 거절해요. 이름과 연락처는 보내지 마세요.

## 1. 진단: `POST /api/v1/diagnose`

| 항목 | 타입 | 필수 | 유효 범위 |
|---|---|:---:|---|
| `itemId` | 문자열 | ✅ | 아래 품목 17개 중 하나 |
| `images` | 배열 | ✅ | 1~4장. 각각 `{ "type", "data" }` |
| `images[].type` | 문자열 | ✅ | `image/jpeg` 또는 `image/png` |
| `images[].data` | 문자열 | ✅ | base64 글자만 (`data:image/...` 앞부분은 빼기) |
| `symptom` | 문자열 | | 200자 이하. 이메일·전화번호 모양은 가려서 AI에 보냄 |

요청 전체는 4,000,000바이트 이하예요. 사진의 긴 변을 1024px쯤으로 줄여서 보내면 넉넉해요.

품목: `earbuds` `kettle` `microwave` `hairdryer` `vacuum` `smartphone` `rice_cooker` `fan` `airfryer` `heating_pad` `humidifier` `padding` `jeans` `shirt` `sneakers` `dress_shoes` `bag`

```json
{
  "itemId": "kettle",
  "unsure": false,
  "observation": "포트 바닥에 하얀 물때가 보여요.",
  "candidates": [
    {
      "faultId": "kettle-scale",
      "name": "물때(석회) 쌓임",
      "likelihood": "high",
      "reason": "바닥에 하얀 가루가 붙어 있어요.",
      "check": "내부 바닥에 하얀 물때가 있는지 확인 (구연산 세척)",
      "safety": null,
      "diy": "easy",
      "repairMin": 0,
      "repairMax": 3000
    }
  ],
  "newPrice": { "min": 20000, "max": 60000, "source": "table" },
  "currency": "KRW",
  "costSource": "팀 조사 예시값 (검수 전), 2026-12-16",
  "notice": "AI가 만든 답변이며 틀릴 수 있습니다"
}
```

- `likelihood`는 `high`, `medium`, `low` 중 하나예요.
- `safety`에 글이 있으면 꼭 화면에 보여 주세요. 증상에 탄 냄새·불꽃이 있으면 `diy`는 모두 `pro`가 돼요.
- 알아보지 못하면 200이면서 `unsure`가 `true`, `candidates`가 `[]`, `newPrice`가 `null`이에요. 이때는 판정을 부르지 말고 사진을 다시 받으세요.
- `newPrice.source`는 `table`(품목 평균 예시값) 또는 `ai`(AI 추정)예요.
- 수리비와 평균 가격은 아직 검수 전 예시값이에요. `notice`와 `costSource`를 결과와 함께 보여 주세요.
- 사진은 Google Gemini로 넘어가요. 부르는 서비스가 사용자에게 먼저 알리고 동의를 받아야 해요.

## 2. 판정: `POST /api/v1/verdict`

| 항목 | 타입 | 단위 | 유효 범위 | 진단 응답에서 가져올 값 |
|---|---|---|---|---|
| `repairMax` | 정수 | 원 | 0 ~ 100,000,000 | `candidates[0].repairMax` |
| `newPriceMin` | 정수 | 원 | 1,000 ~ 100,000,000 | `newPrice.min` |
| `newPriceMax` | 정수 | 원 | `newPriceMin` ~ 100,000,000 | `newPrice.max` |
| `diy` | 문자열 | | `easy`, `normal`, `pro` | `candidates[0].diy` |
| `age` | 문자열 | 사용 기간 | `lt1`(1년 미만), `1to3`, `3to5`, `gt5`(5년 이상) | 사용자에게 물어보기 |

모두 필수이고 본문은 2,048바이트 이하예요. 감전·화재 위험이 있는 고장은 반드시 `diy`를 `pro`로 보내요.

```json
{
  "verdict": "diy",
  "title": "직접 고쳐 보세요",
  "newPriceMid": 40000,
  "repairPercent": 7.5,
  "currency": "KRW",
  "ruleVersion": "v1"
}
```

비율은 `repairMax ÷ 새 제품 가격의 가운데 값`이에요. 위에서부터 처음 맞는 줄로 정해요.

1. `diy`가 `easy`이고 비율이 20% 이하 → `diy` (직접 고치기)
2. 비율이 60% 이상 → `replace` (바꾸기)
3. `age`가 `gt5`이고 비율이 30% 이상 → `replace`
4. 비율이 40% 이하 → `repair` (고치기)
5. 나머지 → `consider` (고민)

`repairPercent`는 보여 주기용으로 반올림한 값이라, 분기는 `verdict`로 하세요. 월세 옵션·렌탈 제품인지는 따지지 않아요.

## 3. 수리점 검색: `GET /api/v1/centers`

| 항목 | 필수 | 유효 범위 |
|---|:---:|---|
| `itemId` | ✅ | 진단과 같은 품목 17개 |
| `region` | 둘 중 하나 | 동네 이름 2~20자 (한글·영문·숫자·빈칸) |
| `lat`, `lng` | 둘 중 하나 | 위도 33~39, 경도 124~132. 두 값을 함께 |
| `brand` | | `samsung` `lg` `cuckoo` `dyson` `cuchen` `skmagic` `coway` `winia` `xiaomi` `philips` `apple` `other` |

- 정확한 위치 없이 `region`만으로 찾을 수 있어요. 좌표를 쓰면 반경 20km 안에서 가까운 순서이고, 약 100m 단위로 줄여서 카카오에 보내요.
- 가전은 `brand`를 주면 그 회사 서비스센터를, 안 주면 동네 수리점을 찾아요. 옷·신발·가방은 수선집을 찾아요.
- 좌표는 사용자의 위치정보라서, 쓰려면 부르는 서비스가 동의를 받아야 해요.

`GET /api/v1/centers?itemId=kettle&region=대명동`의 응답 모양이에요(예시 값).

```json
{
  "query": "대명동 소형가전 수리",
  "places": [
    { "name": "예시 전자수리", "address": "대구 남구 대명동 1", "phone": null, "url": "http://place.map.kakao.com/1", "distanceM": null }
  ],
  "mapUrl": "https://map.kakao.com/?q=...",
  "source": "카카오 장소 검색"
}
```

찾은 곳이 없으면 200에 `places`가 `[]`예요. `distanceM`은 좌표로 찾을 때만 있고, `phone`은 카카오에 번호가 없으면 `null`이에요.

## 상태 코드와 실패 응답

```json
{ "error": "입력값을 확인해 주세요.", "code": "INVALID_INPUT", "fields": ["repairMax", "age"] }
```

| 상태 | `code` | 언제 | 나오는 API |
|---|---|---|---|
| 200 | | 성공 | 모두 |
| 400 | `INVALID_INPUT` | 빠진 항목, 범위 밖 값, 모르는 항목. `fields`에 항목 이름 | 모두 |
| 400 | `INVALID_JSON` | JSON 형식이 깨짐 | 진단, 판정 |
| 401 | `UNAUTHORIZED` | 접근 키가 없거나 틀림 | 진단, 수리점 |
| 405 | (본문 없음) | 다른 메서드로 부름 | 모두 |
| 413 | `BODY_TOO_LARGE` | 요청이 너무 큼 | 진단, 판정 |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type`이 `application/json`이 아님 | 진단, 판정 |
| 500 | `INTERNAL_ERROR` | 서버 오류 | 모두 |
| 502 | `AI_FAILED` | Gemini가 실패하거나 40초 안에 답하지 않음 | 진단 |
| 502 | `SEARCH_FAILED` | 카카오 검색 실패. `mapUrl`을 함께 줌 | 수리점 |
| 503 | `NOT_CONFIGURED` | 서버에 필요한 키가 없음 | 진단, 수리점 |

모르는 항목을 보내면 `fields`는 `["(body)"]`예요. 보낸 값은 응답에 다시 적지 않아요. AI가 실패했을 때 다른 방법으로 추측한 결과를 주지도 않아요.

## 구현 파일

| 파일 | 역할 |
|---|---|
| `app/src/app/api/v1/{diagnose,verdict,centers}/route.ts` | 요청 받기, 접근 키 확인, 헤더 |
| `app/src/lib/v1/{diagnose,verdict,centers}.ts` | 입력 검사와 응답 만들기 |
| `app/src/lib/v1/common.ts` | 실패 응답, JSON 읽기, 접근 키 |
| `app/src/lib/kakao.ts` | 카카오 장소 검색. 앱의 `/api/centers`와 함께 씀 |
| `app/src/lib/mask.ts` | 증상 속 이메일·전화번호 가리기 |
| `app/src/lib/api-v1.test.ts` | 자동 테스트 |

앱 화면은 지금처럼 `/api/diagnose`와 `/api/centers`를 써요. 판정 기준은 `app/src/lib/verdict.ts` 한 곳에만 있어서 앱과 API의 결론이 같아요.

## 테스트 방법

```bash
cd app
npm ci
npm test
npm run typecheck
cp .env.example .env.local   # GEMINI_API_KEY, KAKAO_REST_API_KEY, PARTNER_API_KEY 넣기
npm run dev
```

다른 터미널(macOS·Linux·Git Bash)에서 불러 봐요. `my-key`는 `PARTNER_API_KEY`에 넣은 값이에요.

```bash
# 진단 (photo.jpg는 1024px쯤으로 줄인 사진)
echo "{\"itemId\":\"kettle\",\"images\":[{\"type\":\"image/jpeg\",\"data\":\"$(base64 < photo.jpg | tr -d '\n')\"}]}" > body.json
curl -X POST http://localhost:3000/api/v1/diagnose -H "X-API-Key: my-key" -H "Content-Type: application/json" -d @body.json

# 판정 (키 없이 됨)
curl -X POST http://localhost:3000/api/v1/verdict -H "Content-Type: application/json" \
  -d '{"repairMax":3000,"newPriceMin":20000,"newPriceMax":60000,"age":"1to3","diy":"easy"}'

# 수리점 검색
curl -G http://localhost:3000/api/v1/centers -H "X-API-Key: my-key" -d itemId=kettle --data-urlencode "region=대명동"
```

## 다른 팀에 열기 전에 할 일

- `app/`을 서버(Vercel 등)에 배포하고 환경변수 3개를 넣어요. GitHub Pages 시험판에서는 API가 돌지 않아요.
- 진짜 Gemini·카카오 키로 한 번씩 불러 확인해요. 지금까지는 가짜 응답으로만 확인했어요.
- 호출 횟수 제한을 걸어요. 아직 없어서, 키를 받은 팀이 많이 부르면 Gemini·카카오 사용량이 빨리 닳아요.
