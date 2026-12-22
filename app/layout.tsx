import type { Metadata } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@fontsource/black-han-sans/korean-400.css";
import "@fontsource/black-han-sans/latin-400.css";
import "./globals.css";

const description = "친구 얼굴을 넣으면 다 같이 대갈장군이 되어 무대에서 춤춥니다. 사진은 내 기기 밖으로 나가지 않아요.";

export const metadata: Metadata = {
  metadataBase: new URL("https://daegal-dance.vercel.app"),
  title: "대갈장군 단체 댄스",
  description,
  openGraph: { title: "대갈장군 단체 댄스", description, type: "website" },
  twitter: { card: "summary_large_image", title: "대갈장군 단체 댄스", description },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
