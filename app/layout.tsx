import { siteUrl } from "@/lib/site-url";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "./globals.css";

// One variable file covers every weight and width. Wide for words, narrow for numbers: see the display and figure utilities.
const sans = localFont({ src: "./fonts/mona-sans-latin.woff2", variable: "--font-mona", weight: "200 900", declarations: [{ prop: "font-stretch", value: "75% 125%" }], display: "swap" });
// Letters such as Ł and ő, downloaded only when a page uses them.
const sansExt = localFont({ src: "./fonts/mona-sans-latin-ext.woff2", variable: "--font-mona-ext", preload: false, adjustFontFallback: false, weight: "200 900", declarations: [{ prop: "font-stretch", value: "75% 125%" }], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Marathon IQ: personalised marathon training", template: "%s | Marathon IQ" },
  description: "Marathon training built around your fitness, running history, recovery and week. Your plan adapts as you do.",
  openGraph: { siteName: "Marathon IQ", type: "website" },
};
export const viewport: Viewport = { themeColor: "#09060F" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${sansExt.variable}`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-md focus:bg-brand focus:px-4 focus:py-2 focus:font-semibold focus:text-on-brand">Skip to content</a>
        {children}
        <Toaster theme="dark" position="top-center" toastOptions={{ style: { background: "#251B36", border: "1px solid #33284A", color: "#fff" } }} />
      </body>
    </html>
  );
}
