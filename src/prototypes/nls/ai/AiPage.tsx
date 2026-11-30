"use client";

import { BookOpen, ChevronDown, ChevronRight, LayoutGrid, ListChecks, Plus, Rows3, Search, Settings, SquareMousePointer, Trash2, Users } from "lucide-react";
import { ThinkingOrb } from "thinking-orbs";
import { FlagUS } from "../product/App";
import { useEffect, useRef, useState } from "react";
import { MenuRow, Popover, SearchPick, Toggle, useSubmenu } from "../product/ui";
import { ChipPicker } from "../product/ChipPicker";
import { Composer, CtxChip, Messages } from "./Chat";
import { useAi } from "./store";
import { ROWS, type Ctx } from "./script";
import { SettingsModal, type Section } from "./Settings";
import styles from "./ai.module.css";
import ps from "../product/product.module.css";

/** What can be handed to the AI without leaving the chat: the dashboard's widgets, accounts and single creatives */
export const WIDGET_CTX: Ctx[] = [
  { id: "w-overview", kind: "dashboard", label: "Campaign overview", rows: ROWS.map((r) => r.id) },
  { id: "w-trend", kind: "widget", label: "Spend and revenue by day", rows: ROWS.map((r) => r.id) },
  { id: "w-top", kind: "widget", label: "Top creatives by ROAS", rows: [...ROWS].filter((r) => r.spend).sort((a, b) => b.revenue / b.spend - a.revenue / a.spend).slice(0, 8).map((r) => r.id) },
];
const ACCOUNT_CTX: Ctx[] = [...new Set(ROWS.map((r) => r.account))].map((a) => ({ id: `acc-${a}`, kind: "widget", label: a, rows: ROWS.filter((r) => r.account === a).map((r) => r.id) }));
export const rowCtx = (r: { id: string; name: string }): Ctx => ({ id: `row-${r.id}`, kind: "row", label: r.name, rows: [r.id] });

/** How long a row keeps keyboard focus before its submenu opens on its own */
const DWELL = 2000;

/** The Context button's menu: tick what to read, or go pick it on the dashboard itself */
export function ContextMenu({ anchor, thread, onClose, onPickOnDashboard }: { anchor: HTMLElement; thread: string; onClose: () => void; onPickOnDashboard?: () => void }) {
  const ai = useAi();
  const t = ai.threads.find((x) => x.id === thread)!;
  const [q, setQ] = useState("");
  const has = (id: string) => t.ctx.some((c) => c.id === id);
  const match = (c: Ctx) => c.label.toLowerCase().includes(q.trim().toLowerCase());
  const row = (c: Ctx) => (
    <MenuRow key={c.id} icon={c.kind === "row" ? <Rows3 size={16} /> : <LayoutGrid size={16} />} selected={has(c.id)} onClick={() => ai.addCtx(thread, c)}>
      {c.label}
    </MenuRow>
  );
  const groups = [
    { id: "widgets", label: "Widgets", icon: <LayoutGrid size={16} />, items: WIDGET_CTX },
    { id: "accounts", label: "Accounts", icon: <Users size={16} />, items: ACCOUNT_CTX },
    { id: "creatives", label: "Creatives", icon: <Rows3 size={16} />, items: ROWS.slice(0, 8).map(rowCtx) },
  ] as const;
  type G = (typeof groups)[number]["id"];
  // Each kind of context folds into its own submenu; typing searches across all of them
  const sub = useSubmenu<G>();
  // Opened with → (or a click), the submenu takes focus; opened by hover, it waits for the pointer
  const [viaKeys, setViaKeys] = useState(false);
  // Resting on a row from the keyboard opens its submenu as the pointer would, without taking focus
  const dwell = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(dwell.current), []);
  // The popover is hidden for its first frame while it measures, and a hidden input takes no focus
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const f = requestAnimationFrame(() => search.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(f);
  }, []);
  const close = () => (clearTimeout(dwell.current), sub.close(), onClose());
  // From the submenu's search: close it and hand the keys back to its row
  const back = () => {
    const row = sub.sub?.el;
    sub.close();
    row?.focus();
  };
  const open = groups.find((g) => g.id === sub.sub?.kind);
  const found = q.trim() ? groups.flatMap((g) => g.items.filter(match)) : null;
  return (
    <>
      <Popover anchor={anchor} onClose={close} width={300}>
        <div className={ps.popSearch}>
          <Search size={14} />
          <input ref={search} value={q} onChange={(e) => (setQ(e.target.value), sub.close())} placeholder="Widgets, accounts, creatives" aria-label="Search context" />
        </div>
        {found ? (
          found.length ? found.map(row) : <p className={styles.suggestEmpty}>Nothing matches “{q.trim()}”</p>
        ) : (
          <div
            style={{ display: "contents" }}
            onFocus={(e) => {
              clearTimeout(dwell.current);
              const el = e.target.closest<HTMLElement>("button");
              const kind = el?.dataset.folderKind as G | undefined;
              if (kind && el && sub.sub?.kind !== kind) dwell.current = setTimeout(() => (setViaKeys(false), sub.open(kind, el, true)), DWELL);
            }}
            onBlur={() => clearTimeout(dwell.current)}
            onPointerOver={(e) => {
              const el = (e.target as HTMLElement).closest<HTMLElement>("button");
              const kind = el?.dataset.folderKind as G | undefined;
              if (kind && el) {
                setViaKeys(false);
                sub.open(kind, el);
              } else if (el) sub.leave();
            }}
          >
            {groups.map((g) => {
              const n = g.items.filter((c) => has(c.id)).length;
              return (
                <MenuRow
                  key={g.id}
                  icon={g.icon}
                  folder={{ open: sub.sub?.kind === g.id, onOpen: (el) => (setViaKeys(true), sub.open(g.id, el, true)), kind: g.id }}
                  trailing={<span className={styles.menuValue}>{!!n && <b className={styles.count} aria-label={`${n} in context`}>{n}</b>}<ChevronRight size={15} /></span>}
                  onClick={() => {}}
                >
                  {g.label}
                </MenuRow>
              );
            })}
          </div>
        )}
        {onPickOnDashboard && (
          <>
            <hr className={ps.menuLine} />
            <MenuRow icon={<SquareMousePointer size={16} />} onClick={() => (sub.close(), onPickOnDashboard())}>Pick on the dashboard</MenuRow>
          </>
        )}
      </Popover>
      {open && !found && (
        <Popover
          anchor={sub.sub!.el}
          side
          onClose={sub.close}
          // Reaching the submenu with the pointer hands it the keys: ↑ ↓ Enter and Backspace work in its search
          onPointerEnter={(e) => (sub.stay(), e.currentTarget.querySelector("input")?.focus({ preventScroll: true }))}
          width={300}
        >
          <ContextGroup key={open.id} thread={thread} label={open.label} items={[...open.items]} focus={viaKeys} onBack={back} />
        </Popover>
      )}
    </>
  );
}

/**
 * One kind of context in its submenu: the shared chip picker (what is in sits in the search as badges and
 * leaves the list; ↑ ↓ walk badges and rows, Enter adds, Backspace takes off, ← → go back), then Select all
 */
function ContextGroup({ thread, label, items, focus, onBack }: { thread: string; label: string; items: Ctx[]; focus: boolean; onBack: () => void }) {
  const ai = useAi();
  const t = ai.threads.find((x) => x.id === thread)!;
  const byLabel = new Map(items.map((c) => [c.label, c]));
  const inIds = new Set(t.ctx.map((c) => c.id));
  const picked = items.filter((c) => inIds.has(c.id));
  const all = picked.length === items.length;
  const toggleAll = () => items.forEach((c) => (all ? ai.removeCtx(thread, c.id) : !inIds.has(c.id) && ai.addCtx(thread, c)));
  return (
    <>
      <ChipPicker
        options={items.map((c) => c.label)}
        chosen={picked.map((c) => c.label)}
        onAdd={(v) => ai.addCtx(thread, byLabel.get(v)!)}
        onRemove={(v) => ai.removeCtx(thread, byLabel.get(v)!.id)}
        chip={(v, remove) => <CtxChip c={byLabel.get(v)!} onRemove={remove} />}
        icon={(v) => (byLabel.get(v)!.kind === "row" ? <Rows3 size={16} /> : <LayoutGrid size={16} />)}
        placeholder={`Search ${label.toLowerCase()}`}
        autoFocus={focus}
        onBack={onBack}
        actions={[{ id: "all", icon: <ListChecks size={16} />, label: "Select all", selected: all, run: toggleAll }]}
      />
    </>
  );
}

export function Skill({ embedded = false }: { embedded?: boolean }) {
  const ai = useAi();
  const [draft, setDraft] = useState("");
  const add = () => {
    if (!draft.trim()) return;
    ai.setRules((r) => [...r, { id: `r${Date.now()}`, text: draft.trim(), on: true, effect: "custom" }]);
    setDraft("");
  };
  return (
    <div className={styles.skill} data-embedded={embedded || undefined}>
      <div className={styles.skillHead}>
        <span className={styles.skillIcon}><BookOpen size={18} /></span>
        <div>
          <h2>Buyer playbook</h2>
          <p>How you read your metrics. The AI applies these rules when it reads the data and names the rule that shaped an answer. It never acts on them: the decision stays yours.</p>
        </div>
      </div>
      <p className={styles.blockLabel}>Rules · {ai.rules.filter((r) => r.on).length} on</p>
      <ul className={styles.rules}>
        {ai.rules.map((r) => (
          <li key={r.id} data-off={!r.on || undefined}>
            <Toggle on={r.on} label={r.on ? "Turn the rule off" : "Turn the rule on"} onChange={() => ai.setRules((l) => l.map((x) => (x.id === r.id ? { ...x, on: !x.on } : x)))} />
            <input value={r.text} aria-label="Rule" onChange={(e) => ai.setRules((l) => l.map((x) => (x.id === r.id ? { ...x, text: e.target.value } : x)))} />
            <button type="button" className={styles.iconGhost} aria-label="Delete rule" onClick={() => ai.setRules((l) => l.filter((x) => x.id !== r.id))}>
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.addRule}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add a rule, e.g. “Judge TikTok creatives after 3 days, not by spend”" aria-label="New rule" />
        <button type="button" className={ps.primaryBtn} disabled={!draft.trim()} onClick={add}>Add rule</button>
      </div>
      <p className={styles.skillNote}>Turn a rule off and ask the same question again: the reading changes, the data doesn’t.</p>
    </div>
  );
}

/** The AI as its own page: conversations on the left, one conversation in the middle; settings open over it */
export function AiPage({ onPickOnDashboard, startSkill = false }: { onPickOnDashboard: (thread: string) => void; startSkill?: boolean }) {
  const ai = useAi();
  const [settings, setSettings] = useState<Section | null>(startSkill ? "skills" : null);
  const [ctxEl, setCtxEl] = useState<HTMLElement | null>(null);
  const [menuEl, setMenuEl] = useState<HTMLElement | null>(null);
  const [renaming, setRenaming] = useState(false);
  const thread = ai.threads.find((t) => t.id === ai.active)!;
  // Chats with something in them; the empty one is the "New chat" row on top
  const list = ai.threads.filter((t) => t.msgs.length && (t.id !== "widget" || t.id === ai.active));
  const fresh = !thread.msgs.length;
  const newChat = () => {
    if (!fresh) ai.newChat();
  };
  const row = (key: string, label: string, on: boolean, onClick: () => void) => (
    <li key={key} data-on={on || undefined}>
      <button type="button" className={styles.sideBtn} aria-current={on || undefined} onClick={onClick}>
        <span>{label}</span>
      </button>
    </li>
  );
  return (
    <div className={styles.page}>
      <aside className={`${ps.sidebar} ${styles.side}`}>
        <div className={ps.workspace}>
          <FlagUS />
          <span>Workspace</span>
          <ChevronDown size={14} />
          <button type="button" className={ps.iconBtn} aria-label="New chat" onClick={newChat}>
            <Plus size={16} />
          </button>
        </div>
        <p className={styles.sideLabel}>Chats</p>
        <ul className={styles.sideList}>
          {list.map((t) => row(t.id, t.title, t.id === ai.active, () => ai.open(t.id)))}
        </ul>
        <button type="button" className={styles.sideSettings} aria-expanded={!!settings} onClick={() => setSettings("general")}>
          <Settings size={15} />
          <span>Settings</span>
          <kbd>Ctrl + ,</kbd>
        </button>
      </aside>
      <section className={styles.main}>
        {!fresh && (
          <header className={styles.chatHead}>
            {/* The name renames on click; the arrow next to it switches chats */}
            {renaming ? (
              <input
                autoFocus
                className={styles.chatRename}
                defaultValue={thread.title}
                aria-label="Chat name"
                onFocus={(e) => e.currentTarget.select()}
                onBlur={(e) => (ai.rename(thread.id, e.currentTarget.value), setRenaming(false))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") setRenaming(false);
                }}
              />
            ) : (
              <button type="button" className={styles.chatTitle} title="Rename" onClick={() => setRenaming(true)}>
                <span>{thread.title}</span>
              </button>
            )}
            <button type="button" className={ps.iconBtn} aria-label="Switch chat" aria-haspopup="menu" aria-expanded={!!menuEl} onClick={(e) => setMenuEl(menuEl ? null : e.currentTarget)}>
              <ChevronDown size={16} />
            </button>
          </header>
        )}
        <>
            {thread.msgs.length ? (
              <Messages thread={thread} size="page" />
            ) : (
              <div className={styles.empty}>
                <span className={styles.bigOrb}><ThinkingOrb state="working" size={64} theme="auto" aria-hidden="true" /></span>
                <h2>What should I read for you?</h2>
                <p>Add a dashboard, a widget or a few rows as context. I connect the metrics that move together and tell you which rule from your playbook I used. You decide what to do.</p>
              </div>
            )}
            <Composer thread={thread} size="page" contextOpen={!!ctxEl} onContext={(el) => setCtxEl(ctxEl ? null : el)} onPick={() => onPickOnDashboard(thread.id)} />
        </>
      </section>
      {menuEl && (
        <Popover anchor={menuEl} onClose={() => setMenuEl(null)} width={260}>
          <SearchPick items={list.map((t) => ({ id: t.id, label: t.title }))} selected={ai.active} onPick={(id) => (ai.open(id), setMenuEl(null))} placeholder="Search chats..." />
        </Popover>
      )}
      {settings && <SettingsModal start={settings} s={ai.prefs} set={ai.setPrefs} onClose={() => setSettings(null)} />}
      {ctxEl && (
        <ContextMenu anchor={ctxEl} thread={thread.id} onClose={() => setCtxEl(null)} onPickOnDashboard={() => (setCtxEl(null), onPickOnDashboard(thread.id))} />
      )}
    </div>
  );
}
