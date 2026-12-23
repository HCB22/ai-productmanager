import { NextResponse, type NextRequest } from "next/server";
import { buildCsp } from "@/lib/csp";

// 화면을 보낼 때마다 새 nonce로 CSP를 붙임 (Next.js가 자기 스크립트에 같은 nonce를 넣어 줌)
export function proxy(req: NextRequest) {
  const csp = buildCsp(btoa(crypto.randomUUID()), process.env.NODE_ENV === "development");
  const headers = new Headers(req.headers);
  headers.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

// API와 정적 파일은 빼요. offline.html은 인터넷 없이 여는 파일이라 nonce를 쓸 수 없어요.
export const config = { matcher: ["/((?!api/|_next/|icons/|sw\\.js|offline\\.html|manifest\\.webmanifest).*)"] };
