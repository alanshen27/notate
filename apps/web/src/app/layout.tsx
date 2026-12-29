import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { Ysabeau } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import { siteOrigin } from "@/lib/routes";
import "./globals.css";

const Display = Ysabeau({ subsets: ["latin"], variable: "--font-ysabeau" });

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: {
    default: "notate, an AI lab for written music",
    template: "%s · notate",
  },
  description: "notate is an AI lab for written music. Prelude, our base model, predicts the next note.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} ${Display.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
