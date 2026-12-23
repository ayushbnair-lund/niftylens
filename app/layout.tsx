import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

// The headline font, Cabinet Grotesk. It comes from Fontshare's own service, so its
// file doesn't have to be copied into this project. The browser fetches it early, and
// app/globals.css says what it is for.
const HEADLINE_FONT =
  "https://cdn.fontshare.com/wf/XMXWOHABYLQDJ42L65EFRYNVRY37HQCB/B2O4O6V3JMFM2WDCYQI3A47L5U4THDUL/WN5274VQ3AUBDFP74GB4EC4XYJ3EKVNE.woff2";

// The browser tab title and the description search engines see.
export const metadata: Metadata = {
  title: { default: "NiftyLens: AI equity research for Indian stocks", template: "%s | NiftyLens" },
  description:
    "Ask a question about an Indian stock. An AI agent looks up the accounts, peers and earnings calls, and writes a short note with a source for every number.",
};

// Runs before the page is drawn, so a sidebar you collapsed doesn't flash open.
const REMEMBER_SIDEBAR = `try{if(localStorage.getItem("sidebar")==="closed")document.documentElement.dataset.sidebar="closed"}catch{}`;

// A visit starts on the front page. Browsers remember "/app" and offer it when you type
// the address, so a new tab opened there is sent to the front page first. Links from our
// own pages, refreshing, and links to one company or page are left alone.
const FRONT_PAGE_FIRST = `try{var first=!sessionStorage.getItem("arrived");sessionStorage.setItem("arrived","1");
if(first&&location.pathname==="/app"&&!document.referrer.startsWith(location.origin+"/")){document.documentElement.style.visibility="hidden";location.replace("/")}}catch{}`;

// The short loading screen on the front page (see components/landing/Boot.tsx). It shows
// once per visit, for at most 1.8 seconds. Any click or key skips it, and people who
// ask their device for less motion never see it. It waits for the whole click, not just
// the press: on a phone, going away at the press let the same tap hit the button below.
const BOOT = `try{if(location.pathname==="/"&&!sessionStorage.getItem("booted")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
sessionStorage.setItem("booted","1");var d=document.documentElement,end=function(){delete d.dataset.boot;removeEventListener("click",end);removeEventListener("keydown",end)};
d.dataset.boot="on";addEventListener("click",end);addEventListener("keydown",end);setTimeout(end,1800)}}catch{}`;

// Wraps every page. The app's sidebar and top bar are in app/app/layout.tsx.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth" // tells Next.js to jump, not glide, when you change page
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      suppressHydrationWarning // the script below may add data-sidebar or data-boot first
    >
      <head>
        <link rel="preload" as="font" type="font/woff2" href={HEADLINE_FONT} crossOrigin="" />
        <script dangerouslySetInnerHTML={{ __html: `${FRONT_PAGE_FIRST}${REMEMBER_SIDEBAR}${BOOT}` }} />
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
