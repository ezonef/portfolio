"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MenuItem } from "@/components/ui/MenuItem/MenuItem";
import { NavButton } from "@/components/ui/NavLink/NavLink";
import { contactLook, contactWrite, site } from "@/data/site";
import styles from "./ContactMenu.module.css";

/**
 * "Contact ▾" in the header — disclosure pattern: a button that shows/hides a panel of links.
 * Opens on hover (desktop) and on click / Enter (keyboard, touch).
 * Closes on mouse leave, Esc, or a click outside.
 */
export function ContactMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuId = useId();

  const show = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  };
  // small delay so the pointer can travel from the trigger into the panel
  const hide = () => {
    closeTimer.current = setTimeout(() => setOpen(false), 120);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={styles.root}
      onMouseEnter={show}
      onMouseLeave={hide}
    >
      <NavButton
        ref={triggerRef}
        caret
        aria-expanded={open}
        aria-controls={menuId}
        // Keyboard (Enter/Space → event.detail === 0) toggles. Mouse/touch only opens:
        // hover has usually opened it already, and a click must not close it again.
        onClick={(e) => (e.detail === 0 ? setOpen((v) => !v) : show())}
      >
        Contact
      </NavButton>

      {/* Stays mounted so it can animate out; visibility:hidden removes it from tab order and the a11y tree */}
      <div id={menuId} className={styles.panel} data-open={open}>
        <ContactCard />
      </div>
    </div>
  );
}

/** The contacts themselves: header menu panel and the contact dialog show the same card */
export function ContactCard() {
  const total = String(contactWrite.length + contactLook.length).padStart(
    2,
    "0",
  );
  return (
    <>
      <div className={styles.head}>
        <span className="mono-label">
          Get in touch <span className={styles.count}>{total}</span>
        </span>
        <span className={styles.status}>
          <span className={styles.dot} aria-hidden />
          Replies within a day
        </span>
      </div>

      <div className={styles.columns}>
        <div className={styles.column}>
          <p className={`mono-label ${styles.group}`}>Write</p>
          {contactWrite.map((item) => (
            <MenuItem key={item.title} {...item} />
          ))}
        </div>
        <div className={styles.column}>
          <p className={`mono-label ${styles.group}`}>Look around</p>
          {contactLook.map((item) => (
            <MenuItem key={item.title} {...item} />
          ))}
        </div>
      </div>

      <div className={styles.foot}>
        <span className="mono-s">
          {site.location} · {site.timezone} · {site.languages}
        </span>
      </div>
    </>
  );
}
