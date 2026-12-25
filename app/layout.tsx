import type { Metadata } from "next";
import { DM_Sans, Sora } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { Providers } from "./providers";
import { Footer } from "@/components/layout/Footer";
import { withBase } from "@/lib/base-path";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });
const sora = Sora({ subsets: ["latin"], variable: "--font-sora" });

export const metadata: Metadata = {
  title: "ARSC Leaderboard | Peringkat Prestasi Anggota",
  description: "Peringkat prestasi kompetisi anggota Agritech Research and Study Club, tersambung langsung dengan Rapor ARSC.",
  keywords: ["ARSC", "kompetisi", "prestasi", "leaderboard"],
  icons: {
    icon: withBase("/favicon.ico"),
    apple: withBase("/ikon-apple.png"),
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning data-scroll-behavior="smooth" className={`${dmSans.variable} ${sora.variable}`}>
      <body className="flex min-h-dvh flex-col font-sans [&>main]:flex-1">
        <Providers>
          {children}
        </Providers>
        <Footer />
        <Analytics />
      </body>
    </html>
  );
}
