"use client";

/**
 * Slide to confirm. The way it moves (the drop-shaped thumb, the fill that trails it on a thinning bridge, the track
 * that swells under the finger and draws in to a ring) and the numbers behind it follow GlassSlideToConfirm from
 * Liquid Glass UI, MIT, © 2026 Bilal Abdullah Gürşen, https://github.com/bilalgursen/liquid-glass.
 * Drawn here with SVG and CSS instead of WebGL, so it needs no packages and works inside the zoomed phone.
 */
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import s from "./stockscoop.module.css";

type Spring = { x: number; v: number };
type Law = { omega: number; zeta: number };

/** The track's height, and the thumb inside it */
const H = 60;
const D = 52;
const PAD = (H - D) / 2;
const R = D / 2;

const LAW = {
  drag: { omega: 40, zeta: 1 },
  back: { omega: 14, zeta: 0.75 },
  home: { omega: 22, zeta: 0.75 },
  press: { omega: 16, zeta: 0.6 },
  tail: { omega: 17, zeta: 0.8 },
  membrane: { omega: 24, zeta: 0.32 },
  draw: { omega: 13.4, zeta: 1 },
  mark: { omega: 20, zeta: 1 },
  popX: { omega: 17, zeta: 0.42 },
  popY: { omega: 12, zeta: 0.34 },
} satisfies Record<string, Law>;
/** Let go past this share of the way and it confirms; or past half of it with a flick this fast, in points per ms */
const FAR = 0.9;
const FLICK = { speed: 0.6, from: 0.5, window: 80 };

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** One step of a damped spring. False once it rests on its target */
function step(p: Spring, to: number, { omega, zeta }: Law, dt: number) {
  const d = p.x - to;
  if (zeta >= 1) {
    const b = p.v + omega * d;
    const e = Math.exp(-omega * dt);
    p.x = to + (d + b * dt) * e;
    p.v = (p.v - omega * b * dt) * e;
  } else {
    const w = omega * Math.sqrt(1 - zeta * zeta);
    const b = (p.v + zeta * omega * d) / w;
    const e = Math.exp(-zeta * omega * dt);
    const y = (d * Math.cos(w * dt) + b * Math.sin(w * dt)) * e;
    p.v = e * w * (b * Math.cos(w * dt) - d * Math.sin(w * dt)) - zeta * omega * y;
    p.x = to + y;
  }
  if (Math.abs(p.x - to) > 0.002 || Math.abs(p.v) > 0.02) return true;
  p.x = to;
  p.v = 0;
  return false;
}

/** A capsule from `a` to `b` whose long edges rise in a bell around `at`; with `head`, a disc there joined to it by a bridge that thins as they pull apart */
function capsule(a: number, b: number, r: number, at: number, amp: number, head = b) {
  const mid = H / 2;
  const reach = 0.675 * D;
  const rise = (x: number) => amp * Math.exp(-(((x - at) / reach) ** 2));
  const n = Math.max(1, Math.round((b - a) / 6));
  let over = "";
  let under = "";
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * i) / n;
    const up = r + rise(x);
    over += `L${x.toFixed(1)} ${(mid - up).toFixed(2)}`;
    under = `L${x.toFixed(1)} ${(mid + up).toFixed(2)}${under}`;
  }
  const gap = head - b;
  const end = gap > 0.5 ? head : b;
  const [ra, re] = [r + rise(a), r + rise(end)];
  let to = "";
  let from = "";
  if (gap > 0.5) {
    // two curves that meet level at the waist, so the bridge has no corners
    const waist = r - Math.min(0.15 * gap, 0.55 * r);
    const m = b + gap / 2;
    const side = (dir: 1 | -1) => {
      const y = (v: number) => (mid + dir * v).toFixed(2);
      const pts = [[b, r + rise(b)], [b + gap * 0.28, r + rise(b)], [m - gap * 0.2, waist], [m, waist], [m + gap * 0.2, waist], [head - gap * 0.28, re], [head, re]].map(([px, v]) => `${px.toFixed(1)} ${y(v)}`);
      const o = dir < 0 ? pts : pts.reverse();
      return `C${o[1]} ${o[2]} ${o[3]}C${o[4]} ${o[5]} ${o[6]}`;
    };
    to = side(-1);
    from = side(1);
  }
  return `M${a.toFixed(1)} ${(mid - ra).toFixed(2)}${over}${to}A${r} ${re.toFixed(2)} 0 0 1 ${end.toFixed(1)} ${(mid + re).toFixed(2)}${from}${under}A${r} ${ra.toFixed(2)} 0 0 1 ${a.toFixed(1)} ${(mid - ra).toFixed(2)}Z`;
}

/** One stroke of three points: an arrowhead at 0, a check at 1 */
const ARROW = [9.5, 5.5, 16, 12, 9.5, 18.5];
const CHECK = [4.5, 12.75, 10, 18.25, 19.5, 6.5];
const markOf = (k: number) => { const p = ARROW.map((v, i) => lerp(v, CHECK[i], k).toFixed(2)); return `M${p[0]} ${p[1]}L${p[2]} ${p[3]}L${p[4]} ${p[5]}`; };

/**
 * For what can't be undone: the thumb has to travel the whole way, so a stray tap does nothing. From a keyboard or a screen reader it is a button.
 * With `waiting` the slide only asks: it stays a ring with a spinner while something else decides (a passkey), and opens again when `waiting` goes back to false.
 * Without it the ring turns into a check, and then `onConfirm` runs.
 */
export function SlideConfirm({ label, waiting, waitLabel = "Confirming", doneLabel = "Confirmed", onConfirm }: { label: string; waiting?: boolean; waitLabel?: string; doneLabel?: string; onConfirm: () => void }) {
  const [phase, setPhase] = useState<"idle" | "wait" | "done">("idle");
  const [open, setOpen] = useState(false); // the thumb is clear glass: held, on its way, or waiting
  const root = useRef<HTMLDivElement>(null);
  const hand = useRef<{ press: (x: number) => void; move: (x: number, t: number) => void; end: (t: number) => void; confirm: () => void; reopen: () => void } | null>(null);
  const asks = waiting !== undefined;
  const live = useRef({ onConfirm, asks });
  useLayoutEffect(() => { live.current = { onConfirm, asks }; });

  useLayoutEffect(() => {
    const el = root.current!;
    const part = <T extends Element>(name: string) => el.querySelector(`[data-part="${name}"]`) as unknown as T;
    const [track, fill] = [part<SVGPathElement>("track"), part<SVGPathElement>("fill")];
    const [text, status, thumb, disc, mark, spin] = ["text", "status", "thumb", "disc", "mark", "spin"].map((n) => part<HTMLElement>(n));
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const at = (): Spring => ({ x: 0, v: 0 });
    const [x, tail, press, swell, draw, check, popX, popY] = [at(), at(), at(), at(), at(), at(), at(), at()];
    let width = el.offsetWidth;
    let travel = width - H;
    let held: number | null = null; // where the finger took the thumb, less where the thumb was
    let goal = 0;
    let trail: { x: number; t: number }[] = [];
    let state: "free" | "locked" | "drawn" | "opening" = "free";
    let homing = false;
    let asked = false;
    let done = false;
    let clear = false;
    let raf = 0;
    let last = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const write = () => {
      const c = clamp(draw.x);
      const p = clamp(x.x / travel);
      // a thumb that lands against the start squashes into the wall; one that lands past the end takes the track with it
      const squash = Math.min(0.2, (1.15 * Math.max(0, held === null ? -x.x : 0)) / D);
      const px = Math.max(x.x, -(PAD + R * squash));
      const past = Math.min(16, 0.78 * Math.max(0, px - travel));
      const lead = Math.min(PAD, 0.75 * Math.max(0, -px));
      const speed = clamp(Math.abs(x.v) / (22 * D));
      const off = c * travel;
      const cx = PAD + px + R;
      const amp = Math.max(0, swell.x) * 0.043 * H * (1 + 0.8 * speed);
      const grow = 1 + 0.1 * press.x * (1 - c);
      const sx = grow * (1 + 0.2 * speed) * (1 - squash) * (1 + 0.12 * popX.x);
      const sy = grow * (1 - 0.12 * speed) * (1 + 0.6 * squash) * (1 + 0.12 * popY.x);

      // drawn in at the end of the track, the ring and the words beside it move to the middle together
      el.style.setProperty("--shift", `${(-c * Math.max(0, (width - H - 12 - status.offsetWidth) / 2)).toFixed(2)}px`);
      const l = H / 2 + off - lead;
      track.setAttribute("d", capsule(l, Math.max(l, width - H / 2 + past), H / 2, cx, amp));
      const a = PAD + R + Math.min(off, Math.max(0, px));
      const t = Math.max(a, PAD + R + Math.min(tail.x, Math.max(px, 0)));
      fill.setAttribute("d", capsule(a, t, R, cx, amp * 0.8, Math.max(t, cx)));
      fill.style.opacity = String(clamp(Math.max(px / 6, press.x)));

      thumb.style.transform = `translateX(${px.toFixed(2)}px)`;
      disc.style.transform = `scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
      const fade = (1 - 0.7 * p) * (1 - smooth(0, 1 / 3, c));
      text.style.transform = `translateX(${(12 * p).toFixed(2)}px)`;
      text.style.opacity = String(fade);
      text.style.clipPath = `inset(0 0 0 ${Math.max(0, cx - H - 12 * p).toFixed(1)}px)`; // what the thumb has passed is gone
      status.style.opacity = String(smooth(0.5, 1, c));
      const wait = done ? 0 : smooth(0.45, 0.9, c);
      spin.style.opacity = String(wait);
      mark.style.opacity = String(1 - wait);
      mark.firstElementChild!.setAttribute("d", markOf(clamp(check.x)));
    };

    const lock = () => {
      state = "locked";
      held = null;
      homing = false;
      setPhase("wait");
    };

    const tick = (dt: number) => {
      const to = state === "free" ? (held === null ? 0 : goal < 0 ? (PAD * goal) / (R - goal) : Math.min(goal, travel)) : travel;
      if (held !== null && to >= travel - 0.5) lock(); // the end confirms as it is reached, finger still down
      const flat = still.matches;
      if (flat) for (const [p, v] of [[x, to], [tail, to], [press, state === "free" && held === null ? 0 : 1], [swell, 0]] as const) { p.x = v; p.v = 0; }
      const up = held !== null || state !== "free" || Math.abs(x.x - to) > D * 0.06;
      let moving = !flat && [
        step(x, to, held !== null ? LAW.drag : homing ? LAW.home : LAW.back, dt),
        step(tail, x.x, LAW.tail, dt),
        step(press, up ? 1 : 0, LAW.press, dt),
        step(swell, held !== null ? 1 : 0, LAW.membrane, dt),
      ].some(Boolean);
      if (state === "locked" && Math.abs(x.x - travel) <= D * 0.06) state = "drawn";
      const drawTo = state === "drawn" ? 1 : 0;
      if (flat) draw.x = drawTo;
      else moving = step(draw, drawTo, LAW.draw, dt) || moving;
      if (state === "opening" && draw.x <= 0.09) {
        state = "free";
        homing = moving = true;
        setPhase("idle");
      }
      if (state === "drawn" && live.current.asks && !asked && draw.x > 0.97) {
        asked = true;
        timer = setTimeout(() => live.current.onConfirm(), 320); // long enough to see the ring close
      }
      if (state === "drawn" && !live.current.asks && !done && draw.x > 0.99) {
        done = true;
        setPhase("done");
        if (!flat) { popX.v = 29; popY.v = 18.7; }
        timer = setTimeout(() => live.current.onConfirm(), 700);
      }
      if (flat) check.x = done ? 1 : 0;
      else moving = [step(check, done ? 1 : 0, LAW.mark, dt), step(popX, 0, LAW.popX, dt), step(popY, 0, LAW.popY, dt)].some(Boolean) || moving;
      if (press.x > 0.5 !== clear) setOpen((clear = !clear));
      write();
      return moving;
    };
    const loop = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
      last = now;
      raf = tick(dt) || held !== null ? requestAnimationFrame(loop) : 0;
      if (!raf) last = 0;
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(loop); };

    hand.current = {
      press: (from) => { if (state !== "free") return; held = from - x.x; goal = x.x; trail = []; homing = false; wake(); },
      move: (to, t) => { if (held === null) return; goal = to - held; trail = [...trail.filter((q) => t - q.t < FLICK.window), { x: to, t }]; },
      end: (t) => {
        if (held === null) return;
        const q = trail.filter((k) => t - k.t < FLICK.window);
        const speed = q.length > 1 ? (q[q.length - 1].x - q[0].x) / Math.max(1, q[q.length - 1].t - q[0].t) : 0;
        if (goal > travel * FAR || (goal > travel * FLICK.from && speed > FLICK.speed)) lock();
        held = null;
        wake();
      },
      confirm: () => { if (state === "free") { lock(); homing = true; wake(); } },
      reopen: () => { if (state === "drawn") { state = "opening"; asked = false; wake(); } },
    };
    const size = new ResizeObserver(() => { width = el.offsetWidth; travel = Math.max(1, width - H); if (state !== "free") x.x = tail.x = travel; write(); });
    size.observe(el);
    write();
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); size.disconnect(); hand.current = null; };
  }, []);

  // called off: the ring opens into the track again and the thumb goes home
  const was = useRef(waiting);
  useEffect(() => {
    if (was.current && !waiting) hand.current?.reopen();
    was.current = waiting;
  }, [waiting]);

  /** The phone is drawn scaled, so the finger's place is turned back into the phone's own points */
  const at = (e: PointerEvent) => e.clientX / (root.current!.getBoundingClientRect().width / root.current!.offsetWidth || 1);
  return (
    <div ref={root} className={s.slide} data-open={open || undefined} data-phase={phase}>
      <div className={s.slideBody}>
        <svg className={s.slideShape} aria-hidden><path data-part="track" /></svg>
        <span className={s.slideText} data-part="text" aria-hidden><b>{label}</b></span>
        <svg className={s.slideShape} aria-hidden><path data-part="fill" /></svg>
        <span className={s.slideStatus} data-part="status" role="status">{phase === "wait" ? waitLabel : phase === "done" ? doneLabel : ""}</span>
        <button
          type="button"
          data-part="thumb"
          aria-label={label}
          disabled={phase !== "idle"}
          onClick={(e) => e.detail === 0 && hand.current?.confirm()}
          onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); hand.current?.press(at(e)); }}
          onPointerMove={(e) => hand.current?.move(at(e), e.timeStamp)}
          onPointerUp={(e) => hand.current?.end(e.timeStamp)}
          onPointerCancel={(e) => hand.current?.end(e.timeStamp)}
        >
          <span className={s.slideDisc} data-part="disc" aria-hidden>
            <svg data-part="mark" viewBox="0 0 24 24"><path /></svg>
            <i data-part="spin"><svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-6.22-8.56" /></svg></i>
          </span>
        </button>
      </div>
    </div>
  );
}
