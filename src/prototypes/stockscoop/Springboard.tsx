"use client";

import { Plus } from "lucide-react";
import { useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { ASSETS, NEWS, assetById, money, series, moved } from "./data";
import { dayOf, totalOf } from "./positions";
import { useStore, type WidgetKind } from "./store";
import { feedOf } from "./AddSource";
import { AppIcon, Change, Mark, Pill, Sheet, Sparkline, cx } from "./ui";
import s from "./stockscoop.module.css";

const WIDGET_INFO: Record<WidgetKind, { title: string; note: string; size: "small" | "medium" }> = {
  portfolio: { title: "Portfolio", note: "Your total and today’s change", size: "small" },
  mover: { title: "Top mover", note: "The asset you follow that moved most today", size: "small" },
  watchlist: { title: "Watchlist", note: "Three assets you follow, live", size: "medium" },
  news: { title: "Top news", note: "The most important story for your assets", size: "medium" },
};
const KINDS = Object.keys(WIDGET_INFO) as WidgetKind[];
/** The asset that moved most today, in either direction */
const topMover = () => [...ASSETS].sort((x, y) => Math.abs(y.change) - Math.abs(x.change))[0];

/** The widgets themselves. A tap opens the app where the widget points */
export function Widget({ kind, onOpen }: { kind: WidgetKind; onOpen?: () => void }) {
  const { wallets } = useStore().s;
  const body = (() => {
    if (kind === "portfolio") {
      const value = totalOf(wallets);
      const day = dayOf(wallets);
      return (
        <>
          <span className={s.wHead}>
            <AppIcon size={18} /> Portfolio
          </span>
          <span className={s.wValue}>{money(value, 0)}</span>
          <Change value={day} text={`${money(Math.abs(day), 0)} today`} />
          <Sparkline data={series(9, 30, value, 0.03, 0.012)} up={day >= 0} w={130} h={34} />
        </>
      );
    }
    if (kind === "mover") {
      const a = topMover();
      return (
        <>
          <span className={s.wHead}>
            <AppIcon size={18} /> Top mover
          </span>
          <span className={s.wMover}>
            <Mark mark={a.mark} color={a.color} size={30} />
            <b>{a.ticker}</b>
          </span>
          <span className={s.wValue}>{money(a.price)}</span>
          <Change value={a.change} filled />
        </>
      );
    }
    if (kind === "watchlist")
      return (
        <>
          <span className={s.wHead}>
            <AppIcon size={18} /> Watchlist
          </span>
          {["aapl", "nvda", "sol"].map((id) => {
            const a = assetById(id);
            return (
              <span key={id} className={s.wRow}>
                <Mark mark={a.mark} color={a.color} size={22} />
                <b>{a.ticker}</b>
                <Sparkline data={moved(a.seed, 24, a.price, a.change)} up={a.change >= 0} w={70} h={20} />
                <span className={s.wPrice}>{money(a.price)}</span>
                <Change value={a.change} />
              </span>
            );
          })}
        </>
      );
    const n = NEWS[0];
    return (
      <>
        <span className={s.wHead}>
          <AppIcon size={18} /> Top news · {n.ago} ago
        </span>
        <span className={s.wNewsTitle}>{n.title}</span>
        <span className={s.wNewsMeta}>
          <span className={s.prio} data-p={n.priority}>{n.priority}</span> {n.channel} · #{n.tags[0]}
        </span>
      </>
    );
  })();
  const cls = cx(s.widget, WIDGET_INFO[kind].size === "medium" && s.widgetMedium);
  return onOpen ? (
    <button type="button" className={cls} onClick={onOpen} aria-label={`${WIDGET_INFO[kind].title} widget, open StockScoop`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** The widget gallery, as iOS shows it: a preview per size, swipe through, add */
function Gallery({ onClose }: { onClose: () => void }) {
  const { s: st, set } = useStore();
  const [i, setI] = useState(0);
  const kind = KINDS[i];
  const placed = st.pages.some((p) => p.includes(kind));
  const add = () =>
    set((p) => {
      const pages = p.pages.map((x) => [...x]);
      pages[pages.length - 1].push(kind);
      return { pages, gallery: false, page: pages.length };
    });
  return (
    <Sheet title="StockScoop" onClose={onClose}>
      <div className={s.galleryHead}>
        <AppIcon size={56} />
        <p>Widgets show your portfolio and the news that moves it, without opening the app.</p>
      </div>
      <div className={s.galleryStage}>
        <Widget kind={kind} />
      </div>
      <div className={s.galleryInfo}>
        <h3>{WIDGET_INFO[kind].title}</h3>
        <p>{WIDGET_INFO[kind].note}</p>
      </div>
      <div className={s.dots} role="tablist" aria-label="Widget">
        {KINDS.map((k, j) => (
          <button key={k} type="button" role="tab" aria-selected={j === i} aria-label={WIDGET_INFO[k].title} onClick={() => setI(j)} />
        ))}
      </div>
      <div className={s.sheetActions}>
        <Pill block disabled={placed} onClick={add} icon={<Plus size={18} strokeWidth={2.6} />}>
          {placed ? "On Home Screen" : "Add Widget"}
        </Pill>
      </div>
    </Sheet>
  );
}

/**
 * The Home Screen: StockScoop alone on the first page, its widgets on the pages after it.
 * Swipe (or drag, or scroll sideways) between pages; hold the wallpaper to edit.
 */
export function Springboard() {
  const { s: st, set } = useStore();
  const screen = useRef<HTMLDivElement>(null);
  const press = useRef<ReturnType<typeof setTimeout>>(undefined);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const [dx, setDx] = useState(0);
  const wheelLock = useRef(0);
  const count = 1 + st.pages.length;
  const unread = st.onboarded && st.notes.on && st.notes.badge && !st.newsSeen ? feedOf(st).filter((n) => n.priority === "High").length : 0;
  const goPage = (p: number) => set({ page: Math.max(0, Math.min(count - 1, p)) });

  const open = (el: Element | null, patch: Parameters<typeof set>[0] = {}) => {
    if (drag.current?.moved) return;
    const box = screen.current?.getBoundingClientRect();
    const r = el?.getBoundingClientRect();
    const origin = box && r ? { x: (r.left + r.width / 2 - box.left) / box.width, y: (r.top + r.height / 2 - box.top) / box.height } : st.origin;
    set((p) => ({ inApp: true, screen: p.onboarded ? "main" : "splash", origin, editing: false, gallery: false, ...(typeof patch === "function" ? patch(p) : patch) }));
  };

  // Hold to edit; drag sideways to change page. Both start on the same press
  const down = (e: PointerEvent) => {
    if (st.gallery || ((e.target as Element).closest("button") && st.editing)) return;
    drag.current = { x: e.clientX, moved: false };
    press.current = setTimeout(() => !drag.current?.moved && set({ editing: true }), 550);
  };
  const move = (e: PointerEvent) => {
    if (!drag.current) return;
    const d = e.clientX - drag.current.x;
    if (Math.abs(d) > 6) {
      drag.current.moved = true;
      clearTimeout(press.current);
    }
    if (drag.current.moved) setDx(d);
  };
  const up = () => {
    clearTimeout(press.current);
    if (drag.current?.moved) {
      if (dx < -50) goPage(st.page + 1);
      else if (dx > 50) goPage(st.page - 1);
      // the click that follows this release still sees "moved", then the drag is forgotten
      setTimeout(() => (drag.current = null), 0);
    } else drag.current = null;
    setDx(0);
  };
  const wheel = (e: WheelEvent) => {
    if (st.gallery || Math.abs(e.deltaX) < 24 || Math.abs(e.deltaX) < Math.abs(e.deltaY) || Date.now() < wheelLock.current) return;
    wheelLock.current = Date.now() + 500;
    goPage(st.page + (e.deltaX > 0 ? 1 : -1));
  };
  const remove = (pi: number, w: WidgetKind) => set((p) => ({ pages: p.pages.map((x, i) => (i === pi ? x.filter((k) => k !== w) : x)) }));

  return (
    <div ref={screen} className={s.springboard} data-ink="light" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} onWheel={wheel}>
      {st.editing && (
        <div className={s.editBar}>
          <Pill kind="glass" size="s" onClick={() => set({ gallery: true })} icon={<Plus size={16} strokeWidth={2.6} />}>
            Edit
          </Pill>
          <Pill kind="glass" size="s" onClick={() => set({ editing: false, gallery: false })}>
            Done
          </Pill>
        </div>
      )}
      <div className={s.pager} style={{ transform: `translateX(calc(${-st.page * 100}% + ${dx}px))` }} data-dragging={dx !== 0 || undefined}>
        <div className={s.sbPage} aria-hidden={st.page !== 0} inert={st.page !== 0}>
          <div className={s.grid}>
            <button type="button" className={cx(s.tile, st.editing && s.jiggle)} onClick={(e) => (st.editing ? undefined : open(e.currentTarget.querySelector("svg")))} aria-label="StockScoop" data-hint="each">
              <span className={s.tileIcon}>
                <AppIcon size={62} />
              </span>
              {!!unread && <span className={s.tileBadge} aria-label={`${unread} new`}>{unread}</span>}
              <span className={s.tileName}>StockScoop</span>
            </button>
          </div>
        </div>
        {st.pages.map((ws, pi) => (
          <div key={pi} className={s.sbPage} aria-hidden={st.page !== pi + 1} inert={st.page !== pi + 1}>
            <div className={s.grid}>
              {ws.map((w) => (
                <div key={w} className={cx(s.widgetSlot, WIDGET_INFO[w].size === "medium" && s.widgetSlotWide, st.editing && s.jiggle)}>
                  <Widget kind={w} onOpen={st.editing ? undefined : () => open(screen.current, w === "news" ? { tab: "news" } : w === "mover" ? { asset: topMover().id } : { tab: "home" })} />
                  {st.editing && (
                    <button type="button" className={s.removeBadge} aria-label={`Remove ${WIDGET_INFO[w].title} widget`} onClick={() => remove(pi, w)}>
                      −
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className={s.pageDots} role="tablist" aria-label="Home Screen page">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" role="tab" aria-selected={i === st.page} aria-label={i ? `Widgets, page ${i + 1}` : "Apps, page 1"} onClick={() => goPage(i)} data-hint="each" />
        ))}
      </div>
      {st.gallery && <Gallery onClose={() => set({ gallery: false })} />}
    </div>
  );
}
