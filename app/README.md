# 고칠까 버릴까 · MVP 웹앱

Next.js + Claude API. PRD의 P0 기능(F1 진단 입력, F2 AI 원인 추정, F3 비용 비교·결론, F5 피드백 로그, F7 큰 글씨 모드)을 구현했습니다.

## 실행
```bash
cd app
npm install
cp .env.example .env.local   # 키를 넣지 않으면 데모 모드로 동작
npm run dev                  # http://localhost:3000
npm test                     # 결론 규칙 테스트
```

## 구조
| 파일 | 역할 |
|------|------|
| `src/data/faults.ts` | 품목 10개, 고장 유형 30개, 수리비·새 제품 가격 (⚠️ 예시값, 검수 필요) |
| `src/lib/diagnose.ts` | Claude(claude-opus-5-5)에 사진+증상+고장 유형 목록을 보내 원인 후보 3개를 JSON으로 받음. 키가 없으면 증상 키워드 데모 모드 |
| `src/lib/verdict.ts` | 결론 규칙 (AI가 아닌 코드가 계산): 쉬운 DIY → 직접 고치기, 수리비 ≤ 새 제품가 40% → 고치기, 5년 이상 + 30% 이상 → 바꾸기 |
| `src/lib/log.ts` | 이벤트 로그. Supabase `events` 테이블(type text, data jsonb, created_at)에 저장, 없으면 콘솔 |
| `src/app/page.tsx` | 화면 (홈 → 입력 → 결과) |

## 개인정보
- 사진과 증상 원문은 저장하지 않습니다. 로그에는 품목, 고른 원인 ID, 결론, 👍/👎만 남습니다.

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
Root Directory를 `app`으로 지정하고, 환경 변수 `ANTHROPIC_API_KEY`(필요하면 Supabase 두 개)를 넣으면 됩니다.
