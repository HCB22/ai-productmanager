// 외부 AI로 보내기 전에 글 속 이메일·전화번호를 가림 (Edge Function ai-diagnose의 maskContact와 같은 규칙)
export function maskContact(t: string) {
  return t
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[이메일 가림]")
    .replace(/\+?82[ .-]?\(?0?\)?\d{1,2}[ .)-]?\d{3,4}[ .-]?\d{4}/g, "[전화번호 가림]")
    .replace(/0\d{1,2}[ .-]?\d{3,4}[ .-]?\d{4}/g, "[전화번호 가림]");
}
