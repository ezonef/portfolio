"use client";

import { Calendar, Camera, Clock, Compass, Image as ImageIcon, Mail, Map, MessageCircle, Music, Phone as PhoneIcon, Plus, Search, Settings, StickyNote, Wallet } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { NEWS, assetById, money, portfolioDay, portfolioValue, series } from "./data";
import { useStore, type WidgetKind } from "./store";
import { AppIcon, Change, Mark, Pill, Sheet, Sparkline, cx } from "./ui";
import s from "./stockscoop.module.css";

/** Other apps on the Home Screen: plain glyphs on colour, so StockScoop is the one that stands out */
const APPS: { name: string; icon: ReactNode; bg: string }[] = [
  { name: "Mail", icon: <Mail />, bg: "#3d8ef0" },
  { name: "Calendar", icon: <Calendar />, bg: "#f2f2f2" },
  { name: "Photos", icon: <ImageIcon />, bg: "#f6c445" },
  { name: "Camera", icon: <Camera />, bg: "#8e8e93" },
  { name: "Maps", icon: <Map />, bg: "#5cc27a" },
  { name: "Clock", icon: <Clock />, bg: "#1c1c1e" },
  { name: "Notes", icon: <StickyNote />, bg: "#f7d35a" },
  { name: "Wallet", icon: <Wallet />, bg: "#232325" },
  { name: "Music", icon: <Music />, bg: "#f2485e" },
  { name: "Compass", icon: <Compass />, bg: "#2c2c2e" },
  { name: "Settings", icon: <Settings />, bg: "#8e8e93" },
];
const DOCK: { name: string; icon: ReactNode; bg: string }[] = [
  { name: "Phone", icon: <PhoneIcon />, bg: "#4cd964" },
  { name: "Messages", icon: <MessageCircle />, bg: "#34c759" },
  { name: "Browser", icon: <Compass />, bg: "#2f7cf6" },
  { name: "Music", icon: <Music />, bg: "#f2485e" },
];

const WIDGET_INFO: Record<WidgetKind, { title: string; note: string; size: "small" | "medium" }> = {
  portfolio: { title: "Portfolio", note: "Your total and today’s change", size: "small" },
  watchlist: { title: "Watchlist", note: "Three assets you follow, live", size: "medium" },
  news: { title: "Top news", note: "The most important story for your assets", size: "medium" },
};

/** The widgets themselves. A tap opens the app where the widget points */
export function Widget({ kind, onOpen }: { kind: WidgetKind; onOpen?: () => void }) {
  const value = portfolioValue();
  const day = portfolioDay();
  const body = (() => {
    if (kind === "portfolio")
      return (
        <>
          <span className={s.wHead}>
            <AppIcon size={18} /> Portfolio
          </span>
          <span className={s.wValue}>{money(value, 0)}</span>
          <Change value={day} text={`${money(Math.abs(day), 0)} today`} />
          <Sparkline data={series(9, 30, value, 0.03)} up={day >= 0} w={130} h={34} />
        </>
      );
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
                <Sparkline data={series(a.seed, 24, a.price)} up={a.change >= 0} w={70} h={20} />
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

function AppTile({ name, icon, bg, editing, onClick }: { name: string; icon: ReactNode; bg: string; editing: boolean; onClick?: (el: HTMLElement) => void }) {
  return (
    <button type="button" className={cx(s.tile, editing && s.jiggle)} onClick={(e) => onClick?.(e.currentTarget)} aria-label={name} tabIndex={onClick ? 0 : -1} data-inert={!onClick || undefined}>
      <span className={s.tileIcon} style={{ background: bg, color: bg === "#f2f2f2" || bg === "#f7d35a" || bg === "#f6c445" ? "#1c1c1e" : "#fff" }}>
        {icon}
      </span>
      <span className={s.tileName}>{name}</span>
    </button>
  );
}

/** The widget gallery, as iOS shows it: a preview per size, swipe through, add */
function Gallery({ onClose }: { onClose: () => void }) {
  const { s: st, set } = useStore();
  const kinds: WidgetKind[] = ["portfolio", "watchlist", "news"];
  const [i, setI] = useState(0);
  const kind = kinds[i];
  const placed = st.widgets.includes(kind);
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
        {kinds.map((k, j) => (
          <button key={k} type="button" role="tab" aria-selected={j === i} aria-label={WIDGET_INFO[k].title} onClick={() => setI(j)} />
        ))}
      </div>
      <div className={s.sheetActions}>
        <Pill block disabled={placed} onClick={() => set((p) => ({ widgets: [...p.widgets, kind], gallery: false }))} icon={<Plus size={18} strokeWidth={2.6} />}>
          {placed ? "On Home Screen" : "Add Widget"}
        </Pill>
      </div>
    </Sheet>
  );
}

export function Springboard() {
  const { s: st, set } = useStore();
  const screen = useRef<HTMLDivElement>(null);
  const press = useRef<ReturnType<typeof setTimeout>>(undefined);

  const open = (el: Element | null, patch: Parameters<typeof set>[0] = {}) => {
    const box = screen.current?.getBoundingClientRect();
    const r = el?.getBoundingClientRect();
    const origin = box && r ? { x: (r.left + r.width / 2 - box.left) / box.width, y: (r.top + r.height / 2 - box.top) / box.height } : st.origin;
    set((p) => ({ inApp: true, screen: p.onboarded ? "main" : "splash", origin, editing: false, gallery: false, ...(typeof patch === "function" ? patch(p) : patch) }));
  };
  // Hold on the wallpaper to edit the Home Screen, as on iOS
  const hold = () => {
    press.current = setTimeout(() => set({ editing: true }), 550);
  };
  const release = () => clearTimeout(press.current);

  return (
    <div ref={screen} className={s.springboard} data-ink="light" onPointerDown={(e) => e.target === e.currentTarget && hold()} onPointerUp={release} onPointerLeave={release}>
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
      <div className={s.grid} onPointerDown={(e) => e.target === e.currentTarget && hold()}>
        {st.widgets.map((w) => (
          <div key={w} className={cx(s.widgetSlot, WIDGET_INFO[w].size === "medium" && s.widgetSlotWide, st.editing && s.jiggle)}>
            <Widget kind={w} onOpen={st.editing ? undefined : () => open(screen.current, w === "news" ? { tab: "news" } : { tab: "home" })} />
            {st.editing && (
              <button type="button" className={s.removeBadge} aria-label={`Remove ${WIDGET_INFO[w].title} widget`} onClick={() => set((p) => ({ widgets: p.widgets.filter((x) => x !== w) }))}>
                −
              </button>
            )}
          </div>
        ))}
        {APPS.slice(0, 6).map((a) => <AppTile key={a.name} {...a} editing={st.editing} />)}
        <button type="button" className={cx(s.tile, st.editing && s.jiggle)} onClick={(e) => (st.editing ? undefined : open(e.currentTarget.querySelector("svg")))} aria-label="StockScoop" data-hint="each">
          <span className={s.tileIcon}>
            <AppIcon size={62} />
          </span>
          <span className={s.tileName}>StockScoop</span>
        </button>
        {APPS.slice(6).map((a) => <AppTile key={a.name} {...a} editing={st.editing} />)}
      </div>
      <div className={s.searchPill} aria-hidden>
        <Search size={13} strokeWidth={2.6} /> Search
      </div>
      <div className={cx(s.glass, s.dock)}>
        {DOCK.map((a) => <AppTile key={a.name} {...a} editing={st.editing} />)}
      </div>
      {st.gallery && <Gallery onClose={() => set({ gallery: false })} />}
    </div>
  );
}
