import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { MenuLink } from "@/components/MenuLink";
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

const GITHUB = "https://github.com/ayushbnair-lund/niftylens";

// The browser tab title and the description search engines see.
export const metadata: Metadata = {
  title: "NiftyLens: AI equity research for Indian stocks",
  description:
    "Ask a question about an Indian stock. An AI agent looks up the accounts, peers and earnings calls, and writes a short note with a source for every number.",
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
        {/* Only appears when you press Tab, so keyboard users can jump past the menu. */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:bg-accent focus:px-3 focus:py-1 focus:text-black"
        >
          Skip to the page
        </a>
        <header className="border-b border-line print:hidden">
          <nav className="mx-auto flex max-w-6xl items-center gap-3.5 px-6 py-4 text-sm sm:gap-6">
            <Link href="/" className="font-mono font-semibold text-accent">
              NiftyLens
            </Link>
            <Suspense>
              <MenuLink href="/companies">Companies</MenuLink>
              <MenuLink href="/methodology" wide>
                Methodology
              </MenuLink>
              <MenuLink href="/evals">Evals</MenuLink>
            </Suspense>
            <span className="ml-auto">
              <Suspense>
                <AccountLink />
              </Suspense>
            </span>
          </nav>
        </header>

        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-6 py-12 print:p-0">
          {children}
        </main>

        <footer className="mt-8 border-t border-line text-xs text-muted">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-8 gap-y-2 px-6 py-5">
            <p>Educational project. Not investment advice.</p>
            <ul className="flex gap-6 print:hidden">
              <li>
                <Link href="/methodology" className="transition-colors hover:text-foreground">Methodology</Link>
              </li>
              <li>
                <Link href="/evals" className="transition-colors hover:text-foreground">Evals</Link>
              </li>
              <li>
                <a href={GITHUB} className="transition-colors hover:text-foreground">GitHub</a>
              </li>
            </ul>
          </div>
        </footer>
      </body>
    </html>
  );
}
