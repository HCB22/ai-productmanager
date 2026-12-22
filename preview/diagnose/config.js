// 시험 페이지 설정. 카카오 JavaScript 키는 여기 한 곳에만 넣어요.
// 카카오 개발자 > 내 애플리케이션 > 플랫폼 > Web 에 https://hcb22.github.io 를 등록해야 동작해요.
// JavaScript 키는 브라우저에 보이는 키라 공개돼도 되지만, 등록한 도메인에서만 쓸 수 있어요.
// 비워 두면 "가까운 곳 찾기"가 카카오맵·네이버 지도 검색 링크로 바뀌어요.
window.FOT_CONFIG = {
  KAKAO_JS_KEY: "6fb3370394ce1b5d6a2b64f5006d800c",
  // 진단 기록 저장(Supabase). 공개용 publishable 키라 브라우저에 보여도 되고,
  // 테이블의 RLS 정책이 "내 기록만" 보고 쓰게 막아요. service_role 키는 절대 넣지 마세요.
  SUPABASE_URL: "https://mxyagiomvtgwhjmnpfuq.supabase.co",
  SUPABASE_KEY: "sb_publishable_sXkBeRAyjoKIfG3Idz43pw_OXZpdkoH",
  // 익명 가입 봇 막기(Cloudflare Turnstile). 공개용 "사이트 키"만 여기에 넣어요. "비밀 키"는 Supabase 대시보드에만 넣으세요.
  // Cloudflare > Turnstile에서 위젯을 만들 때 도메인 hcb22.github.io 를 등록해야 해요.
  // 비워 두면 캡차 없이 동작해요. 키를 넣고 배포한 다음에 Supabase에서 캡차를 켜야 로그인이 막히지 않아요.
  // AI 사진 분석(Supabase Edge Function ai-diagnose → Google Gemini, 막히면 OpenRouter 무료 모델). false로 바꾸면 AI를 묻지 않고 기본 진단만 써요.
  // AI 키는 여기 넣지 않아요. Supabase > Edge Functions > Secrets 의 GEMINI_API_KEY(예비 OPENROUTER_API_KEY)에만 넣어요.
  AI_ENABLED: true,
  TURNSTILE_SITE_KEY: "0x4AAAAAAG51RRULpHQ9NtYH",
};
