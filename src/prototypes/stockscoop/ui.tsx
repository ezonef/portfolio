"use client";

/**
 * StockScoop's own small design system: one of each control, used by every screen.
 * A change to how something looks goes here (or into the --ss-* tokens), never into a screen.
 */
import { ArrowBigUp, ArrowDown, ArrowUp, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Delete, Eye, EyeOff, GripVertical, ListFilter, Minus, Plus, Search, X } from "lucide-react";
import { Children, createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Candle } from "./data";
import { COIN_LOGO } from "./logos";
import s from "./stockscoop.module.css";

export { SlideConfirm } from "./SlideConfirm";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Where pushed pages, sheets, alerts and toasts go: over the whole app, not inside the page that scrolls */
export const LayerHost = createContext<HTMLElement | null>(null);
function useOver() {
  const host = useContext(LayerHost);
  return (node: ReactNode) => (host ? createPortal(node, host) : node);
}

/** Leaves a whole flow at once, from any step of it. The flow's pages and the sheets that go back show a cross on the right, near the thumb */
const FlowExit = createContext<{ exit: () => void; leaving: boolean } | null>(null);
/** Wraps a flow. Its `exit` first slides everything the flow has open down and off the screen, and only then ends it */
export function Flow({ onClose, children }: { onClose: () => void; children: (exit: () => void) => ReactNode }) {
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onClose);
  done.current = onClose;
  const exit = useCallback(() => setLeaving(true), []);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => done.current(), 340);
    return () => clearTimeout(t);
  }, [leaving]);
  const value = useMemo(() => ({ exit, leaving }), [exit, leaving]);
  return <FlowExit.Provider value={value}>{children(exit)}</FlowExit.Provider>;
}
function useTrail(trailing: ReactNode, on = true) {
  const flow = useContext(FlowExit);
  return flow && on ? <>{trailing}<GlassIcon label="Close" onClick={flow.exit}><X size={18} strokeWidth={2.4} /></GlassIcon></> : trailing;
}

/** Liquid Glass: only for controls and navigation that float over content */
export function Glass({ children, className, clear, ...rest }: { children: ReactNode; className?: string; clear?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx(s.glass, clear && s.glassClear, className)} {...rest}>
      {children}
    </div>
  );
}

/** A round glass button for a symbol: back, close, more, bell. 44pt, the iOS default hit target */
export function GlassIcon({ label, children, className, ...rest }: { label: string; children: ReactNode } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type">) {
  return (
    <button type="button" aria-label={label} className={cx(s.glass, s.glassIcon, className)} {...rest}>
      {children}
    </button>
  );
}

/** The filter in a bar: a badge says how many are on */
export const FilterIcon = ({ on, onClick }: { on: number; onClick: () => void }) => (
  <GlassIcon label={on ? `Filter, ${on} on` : "Filter"} onClick={onClick} data-on={on || undefined}>
    <ListFilter size={19} />
    {!!on && <span className={s.countBadge} aria-hidden>{on}</span>}
  </GlassIcon>
);

/** A pull-down menu, as iOS has it: a tap on the bar button opens the few things it can do, right under it */
export function MenuIcon({ label, items, children, ...rest }: { label: string; items: { label: string; icon: ReactNode; tour?: string; onClick: () => void }[]; children: ReactNode } & Record<`data-${string}`, string>) {
  const host = useContext(LayerHost);
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const open = (e: { currentTarget: HTMLElement }) => {
    if (!host) return;
    const box = host.getBoundingClientRect();
    const btn = e.currentTarget.getBoundingClientRect();
    const k = box.width / host.offsetWidth;
    setAt({ top: (btn.bottom - box.top) / k + 8, right: Math.max(16, (box.right - btn.right) / k) });
  };
  return (
    <>
      <GlassIcon label={label} aria-haspopup="menu" aria-expanded={!!at} onClick={open} {...rest}>{children}</GlassIcon>
      {at && <MenuList at={at} label={label} items={items} onClose={() => setAt(null)} />}
    </>
  );
}
function MenuList({ at, label, items, onClose }: { at: { top: number; right: number }; label: string; items: { label: string; icon: ReactNode; tour?: string; onClick: () => void }[]; onClose: () => void }) {
  const over = useOver();
  const ref = useLayer(onClose);
  const move = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const all = [...ref.current!.querySelectorAll("button")];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    all[e.key === "ArrowDown" ? (i + 1) % all.length : (i <= 0 ? all.length : i) - 1].focus({ preventScroll: true });
  };
  return over(
    <div className={s.menuLayer} onClick={onClose}>
      <div ref={ref} tabIndex={-1} role="menu" aria-label={label} className={cx(s.glass, s.menu)} style={at} onKeyDown={move}>
        {items.map((x) => <button key={x.label} type="button" role="menuitem" data-tour={x.tour} onClick={() => x.onClick()}>{x.icon}{x.label}</button>)}
      </div>
    </div>,
  );
}

/** Rows that can be put in another order: drag the handle, or focus it and press the arrows. The minus takes a row off, as in an iOS list being edited */
export function SortRows<T extends { id: string; name: string; sub?: string }>({ items, onOrder, onOpen, onRemove }: { items: T[]; onOrder: (ids: string[]) => void; onOpen: (x: T) => void; onRemove: (x: T) => void }) {
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number; h: number } | null>(null);
  const start = useRef({ y: 0, k: 1 });
  const place = (from: number, to: number) => {
    if (from === to || to < 0 || to >= items.length) return;
    const ids = items.map((x) => x.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    onOrder(ids);
  };
  const shift = (i: number) => {
    if (!drag) return undefined;
    if (i === drag.from) return `translateY(${drag.dy}px)`;
    const by = i > drag.from && i <= drag.to ? -1 : i < drag.from && i >= drag.to ? 1 : 0;
    return `translateY(${by * drag.h}px)`;
  };
  return (
    <div className={s.sortRows} data-drag={drag ? "" : undefined}>
      {items.map((x, i) => (
        <div key={x.id} className={s.sortRow} data-held={drag?.from === i || undefined} style={{ transform: shift(i) }}>
          <button type="button" className={s.sortOff} aria-label={`Remove ${x.name}`} onClick={() => onRemove(x)}><Minus size={14} strokeWidth={3} /></button>
          <button type="button" className={s.sortName} aria-label={`Edit ${x.name}`} onClick={() => onOpen(x)}>
            <span className={s.rowText}><span className={s.rowTitle}>{x.name}</span>{x.sub && <span className={s.rowSub}>{x.sub}</span>}</span>
            <ChevronRight className={s.rowChevron} size={16} strokeWidth={2.4} aria-hidden />
          </button>
          <button
            type="button" className={s.sortGrip} aria-label={`Move ${x.name}, ${i + 1} of ${items.length}. Use the arrow keys`}
            onKeyDown={(e) => (e.key === "ArrowUp" || e.key === "ArrowDown") && (e.preventDefault(), place(i, i + (e.key === "ArrowUp" ? -1 : 1)))}
            onPointerDown={(e) => {
              const row = e.currentTarget.parentElement!;
              e.currentTarget.setPointerCapture(e.pointerId);
              start.current = { y: e.clientY, k: row.getBoundingClientRect().height / row.offsetHeight || 1 };
              setDrag({ from: i, to: i, dy: 0, h: row.offsetHeight });
            }}
            onPointerMove={(e) => {
              if (!drag) return;
              const dy = Math.max(-i * drag.h, Math.min((items.length - 1 - i) * drag.h, (e.clientY - start.current.y) / start.current.k));
              setDrag({ ...drag, dy, to: Math.round(i + dy / drag.h) });
            }}
            onPointerUp={() => (drag && place(drag.from, drag.to), setDrag(null))}
            onPointerCancel={() => setDrag(null)}
          ><GripVertical size={20} /></button>
        </div>
      ))}
    </div>
  );
}

/** Bar buttons that belong together share one glass capsule, as toolbar items do in iOS */
export function GlassGroup({ children }: { children: ReactNode }) {
  return <div className={cx(s.glass, s.glassGroup)}>{children}</div>;
}

type PillProps = { /** `glass` floats over a picture; `tonal` is the flat second button of a page */ kind?: "prominent" | "glass" | "tonal" | "plain" | "destructive"; size?: "l" | "m" | "s"; block?: boolean; icon?: ReactNode } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type">;
/** The capsule button. Prominent is the one primary action on a screen */
export function Pill({ kind = "prominent", size = "l", block, icon, children, className, ...rest }: PillProps) {
  return (
    <button type="button" className={cx(s.pill, s[`pill_${kind}`], s[`pill_${size}`], block && s.pillBlock, kind === "glass" && s.glass, className)} {...rest}>
      {icon}
      {children && <span>{children}</span>}
    </button>
  );
}

/** Navigation bar: a back button and trailing actions on glass. The large title scrolls with the content; once it is under
 *  the bar, the same title shows small in the middle. The bar has no background of its own until content passes under it */
export function NavBar({ title, large = true, onBack, backLabel = "Back", trailing, sub, lead }: { /** Sits before the large title and scrolls away with it */ lead?: ReactNode; title?: ReactNode; large?: boolean; onBack?: () => void; backLabel?: string; trailing?: ReactNode; sub?: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [small, setSmall] = useState(!large);
  useEffect(() => {
    const page = bar.current?.parentElement;
    if (!page) return;
    const on = () => {
      setScrolled(page.scrollTop > 2);
      setSmall(!large || page.scrollTop > (head.current?.offsetHeight ?? 0) - 16);
    };
    on();
    page.addEventListener("scroll", on, { passive: true });
    return () => page.removeEventListener("scroll", on);
  }, [large]);
  return (
    <>
      <div ref={bar} className={s.navBar} data-scrolled={scrolled || undefined}>
        <div className={s.navLead}>
          {onBack && (
            <GlassIcon label={backLabel} onClick={onBack}>
              <ChevronLeft size={22} strokeWidth={2.2} />
            </GlassIcon>
          )}
        </div>
        {title && <div className={s.navTitle} data-on={small || undefined} aria-hidden={large || undefined}>{title}</div>}
        <div className={s.navTrail}>{trailing}</div>
      </div>
      {large && title && (
        <header ref={head} className={cx(s.largeTitle, !!lead && s.largeTitleLead)}>
          {lead}
          <span>
            <h1>{title}</h1>
            {sub && <p>{sub}</p>}
          </span>
        </header>
      )}
    </>
  );
}

/** Chips that narrow what is under them. They scroll with the page until they reach the bar, then stay there.
 *  Picking a tab while they are pinned starts the new list from its top. `bar={false}` is for a page with no navigation bar */
export function PinnedChips({ children, bar = true }: { children: ReactNode; bar?: boolean }) {
  const mark = useRef<HTMLSpanElement>(null);
  const [stuck, setStuck] = useState(false);
  const top = bar ? 114 : 56;
  useEffect(() => {
    const page = mark.current?.parentElement;
    if (!page) return;
    const on = () => setStuck(page.scrollTop > mark.current!.offsetTop - top + 1);
    on();
    page.addEventListener("scroll", on, { passive: true });
    return () => page.removeEventListener("scroll", on);
  }, [top]);
  const toStart = (e: React.MouseEvent<HTMLDivElement>) => {
    const m = mark.current;
    const tab = (e.target as HTMLElement).closest<HTMLElement>("[role=tab]");
    if (!tab) return;
    // a chip cut off by the edge slides into view once it's picked
    const row = e.currentTarget.firstElementChild as HTMLElement;
    row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
    if (stuck && m?.parentElement) m.parentElement.scrollTop = m.offsetTop - top + 2;
  };
  return (
    <>
      <span ref={mark} className={s.pinMark} aria-hidden />
      <div className={s.pinned} style={{ top }} data-stuck={stuck || undefined} onClick={toStart}>
        <div className={s.chipRow}>{children}</div>
      </div>
    </>
  );
}

/** A person as a circle with initials. Each account keeps its own colour */
export function Avatar({ name, size = 44, tone = 0 }: { name: string; size?: number; tone?: number }) {
  const initials = name.trim().split(/\s+/).map((x) => x[0]).join("").slice(0, 2).toUpperCase();
  return <span className={s.avatar} data-tone={tone % 4} style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }} aria-hidden>{initials}</span>;
}

/** A page one level deeper: slides in over the current one, with a Back button. For going into something;
 *  a sheet is for a short task of its own, like adding or filtering */
export function PushPage({ title, onBack, trailing, children }: { title: string; onBack: () => void; trailing?: ReactNode; children: ReactNode }) {
  const ref = useLayer(onBack);
  return useOver()(
    <div ref={ref} tabIndex={-1} className={s.push}>
      <Page>
        <NavBar large={false} title={title} onBack={onBack} trailing={trailing} />
        {children}
      </Page>
    </div>,
  );
}

/** A step of a task that takes the whole screen, like sending money: no tab bar, the content scrolls, and the button stays at the bottom.
 *  Each next step is another page over this one, so going back finds everything as it was left.
 *  `end` is the last page, once it's done: there is nothing to go back to, so no Back button. Escape still leaves through `onBack` */
export function TaskPage({ title, onBack, end, trailing, foot, children }: { title?: ReactNode; onBack: () => void; end?: boolean; trailing?: ReactNode; foot?: ReactNode; children: ReactNode }) {
  const ref = useLayer(onBack);
  const trail = useTrail(trailing);
  const leaving = useContext(FlowExit)?.leaving;
  return useOver()(
    <div ref={ref} tabIndex={-1} className={cx(s.push, s.task)} data-leaving={leaving || undefined} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : "Step"}>
      <Page bottom={20}>
        <NavBar large={false} title={title} onBack={end ? undefined : onBack} trailing={trail} />
        {children}
      </Page>
      {foot && <div className={s.taskFoot}>{foot}</div>}
    </div>,
  );
}

/** A search that is always on the page, over the list it narrows */
export const SearchField = ({ value, onChange, label, placeholder = "Search" }: { value: string; onChange: (v: string) => void; label: string; placeholder?: string }) => (
  <label className={s.searchField}>
    <Search size={17} aria-hidden />
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} />
    {value && <button type="button" aria-label="Clear search" onClick={() => onChange("")}><X size={16} aria-hidden /></button>}
  </label>
);

/** The phone's own share menu; where there is none, the text is copied */
export const shareText = (text: string, onCopied: () => void) => {
  if (navigator.share) return void navigator.share({ text }).catch(() => {});
  navigator.clipboard?.writeText(text).catch(() => {});
  onCopied();
};

/** Something to know before going on */
export const Note = ({ children }: { children: ReactNode }) => <div className={s.note}><CircleAlert size={18} aria-hidden /><p>{children}</p></div>;

/** A detail to carry into another app: tap the row and it is copied */
export function CopyRow({ icon, label, value, onCopied }: { icon: ReactNode; label: string; value: string; onCopied: (text: string, done: boolean, tap: Tap) => void }) {
  const copy = (e: Tap) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    onCopied("Copied", true, e);
  };
  return (
    <button type="button" className={s.copyRow} onClick={copy} aria-label={`Copy ${label}: ${value}`}>
      {icon}
      <span><em>{label}</em><b>{value}</b></span>
    </button>
  );
}

/** One block of the chain, seen from above a corner: its three faces fill one by one */
const Block = () => (
  <>
    <path className={s.blockLine} d="M0-22 19-11V11L0 22-19 11V-11ZM-19-11 0 0 19-11M0 0V22" />
    <g className={s.blockLeft}><path data-face="" d="M-19-11 0 0V22L-19 11Z" /></g>
    <g className={s.blockRight}><path data-face="" d="M19-11 0 0V22L19 11Z" /></g>
    <g className={s.blockTop}><path data-face="" d="M0-22 19-11 0 0-19-11Z" /></g>
  </>
);
const STEP = 3200;
const span = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const smooth = (x: number) => x * x * (3 - 2 * x);
/** Money on its way, as a chain does it: three payments fly into the open block, it closes, joins the chain, and the next one opens.
 *  One clock moves every part, and the last frame is the first one moved by a block, so the loop has no seam and nothing falls out of step */
function OnTheWay() {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = svg.current!;
    const blocks = [...el.querySelectorAll<SVGGElement>("[data-block]")];
    const pays = [...el.querySelectorAll<SVGRectElement>("rect")];
    const draw = (p: number) => {
      const shift = -60 * smooth(span(p, 0.58, 0.88));
      blocks.forEach((g, k) => {
        const i = k - 2;
        const x = i * 60 + shift;
        const shut = i === 0 ? 1 + 0.08 * Math.sin(Math.PI * span(p, 0.45, 0.58)) : 1;
        g.setAttribute("transform", `translate(${x} 0) scale(${shut})`);
        // a block fades as it leaves on the left, and the next one comes up on the right
        g.setAttribute("opacity", String(span(x, -112, -66) * (i === 1 ? smooth(span(p, 0.62, 0.86)) : 1)));
        g.querySelectorAll<SVGPathElement>("[data-face]").forEach((f, n) => {
          f.setAttribute("opacity", String(i < 0 ? 1 : i > 0 ? 0 : smooth(span(p, 0.18 + n * 0.13, 0.24 + n * 0.13))));
          f.style.fill = i === 0 ? `color-mix(in srgb, currentColor ${Math.round(span(p, 0.62, 0.88) * 100)}%, var(--ss-warn))` : "currentColor";
        });
      });
      pays.forEach((r, n) => {
        const k = span(p, n * 0.13, 0.21 + n * 0.13);
        r.setAttribute("transform", `translate(${92 - 88 * k * k} 0) scale(${1 - 0.6 * span(k, 0.9, 1)})`);
        r.setAttribute("opacity", String(k >= 1 ? 0 : span(k, 0, 0.35)));
      });
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return draw(0.56);
    let id = 0;
    const tick = (now: number) => {
      draw((now % STEP) / STEP);
      id = requestAnimationFrame(tick);
    };
    tick(performance.now());
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <svg ref={svg} className={s.chain} viewBox="-100 -48 200 96" fill="none">
      {[-2, -1, 0, 1].map((i) => <g key={i} data-block="" opacity={0}><path className={s.blockLink} d="M-41 0H-19" /><Block /></g>)}
      {[0, 1, 2].map((i) => <rect key={i} className={s.chainPay} x={-4.5} y={-4.5} width={9} height={9} rx={2.5} opacity={0} />)}
    </svg>
  );
}

/** Scrolls the page inside the phone just enough to show the end of what opened */
function reveal(el: HTMLElement) {
  const page = el.closest<HTMLElement>(`.${s.page}`);
  if (!page) return;
  const box = page.getBoundingClientRect();
  const under = (el.getBoundingClientRect().bottom - box.bottom) / (box.width / page.offsetWidth);
  if (under > 0) page.scrollBy({ top: under + 12, behavior: "smooth" });
}

/** A line of text that opens more of the page under itself */
export function Disclosure({ label, open: shut, children }: { label: string; /** What it says while open */ open: string; children: ReactNode }) {
  const [on, setOn] = useState(false);
  const id = useId();
  return (
    <div className={s.disclosure}>
      <button type="button" className={s.seeDetails} aria-expanded={on} aria-controls={id} onClick={() => setOn(!on)}>{on ? shut : label}<ChevronDown size={16} strokeWidth={2.4} aria-hidden /></button>
      <div id={id} inert={!on} onTransitionEnd={(e) => e.propertyName === "grid-template-rows" && on && reveal(e.currentTarget)}><div>{children}</div></div>
    </div>
  );
}

/** How a payment ended, or that it is still on its way */
export function Outcome({ state, title, amount, children }: { state: "wait" | "done"; title: string; amount?: string; children?: ReactNode }) {
  return (
    <div className={s.statusHero} data-done={state === "done" || undefined} role="status">
      <span aria-hidden>{state === "done" ? <Check size={46} strokeWidth={2.4} /> : <OnTheWay />}</span>
      <h3>{title}</h3>
      {amount && <b>{amount}</b>}
      {children && <p>{children}</p>}
    </div>
  );
}

/** Label on the left, value on the right: what a payment is made of */
export const Facts = ({ rows }: { rows: ([ReactNode, ReactNode] | false | undefined)[] }) => (
  <dl className={s.sendSum}>{rows.map((r, i) => r && <div key={i}><dt>{r[0]}</dt><dd>{r[1]}</dd></div>)}</dl>
);

/** Pages side by side that snap to the middle, with dots under them. Swipe, drag with a mouse, or use the arrow keys.
 *  `labels` names the pages that get a dot; with none there are no dots */
export function Rail({ index, onIndex, onAt, label, labels, className, children }: { index: number; onIndex: (i: number) => void; /** Follows the swipe: 1.5 is halfway from the second page to the third */ onAt?: (at: number) => void; label: string; labels: string[]; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const goal = useRef<number | null>(null);
  const drag = useRef<{ x: number; left: number; from: number; moved: boolean } | null>(null);
  const count = Children.count(children);
  const leftOf = (i: number) => {
    const el = ref.current!;
    const c = el.children[i] as HTMLElement | undefined;
    return c ? c.offsetLeft - (el.clientWidth - c.offsetWidth) / 2 : 0;
  };
  const nearest = () => {
    const el = ref.current!;
    const d = Array.from(el.children, (_, i) => Math.abs(leftOf(i) - el.scrollLeft));
    return d.indexOf(Math.min(...d));
  };
  const report = () => {
    if (!onAt || !ref.current) return;
    const pitch = leftOf(1) - leftOf(0);
    onAt(pitch > 0 ? Math.min(count - 1, Math.max(0, (ref.current.scrollLeft - leftOf(0)) / pitch)) : 0);
  };
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const slide = (to: number) => {
    goal.current = to;
    ref.current?.scrollTo({ left: leftOf(to), behavior: "smooth" });
    // a slide that is cut short must not leave the rail waiting for it
    clearTimeout(timer.current);
    timer.current = setTimeout(() => (goal.current = null), 900);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const go = (i: number) => {
    const to = Math.min(count - 1, Math.max(0, i));
    slide(to);
    onIndex(to);
  };
  // the card asked for on open is there at once
  useLayoutEffect(() => {
    ref.current?.scrollTo({ left: leftOf(index), behavior: "instant" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(report); // pages come, go and change colour
  // the parent asked for another card
  useEffect(() => {
    if (goal.current !== index && nearest() !== index) slide(index);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, count]);
  const release = () => {
    const d = drag.current;
    const el = ref.current;
    if (!d?.moved || !el) return void (drag.current = null);
    const by = el.scrollLeft - d.left;
    go(Math.abs(by) > 40 ? d.from + Math.sign(by) : d.from);
    setTimeout(() => {
      if (drag.current !== d) return;
      drag.current = null;
      el.style.scrollSnapType = "";
    }, 420);
  };
  return (
    <>
      <div
        ref={ref}
        className={cx(s.rail, className)}
        role="group"
        aria-roledescription="carousel"
        aria-label={label}
        onKeyDown={(e) => ((e.target as HTMLElement).closest("input") ? undefined : e.key === "ArrowRight" ? (e.preventDefault(), go(index + 1)) : e.key === "ArrowLeft" ? (e.preventDefault(), go(index - 1)) : undefined)}
        onWheel={() => (goal.current = null)}
        onTouchStart={() => (goal.current = null)}
        onScroll={() => {
          report();
          if (drag.current?.moved && goal.current === null) return;
          const i = nearest();
          if (goal.current !== null) {
            if (i === goal.current) goal.current = null;
            return;
          }
          if (i !== index) onIndex(i);
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button || (e.target as HTMLElement).closest("input")) return;
          drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, from: nearest(), moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.buttons) return;
          const el = e.currentTarget;
          const dx = (e.clientX - d.x) / (el.getBoundingClientRect().width / el.offsetWidth || 1);
          if (!d.moved && Math.abs(dx) < 6) return;
          if (!d.moved) {
            d.moved = true;
            goal.current = null;
            el.setPointerCapture(e.pointerId);
            el.style.scrollSnapType = "none";
          }
          el.scrollLeft = d.left - dx;
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onClickCapture={(e) => drag.current?.moved && (e.preventDefault(), e.stopPropagation())}
        onDragStart={(e) => e.preventDefault()}
      >
        {children}
      </div>
      {!!labels.length && (
        <div className={s.dots} role="tablist" aria-label={label}>
          {labels.map((name, i) => <button key={i} type="button" role="tab" aria-selected={i === index} aria-label={name} onClick={() => go(i)} />)}
        </div>
      )}
    </>
  );
}

/** A scrolling page under the bars. The top edge blurs content as it passes under the status bar */
export function Page({ children, className, bottom = 120 }: { children: ReactNode; className?: string; bottom?: number }) {
  return (
    <div className={cx(s.page, className)} style={{ paddingBottom: bottom }}>
      {children}
    </div>
  );
}

/** Inset grouped section, the iOS list container */
/** Groups the user has folded, by their `fold` name: a page or a sheet opens again the way it was left */
const folded = new Set<string>();
export function Group({ header, footer, children, action, fold }: { header?: string; footer?: ReactNode; children: ReactNode; action?: ReactNode; /** The header folds the group away. The name is what the choice is remembered by */ fold?: string }) {
  const [shut, setShut] = useState(!!fold && folded.has(fold));
  const id = useId();
  if (fold)
    return (
      <section className={s.group}>
        <div className={s.groupHead}>
          <h2><button type="button" className={s.foldBtn} aria-expanded={!shut} aria-controls={id} onClick={() => (folded[shut ? "delete" : "add"](fold), setShut(!shut))}>{header}<ChevronDown size={18} strokeWidth={2.4} aria-hidden /></button></h2>
          {action}
        </div>
        <div id={id} className={s.fold} data-shut={shut || undefined} inert={shut}>
          <div><div className={s.groupBody}>{children}</div>{footer && <p className={s.groupFoot}>{footer}</p>}</div>
        </div>
      </section>
    );
  return (
    <section className={s.group}>
      {(header || action) && (
        <div className={s.groupHead}>
          {header && <h2>{header}</h2>}
          {action}
        </div>
      )}
      <div className={s.groupBody}>{children}</div>
      {footer && <p className={s.groupFoot}>{footer}</p>}
    </section>
  );
}

/** One list row. A chevron means it goes deeper, a check means it is chosen */
/** `checked` marks the one chosen row; with `multi` every row has a circle, so it reads as pick any number */
export function Row({ lead, title, sub, trail, chevron, checked, multi, onClick, destructive }: { multi?: boolean; lead?: ReactNode; title: ReactNode; sub?: ReactNode; trail?: ReactNode; chevron?: boolean; checked?: boolean; onClick?: () => void; destructive?: boolean }) {
  const inner = (
    <>
      {lead && <span className={s.rowLead}>{lead}</span>}
      <span className={s.rowText}>
        <span className={cx(s.rowTitle, destructive && s.rowDestructive)}>{title}</span>
        {sub && <span className={s.rowSub}>{sub}</span>}
      </span>
      {trail && <span className={s.rowTrail}>{trail}</span>}
      {checked !== undefined && (multi ? <span className={s.rowPick} data-on={checked || undefined} aria-hidden>{checked && <Check size={14} strokeWidth={3} />}</span> : <span className={s.rowCheck} data-on={checked || undefined} aria-hidden>✓</span>)}
      {chevron && <ChevronRight className={s.rowChevron} size={16} strokeWidth={2.4} aria-hidden />}
    </>
  );
  return onClick ? (
    <button type="button" className={cx(s.row, s.rowButton)} onClick={onClick} aria-pressed={checked}>
      {inner}
    </button>
  ) : (
    <div className={s.row}>{inner}</div>
  );
}

/** What slides under a choice is a drop of glass: on its way it swells, turns clear and lengthens, then settles. Call it as the choice is made */
export function melt(el: Element | null, { pseudo, x = 1.1, y = 1.1, ms = 460 }: { pseudo?: string; x?: number; y?: number; ms?: number } = {}) {
  if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const glass = { background: "var(--ss-lens)", boxShadow: "var(--ss-lens-rim)" };
  el.animate([{ scale: "1 1" }, { scale: `${x} ${y}`, ...glass, offset: 0.3 }, { scale: `${1 + (x - 1) * 0.7} ${1 + (y - 1) * 0.7}`, ...glass, offset: 0.5 }, { scale: "0.98 0.97", offset: 0.8 }, { scale: "1 1" }], { duration: ms, easing: "ease-in-out", pseudoElement: pseudo });
}

/** iOS switch: the knob swells into clear glass as it crosses, then settles white */
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={s.toggle} onClick={(e) => (melt(e.currentTarget, { pseudo: "::after", x: 1.36, y: 1.44 }), onChange(!on))} />;
}

/** Segmented control on a capsule track */
export function Segmented<T extends string>({ options, value, onChange, label, small, large }: { options: readonly T[] | { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label: string; small?: boolean; /** As tall as a button, where it is the main thing on the page */ large?: boolean }) {
  const opts = (options as (T | { value: T; label: ReactNode })[]).map((o) => (typeof o === "string" ? { value: o as T, label: o as ReactNode } : o));
  const i = Math.max(0, opts.findIndex((o) => o.value === value));
  const thumb = useRef<HTMLSpanElement>(null);
  return (
    <div className={cx(s.seg, small && s.segSmall, large && s.segLarge)} role="tablist" aria-label={label} style={{ ["--n" as string]: opts.length, ["--i" as string]: i }}>
      <span ref={thumb} className={s.segThumb} aria-hidden />
      {opts.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} onClick={() => (o.value !== value && melt(thumb.current, { x: 1.08, y: 1.2 }), onChange(o.value))}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A hashtag or a filter. Selected chips are filled */
export function Chip({ children, selected, onClick, onRemove, role, art }: { children: ReactNode; /** A logo before the name. It makes the chip taller, as in a filter */ art?: ReactNode; selected?: boolean; onClick?: () => void; onRemove?: () => void; role?: "tab" | "radio" }) {
  const state = role === "tab" ? { role, "aria-selected": !!selected } : role === "radio" ? { role, "aria-checked": !!selected } : { "aria-pressed": selected };
  return (
    <span className={cx(s.chip, selected && s.chipOn, !!art && s.chipArt)}>
      {onClick ? (
        <button type="button" onClick={onClick} {...state}>
          {art}
          {children}
        </button>
      ) : (
        <span>{children}</span>
      )}
      {onRemove && (
        <button type="button" className={s.chipX} aria-label="Remove" onClick={onRemove}>
          <X size={12} strokeWidth={2.6} />
        </button>
      )}
    </span>
  );
}

/** An asset's logo: a mark on its colour */
export function Mark({ mark, color, size = 40 }: { mark: string; color: string; size?: number }) {
  const Logo = COIN_LOGO[mark];
  if (Logo) return <span className={s.mark} style={{ background: color, width: size, height: size }} aria-hidden><Logo /></span>;
  return (
    <span className={s.mark} style={{ background: color, width: size, height: size, fontSize: size * (mark.length > 2 ? 0.3 : mark.length > 1 ? 0.36 : 0.46) }} aria-hidden>
      {mark}
    </span>
  );
}

/** A change today. The arrow says the direction, so colour is never the only cue */
/** A number whose digits turn over when it changes, one after another, like cards on a departures board. Only what changed moves */
export function Flip({ children: text }: { children: string }) {
  return (
    <span className={s.flip}>
      <span className={s.sr}>{text}</span>
      <span aria-hidden>{[...text].map((c, i) => <FlipChar key={text.length - i} c={c} at={i} />)}</span>
    </span>
  );
}
function FlipChar({ c, at }: { c: string; at: number }) {
  const [{ now, was, n }, set] = useState({ now: c, was: "", n: 0 });
  if (c !== now) set({ now: c, was: now, n: n + 1 });
  const wait = { animationDelay: `${at * 45}ms` };
  return (
    <span className={s.flipChar}>
      <i key={n} data-in={n ? "" : undefined} style={wait}>{now}</i>
      {!!n && <i key={`was${n}`} data-out style={wait}>{was}</i>}
    </span>
  );
}

export function Change({ value, filled, text }: { value: number; filled?: boolean; text?: string }) {
  const up = value >= 0;
  return (
    <span className={cx(s.change, up ? s.up : s.down, filled && s.changeFilled)}>
      {up ? <ArrowUp size={11} strokeWidth={3} aria-hidden /> : <ArrowDown size={11} strokeWidth={3} aria-hidden />}
      <Flip>{text ?? `${Number(Math.abs(value).toFixed(2))}%`}</Flip>
      <span className={s.sr}>{up ? " up" : " down"}</span>
    </span>
  );
}

const path = (pts: number[], w: number, h: number, pad = 2) => {
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const k = (h - pad * 2) / (max - min || 1);
  return pts.map((v, i) => [(i / (pts.length - 1)) * w, h - pad - (v - min) * k] as const);
};

export function Sparkline({ data, up, w = 64, h = 28 }: { data: number[]; up: boolean; w?: number; h?: number }) {
  const p = path(data, w, h);
  return (
    <svg className={cx(s.spark, up ? s.up : s.down)} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <polyline points={p.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** Line chart with a fill under it. Drag across it to read a point; it reports the value to the header */
export function LineChart({ data, up, h = 180, onScrub, labels, highlight }: { data: number[]; up: boolean; h?: number; onScrub?: (i: number | null) => void; labels?: string[]; highlight?: [number, number] }) {
  const w = 362;
  const id = up ? "ss-fill-up" : "ss-fill-down";
  const ref = useRef<SVGSVGElement>(null);
  const [at, setAt] = useState<number | null>(null);
  const p = useMemo(() => path(data, w, h, 8), [data, h]);
  const line = p.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const scrub = (clientX: number | null) => {
    if (clientX === null || !ref.current) return (setAt(null), onScrub?.(null));
    const r = ref.current.getBoundingClientRect();
    const i = Math.round(Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * (data.length - 1));
    setAt(i);
    onScrub?.(i);
  };
  return (
    <div className={s.chartWrap}>
      <svg
        ref={ref}
        className={cx(s.chart, up ? s.up : s.down)}
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        style={{ height: h }}
        onPointerMove={(e) => scrub(e.clientX)}
        onPointerLeave={() => scrub(null)}
        role="img"
        aria-label="Price chart. Move across it to read a point."
      >
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" style={{ stopColor: up ? "var(--ss-up)" : "var(--ss-down)" }} stopOpacity={0.22} />
            <stop offset="1" style={{ stopColor: up ? "var(--ss-up)" : "var(--ss-down)" }} stopOpacity={0} />
          </linearGradient>
        </defs>
        {highlight && (
          <rect className={s.chartBand} x={(highlight[0] / (data.length - 1)) * w} width={((highlight[1] - highlight[0]) / (data.length - 1)) * w} y={0} height={h} />
        )}
        <path d={`${line}L${w},${h}L0,${h}Z`} fill={`url(#${id})`} />
        <path d={line} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {at !== null && (
          <>
            <line x1={p[at][0]} x2={p[at][0]} y1={0} y2={h} className={s.chartCursor} vectorEffect="non-scaling-stroke" />
            <circle cx={p[at][0]} cy={p[at][1]} r={4.5} fill="currentColor" className={s.chartDot} />
          </>
        )}
      </svg>
      {labels && (
        <div className={s.chartLabels} aria-hidden>
          {labels.map((l) => <span key={l}>{l}</span>)}
        </div>
      )}
    </div>
  );
}

export function CandleChart({ data, h = 180 }: { data: Candle[]; h?: number }) {
  const w = 362;
  const min = Math.min(...data.map((c) => c.l));
  const max = Math.max(...data.map((c) => c.h));
  const y = (v: number) => 8 + (h - 16) * (1 - (v - min) / (max - min || 1));
  const step = w / data.length;
  return (
    <div className={s.chartWrap}>
      <svg className={s.chart} viewBox={`0 0 ${w} ${h}`} style={{ height: h }} role="img" aria-label="Candlestick chart">
        {data.map((c, i) => {
          const x = i * step + step / 2;
          const up = c.c >= c.o;
          return (
            <g key={i} className={up ? s.up : s.down}>
              <line x1={x} x2={x} y1={y(c.h)} y2={y(c.l)} stroke="currentColor" strokeWidth={1} />
              <rect x={x - step * 0.32} width={step * 0.64} y={y(Math.max(c.o, c.c))} height={Math.max(1.5, Math.abs(y(c.o) - y(c.c)))} rx={1.5} fill={up ? "currentColor" : "currentColor"} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Open sheets and alerts, topmost last: Escape closes only the top one */
const layers: (() => void)[] = [];
function useLayer(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const me = () => close.current();
    layers.push(me);
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && layers[layers.length - 1] === me) {
        e.stopPropagation();
        me();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      layers.splice(layers.indexOf(me), 1);
      prev?.focus?.({ preventScroll: true });
    };
  }, []);
  return ref;
}

/** How far the app behind steps back: all the way for a tall sheet, not at all for a floating one. The highest sheet decides */
const depths = new WeakMap<HTMLElement, Map<string, number>>();
function useRecede(id: string, depth: number, held: boolean) {
  const host = useContext(LayerHost);
  useLayoutEffect(() => {
    if (!host) return;
    const all = depths.get(host) ?? new Map<string, number>();
    depths.set(host, all);
    all.set(id, depth);
    const apply = () => {
      const max = Math.max(0, ...all.values());
      host.style.setProperty("--recede", String(max));
      host.toggleAttribute("data-recede", max > 0.5);
      host.toggleAttribute("data-held", held);
    };
    apply();
    return () => {
      all.delete(id);
      apply();
    };
  }, [host, id, depth, held]);
}

/** A bottom sheet, as iOS sizes it. It has its own raised fill, one step lighter than the app in the dark. Medium floats: inset from
 *  the edges, round on every corner. Large meets the sides and the bottom, and the app behind steps back.
 *  Drag it by the top, or by its content once that is scrolled to the start: down dismisses, up makes a medium one tall.
 *  By default a sheet is as tall as what is in it (a custom detent), up to large, and follows it from step to step.
 *  Only a sheet with two sizes has a grabber. A modal: focus moves in, Escape closes. With `onBack` the sheet is a step deep: Back takes the place of Close.
 *  With `head` it opens on a dark block that runs up under the bar, lit by `glow`. `steady` keeps the tallest height it had, for content that comes and goes as you type or filter; a string keeps it for one step and starts over when it changes */
export function Sheet({ title, onClose, children, detent = "fit", trailing, onBack, head, glow, steady, named }: { title?: string; /** The head says the title itself, large; the bar repeats it only once the head has scrolled away */ named?: boolean; onClose: () => void; children: ReactNode; /** `medium` for a short look that can be pulled taller, to wherever the finger lets go; every other sheet is as tall as its content */ detent?: "fit" | "medium"; trailing?: ReactNode; onBack?: () => void; head?: ReactNode; glow?: ReactNode; steady?: boolean | string }) {
  const over = useOver();
  const trail = useTrail(trailing, !!onBack);
  const id = useId();
  const [at, setAt] = useState(detent === "medium" ? 0 : 1); // where it rests: 0 is half the screen, 1 is full height, and a finger can leave it anywhere between
  const [fit, setFit] = useState<number>(); // the height of the content, when that sets the size
  const inner = useRef<HTMLDivElement>(null);
  const block = useRef<HTMLDivElement>(null);
  const [under, setUnder] = useState(false); // the block has started to scroll under the bar
  const [ink, setInk] = useState(true); // the dark block is under the bar
  const [live, setLiveState] = useState<{ t: number; y: number; k: number } | null>(null); // while a finger holds it: 0 medium … 1 large, how far below, and that as a part of its height
  const liveNow = useRef(live);
  const setLive = (v: typeof live) => setLiveState((liveNow.current = v));
  const flow = useContext(FlowExit);
  const [shut, setClosing] = useState(false);
  const closing = shut || !!flow?.leaving;
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = inner.current;
    const box = body.current;
    if (detent !== "fit" || !el || !box) return;
    let first = true; // a new step sets its own height
    const measure = () => {
      if (!box.isConnected) return; // a sheet leaving the page has no size
      const pad = getComputedStyle(box);
      const h = Math.ceil(el.offsetHeight + parseFloat(pad.paddingTop) + parseFloat(pad.paddingBottom));
      const fresh = first;
      first = false;
      setFit((was) => (steady && !fresh ? Math.max(was ?? 0, h) : h));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [detent, steady]);
  const drag = useRef<{ y: number; h: number; last: number; time: number; v: number; moved: boolean; grab: boolean } | null>(null);
  const done = useRef(onClose);
  done.current = onClose;
  // a sheet that ends the flow leaves together with everything else in it
  const close = useCallback(() => (flow && done.current === flow.exit ? flow.exit() : setClosing(true)), [flow]);
  useEffect(() => {
    if (!shut) return;
    const t = setTimeout(() => done.current(), 280);
    return () => clearTimeout(t);
  }, [shut]);
  const ref = useLayer(close);
  const sizes = () => {
    const H = (ref.current!.parentElement as HTMLElement).offsetHeight;
    return { medium: H * 0.52, large: detent === "fit" ? ref.current!.offsetHeight : H - 58 };
  };
  const scale = () => ref.current!.getBoundingClientRect().width / ref.current!.offsetWidth || 1;
  const begin = (y: number, time: number, grab = false) => (drag.current = { y, h: sizes().medium + (sizes().large - sizes().medium) * at, last: y, time, v: 0, moved: false, grab });
  const step = (now: number, time: number) => {
    const d = drag.current;
    if (!d) return;
    d.v = (now - d.last) / Math.max(1, time - d.time);
    d.last = now;
    d.time = time;
    if (Math.abs(now - d.y) > 4) d.moved = true;
    if (!d.moved) return;
    const { medium, large } = sizes();
    const h = d.h - (now - d.y);
    const min = detent === "medium" ? medium : large;
    const low = Math.max(0, min - h);
    setLive({ t: Math.min(1, (Math.max(min, h) - medium) / (large - medium)), y: low, k: low / min });
  };
  const end = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) return void (d.grab && detent === "medium" && setAt(at < 0.5 ? 1 : 0));
    const { t, y: low } = liveNow.current ?? { t: 1, y: 0 };
    setLive(null);
    if (low > 130 || (low > 0 && d.v > 0.6)) return close();
    // it stays where the finger let go; only right by an end does it settle on that end
    if (detent === "medium") setAt(t > 0.94 ? 1 : t < 0.06 ? 0 : t);
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    const btn = (e.target as HTMLElement).closest("button");
    if (closing || (btn && !btn.hasAttribute("data-grab"))) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    begin(e.clientY / scale(), e.timeStamp, !!btn);
  };

  // the content pulls the sheet too, but only where scrolling has nowhere to go
  const hand = useRef({ begin, step, end, scale, at, closing });
  hand.current = { begin, step, end, scale, at, closing };
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    let from: { x: number; y: number } | null = null;
    let mine = false;
    const start = (x: number, y: number, target: EventTarget | null) => {
      mine = false;
      from = hand.current.closing || (target as HTMLElement).closest("input, textarea, [role=img]") ? null : { x, y };
    };
    const move = (x: number, y: number, e: Event) => {
      if (!from) return;
      if (!mine) {
        const dx = x - from.x;
        const dy = y - from.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        const free = dy > 0 ? el.scrollTop <= 0 : detent === "medium" && hand.current.at < 1;
        if (Math.abs(dx) > Math.abs(dy) || !free) return void (from = null);
        mine = true;
        hand.current.begin(y / hand.current.scale(), e.timeStamp);
      }
      if (e.cancelable) e.preventDefault();
      hand.current.step(y / hand.current.scale(), e.timeStamp);
    };
    const stop = () => {
      from = null;
      if (!mine) return;
      mine = false;
      hand.current.end();
      // letting go over a row is the end of the drag, not a tap on it
      const eat = (e: Event) => (e.preventDefault(), e.stopPropagation());
      window.addEventListener("click", eat, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", eat, { capture: true }), 50);
    };
    const ts = (e: TouchEvent) => start(e.touches[0].clientX, e.touches[0].clientY, e.target);
    const tm = (e: TouchEvent) => move(e.touches[0].clientX, e.touches[0].clientY, e);
    const md = (e: MouseEvent) => !e.button && start(e.clientX, e.clientY, e.target);
    const mm = (e: MouseEvent) => (e.buttons ? move(e.clientX, e.clientY, e) : stop());
    el.addEventListener("touchstart", ts, { passive: true });
    el.addEventListener("touchmove", tm, { passive: false });
    el.addEventListener("touchend", stop);
    el.addEventListener("touchcancel", stop);
    el.addEventListener("mousedown", md);
    window.addEventListener("mousemove", mm);
    window.addEventListener("mouseup", stop);
    return () => {
      el.removeEventListener("touchstart", ts);
      el.removeEventListener("touchmove", tm);
      el.removeEventListener("touchend", stop);
      el.removeEventListener("touchcancel", stop);
      el.removeEventListener("mousedown", md);
      window.removeEventListener("mousemove", mm);
      window.removeEventListener("mouseup", stop);
    };
  }, [detent]);

  const t = live ? live.t : at;
  useRecede(id, closing ? 0 : t * (1 - (live?.k ?? 0)), !!live);
  return over(
    <div className={s.sheetLayer} data-closing={closing || undefined}>
      <button type="button" className={s.scrim} aria-label="Close" onClick={close} tabIndex={-1} />
      <div
        ref={ref}
        tabIndex={-1}
        className={s.sheet}
        style={{ ["--t" as string]: t, height: detent === "fit" ? (fit ?? "auto") : undefined, translate: live?.y ? `0 ${live.y}px` : undefined }}
        data-dragging={live ? true : undefined}
        data-floating={t < 1 || undefined}
        data-head={head ? true : undefined}
        data-ink={head && ink ? "head" : undefined}
        data-named={named || undefined}
        data-under={under || undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? id : undefined}
        aria-label={title ? undefined : "Sheet"}
      >
        <div
          ref={body}
          className={s.sheetBody}
          onScroll={(e) => {
            if (!block.current) return;
            setInk(e.currentTarget.scrollTop < block.current.offsetHeight - 50);
            setUnder(e.currentTarget.scrollTop > 2);
          }}
          onWheel={(e) => detent === "medium" && at < 1 && e.deltaY > 0 && e.currentTarget.scrollHeight > e.currentTarget.clientHeight && setAt(1)}
        >
          <div ref={inner} className={detent === "fit" ? s.sheetFit : s.sheetFill}>
            {head && <div ref={block} className={cx(s.homeHero, s.sheetHero)}>{glow}{head}</div>}
            {children}
          </div>
        </div>
        <div className={s.sheetTop} onPointerDown={down} onPointerMove={(e) => step(e.clientY / scale(), e.timeStamp)} onPointerUp={end} onPointerCancel={end}>
          {detent === "medium" && <button type="button" className={s.grabber} data-grab aria-label={at < 0.5 ? "Expand" : "Collapse"} onClick={(e) => e.detail === 0 && setAt(at < 0.5 ? 1 : 0)} />}
          <div className={s.sheetBar}>
            {onBack ? (
              <GlassIcon label="Back" onClick={onBack}>
                <ChevronLeft size={22} strokeWidth={2.2} />
              </GlassIcon>
            ) : (
              <GlassIcon label="Close" data-tour="sheet-close" onClick={close}>
                <X size={18} strokeWidth={2.4} />
              </GlassIcon>
            )}
            {title && <h2 id={id}>{title}</h2>}
            <div className={s.sheetTrail}>{trail}</div>
          </div>
        </div>
      </div>
    </div>,
  );
}

/** One way to do something, when the ways differ in cost or time: what it is, what it means, and the facts to choose by */
export function ChoiceCard({ icon, title, text, tags, badge, urgent, done, onClick }: { icon: ReactNode; title: string; text: string; tags: string[]; badge?: string; /** The badge is something that waits for the user, so it is red */ urgent?: boolean; /** A step that is behind */ done?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={s.choice} onClick={onClick}>
      <span className={s.choiceIcon} data-done={done || undefined} aria-hidden>{done ? <Check size={16} strokeWidth={3} /> : icon}</span>
      <span className={s.choiceText}>
        <b>{title}</b>
        <span>{text}</span>
        {!!tags.length && <span className={s.tags}>{tags.map((x) => <i key={x}>{x}</i>)}</span>}
      </span>
      {badge && <span className={s.choiceBadge} data-urgent={urgent || undefined} data-done={done || undefined}>{badge}</span>}
    </button>
  );
}

/** Keeps an amount an amount: digits, one point, and no more decimals than the unit has */
const cleanAmount = (v: string, decimals: number) => {
  const [whole, ...rest] = v.replace(",", ".").replace(/[^\d.]/g, "").split(".");
  const w = whole.replace(/^0+(?=\d)/, "").slice(0, 7);
  return rest.length ? `${w || "0"}.${rest.join("").slice(0, decimals)}` : w;
};
/** The number itself, as large as it fits. No keyboard comes up: the keypad is part of the screen, and a hardware keyboard types into the same field */
export function AmountInput({ value, onChange, unit, suffix, decimals = 2, max = 64, placeholder = "0", error, onFocus }: { placeholder?: string; onFocus?: () => void; value: string; onChange: (v: string) => void; unit?: string; suffix?: string; decimals?: number; /** The largest type size */ max?: number; error?: boolean }) {
  const len = Math.max(value.length, value ? 1 : placeholder.length);
  return (
    <label className={s.amountInput} style={{ ["--len" as string]: len, fontSize: Math.min(max, Math.round((max * 6.25) / (len + (suffix || (unit && unit.length > 1) ? 3 : 1)))) }}>
      {unit && <span data-word={unit.length > 1 || undefined}>{unit}</span>}
      <input value={value} placeholder={placeholder} onChange={(e) => onChange(cleanAmount(e.target.value, decimals))} inputMode="none" onFocus={onFocus} aria-label="Amount" aria-invalid={error || undefined} />
      {suffix && <span className={s.amountSuffix}>{suffix}</span>}
    </label>
  );
}
export function Keypad({ value, onChange, decimals = 2 }: { value: string; onChange: (v: string) => void; decimals?: number }) {
  const press = (k: string) => onChange(k === "back" ? value.slice(0, -1) : cleanAmount(value + k, decimals));
  return (
    <div className={s.keys} role="group" aria-label="Keypad">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"].map((k) => (
        <button key={k} type="button" aria-label={k === "back" ? "Delete" : k === "." ? "Decimal point" : k} onClick={() => press(k)}>
          {k === "back" ? <Delete size={22} /> : k}
        </button>
      ))}
    </div>
  );
}
/** What an amount is counted in. A tap opens the list */
export const Unit = ({ say, art, name, label, onClick }: { /** Which side of the deal it is, where the layout alone does not tell */ say?: string; art: ReactNode; name: string; label: string; onClick: () => void }) => <button type="button" className={s.unit} aria-label={`${label}: ${name}`} onClick={onClick}>{say && <em>{say}</em>}{art}<b>{name}</b><ChevronDown size={16} strokeWidth={2.4} aria-hidden /></button>;
/** A large amount with its own keypad, as money apps enter it */
export function AmountPad({ value, onChange, unit, suffix, decimals = 2, tool, note, error, chips }: { /** Under the number: what it is counted in */ tool?: ReactNode; value: string; onChange: (v: string) => void; /** Before the number: $ */ unit?: string; /** After it: SOL */ suffix?: string; decimals?: number; note?: ReactNode; error?: string; chips?: { label: string; value: string }[] }) {
  return (
    <>
      <div className={s.pad}>
        <AmountInput value={value} onChange={onChange} unit={unit} suffix={suffix} decimals={decimals} error={!!error} />
        {tool && <div className={s.padTool}>{tool}</div>}
        {error ? <p className={s.amountError} role="alert">{error}</p> : note && <p className={s.amountNote}>{note}</p>}
      </div>
      {chips && (
        <div className={s.amountChips} role="radiogroup" aria-label="Quick amounts">
          {chips.map((c) => <Chip key={c.label} role="radio" selected={!!value && value === c.value} onClick={() => onChange(c.value)}>{c.label}</Chip>)}
        </div>
      )}
      <Keypad value={value} onChange={onChange} decimals={decimals} />
    </>
  );
}

/** The name of a thing, large and with no box around it. With `onChange` it is typed right there */
export function BigName({ value, onChange, placeholder }: { value: string; onChange?: (v: string) => void; placeholder?: string }) {
  return onChange ? <input className={s.bigName} data-tour="wallet-name" data-sample="Revolut" value={value} placeholder={placeholder} aria-label={placeholder} maxLength={28} autoComplete="off" spellCheck={false} onChange={(e) => onChange(e.target.value)} /> : <h2 className={s.bigName}>{value}</h2>;
}

/** An iOS alert that asks before something can't be undone. The destructive action is red and on the right */
export function Confirm({ title, message, action, onConfirm, onCancel }: { title: string; message?: string; action: string; onConfirm: () => void; onCancel: () => void }) {
  const over = useOver();
  const ref = useLayer(onCancel);
  const id = useId();
  return over(
    <div className={s.alertLayer}>
      <div ref={ref} tabIndex={-1} className={s.alert} role="alertdialog" aria-modal="true" aria-labelledby={id}>
        <b id={id}>{title}</b>
        {message && <p>{message}</p>}
        <div className={cx(s.alertButtons, s.alertDestructive)}>
          <button type="button" onClick={onCancel}>Cancel</button>
          <button type="button" onClick={onConfirm}>{action}</button>
        </div>
      </div>
    </div>,
  );
}

/** The system's own permission alert: the app only gets the answer */
export function AskNotifications({ onAnswer }: { onAnswer: (allowed: boolean) => void }) {
  const over = useOver();
  const ref = useLayer(() => onAnswer(false));
  const id = useId();
  return over(
    <div className={s.alertLayer}>
      <div ref={ref} tabIndex={-1} className={s.alert} role="alertdialog" aria-modal="true" aria-labelledby={id}>
        <b id={id}>“StockScoop” Would Like to Send You Notifications</b>
        <p>Notifications may include alerts, sounds and icon badges.</p>
        <div className={s.alertButtons}>
          <button type="button" onClick={() => onAnswer(false)}>Don’t Allow</button>
          <button type="button" onClick={() => onAnswer(true)}><b>Allow</b></button>
        </div>
      </div>
    </div>,
  );
}

/** A short confirmation at the top, gone by itself */
/** Where a tap landed. From the keyboard there is no point, so the middle of the button is taken */
export type Tap = { clientX: number; clientY: number; detail: number; currentTarget: Element };
export function useToast(): [ReactNode, (text: string, /** With a tick: it worked */ done?: boolean, /** Says it right above the finger instead of at the top */ tap?: Tap) => void] {
  const over = useOver();
  const host = useContext(LayerHost);
  const [text, setText] = useState("");
  const [ok, setOk] = useState(false);
  const [at, setAt] = useState<{ left: number; top: number }>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = (t: string, done = false, tap?: Tap) => {
    setOk(done);
    clearTimeout(timer.current);
    if (tap && host) {
      const box = host.getBoundingClientRect();
      const btn = tap.currentTarget.getBoundingClientRect();
      const k = box.width / host.offsetWidth; // the phone is drawn smaller or larger than its own points
      const x = ((tap.detail ? tap.clientX : btn.left + btn.width / 2) - box.left) / k;
      const y = ((tap.detail ? tap.clientY : btn.top) - box.top) / k;
      setAt({ left: Math.min(host.offsetWidth - 76, Math.max(76, x)), top: Math.max(100, y - 22) });
    } else setAt(undefined);
    setText(t);
    timer.current = setTimeout(() => setText(""), tap ? 1500 : 2600);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return [text ? over(<div key={text + (at ? `${at.left},${at.top}` : "")} className={s.toast} data-near={at ? true : undefined} style={at} role="status">{ok && <Check size={17} strokeWidth={3} aria-hidden />}<span>{text}</span></div>) : null, show];
}

/** Two knobs on one track and a field under each end, for a filter from and to. The knobs move by `stops`, so small and large amounts are equally easy to reach; the fields take any number. A last stop of Infinity has no upper end */
export function RangeSlider({ stops, value: [a, b], onChange, label, sign = "" }: { stops: number[]; value: [number, number]; onChange: (v: [number, number]) => void; label: string; sign?: string }) {
  const last = stops.length - 1;
  /** Where an amount is on the track, between two stops when it was typed */
  const at = (v: number) => {
    if (v >= stops[last]) return last;
    const i = stops.findLastIndex((x) => x <= v);
    return i + (stops[i + 1] === Infinity ? (v > stops[i] ? 0.5 : 0) : (v - stops[i]) / (stops[i + 1] - stops[i]));
  };
  const [x, y] = [at(a), at(b)];
  const from = (p: number) => onChange([stops[Math.max(0, Math.min(Math.round(p), Math.ceil(y) - 1))], b]);
  const to = (p: number) => onChange([a, stops[Math.min(last, Math.max(Math.round(p), Math.floor(x) + 1))]]);
  const say = (v: number) => (v === Infinity ? "No limit" : `${sign}${v.toLocaleString("en-US")}`);
  const knob = (p: number, v: number, name: string, put: (p: number) => void) => (
    <input
      type="range" min={0} max={last} step="any" value={p} aria-label={`${label}, ${name}`} aria-valuetext={say(v)}
      onChange={(e) => put(Number(e.target.value))}
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
        if (!by) return;
        e.preventDefault();
        put(by > 0 ? Math.floor(p) + 1 : Math.ceil(p) - 1);
      }}
    />
  );
  // the lower one never passes the upper: once a field is left, the two change places if they have to
  const settle = () => a > b && onChange([b, a]);
  return (
    <div>
      <div className={s.range} style={{ ["--a" as string]: Math.min(x, y) / last, ["--b" as string]: Math.max(x, y) / last }} data-top={x >= last - 1 || undefined}>
        <span aria-hidden />
        {knob(x, a, "from", from)}
        {knob(y, b, "to", to)}
      </div>
      <div className={s.rangeEnds}>
        <RangeEnd name="From" label={label} sign={sign} value={a} none={0} onChange={(v) => onChange([v, b])} onDone={settle} />
        <RangeEnd name="To" label={label} sign={sign} value={b} none={Infinity} onChange={(v) => onChange([a, v])} onDone={settle} />
      </div>
    </div>
  );
}
/** One end as a number to type. Left empty, that end is open */
function RangeEnd({ name, label, sign, value, none, onChange, onDone }: { name: string; label: string; sign: string; value: number; none: number; onChange: (v: number) => void; onDone: () => void }) {
  const [draft, setDraft] = useState<string | null>(null); // only while it is typed
  return (
    <label className={s.rangeEnd}>
      <span>{name}</span>
      <span>
        {(draft !== null || value !== none) && sign}
        <input
          inputMode="decimal" autoComplete="off" aria-label={`${label}, ${name.toLowerCase()}`} placeholder={none ? "No limit" : `${sign}0`}
          value={draft ?? (value === none ? "" : value.toLocaleString("en-US"))}
          onFocus={(e) => (setDraft(value === none ? "" : String(value)), e.target.select())}
          onChange={(e) => {
            const v = cleanAmount(e.target.value, 2);
            setDraft(v);
            onChange(v ? Number(v) : none);
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          onBlur={() => (setDraft(null), onDone())}
        />
      </span>
    </label>
  );
}

/** Text field on a grouped row */
/** A number with minus and plus beside it, for prices and amounts that are nudged more often than typed */
export function StepField({ label, value, onChange, step, decimals, max, placeholder, error }: { label: string; value: string; onChange: (v: string) => void; step: number; decimals: number; max?: number; placeholder?: string; error?: string }) {
  const nudge = (by: number) => onChange(String(Number(Math.min(max ?? Infinity, Math.max(0, (Number(value) || 0) + by)).toFixed(decimals))));
  return (
    <div className={s.stepField} data-error={error ? true : undefined}>
      <button type="button" aria-label={`Less: ${label}`} onClick={() => nudge(-step)}><Minus size={16} strokeWidth={2.4} /></button>
      <label>
        <span>{label}</span>
        <input value={value} placeholder={placeholder} inputMode="decimal" onChange={(e) => onChange(cleanAmount(e.target.value, decimals))} aria-invalid={error ? true : undefined} />
      </label>
      <button type="button" aria-label={`More: ${label}`} onClick={() => nudge(step)}><Plus size={16} strokeWidth={2.4} /></button>
      {error && <em role="alert">{error}</em>}
    </div>
  );
}

export function Field({ label, value, onChange, placeholder, mono, error, inputMode, type, autoComplete }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean; error?: string; inputMode?: "decimal" | "text" | "email" | "tel"; type?: "text" | "email" | "password" | "tel"; autoComplete?: string }) {
  const [shown, setShown] = useState(false);
  const secret = type === "password";
  return (
    <label className={s.field} data-error={error ? true : undefined} data-secret={secret || undefined}>
      <span>{label}</span>
      {secret && <button type="button" className={s.fieldEye} aria-label={shown ? "Hide password" : "Show password"} onClick={() => setShown(!shown)}>{shown ? <EyeOff size={20} /> : <Eye size={20} />}</button>}
      <input value={value} placeholder={placeholder} inputMode={inputMode} type={secret && shown ? "text" : type} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)} className={mono ? s.mono : undefined} aria-invalid={error ? true : undefined} />
      {error && <em className={s.fieldError}>{error}</em>}
    </label>
  );
}

/** The app icon: an S folded out of one ribbon at 45 degrees, up on the left and down on the right as a price goes, with a diamond on each side.
 *  Orange on black, flat: the glass highlight is the system's job, drawn here as a soft sheen */
export function AppIcon({ size = 64, glow, bare }: { size?: number; glow?: boolean; /** Only the sign, without the black tile: inside the app, on a dark ground */ bare?: boolean }) {
  const id = "ss-icon-sheen"; // the same in every icon, so sharing it is fine
  return (
    <svg width={size} height={size} viewBox={bare ? "10 10 80 80" : "0 0 100 100"} className={cx(s.appIcon, glow && s.appIconGlow)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {!bare && <rect width="100" height="100" rx="23" fill="#0b0b0c" />}
      <path d="M65 35 L50 20 L35 35 L65 65 L50 80 L35 65" fill="none" stroke="#ff9230" strokeWidth="11.5" strokeLinejoin="miter" />
      <path d="M79.5 41.5 L88 50 L79.5 58.5 L71 50 Z M20.5 41.5 L29 50 L20.5 58.5 L12 50 Z" fill="#ff9230" />
      {!bare && <rect width="100" height="100" rx="23" fill={`url(#${id})`} />}
    </svg>
  );
}

export { cx };

const KEYS = { abc: ["qwertyuiop", "asdfghjkl", "zxcvbnm"], num: ["1234567890", "-/:;()$&@", ".,?!’#%"] };

/** The system keyboard, for a field that opens it at once. It types into whatever `onKey` holds; the field keeps its focus */
export function Keyboard({ onKey, onDelete, onReturn, action = "return" }: { onKey: (k: string) => void; onDelete: () => void; onReturn: () => void; action?: string }) {
  const [page, setPage] = useState<"abc" | "num">("abc");
  const [up, setUp] = useState(false);
  const [a, b, c] = KEYS[page];
  const key = (k: string) => <button key={k} type="button" tabIndex={-1} onClick={() => (onKey(up ? k.toUpperCase() : k), setUp(false))}>{up ? k.toUpperCase() : k}</button>;
  return (
    <div className={s.keyboard} role="group" aria-label="Keyboard" onMouseDown={(e) => e.preventDefault()}>
      <div>{[...a].map(key)}</div>
      <div>{[...b].map(key)}</div>
      <div>
        <button type="button" tabIndex={-1} data-wide="" data-on={up || undefined} aria-label="Shift" disabled={page === "num"} onClick={() => setUp(!up)}><ArrowBigUp size={20} /></button>
        {[...c].map(key)}
        <button type="button" tabIndex={-1} data-wide="" aria-label="Delete" onClick={onDelete}><Delete size={20} /></button>
      </div>
      <div>
        <button type="button" tabIndex={-1} data-side="" onClick={() => (setPage(page === "abc" ? "num" : "abc"), setUp(false))}>{page === "abc" ? "123" : "ABC"}</button>
        <button type="button" tabIndex={-1} data-space="" onClick={() => onKey(" ")}>space</button>
        <button type="button" tabIndex={-1} data-side="" data-go="" onClick={onReturn}>{action}</button>
      </div>
    </div>
  );
}
