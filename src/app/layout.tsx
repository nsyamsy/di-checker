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
  title: "CekDi — Pemeriksa Kata Depan & Awalan di (EYD V)",
  description:
    "Periksa ketepatan penulisan kata depan di (dipisah) dan awalan pasif di- (digabung) dalam bahasa Indonesia sesuai kaidah EYD V secara instan.",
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
