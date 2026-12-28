import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Marathon IQ: personalised marathon training", template: "%s | Marathon IQ" },
  description: "Marathon training built around your fitness, running history, recovery and week. Your plan adapts as you do.",
  openGraph: { siteName: "Marathon IQ", type: "website" },
};
export const viewport: Viewport = { themeColor: "#080B0A" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-md focus:bg-lime focus:px-4 focus:py-2 focus:font-semibold focus:text-bg">Skip to content</a>
        {children}
        <Toaster theme="dark" position="top-center" toastOptions={{ style: { background: "#202925", border: "1px solid #29332E", color: "#fff" } }} />
      </body>
    </html>
  );
}
