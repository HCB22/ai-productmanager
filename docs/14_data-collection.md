# 자동 데이터 수집

**목적: 더 정확한 가격과 진짜 고장 원인.** 날씨·리콜·전기 사용량은 이 목적과 관계가 없어서 모으지 않아요(12-29 결정).

```
① 공식 요금표   pg_cron (매시 7분) → pg_net + Vault 비밀 값 → Edge Function collect
                → 요금 안내 화면 (끊김·429·5xx면 최대 3번) → 금액의 지문 → 바뀌었으면 관리 화면에 표시
② 낸 돈·실제 원인  지난 진단에서 사용자가 적음 → repair_reports → 5명 이상 모이면 수리비에 반영
③ 새 제품 가격    국가데이터처 온라인 수집 가격 → 가운데 절반의 범위 → market_prices → 진단 화면의 "예시 가격" 자리
```

## 1. 모으는 자료
| 자료 | 어디서 | 어떻게 쓰나 | 상태 |
|---|---|---|---|
| 요금표가 바뀌었는지 | [삼성전자서비스](https://www.samsungsvc.co.kr/info/fee?tab=service), [LG전자](https://www.lge.co.kr/support/rates-warranty-guide) | 관리 화면에 "요금이 바뀌었어요". 사람이 보고 `app/src/data`를 고쳐요 | 켬 |
| 다른 회사 요금표가 바뀌었는지 | [쿠쿠](https://www.cuckoo.co.kr/customer/serviceGuide), [쿠첸](https://m.cuchenmall.co.kr/content/content.php?cont=as-step_00), [SK매직](https://www.skintellixservice.com/web/visit/charge/visitCharge.do), [위니아(큐에이드)](https://www.q-aid.co.kr/service/charge/1) | 위와 같음. 출장비는 `repair-links.ts`의 `visitFee`를 고쳐요 | 켬 (쿠쿠는 꺼 둠) |
| 옷·가방 수선 요금표가 바뀌었는지 | [유니클로](https://www.uniqlo.com/kr/ko/special-feature/sustainability/re-uniqlo-studio), [런드리24](https://docs.channel.io/71f561d4/ko/articles/%ED%92%88%EB%AA%A9%EB%B3%84-%EC%88%98%EC%84%A0-%EA%B0%80%EA%B2%A9%ED%91%9C-4e3fb540), [쌤소나이트](https://www.samsonite.co.kr/faq?tag=as-progress) | 위와 같음. 옷·가방 수선비는 `faults.ts`를 고쳐요 | 켬 (유니클로는 꺼 둠) |
| 애플 수리비 표가 바뀌었는지 | [큐에이드](https://m.q-aid.co.kr/appleService/price) | 위와 같음 | **꺼 둠**: PC에서는 첫 화면으로 넘어가서, 서버에서 열리는지 확인해야 해요 |
| 실제 고장 원인과 낸 돈 | 고친 사용자 | 진단 화면의 수리비, 진단이 맞은 비율 | 켬 |
| 새 제품 가격 | [통계청(국가데이터처) 온라인 수집 가격 정보](https://www.data.go.kr/data/15080757/openapi.do) | 예시 가격 대신 실제 파는 가격 (아래 2-1) | 켬: 드라이기, 선풍기, 패딩·점퍼, 청바지, 운동화, 구두 |

- **요금표는 값을 베끼지 않아요.** 큐에이드 [약관](https://m.q-aid.co.kr/etc/agreement)에는 허락 없는 복사를 막는 내용이 있어요. 금액들을 하나의 지문(SHA-256)으로 바꿔 어제와 같은지만 봐요.
- Cron은 매시간 돌지만 같은 곳은 성공한 뒤 하루에 한 번만 열어요(`every_hours`). 실패하면 다음 시간에 다시 해요.
- **자동으로 열지 않는 회사**: 쿠쿠와 유니클로는 서버에서 열면 403으로 막혀서 꺼 뒀어요(12-29 첫 확인). 막은 것을 피해 가지 않고 사람이 봐요. 코웨이는 요금 안내가 있지만 robots.txt가 목록에 없는 프로그램을 막아서 사람이 봐요([요금 안내](https://www.coway.com/cs/fare_guarantee)). 필립스는 언제 만든 것인지 모르는 [PDF](https://www.philips.co.kr/c-dam/b2c/suj/kr/support-home/Warranty.pdf)뿐이에요. 다이슨과 샤오미는 공개된 수리 요금을 찾지 못했어요(12-29).
- **수선 요금도 사람이 보는 곳**: [세탁특공대](https://www.getwashswat.com/price_repair)는 옷·신발·가방 수선비가 가장 자세하지만, 약관이 회사가 제공하지 않은 방법으로 접근하는 것을 막아요. 신발은 자동으로 확인해도 되는 공개 요금표를 찾지 못했어요.
- **수선비 대조 (12-29)**: 옷·신발·가방 수선비를 세탁특공대·유니클로·런드리24·쌤소나이트 요금과 비교했고, 모두 우리 범위와 맞아서 값은 바꾸지 않았어요.
- 가전 회사들의 안내에는 출장비만 있고 고장별 수리비는 없어요. 고장별 수리비는 ②가 쌓여야 정확해져요.

## 2. 낸 돈을 수리비에 쓰는 규칙
1. 지난 진단을 열면 "도움이 됐나요?" 안에 "수리하셨나요?"가 접혀 있어요. 서버 저장에 동의한 기록에만 보여요.
2. `repair_stats()`는 같은 물건·같은 고장에 **서로 다른 5명 이상**이 돈을 냈을 때만 가운데 절반(25~75%)의 범위를 알려 줘요. 무상 수리, 모름, "여기에 없어요"는 빼요. 한 사람은 최근 답 하나만 세요.
3. 원래 표와 3배 넘게 다르면 쓰지 않아요. 휴대폰·이어폰은 기종마다 값이 달라 섞이면 틀리므로 기종 값을 그대로 써요. (`app/src/lib/costs.ts`의 `withPaid`)
4. 못 읽거나 아직 모이지 않았으면 원래 값이 그대로 나와요.

## 2-1. 새 제품 가격을 만드는 규칙
1. 자료가 열흘쯤 늦게 나와요. 닷새 전부터 거꾸로 가며 자료가 있는 가장 최근 날을 찾아 그날 상품을 모두 받아요(하루 40번 안팎, 한도는 10,000번).
2. 덮개·부품·대여·중고·아동용처럼 새 제품 본체가 아닌 상품은 이름으로 빼요. 다이슨 드라이기는 3분의 1이 넘어 값이 크게 부풀어서 빼요. (`core.js`의 `PRICE_ITEMS`)
3. 남은 상품이 50개 이상일 때만 가운데 절반(25~75%)의 범위를 저장해요. 상품 이름은 저장하지 않아요.
4. 고르는 순서는 직접 적은 가격 > AI가 제품 이름으로 추정한 가격 > 온라인 판매 가격 > 예시 가격이에요. 예시 가격과 4배 넘게 다르면 쓰지 않아요. (`app/src/lib/price.ts`)
- **자료에 없는 물건 (12-30 확인)**: 전자레인지, 전기밥솥, 청소기, 전기포트, 에어프라이어, 가습기, 전기장판, 휴대폰, 이어폰, 가방, 세탁기, 냉장고. 셔츠·니트는 스웨터만 있어서 넣지 않았어요. 이 물건들은 예시 가격이 그대로 나와요.
- **결론도 달라져요**: 온라인 판매가가 예시 가격보다 싼 옷·신발은 "고치기"가 "고민"이나 "바꾸기"로 바뀌는 고장이 있어요(예: 구두 밑창 80,000원).

## 3. 파일
| 파일 | 하는 일 |
|---|---|
| `supabase/migrations/20261229_data_collection.sql` | 표, 권한(RLS), 저장·로그 함수, Vault, Cron, 수리 결과와 통계 (`schema.sql`에도 같은 내용) |
| `supabase/migrations/20261230_market_prices.sql` | 새 제품 가격 표와 저장 (`schema.sql`에도 같은 내용) |
| `supabase/functions/collect/core.js`, `index.ts` | 요금표 열기, 검증, 재시도, 권한 확인 |
| `preview/admin/` | 관리 화면 |
| `preview/diagnose/ui.js`, `cloud.js` | 수리 결과 칸, 통계 읽기 |

## 4. 보안
- **Cron 비밀 값**: DB가 스스로 만들어 Vault에 넣어요. 사람이 볼 필요도, 옮겨 적을 필요도 없어요.
- **호출 권한**: `verify_jwt`는 꺼 두고 함수가 직접 확인해요. Vault 비밀 값(Cron)이나 관리자 로그인이 아니면 401·403이에요.
- **RLS**: 수리 결과는 본인만 보고 고쳐요. 관리자 화면에는 건수만 나와요. 요금표와 확인 기록은 관리자만 읽고, 쓰기는 서버만 해요.
- **API 키**: 새 제품 가격만 Secrets에 있는 `DATA_GO_KR_KEY`를 써요. 키는 기록에 남기지 않아요.

## 5. 배포 순서
**꼭 이 순서로 해요.** 화면을 먼저 올리면 지난 진단 목록을 읽지 못해요(새 표를 함께 읽어요).
1. **SQL**: Supabase > SQL Editor에 `20261229_data_collection.sql`, `20261230_market_prices.sql`을 차례로 붙여 넣고 실행해요.
2. **함수**: `supabase functions deploy collect --no-verify-jwt --project-ref mxyagiomvtgwhjmnpfuq`
3. **화면**: PR을 합쳐요. 관리 화면은 https://hcb22.github.io/ai-productmanager/preview/admin/ 이에요.
4. **관리자 만들기**: Authentication > Users > Add user > Create new user에서 이메일과 비밀번호를 정하고 Auto Confirm User를 켜요. 그다음 SQL Editor에서:
   ```sql
   insert into public.collect_admins (user_id)
   select id from auth.users where email = '내 이메일' and not is_anonymous;
   ```
5. **첫 확인**: 매시 7분을 기다리거나 `select public.collect_invoke('run');`
6. **애플 표**: 관리 화면에서 "지금 다시 확인"을 눌러 성공하면 `update public.collect_sources set enabled = true where id = 'page_apple';`

## 6. 테스트
**배포 전 (인터넷·Supabase 없이)**
```
node --test tests/collect.test.cjs      # 금액 찾기, 지문, 재시도, 권한
node --test tests/collect-db.test.cjs   # 임시 PostgreSQL: 저장, 로그, RLS, Cron, 5명 규칙
node --test tests/collect-ui.test.cjs   # 수리 결과 칸, 수리비 반영, 관리 화면
```

**배포 뒤**
| 확인할 것 | 방법 | 이렇게 나오면 정상 |
|---|---|---|
| 막혀 있는지 | 비밀 값 없이 함수 호출 | 401 `no_auth` |
| 도는지 | `select public.collect_invoke('run');` 1분 뒤 `select * from public.collect_runs order by id desc limit 5;` | `success` |
| 겹치지 않는지 | 관리 화면에서 "지금 다시 확인" | "바뀐 요금이 없어요", `watched_pages`는 한 줄 그대로 |
| Cron | `select jobname, schedule from cron.job;` | `collect-hourly`, `collect-retry`, `collect-purge` |
| 수리 결과 | 지난 진단에서 원인과 금액을 보내고 다시 열기 | 적은 값이 그대로 보임 |

## 7. 문제가 생기면
| 관리 화면에 나오는 말 | 할 일 |
|---|---|
| 25시간 넘게 멈춤 | `select * from cron.job_run_details order by start_time desc limit 5;`와 `select * from net._http_response order by created desc limit 5;` 확인 |
| 저쪽에서 막음 | 그 사이트가 서버 접속을 막은 것. 억지로 피하지 말고 끄고 사람이 확인해요 |
| 답의 모양이 다름 | 금액이 거의 없는 화면이 온 것. 주소가 바뀌었는지 확인하고 `core.js`의 `PAGES`를 고쳐요 |

**한 곳 멈추기**: `update public.collect_sources set enabled = false where id = 'page_lg';`
**모두 멈추기**: `select cron.unschedule('collect-hourly'); select cron.unschedule('collect-retry');`
