import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { LINES_BOOT } from "@/lib/map/lines";

const jost = localFont({
  src: [
    { path: "./fonts/jost-latin.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/jost-latin-ext.woff2", weight: "100 900", style: "normal" },
  ],
  variable: "--font-jost",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Quanify", template: "%s · Quanify" },
  description: "A personal space to find out who you are, and stand on it.",
  applicationName: "Quanify",
  appleWebApp: { capable: true, title: "Quanify", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#060a0c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={jost.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LINES_BOOT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
