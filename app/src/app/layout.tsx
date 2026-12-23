import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import "./globals.css";
import SwRegister from "./sw-register";

export const metadata: Metadata = {
  title: "고칠지도 · 고장 물건 수리 판단 AI",
  description: "고장 난 물건 사진 한 장으로 고칠지 바꿀지 1분 안에 결정하세요.",
  applicationName: "고칠지도",
  appleWebApp: { capable: true, title: "고칠지도", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};
// 글씨 확대(핀치 줌)는 막지 않음: 시니어 접근성
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // 요청마다 그려야 CSP nonce(src/proxy.ts)가 스크립트에 붙어요
  return (
    <html lang="ko">
      <body>
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
