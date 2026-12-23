// 브라우저에 보내는 콘텐츠 보안 정책(CSP). XSS(악성 스크립트 끼워 넣기)를 한 번 더 막아요.
// 요청마다 새로 만든 nonce가 붙은 스크립트만 실행돼요. 새 외부 서비스를 붙이면 여기에 주소를 더하세요.
export function buildCsp(nonce: string, dev = false): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "media-src 'self' blob:",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
