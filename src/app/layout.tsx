import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RECORIA（レコリア）｜行ったことのないお店を、行ったことのあるお店へ",
  description: "八千代・船橋エリアの地元民本音投票＆30秒SHOP TOUR疑似来店プラットフォーム",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
