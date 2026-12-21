# Day 05 DB 구축·테스트·보안 점검 증빙 (2026-12-21)

- Supabase 프로젝트: gochiljido (서울 리전, 무료 플랜), URL `https://mxyagiomvtgwhjmnpfuq.supabase.co`
- 테이블: `diagnoses`, `feedback` (정의: [supabase/schema.sql](../../supabase/schema.sql))
- 테스트 화면: https://hcb22.github.io/ai-productmanager/preview/diagnose/
- 사용자는 Supabase 익명 로그인 계정이라 이름·이메일·비밀번호가 없다. 아래 user_id는 앞 8자리만 적는다.

## 가상 레코드 (앱에서 저장)

앱에서 전기포트 / "전원이 안 켜져요" / 5년 이상으로 진단해 저장한 행. Supabase SQL로 같은 id를 조회한 결과:

| 컬럼 | 값 |
|---|---|
| id | `a6da0202-4f75-46a0-b9a9-73a59029f0e8` |
| user_id | `b1ff3c50…` (테스트 계정 A) |
| category / item | appliance / kettle |
| symptom | 전원이 안 켜져요 |
| age | gt5 |
| verdict | replace |
| repair_min ~ repair_max | 10000 ~ 25000 |
| created_at | 2026-12-21 04:02:10 UTC |

## DB 연결·테스트

| 번호 | 결과 |
|---|---|
| T01 저장 | 앱 저장 직후 DB에서 같은 id 1행 확인 (위 표) |
| T02 재조회 | 새 탭에서 앱을 열자 첫 화면 "지난 진단 다시 보기"에 "12월 21일 전기포트 바꾸는 걸 추천해요"가 서버에서 불러와졌고, 누르면 같은 결과가 다시 열림 |
| T03 입력 오류 | 증상을 비우면 "진단하기"가 눌리지 않고 "증상을 골라 주세요. 잘 모르겠으면 '잘 모르겠어요'를 눌러 주세요." 안내. 시도 전후 내 기록 2건 → 2건 (새 행 없음). DB도 빈 품목·허용 안 된 결론값은 400 (check constraint)으로 거부 |

## 권한·개인정보

| 번호 | 결과 |
|---|---|
| S01 내 데이터 | 계정 A 토큰으로 위 id 조회 → 1건 |
| S02 다른 사용자 차단 | 새 익명 계정 B(`8953f55f…`)로 같은 id 조회 → 0건, 전체 조회 → 0건 |
| S03 비로그인 | 토큰 없이 공개 키만으로 diagnoses·feedback 조회 → 둘 다 401 |
| S04 비밀키·개인정보 | 저장소 전체 검색: 브라우저 코드(preview/diagnose/config.js)에는 공개용 publishable 키와 도메인 제한 카카오 JS 키만 있음. service_role·Claude 키 값은 없음(app/.env.example은 빈 칸, 문서엔 변수 이름만). 실제 이름·이메일 없음 |

RLS 정책: 두 테이블 모두 `auth.uid() = user_id` 인 행만 SELECT/INSERT/DELETE(피드백은 UPDATE 포함). 로그인 전(anon) 역할은 테이블 권한 없음. Supabase Security Advisor 경고 0건.
