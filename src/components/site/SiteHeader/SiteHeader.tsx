import Link from "next/link";
import { NavLink } from "@/components/ui/NavLink/NavLink";
import { site } from "@/data/site";
import { ContactMenu } from "../ContactMenu/ContactMenu";
import { MobileMenu } from "../MobileMenu/MobileMenu";
import { ThemeToggle } from "../ThemeToggle/ThemeToggle";
import styles from "./SiteHeader.module.css";

type Page = "home" | "projects" | "process" | "changelog";

/**
 * SiteHeader pattern: logo, nav (Contact opens the menu), status — each a floating pill, the bar has no fill.
 * `overlay`: the page's first block starts under the header (the home hero).
 */
export function SiteHeader({ current = "home", overlay = false }: { current?: Page; overlay?: boolean }) {
  return (
    <header className={styles.header} data-overlay={overlay || undefined}>
      <div className={`container ${styles.inner}`}>
        <Link href="/" className={`${styles.pill} ${styles.logo}`}>
          {site.name}
        </Link>

        <nav aria-label="Main" className={`${styles.pill} ${styles.nav}`}>
          <NavLink href="/projects" active={current === "projects"}>
            Projects
          </NavLink>
          <NavLink href="/process" active={current === "process"}>
            My design process
          </NavLink>
          <NavLink href="/cv.pdf">CV.pdf</NavLink>
          <ContactMenu />
        </nav>

        <div className={`${styles.pill} ${styles.end}`}>
          <p className={styles.status}>
            <span className={styles.dot} aria-hidden />
            {site.status}
          </p>
          <ThemeToggle />
        </div>

        <MobileMenu />
      </div>
    </header>
  );
}
