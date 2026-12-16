"use client";

import { useRef } from "react";
import { Button, type ButtonType } from "@/components/ui/Button/Button";
import { IconButton } from "@/components/ui/IconButton/IconButton";
import { ContactCard } from "../ContactMenu/ContactMenu";
import styles from "./ContactDialog.module.css";

/**
 * A "Contact" button that opens the contacts as a modal (native <dialog>): the same card as the header's
 * Contact menu, centred over a scrim. Closes on Esc, the × button or a click on the scrim.
 */
export function ContactDialog({
  variant = "primary",
  label = "Contact",
  className,
}: {
  variant?: ButtonType;
  label?: string;
  /** placement of the button in its parent */
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  /* showModal focuses the first button (×) and the browser rings it; focus the dialog itself instead,
     so the ring shows only once someone tabs to a control */
  const open = () => {
    ref.current?.showModal();
    ref.current?.focus();
  };
  return (
    <>
      <Button variant={variant} className={className} aria-haspopup="dialog" onClick={open}>
        {label}
      </Button>
      <dialog
        ref={ref}
        className={styles.dialog}
        tabIndex={-1}
        aria-label="Get in touch"
        // a click that lands on the dialog element itself is a click on the scrim around the card
        onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      >
        <div className={styles.card}>
          <IconButton icon="x" size="s" variant="ghost" label="Close" className={styles.close} onClick={() => ref.current?.close()} />
          <ContactCard />
        </div>
      </dialog>
    </>
  );
}
