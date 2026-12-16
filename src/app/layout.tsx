import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { CaseOverlay, type CaseEntry } from "@/components/site/CaseOverlay/CaseOverlay";
import { CaseTransition } from "@/components/site/CaseTransition/CaseTransition";
import { SiteFooter } from "@/components/site/SiteFooter/SiteFooter";
import { getCase, nextProject } from "@/data/cases";
import { caseEyebrow, projects } from "@/data/projects";
import { PhoneGate } from "@/components/site/PhoneGate/PhoneGate";
import "@/styles/fonts.css";
import "./globals.css";

/** The faces every page needs first */
const PRELOAD_FONTS = ["inter-tight-latin-400-normal", "jetbrains-mono-latin-400-normal"];

export const metadata: Metadata = {
  title: "Mykyta Sharapaniuk — Product designer",
  description: "Design systems, admin panels and iOS apps. Complex products, made simple to use.",
};

/** Every case, ready to open over the page a card is on */
const CASES: Record<string, CaseEntry> = Object.fromEntries(
  projects.map((p) => {
    const next = nextProject(p);
    return [
      p.slug,
      {
        number: p.number,
        total: String(projects.length).padStart(2, "0"),
        view: {
          study: getCase(p),
          eyebrow: caseEyebrow(p.number, p),
          tags: p.tags,
          next: { href: `/projects/${next.slug}`, number: next.number, title: next.title },
        },
      },
    ];
  }),
);

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {PRELOAD_FONTS.map((f) => (
          <link key={f} rel="preload" href={`/fonts/${f}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
        {/* Before the first paint: apply a pinned theme (no light flash), the desktop layout if a phone chose it,
            and mark that JS runs, so entrance animations can start hidden without hiding content when JS is off */}
        <script
          dangerouslySetInnerHTML={{
            __html: `document.documentElement.classList.add("js");try{var t=localStorage.getItem("theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t;if(localStorage.getItem("view")==="desktop"){document.documentElement.dataset.view="desktop";var m=document.querySelector('meta[name="viewport"]');if(m)m.content="width=1280"}}catch(e){}`,
          }}
        />
      </head>
      <body>
        <PhoneGate />
        {children}
        <CaseOverlay cases={CASES} footer={<SiteFooter />} />
        <CaseTransition />
        {/* Cookieless visitor stats; reports only from the Vercel deployment */}
        <Analytics />
      </body>
    </html>
  );
}
