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
};
