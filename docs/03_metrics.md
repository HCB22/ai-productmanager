# 📊 성공 지표 — 고칠지도

> Day 4 (2026.12.16) 산출물 · 작성: PM 변희철 · 상태: 초안 v0.2
>
> v0.2: North Star의 '행동'에 **자녀·가족에게 결과 보내기(`share`)** 를 넣었어요 (PRD v0.3 F8). `diagnose`에 `ownership`을 추가했어요.
>
> 사용한 PM 스킬 (방법만 참고, 내용은 우리 서비스에 맞게 새로 씀)
> - North Star 정하기: [phuryn/pm-skills · north-star-metric](https://github.com/phuryn/pm-skills/tree/main/pm-marketing-growth/skills/north-star-metric) (MIT)
> - 지표 표·대시보드: [phuryn/pm-skills · metrics-dashboard](https://github.com/phuryn/pm-skills/tree/main/pm-product-discovery/skills/metrics-dashboard) (MIT)
> - 이벤트 설계: [product-on-purpose/pm-skills · measure-instrumentation-spec](https://github.com/product-on-purpose/pm-skills/tree/main/skills/measure-instrumentation-spec) (Apache-2.0)

## 1. 우리는 어떤 "게임"을 하나?
North Star 프레임워크는 서비스를 세 가지로 나눕니다: 오래 머물게 하는 **관심(Attention)**, 거래를 일으키는 **거래(Transaction)**, 할 일을 빨리 끝내 주는 **생산성(Productivity)**.

**고칠지도는 생산성 게임입니다.** 사용자는 앱에 오래 머물고 싶은 게 아니라 "고칠지 바꿀지"를 빨리 정하고 **다음 행동(전화·방문·구매·기부)으로 넘어가고 싶어 합니다.** 그래서 체류 시간·방문 수는 목표가 아닙니다.

## 2. North Star Metric
### ⭐ 주간 "행동으로 이어진 진단" 수
> 한 주 동안, 결과 화면에서 **다음 행동 링크(서비스센터 전화·사이트, 수리점 지도, 쇼핑, 기부·수거)를 1번 이상 누르거나 결과를 자녀·가족에게 보낸 진단**의 수

**왜 "자녀에게 보내기"도 행동인가?** 시니어가 가장 많이 쓰는 대안은 "자녀에게 묻기"예요 ([문제 정의서 4장](01_problem-definition.md)). 혼자 사는 어르신에게 결과를 자녀에게 보내는 건 결정으로 가는 실제 한 걸음이에요. 다만 보내기만 하고 끝날 수도 있으니, 대시보드에서는 **링크 행동과 보내기를 나눠서도** 봅니다 (I3a·I3b).

| 7가지 기준 | 확인 |
|------|:---:|
| 이해하기 쉬움 — "진단 받고 실제로 움직인 횟수" | ✅ |
| 고객 중심 — 사용자가 결정을 내리고 움직였다는 뜻 | ✅ |
| 지속 가치 — 고장 날 때마다 다시 쓰게 되는 습관 | 🟡 (고장 빈도가 낮아 재방문은 느림) |
| 비전과 맞음 — 방치·버림을 줄이고 수리·재사용으로 연결 | ✅ |
| 숫자로 측정 — `next_action`·`share` 이벤트로 바로 셀 수 있음 | ✅ |
| 팀이 움직일 수 있음 — 진단 정확도, 링크 구성, 화면 문구로 바뀜 | ✅ |
| 선행 지표 — 수리점 연결 수수료·제휴 매출보다 먼저 움직임 | ✅ |

**왜 "진단 수"가 아닌가?** 진단만 하고 아무것도 안 하면 김말순 님의 세탁기는 여전히 고장 난 채로 있습니다. 문제 정의서의 핵심 문제는 "판단이 안 서서 **방치**한다"이므로, 판단 뒤 **행동**까지 간 것을 셉니다.

## 3. 입력 지표 (North Star를 움직이는 레버)
`North Star = 진단 시작 수 × 진단 완료율 × 확신 있는 결과 비율 × 행동 연결률`

| # | 입력 지표 | 정의 (분자 / 분모, 기간) | 데이터 | 목표 (MVP) | 경고 기준 |
|:-:|------|------|------|:-:|:-:|
| I1 | 진단 완료율 | 결과를 받은 진단 / 진단하기 버튼을 누른 수, 주간 | `diagnose` 성공 / `diagnose_started` ⚠️추가 필요 | 90% | 80% 미만 |
| I2 | 확신 있는 결과 비율 | `unsure=false` 진단 / 전체 진단, 주간 | `diagnose.unsure` | 75% | 60% 미만 |
| I3 | 행동 연결률 | 링크를 누르거나 결과를 보낸 진단 / 결과를 받은 진단, 주간 (I3a 링크만, I3b 보내기만으로 나눠서도 봄) | (`next_action` ∪ `share`) ÷ `diagnose` | 40% | 25% 미만 |
| I4 | 결정 도움 비율 | 👍 / (👍+👎), 주간 | `helpful` | 70% | 55% 미만 |
| I5 | 시니어 이용 비중 (대리 지표) | 큰 글씨 모드로 끝까지 진단한 비율, 주간 | `diagnose.easy_mode` ⚠️추가 필요 | 50% | 30% 미만 |

> I5: 나이는 개인정보라 묻지 않습니다. 큰 글씨 모드 유지 비율을 "주 타깃 중 시니어에게 닿고 있나"의 대리 지표로 씁니다.

## 4. 건강 지표 (지켜야 할 선, 가드레일)
| 지표 | 정의 | 목표 | 경고 기준 |
|------|------|:-:|:-:|
| 🔒 위험 고장 DIY 안내 0건 | 감전·화재 위험 고장(`safety`)인데 경로가 `diy`인 진단 수 | 0건 | 1건이라도 |
| ⏱️ 응답 시간 | `latency_ms` 90번째 값 (동영상 포함) | 15초 이하 | 25초 초과 |
| ⚠️ 오류율 | 500 오류 / 진단 요청 | 2% 이하 | 5% 초과 |
| 👎 비율 | 👎 / (👍+👎) | 30% 이하 | 45% 초과 |
| 🧾 가격 출처 | 평균표(예시값)로 계산한 비율 | 낮을수록 좋음 | 참고용 |

## 5. 사업·임팩트 지표 (PM 포인트)
| 지표 | 정의 | 왜 보나 |
|------|------|------|
| 수리처 연결 수 | 서비스센터·수리점·수선집 링크 클릭 수 | 수리점 연결 수수료 모델의 잠재 거래 수 |
| 자가 수리 쇼핑 클릭 수 | 네이버쇼핑·쿠팡 링크 클릭 수 | 부품·수리키트 제휴 수익 |
| ♻️ 재사용 연결 수 (ESG) | 기부처·의류수거함·폐가전 수거 링크 클릭 수 | 버려질 물건이 재사용·적정 처리로 간 횟수 |
| 고치기·DIY 결론 비율 | 결론이 `diy`·`repair`인 진단 비율 | "버리기 대신 고치기"가 늘었는지 |

> ⚠️ 매출 지표(MRR, CAC 등)는 MVP에 결제가 없어 아직 보지 않습니다.

## 6. 대시보드 구성 (Supabase `events` 테이블 → Metabase 또는 SQL)
```
┌──────────────────────────────────────────────────┐
│ ⭐ 주간 행동으로 이어진 진단: [N]건 (지난주 대비 ↑/↓) │
├────────────────────────┬─────────────────────────┤
│ I1 진단 완료율          │ I2 확신 있는 결과 비율     │
├────────────────────────┼─────────────────────────┤
│ I3 행동 연결률 (경로별)  │ I4 👍 비율               │
├────────────────────────┴─────────────────────────┤
│ 건강: 위험 DIY 0건 · 응답 p90 · 오류율 · 👎 비율      │
├──────────────────────────────────────────────────┤
│ 임팩트: 수리처 연결 · 쇼핑 클릭 · ♻️ 재사용 연결      │
└──────────────────────────────────────────────────┘
```
**보는 주기**: 매일 건강 지표(특히 위험 DIY) · 매주 North Star와 입력 지표 · 발표(Day 15) 전 전체 정리

### 예시 SQL — North Star
```sql
-- 주간 "행동으로 이어진 진단" 수 (diagnosis_id 추가 후)
select date_trunc('week', created_at) as week,
       count(distinct data->>'diagnosis_id') as acted_diagnoses
from events
where (type = 'next_action' and data->>'value' <> 'restart') or type = 'share'
group by 1 order by 1;
```

## 7. 이벤트 설계 (Instrumentation Spec)
### 지금 기록하는 이벤트 (`app/src/lib/log.ts` → `events` 테이블)
| 이벤트 | 언제 | 속성 |
|------|------|------|
| `diagnose` | 진단 API가 결과를 돌려줄 때 | `item_id`, `input_kind`(photo/video, 시험판은 사진 없으면 text), `fault_ids`, `unsure`, `route`, `brand`, `mode`(ai/demo), `age_band`, `product_name_given`, `price_given`, `ownership`(own/rental_option/rental_sub), `product_recognized`, `prompt_version`, `latency_ms` |
| `next_action` | 결과 화면 링크·버튼을 누를 때 | `item_id`, `verdict`, `value`(누른 링크 이름, 다시 하기는 `restart`) |
| `helpful` | 👍/👎를 누를 때 | `item_id`, `verdict`, `value` |
| `share` | "자녀·가족에게 결과 보내기"로 보냈을 때 (취소는 안 셈) | `item_id`, `verdict`, `value`(share = 공유 창, copy = 글 복사) |

### ⚠️ 지표를 재려면 추가가 필요한 것
| 추가 | 이유 | 우선순위 |
|------|------|:-:|
| 모든 이벤트에 `diagnosis_id` (진단마다 새로 만드는 무작위 ID) | 링크 클릭·👍를 같은 진단과 묶어야 North Star와 I3를 정확히 셈 | P0 |
| `diagnose_started` 이벤트 | I1 진단 완료율의 분모 | P0 |
| `diagnose`에 `verdict`, `safety_fault`(bool), `price_source`(user/ai/table) | 결론 비율, 위험 DIY 0건 확인, 가격 출처 비율 | P0 |
| `diagnose`에 `easy_mode`(bool) | I5 시니어 이용 비중 | P1 |
| `next_action`에 `link_type`(service_center/local_shop/shopping/donation/e_waste/tel) | 수리처·쇼핑·재사용 연결을 나눠 셈 | P1 |

### 개인정보
- 사진·동영상·증상 원문·제품 이름 원문·가격 숫자는 **저장하지 않습니다.** 입력했는지 여부(`*_given`)만 남깁니다.
- `diagnosis_id`는 사람이 아니라 진단 한 번을 가리키는 무작위 값이고, 기기·계정과 연결하지 않습니다.
- AI에 보낸 입력·출력(트레이스)은 저장하지 않습니다. 디버깅용으로 저장하게 되면 이 문서에 보관 기간·접근자·삭제 방법을 먼저 정합니다.

### 테스트 체크리스트
- [ ] 진단 1회 → `diagnose_started` 1개, `diagnose` 1개, 같은 `diagnosis_id`
- [ ] 결과 화면 링크 2개 클릭 → `next_action` 2개, North Star는 1로 셈
- [ ] 전자레인지 마그네트론처럼 위험 고장 → `route`가 `diy`가 아님
- [ ] 데모 모드 진단은 `mode=demo`로 남고 지표에서 뺄 수 있음
- [ ] Supabase에 사진·증상 원문이 없음

## 8. 목표의 근거와 한계
- 목표 숫자는 **가설**입니다. 실제 사용자 테스트(Day 12~13, PRD 일정) 뒤 첫 측정값을 기준선으로 다시 정합니다.
- I3 40%: 진단 뒤 절반 가까이는 바로 움직이지 않고 가족과 상의할 것이라는 가정 (모의 인터뷰 근거, 실제 확인 필요).
- 원인 추정 정확도(테스트 사례 30개 중 상위 3개 안에 정답 80%)는 사용자 지표가 아니라 **모델 품질 지표**로, `experiments/experiment-log.md`에서 따로 잽니다.
