import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "고칠까 버릴까 · 고장 물건 수리 판단 AI",
  description: "고장 난 물건 사진 한 장으로 고칠지 바꿀지 1분 안에 결정하세요.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
