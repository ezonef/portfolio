"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { ThinkingOrb } from "thinking-orbs";
import { FigmaIcon } from "../product/AiChat";
import { Popover, RootEl, SearchPick } from "../product/ui";
import { ContextMenu } from "./AiPage";
import { Composer, Messages, type Size } from "./Chat";
import { useAi, type Thread } from "./store";
import styles from "./ai.module.css";

/** Rows of the dashboard grid → small (answers pop up over the dashboard) or tall (a chat in place) */
export const sizeFor = (rows: number): Size => (rows <= 4 ? "s" : "l");

const PANEL_W = 624;
const GAP = 10;

/**
 * The answer of a small widget: a panel under the widget, over the dashboard, with the whole conversation.
 * It follows the widget while the dashboard scrolls and closes on Escape, the cross, or a click elsewhere.
 */
function AnswerPanel({ anchor, thread, closing, onClose, onGone }: { anchor: HTMLElement; thread: Thread; closing: boolean; onClose: () => void; onGone: () => void }) {
  const ai = useAi();
  const root = useContext(RootEl);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; max: number; origin: string } | null>(null);
  // Once the buyer drags it by the header, it stays where it was put instead of following the widget
  const dragged = useRef(false);
  const [moving, setMoving] = useState(false);

  const place = useCallback(() => {
    if (!root || dragged.current) return;
    const r = root.getBoundingClientRect();
    const scale = r.width / root.offsetWidth || 1;
    const a = anchor.getBoundingClientRect();
    const W = root.offsetWidth;
    const H = root.offsetHeight;
    const right = (a.right - r.left) / scale;
    const top = (a.top - r.top) / scale;
    const bottom = (a.bottom - r.top) / scale;
    const x = Math.max(8, Math.min(W - PANEL_W - 8, right - PANEL_W + 8));
    // Below the widget when there is room, otherwise over it from the top of the free space
    const below = H - bottom - GAP - 8;
    const above = top - GAP - 8;
    const under = below >= 320 || below >= above;
    const y = under ? bottom + GAP : 8;
    // It grows from the widget's corner: the top right when it opens under the widget
    const ox = Math.max(0, Math.min(PANEL_W, right - x - 24));
    setPos({ x, y, max: under ? below : above, origin: `${ox}px ${under ? "0" : "100%"}` });
  }, [anchor, root]);

  useLayoutEffect(place, [place]);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      const t = e.target as globalThis.Node;
      if (!ref.current?.contains(t) && !anchor.contains(t)) onClose();
    };
    // Esc closes the panel only, not the case player around the prototype
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), onClose());
    document.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key, true);
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
    };
  }, [anchor, onClose, place]);

  const drag = (e: ReactPointerEvent<HTMLElement>) => {
    if (!root || !pos || e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    const scale = root.getBoundingClientRect().width / root.offsetWidth || 1;
    const start = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
    const W = root.offsetWidth;
    const H = root.offsetHeight;
    const h = ref.current?.offsetHeight ?? 0;
    dragged.current = true;
    setMoving(true);
    const move = (ev: PointerEvent) => {
      const x = Math.max(8, Math.min(W - PANEL_W - 8, start.px + (ev.clientX - start.x) / scale));
      const y = Math.max(8, Math.min(H - Math.min(h, 52) - 8, start.py + (ev.clientY - start.y) / scale));
      setPos((p) => p && { ...p, x, y, max: H - y - 8 });
    };
    const up = () => {
      setMoving(false);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  if (!root) return null;
  return createPortal(
    <div
      ref={ref}
      className={styles.panel}
      role="dialog"
      aria-label={thread.title}
      data-closing={closing || undefined}
      data-dragged={moving || undefined}
      onTransitionEnd={(e) => closing && e.target === e.currentTarget && e.propertyName === "opacity" && onGone()}
      style={{ left: pos?.x ?? 0, top: pos?.y ?? 0, width: PANEL_W, maxHeight: pos?.max, transformOrigin: pos?.origin, visibility: pos ? undefined : "hidden" }}
    >
      <header onPointerDown={drag}>
        <h3>{thread.title}</h3>
        <button type="button" className={styles.panelBtn} aria-label="Open in the AI page" onClick={() => (ai.open(thread.id), ai.setView("ai"), onClose())}>
          <FigmaIcon name="external" />
        </button>
        <button type="button" className={styles.panelBtn} aria-label="Close" onClick={onClose}>
          <FigmaIcon name="x" />
        </button>
      </header>
      <Messages thread={thread} size="pop" />
    </div>,
    root,
  );
}

/**
 * The AI as one widget among the dashboard's. Small, it is the input and the options of the last answer,
 * and answers open in a panel over the dashboard; tall, it is the whole conversation in place.
 */
export function AiWidget({ rows }: { rows: number }) {
  const ai = useAi();
  const thread = ai.threads.find((t) => t.id === ai.widgetChat)!;
  const size = sizeFor(rows);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // Closing plays the exit first; the panel leaves the page once it has faded
  const [closing, setClosing] = useState(false);
  const close = useCallback(() => setClosing(true), []);
  const gone = useCallback(() => (setOpen(false), setClosing(false)), []);
  const show = () => (setOpen(true), setClosing(false));
  // If the fade never reports its end (a background tab), the panel still leaves
  useEffect(() => {
    if (!closing) return;
    const t = setTimeout(gone, 260);
    return () => clearTimeout(t);
  }, [closing, gone]);
  const lastQuestion = [...thread.msgs].reverse().find((m) => m.from === "user")?.text;
  const anchor = box.current?.closest<HTMLElement>("[data-widget]") ?? box.current;
  // Context opens the list of widgets, accounts and creatives; the pointer button picks them on the dashboard
  const [ctxEl, setCtxEl] = useState<HTMLElement | null>(null);
  const pick = () => (setCtxEl(null), ai.setPicking(ai.picking === thread.id ? null : thread.id));
  return (
    <div ref={box} className={styles.widget} data-size={size}>
      {size === "l" ? (
        thread.msgs.length ? (
          <Messages thread={thread} size="l" />
        ) : (
          // A new chat looks like the empty chat on the AI page
          <div className={`${styles.empty} ${styles.sideEmpty}`}>
            <ThinkingOrb state="working" size={64} theme="auto" aria-hidden="true" />
            <h2>What should I read for you?</h2>
            <p>Add a widget or a few rows as context. I connect the metrics that move together; you decide what to do.</p>
          </div>
        )
      ) : (
        <div className={styles.widgetTop}>
          {lastQuestion && (
            <button type="button" className={styles.lastAsk} aria-expanded={open && !closing} onClick={() => (open && !closing ? close() : show())}>
              <span>{lastQuestion}</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>
      )}
      <Composer thread={thread} size={size} contextOpen={!!ctxEl} onContext={(el) => setCtxEl(ctxEl ? null : el)} onPick={pick} onSent={() => size === "s" && show()} />
      {ctxEl && <ContextMenu anchor={ctxEl} thread={thread.id} onClose={() => setCtxEl(null)} onPickOnDashboard={pick} />}
      {open && size === "s" && anchor && <AnswerPanel anchor={anchor} thread={thread} closing={closing} onClose={close} onGone={gone} />}
    </div>
  );
}

/** The tall widget's header: the chat's name, renamed in place like on the AI page */
export function AiWidgetTitle() {
  const ai = useAi();
  const thread = ai.threads.find((t) => t.id === ai.widgetChat)!;
  const [renaming, setRenaming] = useState(false);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const chats = ai.threads.filter((t) => t.msgs.length);
  const switcher = (
    <>
      <button type="button" className={styles.widgetSwitch} aria-label="Switch chat" aria-haspopup="menu" aria-expanded={!!menu} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => setMenu(menu ? null : e.currentTarget)}>
        <ChevronDown size={16} />
      </button>
      {/* A new empty chat in the widget; the old one stays in the list */}
      <button type="button" className={styles.widgetSwitch} aria-label="New chat" title="New chat" onPointerDown={(e) => e.stopPropagation()} onClick={() => (ai.setWidgetChat(ai.createChat()), setMenu(null))}>
        <FigmaIcon name="plus" />
      </button>
      {menu && (
        <Popover anchor={menu} onClose={() => setMenu(null)} width={260}>
          <SearchPick items={chats.map((t) => ({ id: t.id, label: t.title }))} selected={thread.id} onPick={(id) => (ai.setWidgetChat(id), setMenu(null))} placeholder="Search chats..." />
        </Popover>
      )}
    </>
  );
  return renaming ? (
    <input
      autoFocus
      className={styles.widgetRename}
      defaultValue={thread.title}
      aria-label="Chat name"
      onFocus={(e) => e.currentTarget.select()}
      onPointerDown={(e) => e.stopPropagation()}
      onBlur={(e) => (ai.rename(thread.id, e.currentTarget.value), setRenaming(false))}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setRenaming(false);
      }}
    />
  ) : (
    <>
      <button type="button" className={styles.widgetTitle} title="Rename" onClick={() => setRenaming(true)}>
        {thread.title}
      </button>
      {switcher}
    </>
  );
}
