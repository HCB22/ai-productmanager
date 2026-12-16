// 이벤트 로그: SUPABASE_URL과 SUPABASE_SERVICE_ROLE_KEY가 있으면 events 테이블에 저장, 없으면 서버 콘솔에만 출력
export async function logEvent(type: string, data: Record<string, unknown>) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.log("[event]", type, JSON.stringify(data));
    return;
  }
  try {
    await fetch(`${url}/rest/v1/events`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ type, data }),
    });
  } catch (e) {
    console.error("log failed", e);
  }
}
