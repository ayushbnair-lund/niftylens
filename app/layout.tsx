import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

// The headline font, Cabinet Grotesk. It comes from Fontshare's own service, so its
// files don't have to be copied into this project.
const HEADLINE_FONT = "https://api.fontshare.com/v2/css?f[]=cabinet-grotesk@700,800&display=swap";

// The browser tab title and the description search engines see.
export const metadata: Metadata = {
  title: { default: "NiftyLens: AI equity research for Indian stocks", template: "%s | NiftyLens" },
  description:
    "Ask a question about an Indian stock. An AI agent looks up the accounts, peers and earnings calls, and writes a short note with a source for every number.",
};

// Runs before the page is drawn, so a sidebar you collapsed doesn't flash open.
const REMEMBER_SIDEBAR = `try{if(localStorage.getItem("sidebar")==="closed")document.documentElement.dataset.sidebar="closed"}catch{}`;

// Wraps every page. The app's sidebar and top bar are in app/app/layout.tsx.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      suppressHydrationWarning // the script below may add data-sidebar first
    >
      <head>
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="" />
        <link rel="stylesheet" href={HEADLINE_FONT} precedence="default" />
        <script dangerouslySetInnerHTML={{ __html: REMEMBER_SIDEBAR }} />
      </head>
      <body>
        {/* Only appears when you press Tab, so keyboard users can jump past the menu. */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-1.5 focus:text-black"
        >
          Skip to the page
        </a>
        {children}
      </body>
    </html>
  );
}
