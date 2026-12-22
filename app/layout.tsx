import type { Metadata } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@fontsource/black-han-sans/korean-400.css";
import "@fontsource/black-han-sans/latin-400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "대갈장군 랜덤 댄스",
  description: "친구 얼굴을 넣고 상자를 고르면, 걸린 친구가 대갈장군이 되어 춤춥니다.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
