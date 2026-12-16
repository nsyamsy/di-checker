import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "CekBaku — Pemeriksa EYD V, Imbuhan & Kata Baku Indonesia",
  description:
    "Periksa ketepatan penulisan kata depan di/ke, awalan pasif di-, peluluhan imbuhan meN- (K-T-S-P), kata baku EYD V, serta pencarian langsung KBBI Daring.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#faf8f5] text-stone-900 dark:bg-[#121110] dark:text-stone-100 font-sans transition-colors">
        {children}
      </body>
    </html>
  );
}
