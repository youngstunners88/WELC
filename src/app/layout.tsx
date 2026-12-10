import type { Metadata } from "next";
// Self-hosted from npm, not next/font/google: Google Fonts intermittently
// returned font URLs next/font could not parse, failing builds on Vercel and
// in CI. Same Noto Sans KR files and unicode-range slices; no build-time
// network access, and nothing fetched from Google at runtime either.
import "@fontsource/noto-sans-kr/400.css";
import "@fontsource/noto-sans-kr/500.css";
import "@fontsource/noto-sans-kr/700.css";
import { getLocale } from "@/lib/i18n";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "WELC Academy",
  description: "위준성 영어 라이프 컨설팅 — Scheduling, attendance, and teacher hours.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body className="font-sans antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
