"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { refreshPrices } from "./data";
import { useStore } from "./store";
import { LayerHost } from "./ui";
import s from "./stockscoop.module.css";

/** How far to pull, in points, and how much room the light keeps while it works */
const FAR = 92;
const HOLD = 104;
/** When the prices turn over, and when the light leaves */
const READY = 1900;
const END = 2700;

/** Pull the page down from its very top to refresh it, as anywhere in iOS. The light follows the finger in, thinks for a moment while the
 *  prices are read, and leaves as the numbers turn over. It goes first in a Page, or in the head at the top of one, which then stretches: it is also the room that opens above the content */
export function PullRefresh({ onDark }: { /** The top of the page is dark in both themes, as on Home */ onDark?: boolean }) {
  const { set } = useStore();
  const host = useContext(LayerHost);
  const room = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const power = useRef(0); // how strong the light is now, 0 to 1
  const [shown, setShown] = useState(false);
  const [working, setWorking] = useState(false);
  const busy = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const open = (y: number, glide = false) => {
    const el = room.current;
    if (!el) return;
    el.style.transition = glide ? "height 460ms cubic-bezier(0.22, 1, 0.36, 1)" : "none";
    el.style.height = `${y}px`;
    el.closest(`.${s.page}`)?.toggleAttribute("data-pulled", y > 0);
    power.current = Math.min(1, y / FAR);
    light.current?.style.setProperty("--power", String(power.current));
  };
  const later = (f: () => void, ms: number) => timers.current.push(setTimeout(f, ms));
  const close = () => {
    open(0, true);
    later(() => (busy.current || (setShown(false), setWorking(false))), 520);
  };
  const run = () => {
    if (busy.current) return;
    busy.current = true;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setShown(true);
    setWorking(true);
    open(HOLD, true);
    later(() => (refreshPrices(), set((p) => ({ tick: p.tick + 1 }))), READY);
    later(() => ((busy.current = false), close()), END);
  };
  const act = useRef({ open, close, run });
  act.current = { open, close, run };

  useEffect(() => {
    const page = room.current?.closest<HTMLElement>(`.${s.page}`);
    if (!page) return;
    const k = () => page.getBoundingClientRect().width / page.offsetWidth || 1;
    let from: { x: number; y: number } | null = null;
    let pull = 0;
    let mine = false;
    const to = (raw: number) => {
      // it gives less the further it goes
      pull = raw <= 0 ? 0 : 190 * (1 - Math.exp(-raw / 190));
      setShown(true);
      act.current.open(pull);
    };
    const drop = () => {
      const enough = pull >= FAR;
      pull = 0;
      if (enough) act.current.run();
      else act.current.close();
    };
    const start = (x: number, y: number, target: EventTarget | null) => {
      mine = false;
      from = busy.current || page.scrollTop > 0 || (target as HTMLElement).closest("input, textarea, [role=slider]") ? null : { x, y };
    };
    const move = (x: number, y: number, e: Event) => {
      if (!from) return;
      const dy = (y - from.y) / k();
      if (!mine) {
        const dx = Math.abs(x - from.x) / k();
        if (Math.max(dx, Math.abs(dy)) < 8) return;
        if (dy < 0 || dx > dy || page.scrollTop > 0) return void (from = null);
        mine = true;
      }
      if (e.cancelable) e.preventDefault();
      to(dy - 8);
    };
    const stop = () => {
      from = null;
      if (!mine) return;
      mine = false;
      drop();
      // letting go over a button is the end of the pull, not a tap on it
      const eat = (e: Event) => (e.preventDefault(), e.stopPropagation());
      window.addEventListener("click", eat, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", eat, { capture: true }), 50);
    };
    const ts = (e: TouchEvent) => start(e.touches[0].clientX, e.touches[0].clientY, e.target);
    const tm = (e: TouchEvent) => move(e.touches[0].clientX, e.touches[0].clientY, e);
    const md = (e: MouseEvent) => !e.button && start(e.clientX, e.clientY, e.target);
    const mm = (e: MouseEvent) => (e.buttons ? move(e.clientX, e.clientY, e) : stop());
    // a trackpad or a wheel: only a scroll that began at the top pulls, not the end of a long one
    let raw = 0;
    let last = 0;
    let fresh = false;
    let rest: ReturnType<typeof setTimeout>;
    const wheel = (e: WheelEvent) => {
      if (e.timeStamp - last > 180) {
        fresh = page.scrollTop <= 0;
        raw = 0;
      }
      last = e.timeStamp;
      if (!fresh || busy.current || page.scrollTop > 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.deltaY > 0 && !raw) return void (fresh = false);
      e.preventDefault();
      raw = Math.max(0, raw - e.deltaY * 0.6);
      to(raw);
      clearTimeout(rest);
      rest = setTimeout(() => ((raw = 0), (fresh = false), drop()), 170);
    };
    page.addEventListener("touchstart", ts, { passive: true });
    page.addEventListener("touchmove", tm, { passive: false });
    page.addEventListener("touchend", stop);
    page.addEventListener("touchcancel", stop);
    page.addEventListener("mousedown", md);
    window.addEventListener("mousemove", mm);
    window.addEventListener("mouseup", stop);
    page.addEventListener("wheel", wheel, { passive: false });
    return () => {
      clearTimeout(rest);
      page.removeEventListener("touchstart", ts);
      page.removeEventListener("touchmove", tm);
      page.removeEventListener("touchend", stop);
      page.removeEventListener("touchcancel", stop);
      page.removeEventListener("mousedown", md);
      window.removeEventListener("mousemove", mm);
      window.removeEventListener("mouseup", stop);
      page.removeEventListener("wheel", wheel);
    };
  }, []);

  return (
    <div ref={room} className={s.pullRoom}>
      {/* the same thing without the gesture */}
      <button type="button" className={s.pullKey} onClick={run}>Refresh</button>
      {host && shown && createPortal(
        <div ref={(el) => { light.current = el; el?.style.setProperty("--power", String(power.current)); }} className={s.aiLight} data-busy={working || undefined} data-on-dark={onDark || undefined}>
          <span className={s.aiEdge} aria-hidden><i /></span>
          <span className={s.aiEdge} aria-hidden><i /></span>
          <span className={s.aiCloud} aria-hidden><i /><i /><i /><i /></span>
          <span className={s.aiSay}><span role="status">{working && "Updating"}</span><span aria-hidden><i /><i /><i /></span></span>
        </div>,
        host,
      )}
    </div>
  );
}
