"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type MouseEvent } from "react";
import { openCaseInPlace } from "@/components/site/CaseOverlay/CaseOverlay";
import { setLayer } from "@/components/site/Particles/engine";
import styles from "@/components/site/Particles/Particles.module.css";

/**
 * The full-screen layer the card → case transition draws in. Lives in the root layout,
 * so it stays on screen while the route changes from the list to the case.
 */
export function CaseTransition() {
  const host = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  useEffect(() => setLayer({ host: host.current!, slot: slot.current!, backdrop: backdrop.current! }), []);
  return (
    <div ref={host} className={styles.layer} aria-hidden style={{ visibility: "hidden" }}>
      <div ref={backdrop} className={styles.backdrop} />
      <div ref={slot} className={styles.slot} />
    </div>
  );
}

/**
 * Click handler for a list of project cards (use as onClickCapture on their container):
 * a plain click on a card turns its cover into particles and opens the case over the page, where they land.
 */
export function useOpenCase() {
  const router = useRouter();
  return (e: MouseEvent<HTMLElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="/projects/"]');
    if (!link || !e.currentTarget.contains(link)) return;
    const img = link.querySelector("img");
    const cover = img?.parentElement ?? link;
    e.preventDefault();
    // open in place: the cover's particles form the case's screen over the page; the case's own page only as a fallback
    const href = link.getAttribute("href")!;
    if (!openCaseInPlace(href.slice("/projects/".length), cover, img)) router.push(href);
  };
}
