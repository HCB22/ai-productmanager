// 결과를 소리로 읽어 주기 (시니어: 글씨 읽기가 힘든 분)
// 브라우저 내장 음성(Web Speech API)만 씀: 무료, 서버로 보내지 않음, 기기에 한국어 음성이 있으면 오프라인도 됨

// 읽는 순서: 결론 한 줄 → 해야 할 일 → 연락처. 기호·괄호는 읽기 어색해서 정리
export function buildSpeech(parts: { title: string; detail?: string; action?: string; contact?: string }): string {
  return [parts.title, parts.detail, parts.action && `해야 할 일. ${parts.action}`, parts.contact && `연락처. ${parts.contact}`]
    .filter(Boolean)
    .map((t) => clean(t!))
    .join(". ");
}

// 전화번호는 숫자를 하나씩 읽게 (1588-3366 → 1 5 8 8, 3 3 6 6)
export function clean(t: string): string {
  return t
    .replace(/\d{2,4}(?:-\d{3,4}){1,2}|\b1372\b/g, (m) => m.split("-").map((g) => g.split("").join(" ")).join(", "))
    .replace(/[()[\]"'·→~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function koreanVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  return window.speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").toLowerCase().startsWith("ko")) ?? null;
}

export function speak(text: string, onEnd: () => void): boolean {
  const voice = koreanVoice();
  if (!voice) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = "ko-KR";
  u.rate = 0.85;
  u.onend = onEnd;
  u.onerror = onEnd;
  window.speechSynthesis.speak(u);
  return true;
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
