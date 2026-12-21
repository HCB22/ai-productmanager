// 이벤트 로그: SUPABASE_URL과 SUPABASE_SERVICE_ROLE_KEY가 있으면 events 테이블에 저장, 없으면 서버 콘솔에만 출력
// diagnosisId는 진단 행이 "저장된 뒤"에만 넘겨요(브라우저가 UUID를 먼저 만들고 저장 → 그 ID로 이벤트).
// 진단 저장이 실패해 행이 없으면(외래 키 오류 23503) ID 없이 다시 남겨서 이벤트가 사라지지 않게 해요.
export async function logEvent(type: string, data: Record<string, unknown>, diagnosisId?: string | null) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const id = diagnosisId && /^[0-9a-f-]{36}$/i.test(diagnosisId) ? diagnosisId : null;
  if (!url || !key) {
    console.log("[event]", type, id ?? "-", JSON.stringify(data));
    return;
  }
  const post = (diagnosis_id: string | null) =>
    fetch(`${url}/rest/v1/events`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ type, data, diagnosis_id }),
    });
  try {
    const r = await post(id);
    if (!r.ok && id) {
      const err = await r.json().catch(() => null);
      if (err?.code === "23503") await post(null);
    }
  } catch (e) {
    console.error("log failed", e);
  }
}
