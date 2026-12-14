import type { Metadata, Viewport } from "next";
import { Geist, Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});
const grotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-grotesk",
  display: "swap",
});

// Self-hosted at build time by next/font (no runtime requests to Google).
const geist = Geist({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-geist",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CIPHER Protocol — Universal EVM Privacy Infrastructure",
  description:
    "Pre-audit, testnet-first privacy infrastructure for EVM networks, built with bounded zero-knowledge designs and transparent controls.",
};

export const viewport: Viewport = {
  themeColor: "#222831",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrains.variable} ${grotesk.variable} ${geist.variable}`}
    >
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
