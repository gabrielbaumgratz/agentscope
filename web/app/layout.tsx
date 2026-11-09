import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Public_Sans } from "next/font/google";
import { LangSync } from "@/lib/i18n";
import "./globals.css";

const sans = Public_Sans({ variable: "--font-public-sans", subsets: ["latin"], display: "swap" });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "AgentScope", template: "%s · AgentScope" },
  description: "Observability for AI agents: traces, loops, cost, latency and evals.",
};
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f2f2f2" }, { media: "(prefers-color-scheme: dark)", color: "#1c1c1c" }],
};

// Runs before first paint: a saved theme never flashes the other one, and a Portuguese/Spanish user does
// not see one frame of English (the page stays hidden until React has switched language). Static string.
const THEME_BOOT = "try{var d=document.documentElement,t=localStorage.getItem('agentscope.theme');if(t==='light'||t==='dark')d.dataset.theme=t;var l=localStorage.getItem('agentscope.locale')||navigator.language||'en';l=l.slice(0,2).toLowerCase();if(l==='pt'||l==='es'){d.lang=l;d.setAttribute('data-pending','')}}catch(e){}";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <noscript><style>{"html[data-pending] body{visibility:visible!important}"}</style></noscript>
      </head>
      <body>
        <LangSync />
        {children}
      </body>
    </html>
  );
}
