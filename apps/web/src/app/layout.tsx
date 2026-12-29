import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import localFont from "next/font/local";
import { GeistMono } from "geist/font/mono";
import { siteOrigin } from "@/lib/routes";
import "./globals.css";

const GeistDot = localFont({
  src: "../fonts/GeistPixel-Circle.woff2",
  variable: "--font-geist-dot",
  weight: "500",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: {
    default: "notate",
    template: "%s · notate",
  },
  description: "Hear a phrase, or sketch one. notate plays what comes next.",
  icons: { icon: "/logo.png?v=7" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} ${GeistDot.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
