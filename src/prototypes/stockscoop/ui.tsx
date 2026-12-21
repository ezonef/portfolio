"use client";

/**
 * StockScoop's own small design system: one of each control, used by every screen.
 * A change to how something looks goes here (or into the --ss-* tokens), never into a screen.
 */
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { Candle } from "./data";
import s from "./stockscoop.module.css";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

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

type PillProps = { kind?: "prominent" | "glass" | "plain" | "destructive"; size?: "l" | "m" | "s"; block?: boolean; icon?: ReactNode } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type">;
/** The capsule button. Prominent is the one primary action on a screen */
export function Pill({ kind = "prominent", size = "l", block, icon, children, className, ...rest }: PillProps) {
  return (
    <button type="button" className={cx(s.pill, s[`pill_${kind}`], s[`pill_${size}`], block && s.pillBlock, kind === "glass" && s.glass, className)} {...rest}>
      {icon}
      {children && <span>{children}</span>}
    </button>
  );
}

/** Navigation bar: a back button and trailing actions on glass, a large title that scrolls with content */
export function NavBar({ title, large = true, onBack, backLabel = "Back", trailing, sub }: { title?: string; large?: boolean; onBack?: () => void; backLabel?: string; trailing?: ReactNode; sub?: ReactNode }) {
  return (
    <>
      <div className={s.navBar}>
        <div className={s.navLead}>
          {onBack && (
            <GlassIcon label={backLabel} onClick={onBack}>
              <ChevronLeft size={22} strokeWidth={2.2} />
            </GlassIcon>
          )}
        </div>
        {!large && title && <div className={s.navTitle}>{title}</div>}
        <div className={s.navTrail}>{trailing}</div>
      </div>
      {large && title && (
        <header className={s.largeTitle}>
          <h1>{title}</h1>
          {sub && <p>{sub}</p>}
        </header>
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
export function Group({ header, footer, children, action }: { header?: string; footer?: ReactNode; children: ReactNode; action?: ReactNode }) {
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
export function Row({ lead, title, sub, trail, chevron, checked, onClick, destructive }: { lead?: ReactNode; title: ReactNode; sub?: ReactNode; trail?: ReactNode; chevron?: boolean; checked?: boolean; onClick?: () => void; destructive?: boolean }) {
  const inner = (
    <>
      {lead && <span className={s.rowLead}>{lead}</span>}
      <span className={s.rowText}>
        <span className={cx(s.rowTitle, destructive && s.rowDestructive)}>{title}</span>
        {sub && <span className={s.rowSub}>{sub}</span>}
      </span>
      {trail && <span className={s.rowTrail}>{trail}</span>}
      {checked !== undefined && <span className={s.rowCheck} data-on={checked || undefined} aria-hidden>✓</span>}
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

/** iOS switch */
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={s.toggle} onClick={() => onChange(!on)} />;
}

/** Segmented control on a capsule track */
export function Segmented<T extends string>({ options, value, onChange, label, small }: { options: readonly T[] | { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label: string; small?: boolean }) {
  const opts = (options as (T | { value: T; label: ReactNode })[]).map((o) => (typeof o === "string" ? { value: o as T, label: o as ReactNode } : o));
  const i = Math.max(0, opts.findIndex((o) => o.value === value));
  return (
    <div className={cx(s.seg, small && s.segSmall)} role="tablist" aria-label={label} style={{ ["--n" as string]: opts.length, ["--i" as string]: i }}>
      <span className={s.segThumb} aria-hidden />
      {opts.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A hashtag or a filter. Selected chips are filled */
export function Chip({ children, selected, onClick, onRemove, role }: { children: ReactNode; selected?: boolean; onClick?: () => void; onRemove?: () => void; role?: "tab" | "radio" }) {
  const state = role === "tab" ? { role, "aria-selected": !!selected } : role === "radio" ? { role, "aria-checked": !!selected } : { "aria-pressed": selected };
  return (
    <span className={cx(s.chip, selected && s.chipOn)}>
      {onClick ? (
        <button type="button" onClick={onClick} {...state}>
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
  return (
    <span className={s.mark} style={{ background: color, width: size, height: size, fontSize: size * (mark.length > 2 ? 0.3 : mark.length > 1 ? 0.36 : 0.46) }} aria-hidden>
      {mark}
    </span>
  );
}

/** A change today. The arrow says the direction, so colour is never the only cue */
export function Change({ value, filled, text }: { value: number; filled?: boolean; text?: string }) {
  const up = value >= 0;
  return (
    <span className={cx(s.change, up ? s.up : s.down, filled && s.changeFilled)}>
      {up ? <ArrowUp size={11} strokeWidth={3} aria-hidden /> : <ArrowDown size={11} strokeWidth={3} aria-hidden />}
      {text ?? `${Math.abs(value).toFixed(2)}%`}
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

/** A bottom sheet with a grabber. Large covers most of the screen, medium half of it. A modal: focus moves in, Escape closes */
export function Sheet({ title, onClose, children, detent = "large", trailing }: { title?: string; onClose: () => void; children: ReactNode; detent?: "large" | "medium"; trailing?: ReactNode }) {
  const ref = useLayer(onClose);
  const id = `ss-sheet-${(title ?? "sheet").replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className={s.sheetLayer}>
      <button type="button" className={s.scrim} aria-label="Close" onClick={onClose} tabIndex={-1} />
      <div ref={ref} tabIndex={-1} className={cx(s.sheet, detent === "medium" && s.sheetMedium)} role="dialog" aria-modal="true" aria-labelledby={title ? id : undefined} aria-label={title ? undefined : "Sheet"}>
        <span className={s.grabber} aria-hidden />
        <div className={s.sheetBar}>
          <GlassIcon label="Close" onClick={onClose}>
            <X size={18} strokeWidth={2.4} />
          </GlassIcon>
          {title && <h2 id={id}>{title}</h2>}
          <div className={s.sheetTrail}>{trailing}</div>
        </div>
        <div className={s.sheetBody}>{children}</div>
      </div>
    </div>
  );
}

/** An iOS alert that asks before something can't be undone. The destructive action is red and on the right */
export function Confirm({ title, message, action, onConfirm, onCancel }: { title: string; message?: string; action: string; onConfirm: () => void; onCancel: () => void }) {
  const ref = useLayer(onCancel);
  const id = useId();
  return (
    <div className={s.alertLayer}>
      <div ref={ref} tabIndex={-1} className={s.alert} role="alertdialog" aria-modal="true" aria-labelledby={id}>
        <b id={id}>{title}</b>
        {message && <p>{message}</p>}
        <div className={cx(s.alertButtons, s.alertDestructive)}>
          <button type="button" onClick={onCancel}>Cancel</button>
          <button type="button" onClick={onConfirm}>{action}</button>
        </div>
      </div>
    </div>
  );
}

/** A short confirmation at the top, gone by itself */
export function useToast(): [ReactNode, (text: string) => void] {
  const [text, setText] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = (t: string) => {
    clearTimeout(timer.current);
    setText(t);
    timer.current = setTimeout(() => setText(""), 2600);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return [text ? <div key={text} className={s.toast} role="status">{text}</div> : null, show];
}

/** Text field on a grouped row */
export function Field({ label, value, onChange, placeholder, mono, error, inputMode }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean; error?: string; inputMode?: "decimal" | "text" }) {
  return (
    <label className={s.field} data-error={error ? true : undefined}>
      <span>{label}</span>
      <input value={value} placeholder={placeholder} inputMode={inputMode} onChange={(e) => onChange(e.target.value)} className={mono ? s.mono : undefined} aria-invalid={error ? true : undefined} />
      {error && <em className={s.fieldError}>{error}</em>}
    </label>
  );
}

/**
 * The StockScoop icon. One idea, few shapes: a rising line that curls into a scoop, on the brand's
 * dusty rose. Flat layers only: the glass highlight is the system's job, drawn here as a soft sheen.
 */
/** The app icon: white on black. A thick arc that rises like a curve, and under it the dot of the latest price */
export function AppIcon({ size = 64, glow }: { size?: number; glow?: boolean }) {
  const id = "ss-icon-";
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={cx(s.appIcon, glow && s.appIconGlow)} aria-hidden>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="23" fill="#0b0b0c" />
      <path d="M18 82 A64 64 0 0 1 82 18 L82 39 A43 43 0 0 0 39 82 Z" fill="#fff" />
      <circle cx="65" cy="65" r="11" fill="#fff" />
      <rect width="100" height="100" rx="23" fill={`url(#${id}s)`} />
    </svg>
  );
}

export { cx };
