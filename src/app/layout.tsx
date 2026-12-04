import type { Metadata, Viewport } from "next";
import { DM_Serif_Display, Figtree } from "next/font/google";
import "./globals.css";
import { ServiceWorker } from "@/components/service-worker";

// Version 4 type: DM Serif Display for titles and figures, Figtree for everything else.
const dmSerif = DM_Serif_Display({ subsets: ["latin"], weight: "400", variable: "--font-dm-serif", display: "swap" });
const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Rope Drop", template: "%s · Rope Drop" },
  description: "Our family's Walt Disney World trip, planned.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Rope Drop", statusBarStyle: "default" },
  icons: { icon: "/rope-drop-mark.svg", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#FFFDF8", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${dmSerif.variable} ${figtree.variable}`}>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
