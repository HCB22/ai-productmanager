# 자동 데이터 수집

1시간마다 날씨·전기 사용량·리콜 자료를 모아 진단 화면에서 보여 줘요. 사용자 정보는 모으지 않아요.

```
pg_cron (매시 7분) → pg_net + Vault 비밀 값 → Edge Function collect
   → 외부 API (끊김·429·5xx면 최대 3번) → 검증 → upsert → collected_* 표 → 진단 화면
   → 결과를 collect_runs에 기록 → 관리 화면 (preview/admin/)
pg_cron (매시 22·37분) → 마지막 수집이 실패한 곳만 다시 (1시간에 2번까지)
```

## 1. 모으는 자료
| 수집원 | 외부 API | 표 | 고유 키 | 진단 화면에서 |
|---|---|---|---|---|
| `weather` | [Open-Meteo](https://open-meteo.com/en/docs) (키 없음) | `collected_weather` | 시·도 + 날짜 | 첫 화면 날씨 칸의 7일 그림 |
| `energy_fridge`, `energy_kimchi` | [한국에너지공단](https://www.data.go.kr/data/15100647/openapi.do) | `collected_energy` | 종류 + 모델 + 회사 | 비슷한 크기 제품과 비교, 모델 바로 찾기 |
| `recalls` (꺼 둠) | [제품안전정보센터](https://www.safetykorea.kr/release/openapi2) | `collected_recalls` | 리콜 번호 | 같은 종류 제품의 리콜 안내 |

- 전기 사용량은 한 시간에 200개씩 이어서 받고, 끝까지 가면 처음부터 다시 받아요. 처음 며칠은 비교할 제품이 적을 수 있어요(20개가 안 되면 그림이 나오지 않아요).
- 하루 호출 수: 공단은 재시도가 없을 때 96번(개발용 한도 10,000번), Open-Meteo는 24번이에요. Open-Meteo가 지역마다 따로 세더라도 408번으로 하루 1만 번보다 훨씬 적어요. **Open-Meteo 무료는 비상업용만**이라 광고·수수료를 붙이면 유료 요금제를 확인해야 해요.

## 2. 파일
| 파일 | 하는 일 |
|---|---|
| `supabase/migrations/20261229_data_collection.sql` | 표, 권한(RLS), upsert·로그 함수, Vault, Cron (`schema.sql`에도 같은 내용) |
| `supabase/functions/collect/core.js` | API 호출, 검증, 재시도, 권한 확인 |
| `supabase/functions/collect/index.ts` | 위 규칙을 Supabase에 연결 |
| `preview/admin/` | 관리 화면 |
| `preview/diagnose/collected.js` | 진단 화면의 그림 |

## 3. 보안
- **API 키**: Edge Functions > Secrets에만. 오류 기록에 남기 전에 키를 가려요.
- **Cron 비밀 값**: DB가 스스로 만들어 Vault에 넣어요. 사람이 볼 필요도, 옮겨 적을 필요도 없어요. 수집을 시작하는 데에만 쓸 수 있어요.
- **호출 권한**: `verify_jwt`는 꺼 두고 함수가 직접 확인해요. Vault 비밀 값(Cron)이나 관리자 로그인이 아니면 401·403이에요.
- **RLS**: 모은 자료는 누구나 읽기만, 수집 기록은 관리자만 읽기, 쓰기는 서버만.
- **관리자**: `collect_admins`에 있는 이메일 계정만. 직접 수집은 곳마다 2분에 한 번, 하루 20번까지예요.

## 4. 배포 순서
1. **SQL**: Supabase > SQL Editor에 `20261229_data_collection.sql`을 붙여 넣고 실행해요.
2. **함수**: `supabase functions deploy collect --no-verify-jwt --project-ref mxyagiomvtgwhjmnpfuq`
3. **Secrets**: `DATA_GO_KR_KEY`가 있는지 봐요(전기 사용량 조회에서 이미 쓰고 있어요).
4. **관리자 만들기**: Authentication > Users > Add user > Create new user에서 이메일과 비밀번호를 정하고, Auto Confirm User를 켜요. 그다음 SQL Editor에서:
   ```sql
   insert into public.collect_admins (user_id)
   select id from auth.users where email = '내 이메일' and not is_anonymous;
   ```
5. **화면**: PR을 합치면 GitHub Pages에 올라가요. 관리 화면은 https://hcb22.github.io/ai-productmanager/preview/admin/ 이에요.
6. **첫 수집**: 매시 7분을 기다리거나 SQL Editor에서 `select public.collect_invoke('run');`

### 리콜 켜기
1. [신청서](https://www.safetykorea.kr/release/openapi2)를 적어 safetykorea@korea.kr로 보내고 인증키를 받아요. 서버 IP가 정해져 있지 않다는 것도 함께 알려 주세요. 등록한 IP만 되는 키면(결과 코드 4001) 쓸 수 없어요.
2. Secrets에 `SAFETYKOREA_AUTH_KEY`로 넣고, 관리 화면에서 리콜 "지금 다시 수집"을 눌러 봐요.
3. 성공하면 `update public.collect_sources set enabled = true where id = 'recalls';`

설명서에는 http 주소만 나와 있지만 키가 드러나지 않게 https로 불러요. 응답 모양은 설명서(v2.1) 예시로만 시험했어요. 키를 받으면 꼭 한 번 확인해 주세요.

## 5. 테스트
**배포 전 (인터넷·Supabase 없이)**
```
node --test tests/collect.test.cjs      # 검증, 재시도, 이어 받기, 권한
node --test tests/collect-db.test.cjs   # 임시 PostgreSQL: upsert, 로그, RLS, Cron
node --test tests/collect-ui.test.cjs   # 진단 화면 그림, 관리 화면
```

**배포 뒤**
| 확인할 것 | 방법 | 이렇게 나오면 정상 |
|---|---|---|
| 막혀 있는지 | 비밀 값 없이 함수 호출 | 401 `no_auth` |
| 수집되는지 | `select public.collect_invoke('run');` 1분 뒤 `select * from public.collect_runs order by id desc limit 5;` | `success`와 건수 |
| 겹치지 않는지 | 한 번 더 실행 | 줄 수가 그대로, `updated`·`unchanged`만 늘어남 (전기 사용량은 다음 쪽을 받아 늘어요) |
| Cron | `select jobname, schedule from cron.job;` | `collect-hourly`, `collect-retry`, `collect-purge` |
| 관리 화면 | 로그인 | 최근 수집 시간, 건수, 성공률, 오류 |
| 로그인 안 한 사람 | 관리자 아닌 계정으로 로그인 | "이 계정은 관리자가 아니에요." |

## 6. 문제가 생기면
| 관리 화면에 나오는 말 | 할 일 |
|---|---|
| 2시간 넘게 멈춤 | `select * from cron.job_run_details order by start_time desc limit 5;`와 `select * from net._http_response order by created desc limit 5;` 확인 |
| API 키가 없음 / 받아 주지 않음 | Secrets의 키 확인. 자동 재시도(22·37분)는 하지 않고 다음 정시에만 다시 해요 |
| 답의 모양이 다름 / 검증 통과 못함 | 외부 API가 바뀐 것. `core.js`의 규칙 확인. 이상한 자료는 저장되지 않아요 |

**잠깐 멈추기**: `update public.collect_sources set enabled = false where id = 'weather';`
**모두 멈추기**: `select cron.unschedule('collect-hourly'); select cron.unschedule('collect-retry');`
