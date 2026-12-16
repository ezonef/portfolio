"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { NavLink } from "@/components/ui/NavLink/NavLink";
import { site } from "@/data/site";
import { ContactMenu } from "../ContactMenu/ContactMenu";
import header from "../SiteHeader/SiteHeader.module.css";
import { ThemeToggle } from "../ThemeToggle/ThemeToggle";
import styles from "./CaseNav.module.css";

type Props = {
  number: string;
  total: string;
  nextHref: string;
  /** Set when the case is open over another page: "All projects" just closes it */
  onBack?: () => void;
};

/**
 * Figma: Template/Case → Case nav — back link · logo · links · "01 / 06 · Next →" · theme.
 * Same floating pills as the site header (its classes), fixed over the case's full-height screen.
 */
export function CaseNav({ number, total, nextHref, onBack }: Props) {
  const back = (e: MouseEvent) => {
    if (!onBack || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onBack();
  };
  return (
    <header className={styles.nav}>
      <div className={`container ${header.inner}`}>
        <div className={`${header.pill} ${styles.group}`}>
          <Link href="/projects" className={styles.muted} onClick={back}>
            ← All projects
          </Link>
          <Link href="/" className={header.logo}>
            {site.name}
          </Link>
        </div>
        <nav aria-label="Main" className={`${header.pill} ${header.nav}`}>
          <NavLink href="/">Main</NavLink>
          <NavLink href="/process">My design process</NavLink>
          <NavLink href="/cv.pdf">CV.pdf</NavLink>
          <ContactMenu />
        </nav>
        <div className={`${header.pill} ${header.end}`}>
          <Link href={nextHref} className={styles.muted}>
            {number} / {total} · Next →
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
