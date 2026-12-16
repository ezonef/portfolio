"use client";

import { useEffect, useRef } from "react";
import { mountHero } from "@/components/site/Particles/engine";
import styles from "./ProcessFigure.module.css";

/** Scenes from the home hero's engine: the noise, and a currency exchange it settles into */
const ONLY = [0, 5];

/**
 * The process hero's figure: the home hero's particles, in the same glyphs and the same phone,
 * going from a turning vortex of noise (not the home hero's ribbons) to a bank's currency exchange and back — the hero's "the screens follow".
 * Like the home hero the glyphs have the whole hero, edge to edge; the exchange sits in this box,
 * and loose glyphs thin out around the hero's text (`copy`, a selector inside the same section).
 */
export function ProcessFigure({ className, copy }: { className?: string; copy: string }) {
  const host = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const text = host.current!.parentElement?.querySelector<HTMLElement>(copy) ?? stage.current!;
    return mountHero({ host: host.current!, slot: slot.current!, stage: stage.current!, copy: text, only: ONLY, noise: "vortex" });
  }, [copy]);
  return (
    <>
      <div ref={host} className={styles.host} aria-hidden>
        <div ref={slot} className={styles.slot} />
      </div>
      <div
        ref={stage}
        className={[styles.stage, className].filter(Boolean).join(" ")}
        role="img"
        aria-label="Glyphs turn in a vortex, then settle into a phone screen exchanging euros for złoty"
      />
    </>
  );
}
