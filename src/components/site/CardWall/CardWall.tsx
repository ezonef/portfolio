"use client";

import { useEffect, useRef } from "react";
import { WallScene, type WallSceneName } from "./WallScene";
import styles from "./CardWall.module.css";

export type WallCard =
  /** a plain card: a small label, the name, a big line, a scene below */
  | { kind: "plain"; scene: WallSceneName; kicker: string; name: string; stat: string }
  /** a colour card: a grainy gradient, the scene in the middle, the name and a line at the foot */
  | { kind: "accent"; tone: "a" | "b"; scene: WallSceneName; name: string; text: string }
  /** a number card: one big figure and what it measures, a before/after below */
  | { kind: "metric"; kicker: string; name: string; figure: string; caption: string; before: number; after: number }
  /** a statement card: one big sentence and a small line at the foot */
  | { kind: "statement"; name: string; text: string; note: string };

/** Column of each card, in reading order: left, middle, right, then down. The middle column holds three. */
const COLUMN = ["side", "middle", "side", "side", "middle", "side", "middle"] as const;
/** Page scroll spent per pixel the wall moves: the section stays pinned this many times longer than it travels */
const SPEED = 3;
/** How far the side columns drift against the middle one over the whole scroll, each way */
const DRIFT = 120;

/**
 * A wall of cards in three staggered columns. On wide screens the section pins to the
 * screen while you scroll past it: the wall rises, and the side columns rise a little
 * faster than the middle one. Narrow screens and reduced motion get a plain grid.
 */
export function CardWall({ items }: { items: WallCard[] }) {
  const track = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const t = track.current!;
    const v = view.current!;
    const l = list.current!;
    const pinned = window.matchMedia("(min-width: 1025px) and (prefers-reduced-motion: no-preference)");
    let travel = 0;
    let frame = 0;

    const update = () => {
      frame = 0;
      if (!pinned.matches) return;
      const room = t.offsetHeight - v.clientHeight;
      const p = room > 0 ? Math.min(1, Math.max(0, -t.getBoundingClientRect().top / room)) : 0;
      l.style.setProperty("--y", `${-p * travel}px`);
      l.style.setProperty("--drift", `${(1 - 2 * p) * DRIFT}px`);
    };
    const measure = () => {
      if (!pinned.matches) {
        t.style.removeProperty("height");
        l.style.removeProperty("--y");
        l.style.removeProperty("--drift");
        return;
      }
      const cs = getComputedStyle(v);
      const visible = v.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      travel = Math.max(0, l.offsetHeight - visible);
      t.style.height = `${v.clientHeight + travel * SPEED}px`;
      update();
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(v);
    ro.observe(l);
    pinned.addEventListener("change", measure);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      pinned.removeEventListener("change", measure);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div ref={track} className={styles.track}>
      <div ref={view} className={styles.view}>
        <ul ref={list} className={styles.wall}>
          {items.map((k, i) => (
            <li key={k.name} className={styles.card} data-column={COLUMN[i % COLUMN.length]} data-kind={k.kind} data-tone={k.kind === "accent" ? k.tone : undefined}>
              <CardBody card={k} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function CardBody({ card: k }: { card: WallCard }) {
  switch (k.kind) {
    case "accent":
      return (
        <>
          <WallScene name={k.scene} />
          <div className={styles.foot}>
            <h3 className="heading-h3">{k.name}</h3>
            <p className={`body-s ${styles.text}`}>{k.text}</p>
          </div>
        </>
      );
    case "metric":
      return (
        <>
          <p className={`body-s ${styles.kicker}`}>{k.kicker}</p>
          <h3 className="heading-h4">{k.name}</h3>
          <p className={`display-l ${styles.figure}`}>{k.figure}</p>
          <p className={`body-s ${styles.text}`}>{k.caption}</p>
          <div className={styles.lift} aria-hidden>
            {[
              ["Before", k.before],
              ["After", k.after],
            ].map(([label, v]) => (
              <div key={label} className={styles.liftCol}>
                <span className={`mono-xs ${styles.liftValue}`}>{v}%</span>
                <span className={styles.liftBar} data-after={label === "After" || undefined} style={{ height: `${v}%` }} />
                <span className={`mono-xs ${styles.liftLabel}`}>{label}</span>
              </div>
            ))}
          </div>
        </>
      );
    case "statement":
      return (
        <>
          <p className={`mono-label ${styles.note}`}>{k.note}</p>
          <h3 className={`heading-h2 ${styles.statement}`}>{k.name}</h3>
          <p className={`body-m ${styles.text}`}>{k.text}</p>
        </>
      );
    default:
      return (
        <>
          <p className={`body-s ${styles.kicker}`}>{k.kicker}</p>
          <h3 className="heading-h3">{k.name}</h3>
          <p className={`heading-h2 ${styles.stat}`}>{k.stat}</p>
          <WallScene name={k.scene} />
        </>
      );
  }
}
