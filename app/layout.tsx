import type { Metadata, Viewport } from "next";
import { Fraunces, Inter_Tight } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Lumen Studio — Hair Studio in Hudson Square",
    template: "%s · Lumen Studio",
  },
  description:
    "A small, considered hair studio. Precision cutting, dimensional colour, and treatments — book online in under a minute.",
};

export const viewport: Viewport = {
  themeColor: "#faf7f2",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // Tells Next to suppress smooth scrolling during route transitions,
      // so a navigation lands at the top instantly instead of animating.
      data-scroll-behavior="smooth"
      className={`${fraunces.variable} ${interTight.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {/*
          Skip link. Invisible until focused, then the first thing a keyboard
          user reaches — without it, every page starts with a tab through the
          whole navigation before reaching the content.
        */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-ink-inverse"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
