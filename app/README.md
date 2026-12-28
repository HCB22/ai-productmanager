# 고칠지도 · MVP 웹앱

Next.js + Google Gemini API. PRD v0.2의 P0 기능(F1 사진·동영상 입력, F2 AI 원인 추정, F3 비용 비교·결론, F4 수리처 연결, F5 피드백 로그, F7 어르신 모드)을 구현했습니다.

## 실행
```bash
cd app
npm install
cp .env.example .env.local   # 키를 넣지 않으면 데모 모드로 동작
npm run dev                  # http://localhost:3000
npm test                     # 결론 규칙 + 수리처 링크 + 소유 형태·공유 글 테스트
```

## 구조
| 파일 | 역할 |
|------|------|
| `src/data/faults.ts` | 품목 17개 (가전 11 + 옷·신발·가방 6), 고장 유형 50개, 수리비·새 제품 가격, 자가 수리에 필요한 제품(`supplies`) (⚠️ 예시값, 검수 필요) |
| `src/data/repair-links.ts` | 브랜드 서비스센터(사이트·전화), 폐가전 무상 방문수거, 지도 검색(카카오·네이버), 쇼핑 검색(네이버쇼핑·쿠팡) 링크 (⚠️ 팀 확인 필요) |
| `src/lib/media.ts` | 브라우저에서 사진 축소, 동영상 → 장면 4컷 + 소리 스펙트로그램(PNG) + 소리 수치(크기·높이·반복 간격) |
| `src/lib/diagnose.ts` | Google Gemini(기본 gemini-3.1-flash-lite, 환경변수 GEMINI_MODEL로 바꿈)에 사진/장면 + 소리 그림 + 증상 + 고장 유형 목록을 보내 원인 후보 3개와 연결 경로(서비스센터/수리점/DIY)를 JSON으로 받음. 위험한 고장은 코드가 DIY 경로를 막음. 키가 없으면 증상 키워드 데모 모드 |
| `src/lib/price.ts` | 가격 입력 읽기("3만원"→30000), 새 제품 가격 고르기: 직접 입력 > AI 추정 > 평균표 |
| `src/lib/verdict.ts` | 결론 규칙 (AI가 아닌 코드가 계산): 쉬운 DIY → 직접 고치기, 수리비 ≤ 새 제품가 40% → 고치기, 5년 이상 + 30% 이상 또는 60% 이상 → 바꾸기 |
| `src/lib/ownership.ts` | 소유 형태(내 물건 / 월세 옵션 / 렌탈·구독, 가전만). 결론보다 먼저: 월세 옵션 → 집주인에게 먼저 + 문자 예시, 렌탈 → 렌탈 회사 AS, 직접 고치기 숨김 (PRD v0.3) |
| `src/lib/share.ts` | 자녀·가족에게 결과 보내기: 결론·비용·원인·연락처를 글로 만들어 휴대폰 공유 창(카톡·문자), 안 되면 복사. 사진은 보내지 않음 (PRD v0.3 F8) |
| `src/lib/log.ts` | 이벤트 로그. Supabase `events` 테이블(type text, data jsonb, created_at)에 저장, 없으면 콘솔 |
| `src/app/api/v1/`, `src/lib/v1/` | 다른 팀에 여는 API 3개: 진단(원인 후보만) / 판정 / 수리점 검색. 명세는 [docs/13](../docs/13_api-v1.md) |
| `src/app/page.tsx` | 화면 (홈 → 입력 → 결과) |

## 동영상은 어떻게 분석하나요?
동영상 원본을 보내면 무겁고 사람 얼굴·집 안이 함께 담기기 쉽습니다. 그래서 브라우저가 30초 이하 영상을 아래처럼 바꿔서 보냅니다.
1. 장면 4컷 (10%, 35%, 60%, 85% 지점 JPEG)
2. 소리 스펙트로그램 그림 (0~8kHz, 세로줄 = 딸깍 소리, 가로줄 = 웅 하는 소리)
3. 소리 수치 글 (길이, 평균·최대 크기 dBFS, 두드러진 높이 Hz, 반복 간격)

## 개인정보
- 사진·동영상·증상 원문은 저장하지 않습니다. 원본 동영상은 서버로 보내지도 않습니다. 로그에는 품목, 입력 종류(사진/동영상), 브랜드, 고른 원인 ID, 결론, 연결 경로, 누른 링크, 소유 형태(내 물건·옵션·렌탈), 결과를 보냈는지(보낸 글 내용은 저장 안 함), 👍/👎만 남습니다.

## Supabase 테이블
```sql
create table events (
  id bigint generated always as identity primary key,
  type text not null,
  data jsonb not null,
  created_at timestamptz default now()
);
```

## 배포 (Vercel)
Root Directory를 `app`으로 지정하고, 환경 변수 `GEMINI_API_KEY`(Google AI Studio에서 발급, 필요하면 Supabase 두 개, 가까운 센터 찾기용 `KAKAO_REST_API_KEY`)를 넣으면 됩니다. 카카오 키는 [카카오 디벨로퍼스](https://developers.kakao.com)에서 앱을 만들고 REST API 키를 복사합니다. 키는 절대 커밋하지 마세요.
