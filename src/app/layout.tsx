import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist, Source_Serif_4 } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display" });
const ui = Geist({ subsets: ["latin"], variable: "--font-ui" });
const text = Source_Serif_4({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-text" });

export const metadata: Metadata = { title: "Ajaia Docs", description: "A lightweight collaborative document editor" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${ui.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
