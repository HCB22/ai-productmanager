import type { NextConfig } from "next";

// 모든 응답에 붙는 보안 헤더. 스크립트를 막는 CSP는 요청마다 달라서 src/proxy.ts에서 붙여요.
const config: NextConfig = {
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    }];
  },
};

export default config;
