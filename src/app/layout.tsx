import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ServiceWorker } from "@/components/service-worker";

export const metadata: Metadata = {
  title: { default: "Rope Drop", template: "%s · Rope Drop" },
  description: "Our family's Walt Disney World trip, planned.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Rope Drop", statusBarStyle: "black-translucent" },
  icons: { icon: "/rope-drop-mark.svg", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#232B5C", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,700&family=Fraunces:opsz,wght@9..144,600&display=swap" />
      </head>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
