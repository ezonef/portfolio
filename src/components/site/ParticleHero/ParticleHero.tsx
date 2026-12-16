"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button/Button";
import { mountHero, setScene, subscribe, togglePause, type EngineState } from "@/components/site/Particles/engine";
import styles from "@/components/site/Particles/Particles.module.css";

const SCENES = ["Noise", "Balance", "Ask AI", "Card", "Crypto"];

/** Home hero: money glyphs that assemble into small fintech scenes. Dark in both themes, like the footer band. */
export function ParticleHero() {
  const host = useRef<HTMLElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<EngineState>({ scene: -1, paused: false, reduced: false });

  useEffect(() => subscribe(setState), []);
  useEffect(() => mountHero({ host: host.current!, slot: slot.current!, stage: stage.current!, copy: copy.current! }), []);

  const seeWork = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("work")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <section ref={host} className={styles.hero} aria-label="Intro">
      <div ref={slot} className={styles.slot} aria-hidden />
      <div ref={stage} className={styles.stage} />
      <div className={styles.controls} role="group" aria-label="Scene">
        {SCENES.map((label, i) => (
          <button key={label} type="button" className={styles.scene} aria-pressed={state.scene === i} onClick={() => setScene(i)}>
            {label}
          </button>
        ))}
        {!state.reduced && (
          <button type="button" className={`${styles.scene} ${styles.pause}`} aria-label={state.paused ? "Play animation" : "Pause animation"} onClick={togglePause}>
            <svg viewBox="0 0 14 14" aria-hidden>
              {state.paused ? <path d="M3 1l10 6-10 6z" /> : <path d="M2 1h3.5v12H2zM8.5 1H12v12H8.5z" />}
            </svg>
          </button>
        )}
      </div>
      <div ref={copy} className={styles.copy}>
        <h1 className={styles.title}>
          Same workflow.
          <br />
          Better conversion.
        </h1>
        <p className={styles.lead}>Product designer for fintech. I fix the steps where users drop off, without changing how your team works.</p>
        <div className={styles.actions}>
          <Button variant="primary" onClick={seeWork}>
            See work
          </Button>
          <Button variant="secondary" href="/cv.pdf">
            Download CV
          </Button>
          <Button variant="ghost" href="/process">
            View my process
          </Button>
        </div>
      </div>
    </section>
  );
}
