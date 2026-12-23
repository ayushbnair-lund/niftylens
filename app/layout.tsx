import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { AccountLink } from "@/components/AccountLink";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// The browser tab title and the description search engines see.
export const metadata: Metadata = {
  title: "NiftyLens",
  description: "AI equity research agent for Indian stocks",
};

// The frame around every page: menu on top, disclaimer at the bottom.
// Each page's own content appears where {children} is.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <header className="border-b border-line print:hidden">
          <nav className="mx-auto flex max-w-4xl items-center gap-4 px-6 py-4 text-sm sm:gap-6">
            <Link href="/" className="font-mono font-semibold text-accent">
              NiftyLens
            </Link>
            <Link href="/methodology" className="text-muted hover:text-foreground">
              Methodology
            </Link>
            <Link href="/evals" className="text-muted hover:text-foreground">
              Evals
            </Link>
            <span className="ml-auto">
              <Suspense>
                <AccountLink />
              </Suspense>
            </span>
          </nav>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12 print:p-0">
          {children}
        </main>

        <footer className="border-t border-line px-6 py-4 text-center text-xs text-muted">
          Educational project. Not investment advice.
        </footer>
      </body>
    </html>
  );
}
