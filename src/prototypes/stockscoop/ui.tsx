"use client";

/**
 * StockScoop's own small design system: one of each control, used by every screen.
 * A change to how something looks goes here (or into the --ss-* tokens), never into a screen.
 */
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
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
export function Chip({ children, selected, onClick, onRemove }: { children: ReactNode; selected?: boolean; onClick?: () => void; onRemove?: () => void }) {
  return (
    <span className={cx(s.chip, selected && s.chipOn)}>
      {onClick ? (
        <button type="button" onClick={onClick} aria-pressed={selected}>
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

/** A bottom sheet with a grabber. Large covers most of the screen, medium half of it */
export function Sheet({ title, onClose, children, detent = "large", trailing }: { title?: string; onClose: () => void; children: ReactNode; detent?: "large" | "medium"; trailing?: ReactNode }) {
  return (
    <div className={s.sheetLayer}>
      <button type="button" className={s.scrim} aria-label="Close" onClick={onClose} tabIndex={-1} />
      <div className={cx(s.sheet, detent === "medium" && s.sheetMedium)} role="dialog" aria-label={title}>
        <span className={s.grabber} aria-hidden />
        <div className={s.sheetBar}>
          <GlassIcon label="Close" onClick={onClose}>
            <X size={18} strokeWidth={2.4} />
          </GlassIcon>
          {title && <h2>{title}</h2>}
          <div className={s.sheetTrail}>{trailing}</div>
        </div>
        <div className={s.sheetBody}>{children}</div>
      </div>
    </div>
  );
}

/** Text field on a grouped row */
export function Field({ label, value, onChange, placeholder, mono }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean }) {
  return (
    <label className={s.field}>
      <span>{label}</span>
      <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={mono ? s.mono : undefined} />
    </label>
  );
}

/**
 * The StockScoop icon. One idea, few shapes: a rising line that curls into a scoop, on the brand's
 * dusty rose. Flat layers only: the glass highlight is the system's job, drawn here as a soft sheen.
 */
export function AppIcon({ size = 64, glow }: { size?: number; glow?: boolean }) {
  const id = "ss-icon-";
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={cx(s.appIcon, glow && s.appIconGlow)} aria-hidden>
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d9bfc4" />
          <stop offset="0.55" stopColor="#a5838b" />
          <stop offset="1" stopColor="#4a3439" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="23" fill={`url(#${id}b)`} />
      <path d="M22 66 L39 50 L50 59 L71 34" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26 76 C 40 88, 66 86, 78 70" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="7" strokeLinecap="round" />
      <circle cx="74" cy="31" r="7.5" fill="#fff" />
      <rect width="100" height="100" rx="23" fill={`url(#${id}s)`} />
    </svg>
  );
}

export { cx };
