import type { Metadata, Viewport } from "next";
import { Amiri_Quran, Inter, Newsreader } from "next/font/google";

import { SafetyNotice } from "@/components/SafetyNotice";
import { APP_STORE_ID } from "@/lib/app-download";
import { getSiteUrl, SITE_DESCRIPTION } from "@/lib/site";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
  axes: ["opsz"],
});

const amiriQuran = Amiri_Quran({
  subsets: ["arabic"],
  weight: "400",
  variable: "--font-amiri-quran",
  display: "swap",
  preload: false,
});

export const viewport: Viewport = {
  themeColor: "#FBF7EC",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light",
};

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "DeenNotes AI",
    template: "%s · DeenNotes AI",
  },
  description:
    SITE_DESCRIPTION,
  /** Safari on iPhone shows Apple's own "open in the App Store" banner. */
  itunes: { appId: APP_STORE_ID },
  openGraph: {
    type: "website",
    siteName: "DeenNotes AI",
    title: "DeenNotes AI",
    description: SITE_DESCRIPTION,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "DeenNotes AI" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  appleWebApp: {
    capable: true,
    title: "DeenNotes AI",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${newsreader.variable} ${amiriQuran.variable}`}>
      <body className="font-sans min-h-dvh min-h-[100dvh] flex flex-col bg-background">
        <div className="flex-1">{children}</div>
        <SafetyNotice className="border-t border-line bg-surface" />
      </body>
    </html>
  );
}
