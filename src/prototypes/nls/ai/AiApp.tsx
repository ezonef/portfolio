"use client";

import { Aperture, BarChart3, ChevronDown, Ellipsis, Inbox, Search, Settings } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { ThinkingOrb } from "thinking-orbs";
import { FlagUS, Logo } from "../product/App";
import { Dashboard } from "../product/Dashboard";
import type { OpenDash } from "../product/Dashboards";
import { ACCOUNTS } from "../product/data";
import { Avatar, Popover, RootEl } from "../product/ui";
import { AiChat } from "../product/AiChat";
import { Customize, useTheme } from "../product/Customize";
import { AiPage, ContextMenu } from "./AiPage";
import { Composer, CtxChip, Messages } from "./Chat";
import { AiProvider, useAi, type View } from "./store";
import ps from "../product/product.module.css";
import styles from "./ai.module.css";

const DASH: OpenDash = { id: "ai-overview", title: "Campaign overview", template: "ai", account: null };

/**
 * Shown over the dashboard while context is picked: only what is picked this time (what was already in stays out),
 * and the way back. Past three, the rest fold into +N, listed on hover with a way to take each out.
 */
function PickBar({ onDone }: { onDone: () => void }) {
  const ai = useAi();
  const t = ai.threads.find((x) => x.id === ai.picking);
  // What the chat had when picking started; the bar mounts with the picking
  const [before] = useState(() => new Set(t?.ctx.map((c) => c.id) ?? []));
  if (!t) return null;
  const picked = t.ctx.filter((c) => !before.has(c.id));
  const rest = picked.slice(3);
  return (
    <div className={styles.pickBar} role="status">
      <span className={styles.pickHint}>{picked.length ? `${picked.length} picked` : "Click a widget or a table row"}</span>
      <div className={styles.pickChips}>
        {picked.slice(0, 3).map((c) => <CtxChip key={c.id} c={c} onRemove={() => ai.removeCtx(t.id, c.id)} />)}
      </div>
      {!!rest.length && (
        <span className={styles.pickMoreWrap}>
          <button type="button" className={styles.pickMore} aria-label={`${rest.length} more picked`}>+{rest.length}</button>
          <span className={styles.pickMorePop} role="list">
            {rest.map((c) => <CtxChip key={c.id} c={c} onRemove={() => ai.removeCtx(t.id, c.id)} />)}
          </span>
        </span>
      )}
      <button type="button" className={styles.pickDone} onClick={onDone}>Done</button>
    </div>
  );
}

/** The NLS AI side panel, filled with the live chats: the empty one asks "How can I help?", a chat shows its messages */
/** The NLS AI side panel, filled with live chats. It always opens on a new empty chat, like the AI page's */
function SidePanel({ onClose, onExpand }: { onClose: () => void; onExpand: () => void }) {
  const ai = useAi();
  const [chatId, setChatId] = useState<string | null>(null);
  const [ctxEl, setCtxEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setChatId(ai.createChat());
    // Only when the panel opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const thread = ai.threads.find((t) => t.id === chatId);
  if (!thread) return null;
  const chats = ai.threads.filter((t) => t.msgs.length && t.id !== "widget").map((t) => ({ id: t.id, title: t.title }));
  const pick = () => (setCtxEl(null), ai.setPicking(ai.picking === thread.id ? null : thread.id));
  return (
    <AiChat
      onClose={onClose}
      chats={chats}
      title={thread.msgs.length ? thread.title : "New Chat"}
      onPick={setChatId}
      onNew={() => thread.msgs.length && setChatId(ai.createChat())}
      onExpand={() => (ai.open(thread.id), onExpand())}
    >
      <div className={styles.sideThread}>
        {thread.msgs.length ? (
          <Messages thread={thread} size="pop" />
        ) : (
          <div className={`${styles.empty} ${styles.sideEmpty}`}>
            <ThinkingOrb state="working" size={64} theme="auto" aria-hidden="true" />
            <h2>What should I read for you?</h2>
            <p>Add a widget or a few rows as context. I connect the metrics that move together; you decide what to do.</p>
          </div>
        )}
        <Composer thread={thread} size="pop" contextOpen={!!ctxEl} onContext={(el) => setCtxEl(ctxEl ? null : el)} onPick={pick} />
        {ctxEl && <ContextMenu anchor={ctxEl} thread={thread.id} onClose={() => setCtxEl(null)} onPickOnDashboard={pick} />}
      </div>
    </AiChat>
  );
}

function Shell({ skill }: { skill: boolean }) {
  const ai = useAi();
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const { view, setView } = ai;
  // The top bar's AI button opens the NLS side panel over whatever is open, without leaving it
  const [panel, setPanel] = useState(false);
  // Picking for the chat page sends the buyer to the dashboard and back to the chat when done
  const [returnTo, setReturnTo] = useState<View | null>(null);
  // Settings in the rail: the same window as in NLS, which sections the rail shows and the theme
  const [customizing, setCustomizing] = useState(false);
  const [moreEl, setMoreEl] = useState<HTMLElement | null>(null);
  const [railHidden, setRailHidden] = useState<Set<string>>(() => new Set());
  const [theme, setTheme] = useTheme();
  const [systemDark, setSystemDark] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => setSystemDark(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const dark = theme === "dark" || (theme === "auto" && systemDark);
  const rail: { id: View; label: string; icon: ReactNode }[] = [
    { id: "dashboard", label: "Dashboards", icon: <BarChart3 size={18} /> },
    { id: "ai", label: "AI", icon: <Aperture size={18} /> },
  ];
  const done = () => {
    ai.setPicking(null);
    if (returnTo) setView(returnTo);
    setReturnTo(null);
  };
  return (
    <div ref={setRoot} className={ps.app} data-theme={dark ? "dark" : "light"}>
      <RootEl.Provider value={root}>
        <header className={ps.topbar}>
          <span className={ps.logo}><Logo /></span>
          <div className={ps.campaign}><FlagUS /> Campaign <ChevronDown size={14} /></div>
          <div className={ps.topSearch}>
            <Search size={15} /> Search <span><kbd>Ctrl</kbd> + <kbd>k</kbd></span>
          </div>
          <div className={ps.topTools}>
            <button type="button" className={ps.aiBtn} aria-label="AI assistant" aria-expanded={panel && view !== "ai"} disabled={view === "ai"} onClick={() => setPanel(!panel)}>
              <ThinkingOrb state="working" size={20} theme="auto" speed={0.85} aria-hidden="true" />
            </button>
            <span className={ps.inbox}><Inbox size={17} /></span>
            <Avatar text="GF" size={30} />
          </div>
        </header>
        <div className={ps.body}>
          <nav className={ps.rail} aria-label="Sections">
            <div className={ps.railTop}>
              {rail.filter((r) => !railHidden.has(r.id)).map((r) => (
                <button key={r.id} type="button" className={ps.railItem} aria-current={view === r.id ? "page" : undefined} onClick={() => (done(), setView(r.id))}>
                  {r.icon}
                  <span>{r.label}</span>
                </button>
              ))}
              {/* More, as in NLS: with sections hidden it lists them first, with the way to the menu settings below */}
              <button type="button" className={ps.railItem} aria-expanded={customizing || !!moreEl} onClick={(e) => (railHidden.size ? setMoreEl(moreEl ? null : e.currentTarget) : setCustomizing(true))}>
                <Ellipsis size={18} />
                <span>More</span>
              </button>
            </div>
          </nav>
          <main className={ps.surface}>
            <div className={ps.surfaceMain}>
              <div className={ps.content}>
                <div className={ps.viewBox} hidden={view !== "dashboard"}>
                  <Dashboard dash={DASH} accounts={ACCOUNTS.map((a) => a.name)} />
                  {ai.picking && <PickBar onDone={done} />}
                </div>
                {view === "ai" && <AiPage startSkill={skill} onPickOnDashboard={(id) => (ai.setPicking(id), setReturnTo("ai"), setView("dashboard"))} />}
              </div>
            </div>
            {/* On the AI page the chat is already open, so the side panel stays shut */}
            {panel && view !== "ai" && <SidePanel onClose={() => setPanel(false)} onExpand={() => (setPanel(false), setView("ai"))} />}
          </main>
        </div>
        {moreEl && (
          <Popover anchor={moreEl} onClose={() => setMoreEl(null)} width={300}>
            <div className={ps.moreGrid}>
              {rail.filter((r) => railHidden.has(r.id)).map((r) => (
                <button key={r.id} type="button" onClick={() => (done(), setView(r.id), setMoreEl(null))}>
                  <span>{r.icon}</span>
                  {r.label}
                </button>
              ))}
            </div>
            <button type="button" className={ps.moreCustomize} onClick={() => (setMoreEl(null), setCustomizing(true))}>
              <Settings size={16} /> Customize menu
            </button>
          </Popover>
        )}
        {customizing && (
          <Customize
            items={rail.map((r) => ({ id: r.id, label: r.label, icon: r.icon }))}
            hidden={railHidden}
            setHidden={setRailHidden}
            theme={theme}
            setTheme={setTheme}
            onClose={() => setCustomizing(false)}
          />
        )}
      </RootEl.Provider>
    </div>
  );
}

export function NlsAi({ view = "ai", picking = false, skill = false, thread }: { view?: View; picking?: boolean; skill?: boolean; thread?: string }) {
  return (
    <AiProvider picking={picking ? "widget" : null} thread={thread} view={view}>
      <Shell skill={skill} />
    </AiProvider>
  );
}

export const AiChatScreen = () => <NlsAi />;
export const AiContextScreen = () => <NlsAi view="dashboard" picking />;
export const AiWidgetScreen = () => <NlsAi view="dashboard" />;
export const AiSkillScreen = () => <NlsAi skill />;
