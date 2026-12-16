"use client";

import { memo, startTransition, useEffect, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { CaseNav } from "@/components/site/CaseNav/CaseNav";
import { CaseView } from "@/components/site/CaseView/CaseView";
import { flyBack, flyFrom, release } from "@/components/site/Particles/engine";
import { mendOthers, perforate } from "./perforate";
import styles from "./CaseOverlay.module.css";

export type CaseProps = ComponentProps<typeof CaseView>;
/** A case and where it sits in the list (for the case bar's "01 / 04 · Next →") */
export type CaseEntry = { view: CaseProps; number: string; total: string };

/** The case doesn't re-render while the overlay steps through its phases — a live prototype is heavy,
    and a re-render in the middle of the flight is a dropped frame */
const Case = memo(CaseView);

/** A case opened in place lives in the address as #/work/<slug> */
const HASH = /^#\/work\/([\w-]+)$/;
const hashFor = (slug: string) => `#/work/${slug}`;
const slugInHash = () => location.hash.match(HASH)?.[1] ?? null;

/** How long a closing case takes to fade (matches [data-leaving] in the CSS); then it's only hidden, still built */
const LEAVE_MS = 550;
/** The longest the glyphs wait on the case's pictures before they fly anyway */
const DECODE_WAIT = 600;
/** …and the shortest: the glyphs need about this long to fly from the card into the screen's shape */
const FORM_MS = 750;
/** Where a case's screen sits before the case is built (desktop layout: full width, the steps under it) */
const STAGE_GUESS = () => ({ left: 0, top: 0, width: innerWidth, height: Math.max(innerHeight, 600) - 132 });

let opener: ((slug: string, cover?: HTMLElement, img?: HTMLImageElement | null) => boolean) | null = null;

/** Opens a case over the current page — no route change; the cover's particles form its screen. False if it can't. */
export function openCaseInPlace(slug: string, cover?: HTMLElement, img?: HTMLImageElement | null) {
  return opener?.(slug, cover, img) ?? false;
}

/** The card a case was opened from, if it's on the page and on screen: its link, cover and image */
function cardFor(slug: string, outside: Element | null): { link: HTMLAnchorElement; cover: HTMLElement; rect: DOMRect; img: HTMLImageElement | null } | null {
  for (const a of document.querySelectorAll<HTMLAnchorElement>(`a[href="/projects/${slug}"]`)) {
    if (outside?.contains(a)) continue;
    const img = a.querySelector("img");
    const cover = img?.parentElement ?? a;
    const r = cover.getBoundingClientRect();
    if (r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) return { link: a, cover, rect: r, img };
  }
  return null;
}

/** A case is built ahead of time once the visitor shows interest in its card, so opening it costs nothing */
function warmSlug(target: EventTarget | null) {
  const a = target instanceof Element ? target.closest<HTMLAnchorElement>('a[href^="/projects/"]') : null;
  return a?.getAttribute("href")?.match(/^\/projects\/([^/?#]+)$/)?.[1] ?? null;
}

/**
 * The cases, opened in place: full-screen layers over the page the card was on (as in the hero prototype).
 * Each case is built ahead of time — when its card is hovered, focused or sits on screen while the page is idle —
 * and stays built after closing: opening and closing only show and hide a ready layer, so the particles never stall.
 * Opening pushes #/work/<slug>, so the browser's Back closes it and the link opens it again;
 * closing flies the prototype frame back into its card.
 */
export function CaseOverlay({ cases, footer }: { cases: Record<string, CaseEntry>; footer: ReactNode }) {
  // the cases built so far (mounted, hidden until opened)
  const [warm, setWarm] = useState<string[]>([]);
  const [slug, setSlug] = useState<string | null>(null);
  // closing: the case fades away over the page while its particles fly back to the card
  const [leaving, setLeaving] = useState(false);
  // opened from a card: "wait" — the case is open but unseen while the glyphs form its screen over the page;
  // "in" — the case fades in over everything as they melt into it
  const [phase, setPhase] = useState<"wait" | "in" | null>(null);
  const leaveTimer = useRef(0);
  const layers = useRef(new Map<string, HTMLDivElement>());
  const current = useRef<string | null>(null);
  // each open / close starts a new flight; callbacks from an older one are ignored
  const flight = useRef(0);
  // this page put the case's entry in the history, so Back can simply step back over it
  const pushed = useRef(false);

  const build = (s: string, now = false) => {
    if (!cases[s]) return;
    const add = () => setWarm((w) => (w.includes(s) ? w : [...w, s]));
    if (now) add();
    else startTransition(add); // ahead of time: React can yield to the page's own animation while it builds
  };

  const show = (s: string, fromCard = false) => {
    flight.current++;
    build(s, true);
    setPhase(fromCard && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "wait" : null);
    clearTimeout(leaveTimer.current);
    setLeaving(false);
    current.current = s;
    setSlug(s);
    layers.current.get(s)?.scrollTo(0, 0);
  };

  const close = () => {
    const s = current.current;
    if (!s) return;
    current.current = null;
    flight.current++;
    const el = layers.current.get(s);
    const frame = el?.querySelector("[data-case-stage]");
    const card = cardFor(s, el ?? null);
    // the glyphs melt into the card, which stays where it is
    // the glyphs fly back into the card, and its dots close up as they land
    mendOthers(card?.cover ?? null);
    if (frame && card) {
      flyBack(frame.getBoundingClientRect(), card.rect, card.img, () => {});
      perforate(card.cover, -1, 420, 700);
    }
    setPhase(null);
    setLeaving(true);
    // focus goes back to the card, so keyboard users carry on from it, but without the ring:
    // closing with Esc counts as keyboard use, and a ring round the card reads as a glitch
    card?.link.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    // the layer stays built, just hidden, once it has faded
    leaveTimer.current = window.setTimeout(() => {
      setLeaving(false);
      setSlug(null);
    }, LEAVE_MS);
  };

  useEffect(() => {
    opener = (s, cover, img) => {
      if (!cases[s]) return false;
      const card = cover ? { cover, img: img ?? null } : cardFor(s, null);
      if (card) {
        // the glyphs fly to where the case's screen is (measured if it's built; it's laid out even while hidden)
        const stage = layers.current.get(s)?.querySelector("[data-case-stage]")?.getBoundingClientRect();
        // the glyphs come out of the card, and it crumbles into dots of the page's colour behind them
        flyFrom(card.cover.getBoundingClientRect(), card.img, stage?.width ? stage : STAGE_GUESS());
        mendOthers(card.cover);
        perforate(card.cover, 1);
      }
      show(s, !!card);
      if (location.hash !== hashFor(s)) {
        history.pushState(null, "", hashFor(s));
        pushed.current = true;
      }
      return true;
    };
    // opened by link or reload: straight to the case
    const first = slugInHash();
    if (first && cases[first]) show(first);
    // the browser's Back / Forward move between the page and its case
    const onPop = () => {
      const s = slugInHash();
      if (s && cases[s]) {
        if (s !== current.current) show(s);
      } else {
        pushed.current = false;
        close();
      }
    };
    addEventListener("popstate", onPop);

    // build ahead: a card hovered, focused or touched…
    const onIntent = (e: Event) => {
      const s = warmSlug(e.target);
      if (s) build(s);
    };
    addEventListener("pointerover", onIntent, { passive: true });
    addEventListener("focusin", onIntent);
    addEventListener("touchstart", onIntent, { passive: true });
    // …or on screen for a moment while the page has nothing else to do
    const idle = (f: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 600));
    const seen = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          const s = warmSlug(en.target);
          seen.unobserve(en.target);
          if (s) idle(() => build(s));
        }
      },
      { threshold: 0.6 },
    );
    const watch = () => document.querySelectorAll('a[href^="/projects/"]').forEach((a) => !a.closest("[data-case-layer]") && seen.observe(a));
    watch();
    const later = setTimeout(watch, 1500); // cards that render after the first paint

    return () => {
      opener = null;
      removeEventListener("popstate", onPop);
      removeEventListener("pointerover", onIntent);
      removeEventListener("focusin", onIntent);
      removeEventListener("touchstart", onIntent);
      seen.disconnect();
      clearTimeout(later);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cases]);

  // Once the glyphs have formed the screen and the case's pictures are decoded, the case fades in under them.
  // A case built ahead of time is ready at once; one that wasn't is built while they fly.
  useEffect(() => {
    if (phase !== "wait" || !slug) return;
    const id = flight.current;
    const el = layers.current.get(slug)?.querySelector<HTMLElement>("[data-case-stage]");
    const imgs = Array.from(el?.querySelectorAll<HTMLImageElement>('[data-active="true"] img') ?? []);
    const ready = Promise.all(imgs.map((i) => i.decode().catch(() => undefined)));
    const timeout = new Promise((r) => setTimeout(r, DECODE_WAIT + FORM_MS));
    const formed = new Promise((r) => setTimeout(r, FORM_MS));
    void Promise.all([Promise.race([ready, timeout]), formed]).then(() =>
      requestAnimationFrame(() => {
        if (id !== flight.current) return;
        setPhase("in");
        release();
      }),
    );
  }, [phase, slug]);

  // the page under the case doesn't scroll while it's open
  useEffect(() => {
    if (!slug || leaving) return;
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = was;
    };
  }, [slug, leaving]);

  const back = () => {
    if (!current.current) return;
    if (pushed.current) {
      pushed.current = false;
      history.back(); // popstate closes it
    } else {
      close();
      history.replaceState(null, "", location.pathname + location.search);
    }
  };

  const backRef = useRef(back);
  backRef.current = back;

  // Esc closes the case, unless something inside used it first (the description card, fullscreen)
  useEffect(() => {
    if (!slug || leaving) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.fullscreenElement) return;
      backRef.current();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [slug, leaving]);

  // "Next: …" and other case links open that case in place, without a new history step
  const onLink = (e: MouseEvent<HTMLElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const s = warmSlug(e.target);
    if (!s || !cases[s]) return;
    e.preventDefault();
    show(s);
    history.replaceState(null, "", hashFor(s));
  };

  return (
    <>
      {warm.map((s) => {
        const on = s === slug;
        return (
          <div
            key={s}
            ref={(el) => {
              if (el) layers.current.set(s, el);
              else layers.current.delete(s);
            }}
            data-case-layer
            className={styles.layer}
            data-on={on || undefined}
            data-leaving={(on && leaving) || undefined}
            data-phase={(on && phase) || undefined}
            role="dialog"
            aria-modal={on}
            aria-hidden={!on}
            inert={!on || leaving}
            aria-label={cases[s].view.study.headline}
            onClickCapture={onLink}
          >
            <CaseNav number={cases[s].number} total={cases[s].total} nextHref={cases[s].view.next.href} onBack={back} />
            <main>
              <Case {...cases[s].view} />
            </main>
            {footer}
          </div>
        );
      })}
    </>
  );
}
