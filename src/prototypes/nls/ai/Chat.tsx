"use client";

import { ArrowRight, BookOpen, Check, ChevronRight, LayoutDashboard, LayoutGrid, Paperclip, Rows3, SquareMousePointer, SquareSlash, X } from "lucide-react";
import { useContext, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ThinkingOrb } from "thinking-orbs";
import { FigmaIcon } from "../product/AiChat";
import { Layer, MenuRow, Popover, RootEl, useSubmenu } from "../product/ui";
import { useAi, type Msg, type Thread } from "./store";
import { nextFor, type Block, type Ctx } from "./script";
import ps from "../product/product.module.css";
import styles from "./ai.module.css";

/** How much room the chat has: the full page, or a dashboard widget by its height */
export type Size = "page" | "pop" | "l" | "s";

/** A photo in the context: hovering shows it larger over the chat, a click opens it full size */
function PhotoThumb({ src, label }: { src: string; label: string }) {
  const root = useContext(RootEl);
  const ref = useRef<HTMLButtonElement>(null);
  const [peek, setPeek] = useState<{ x: number; y: number } | null>(null);
  const [full, setFull] = useState(false);
  const show = () => {
    const el = ref.current;
    if (!root || !el) return;
    const r = root.getBoundingClientRect();
    const scale = r.width / root.offsetWidth || 1;
    const a = el.getBoundingClientRect();
    setPeek({ x: (a.left - r.left) / scale, y: (a.top - r.top) / scale - 8 });
  };
  useEffect(() => {
    if (!full) return;
    const key = (e: globalThis.KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), setFull(false));
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [full]);
  return (
    <>
      <button
        ref={ref}
        type="button"
        className={styles.thumbBtn}
        aria-label={`Open ${label}`}
        onPointerEnter={(e) => e.pointerType === "mouse" && show()}
        onPointerLeave={() => setPeek(null)}
        onClick={() => (setPeek(null), setFull(true))}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a tiny preview inside a chip */}
        <img className={styles.chipThumb} src={src} alt="" />
      </button>
      {root && peek && !full && createPortal(
        // eslint-disable-next-line @next/next/no-img-element -- a hover preview of a sample photo
        <img className={styles.photoPeek} src={src} alt="" style={{ left: peek.x, top: peek.y }} />,
        root,
      )}
      {full && (
        <Layer onClose={() => setFull(false)}>
          <figure className={styles.photoModal} role="dialog" aria-label={label}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the photo itself */}
            <img src={src} alt={label} />
            <figcaption>
              <span>{label}</span>
              <button type="button" className={styles.panelBtn} aria-label="Close" onClick={() => setFull(false)}><X size={17} /></button>
            </figcaption>
          </figure>
        </Layer>
      )}
    </>
  );
}

export function CtxChip({ c, onRemove }: { c: Ctx; onRemove?: () => void }) {
  const icon = c.kind === "row" ? <Rows3 size={13} /> : c.kind === "file" ? <Paperclip size={13} /> : c.kind === "skill" ? <BookOpen size={13} /> : <LayoutGrid size={13} />;
  return (
    <span className={styles.chip} data-kind={c.kind}>
      {c.thumb ? <PhotoThumb src={c.thumb} label={c.label} /> : icon}
      <span>{c.label}</span>
      {onRemove && (
        <button type="button" aria-label={`Remove ${c.label} from context`} onClick={onRemove}>
          <X size={12} />
        </button>
      )}
    </span>
  );
}

/** Context badges: the first four, the rest behind +N, listed on hover (above the input, below a message) */
export function Chips({ items, onRemove, onClear, below = false, max = 4 }: { items: Ctx[]; onRemove?: (id: string) => void; onClear?: () => void; below?: boolean; max?: number }) {
  const rest = items.slice(max);
  const chip = (c: Ctx) => <CtxChip key={c.id} c={c} onRemove={onRemove && (() => onRemove(c.id))} />;
  return (
    <div className={styles.chips}>
      {items.slice(0, max).map(chip)}
      {!!rest.length && (
        <span className={styles.moreWrap} data-below={below || undefined}>
          <button type="button" className={styles.chip} aria-label={`${rest.length} more in context`}>+{rest.length}</button>
          <span className={styles.morePop}>{rest.map(chip)}</span>
        </span>
      )}
      {onClear && items.length > 1 && (
        <button type="button" className={styles.clearAll} onClick={onClear}>Clear all</button>
      )}
    </div>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.t) {
    case "text":
      return <p className={styles.text}>{b.text}</p>;
    case "chain":
      return (
        <div className={styles.chain}>
          <p className={styles.blockLabel}>{b.title}</p>
          <ol>
            {b.steps.map((s, i) => (
              <li key={s.label} data-tone={s.delta.startsWith("+") ? "good" : s.tone}>
                <span className={styles.stepHead}>
                  <b>{s.label}</b>
                  <em>{s.delta}</em>
                </span>
                <strong>{s.value}</strong>
                <small>{s.note}</small>
                {i < b.steps.length - 1 && <ArrowRight className={styles.stepArrow} size={14} aria-hidden />}
              </li>
            ))}
          </ol>
        </div>
      );
    case "rows":
      return (
        <div className={styles.rowsBlock}>
          <p className={styles.blockLabel}>{b.title}</p>
          <table>
            <thead>
              <tr>
                <th>Creative</th>
                {b.cols.map((c) => <th key={c}>{c}</th>)}
                <th />
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  {r.cells.map((c, i) => <td key={i}>{c}</td>)}
                  <td>{r.tag && <span className={styles.tag} data-tone={r.tag.tone}>{r.tag.text}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "rule":
      return (
        <p className={styles.rule}>
          <BookOpen size={14} />
          <span><b>Your rule</b> {b.rule}</span>
        </p>
      );
    default:
      return null;
  }
}

/** Options come after the reading, as the answer's last part; sources stay out of the chat */
const inline = (b: Block) => b.t !== "decide" && b.t !== "sources";

function AnswerView({ m, thread, size, latest, onDecided }: { m: Msg; thread: string; size: Size; latest: boolean; onDecided?: () => void }) {
  const ai = useAi();
  const [more, setMore] = useState(false);
  const shown = (m.answer?.blocks ?? []).slice(0, m.shown ?? 0);
  const blocks = shown.filter(inline);
  const options = shown.find((b): b is Extract<Block, { t: "decide" }> => b.t === "decide")?.options;
  // In a small widget only two options fit, the rest fold into +N
  const cut = options && size === "s" && !more ? 2 : (options?.length ?? 0);
  return (
    <div className={styles.answer} aria-live="polite">
      {m.thinking && (
        <p className={styles.thinking}>
          <ThinkingOrb state="searching" size={20} theme="auto" aria-hidden="true" />
          {/* Settings → Show what the AI reads: off, the line only says it is working */}
          {ai.prefs.showReading ? (m.answer?.reading ?? "Reading") : "Thinking"}…
        </p>
      )}
      {blocks.map((b, i) => (
        <div key={i} className={styles.block}>
          <BlockView b={b} />
        </div>
      ))}
      {/* Only the latest answer still waits for a call */}
      {/* Settings → Suggest options: off, the answer ends on the reading */}
      {options && latest && !m.decided && ai.prefs.suggest && (
        <div className={`${styles.decide} ${styles.block}`}>
          <p className={styles.blockLabel}>Your call</p>
          <div>
            {options.slice(0, cut).map((o) => (
              <button key={o} type="button" onClick={() => (ai.decide(thread, m.id, o), onDecided?.())}>{o}</button>
            ))}
            {cut < options.length && (
              <button type="button" aria-label={`${options.length - cut} more options`} onClick={() => setMore(true)}>+{options.length - cut}</button>
            )}
          </div>
        </div>
      )}
      {m.decided && (
        <p className={`${styles.decided} ${styles.block}`}><Check size={14} /> You decided: {m.decided}. Nothing was changed for you.</p>
      )}
    </div>
  );
}

export function Messages({ thread, size }: { thread: Thread; size: Size }) {
  const box = useRef<HTMLDivElement>(null);
  const last = thread.msgs[thread.msgs.length - 1];
  // Opens on the latest exchange at once; after that, new blocks glide into view
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (first.current) {
      first.current = false;
      el.scrollTop = el.scrollHeight;
    } else el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [thread.msgs.length, last?.shown, last?.decided]);
  // The input grows with badges or lines of text and the list gets shorter: whoever was at the end stays at the end
  const atEnd = useRef(true);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (atEnd.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={box}
      className={styles.messages}
      data-size={size}
      onScroll={(e) => {
        const el = e.currentTarget;
        atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
      }}
    >
      <div className={styles.column}>
        {thread.msgs.map((m) =>
          m.from === "user" ? (
            <div key={m.id} className={styles.user}>
              {!!m.ctx?.length && <Chips items={m.ctx} below />}
              <p>{m.text}</p>
            </div>
          ) : (
            <AnswerView key={m.id} m={m} thread={thread.id} size={size} latest={m === last} />
          ),
        )}
      </div>
    </div>
  );
}

/** Questions worth asking next, over the input, once the latest answer has come in. A small widget shows two and +N */
function FollowUps({ thread, size, onAsk }: { thread: Thread; size: Size; onAsk: (q: string) => void }) {
  const [more, setMore] = useState(false);
  const m = thread.msgs[thread.msgs.length - 1];
  const done = m?.from === "ai" && !m.thinking && (m.shown ?? 0) >= (m.answer?.blocks.length ?? 0);
  const asked = [...thread.msgs].reverse().find((x) => x.from === "user")?.text ?? "";
  const next = done ? (m.answer?.next ?? nextFor(asked)) : undefined;
  if (!next?.length) return null;
  const cut = size === "s" && !more ? 2 : next.length;
  return (
    <div className={`${styles.followUps} ${styles.block}`}>
      {size !== "s" && <p className={styles.blockLabel}>Next move</p>}
      <div role="group" aria-label="Next move">
        {next.slice(0, cut).map((q) => (
          <button key={q} type="button" onClick={() => onAsk(q)}>{q}</button>
        ))}
        {cut < next.length && (
          <button type="button" aria-label={`${next.length - cut} more questions`} onClick={() => setMore(true)}>+{next.length - cut}</button>
        )}
      </div>
    </div>
  );
}

const COMMANDS: { cmd: string; hint: string; text: string; send: boolean }[] = [
  { cmd: "/why", hint: "Why a metric moved", text: "Why did CPA rise?", send: true },
  { cmd: "/creatives", hint: "Which creatives work", text: "Check my creatives", send: true },
  { cmd: "/overview", hint: "The week in numbers", text: "Weekly overview", send: true },
  { cmd: "/rule", hint: "Teach a rule for your playbook", text: "Rule: ", send: false },
];

const PHOTOS = ["/images/cases/spike-product/campaign.jpg", "/images/cases/spike-product/delivery.jpg", "/images/cases/spike-product/hiring.jpg", "/images/cases/nls/backdrop-hills.jpg"];

type Suggestion = { id: string; label: string; hint: string; pick: () => void };

/** Typed-ahead list over the input: the part already typed is bright, the rest is quiet */
function Suggestions({ anchor, title, typed, items, active, onHover }: { anchor: HTMLElement; title: string; typed: string; items: Suggestion[]; active: number; onHover: (i: number) => void }) {
  // Drawn over the whole prototype, so a small widget that clips its content can't hide it
  const root = useContext(RootEl);
  const [pos, setPos] = useState<{ x: number; y: number; w: number } | null>(null);
  useLayoutEffect(() => {
    if (!root) return;
    const place = () => {
      const r = root.getBoundingClientRect();
      const scale = r.width / root.offsetWidth || 1;
      const a = anchor.getBoundingClientRect();
      setPos({ x: (a.left - r.left) / scale, y: (a.top - r.top) / scale - 8, w: Math.min(320, a.width / scale) });
    };
    place();
    document.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => (document.removeEventListener("scroll", place, true), window.removeEventListener("resize", place));
  }, [anchor, root]);
  if (!root || !pos) return null;
  return createPortal(
    <div className={styles.suggest} role="listbox" aria-label={title} style={{ left: pos.x, top: pos.y, width: pos.w }}>
      <p className={styles.suggestLabel}>{title}</p>
      {!items.length && <p className={styles.suggestEmpty}>Nothing matches “{typed}”</p>}
      {items.map((it, i) => {
        const at = it.label.toLowerCase().indexOf(typed.toLowerCase());
        const lead = typed && at === 0 ? it.label.slice(0, typed.length) : "";
        return (
          <button
            key={it.id}
            type="button"
            role="option"
            aria-selected={i === active}
            onPointerEnter={() => onHover(i)}
            onPointerDown={(e) => e.preventDefault()}
            onClick={it.pick}
          >
            <span><b>{lead}</b>{it.label.slice(lead.length)}</span>
            <small>{it.hint}</small>
          </button>
        );
      })}
    </div>,
    root,
  );
}

/** The + menu: files, context from the dashboard, ready-made questions and the skill */
function PlusMenu({ anchor, onClose, onFiles, onContext, onPick, onCommand }: { anchor: HTMLElement; onClose: () => void; onFiles: () => void; onContext: () => void; onPick: () => void; onCommand: (c: (typeof COMMANDS)[number]) => void }) {
  const ai = useAi();
  const sub = useSubmenu<"cmd" | "skills">();
  const close = () => (sub.close(), onClose());
  return (
    <>
      <Popover anchor={anchor} onClose={close} width={280}>
        <div
          style={{ display: "contents" }}
          onPointerOver={(e) => {
            const row = (e.target as HTMLElement).closest<HTMLElement>("button");
            const kind = row?.dataset.folderKind as "cmd" | "skills" | undefined;
            if (kind && row) sub.open(kind, row);
            else if (row) sub.leave();
          }}
        >
          <MenuRow icon={<Paperclip size={16} />} trailing={<kbd className={styles.kbd}>⌘ U</kbd>} onClick={() => (onFiles(), close())}>Add files or photos</MenuRow>
          <MenuRow icon={<LayoutGrid size={16} />} onClick={() => (onContext(), close())}>Add from the dashboard</MenuRow>
          <MenuRow icon={<SquareSlash size={16} />} folder={{ open: sub.sub?.kind === "cmd", onOpen: (el) => sub.open("cmd", el, true), kind: "cmd" }} onClick={() => {}}>Slash commands</MenuRow>
          <MenuRow icon={<BookOpen size={16} />} folder={{ open: sub.sub?.kind === "skills", onOpen: (el) => sub.open("skills", el, true), kind: "skills" }} onClick={() => {}}>Skills</MenuRow>
          {/* The same as the pointer button next to Context: pick widgets and rows on the dashboard */}
          <hr className={ps.menuLine} />
          <MenuRow icon={<SquareMousePointer size={16} />} onClick={() => (onPick(), close())}>Pick context</MenuRow>
        </div>
      </Popover>
      {sub.sub && (
        <Popover anchor={sub.sub.el} side onClose={sub.close} onPointerEnter={sub.stay} width={260}>
          {sub.sub.kind === "cmd"
            ? COMMANDS.map((c) => (
                <MenuRow key={c.cmd} hint={c.hint} onClick={() => (onCommand(c), close())}>{c.cmd}</MenuRow>
              ))
            : ai.skills.map((k) => (
                <MenuRow key={k.id} icon={<BookOpen size={16} />} hint={k.on ? k.hint : "Off"} selected={k.on} onClick={() => ai.setSkills((l) => l.map((x) => (x.id === k.id ? { ...x, on: !x.on } : x)))}>
                  {k.name}
                </MenuRow>
              ))}
        </Popover>
      )}
    </>
  );
}

const EFFORTS = [
  { id: "Low", hint: "Fastest, for quick checks" },
  { id: "Medium", hint: "Balanced, the default" },
  { id: "High", hint: "Reads more data, uses more of the limit" },
];

/** Under the input: which model answers, how hard it thinks, and how much of today's limit is left */
function ModelBar() {
  const ai = useAi();
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const [limit, setLimit] = useState<HTMLElement | null>(null);
  const sub = useSubmenu<"effort">();
  const closeMenu = () => (sub.close(), setMenu(null));
  const models = ai.prefs.models.filter((m) => m.on);
  const model = models.find((m) => m.id === ai.model) ?? models[0];
  const r = 7;
  const c = 2 * Math.PI * r;
  return (
    <div className={styles.modelBar}>
      <button type="button" className={styles.modelBtn} aria-haspopup="menu" aria-expanded={!!menu} onClick={(e) => (menu ? closeMenu() : setMenu(e.currentTarget))}>
        <span>{model.name}</span>
        <span className={styles.modelEffort}>{ai.effort}</span>
      </button>
      <button type="button" className={styles.limitBtn} aria-label={`${ai.usage}% of today’s limit used`} aria-expanded={!!limit} onClick={(e) => setLimit(limit ? null : e.currentTarget)}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
          <circle cx="9" cy="9" r={r} fill="none" strokeWidth="2" className={styles.limitTrack} />
          <circle cx="9" cy="9" r={r} fill="none" strokeWidth="2" strokeLinecap="round" className={styles.limitFill} data-high={ai.usage >= 80 || undefined} strokeDasharray={c} strokeDashoffset={c * (1 - ai.usage / 100)} transform="rotate(-90 9 9)" />
        </svg>
      </button>
      {menu && (
        <Popover anchor={menu} onClose={closeMenu} align="end" width={260}>
          <div
            style={{ display: "contents" }}
            onPointerOver={(e) => {
              const row = (e.target as HTMLElement).closest<HTMLElement>("button");
              if (row?.dataset.folderKind === "effort") sub.open("effort", row);
              else if (row) sub.leave();
            }}
          >
            {models.map((m) => (
              <MenuRow key={m.id} selected={m.id === model.id} onClick={() => (ai.setModel(m.id), closeMenu())}>{m.name}</MenuRow>
            ))}
            <hr className={ps.menuLine} />
            <MenuRow
              folder={{ open: sub.sub?.kind === "effort", onOpen: (el) => sub.open("effort", el, true), kind: "effort" }}
              trailing={<span className={styles.menuValue}>{ai.effort}<ChevronRight size={15} /></span>}
              onClick={() => {}}
            >
              Effort
            </MenuRow>
          </div>
        </Popover>
      )}
      {menu && sub.sub && (
        <Popover anchor={sub.sub.el} side onClose={sub.close} onPointerEnter={sub.stay} width={280}>
          {EFFORTS.map((e) => (
            <MenuRow key={e.id} hint={e.hint} selected={e.id === ai.effort} onClick={() => (ai.setEffort(e.id), closeMenu())}>{e.id}</MenuRow>
          ))}
        </Popover>
      )}
      {limit && (
        <Popover anchor={limit} onClose={() => setLimit(null)} align="end" width={260}>
          <div className={styles.limitCard}>
            <p><b>{ai.usage}%</b> of today’s limit used</p>
            <span className={styles.limitBar}><i style={{ width: `${ai.usage}%` }} /></span>
            <small>Resets at 00:00. High effort uses it faster.</small>
          </div>
        </Popover>
      )}
    </div>
  );
}

export const PROMPTS = ["Why did CPA rise?", "Check my creatives", "Weekly overview"];

export function Composer({ thread, size, onContext, onPick, contextOpen, onSent }: {
  thread: Thread;
  size: Size;
  onContext: (el: HTMLElement) => void;
  /** Pick widgets and rows on the dashboard itself; by default the same as Context */
  onPick?: () => void;
  contextOpen?: boolean;
  onSent?: () => void;
}) {
  const ai = useAi();
  const text = ai.drafts[thread.id] ?? "";
  const setText = (t: string) => ai.setDraft(thread.id, t);
  const [plusEl, setPlusEl] = useState<HTMLElement | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const promptBox = useRef<HTMLDivElement>(null);
  // The prototype has no files of its own: "add a photo" attaches one of a few sample shots
  const addPhoto = () => {
    const shot = PHOTOS[Math.floor(Math.random() * PHOTOS.length)];
    const n = 1000 + Math.floor(Math.random() * 9000);
    ai.addCtx(thread.id, { id: `photo-${n}`, kind: "file", label: `IMG_${n}.jpg`, rows: [], thumb: shot });
  };
  const command = (c: (typeof COMMANDS)[number]) => {
    if (c.send) return send(c.text);
    setText(c.text);
    requestAnimationFrame(() => field.current?.focus());
  };
  const send = (q: string) => {
    ai.send(thread.id, q);
    onSent?.();
  };
  const go = () => {
    if (!text.trim()) return;
    send(text);
    setText("");
  };
  // "/" at the end of the text lists commands, "@" lists skills; the word being typed filters them
  const token = /(^|\s)([/@])(\S*)$/.exec(text);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const stripToken = () => text.slice(0, text.length - (token ? token[2].length + token[3].length : 0));
  const suggestions: Suggestion[] | null =
    !token || dismissed === text
      ? null
      : token[2] === "/"
        ? COMMANDS.filter((c) => c.cmd.slice(1).startsWith(token[3].toLowerCase())).map((c) => ({
            id: c.cmd,
            label: c.cmd,
            hint: c.hint,
            pick: () => {
              setText(c.text);
              requestAnimationFrame(() => field.current?.focus());
            },
          }))
        : ai.skills.filter((k) => k.on && k.name.toLowerCase().includes(token[3].toLowerCase())).map((k) => ({
            id: k.id,
            label: k.name,
            hint: k.hint,
            pick: () => {
              ai.addCtx(thread.id, { id: k.id, kind: "skill", label: k.name, rows: [] });
              setText(stripToken());
              requestAnimationFrame(() => field.current?.focus());
            },
          }));
  const open = !!suggestions;
  const hasItems = !!suggestions?.length;
  const at = hasItems ? Math.min(active, suggestions!.length - 1) : 0;
  const keys = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (open && e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setDismissed(text);
      return;
    }
    if (hasItems) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = suggestions!.length;
        setActive((at + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        suggestions![at].pick();
        setActive(0);
        return;
      }
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "u") {
      e.preventDefault();
      addPhoto();
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      go();
    }
  };
  const picking = ai.picking === thread.id;
  return (
    <div className={styles.composer} data-size={size}>
      {size !== "s" && !thread.msgs.length && (
        <div className={styles.prompts}>
          {PROMPTS.map((p) => <button key={p} type="button" onClick={() => send(p)}>{p}</button>)}
        </div>
      )}
      <FollowUps thread={thread} size={size} onAsk={send} />
      <div ref={promptBox} className={styles.prompt}>
        {open && promptBox.current && (
          <Suggestions anchor={promptBox.current} title={token![2] === "/" ? "Commands" : "Skills"} typed={token![2] === "/" ? `/${token![3]}` : token![3]} items={suggestions!} active={at} onHover={setActive} />
        )}
        {!!thread.ctx.length && (
          <div className={styles.chips}>
            <Chips items={thread.ctx} onRemove={(id) => ai.removeCtx(thread.id, id)} onClear={() => thread.ctx.forEach((c) => ai.removeCtx(thread.id, c.id))} />
          </div>
        )}
        <div className={styles.promptRow}>
          <button type="button" className={styles.addBtn} aria-label="Add" aria-haspopup="menu" aria-expanded={!!plusEl} onClick={(e) => setPlusEl(plusEl ? null : e.currentTarget)}>
            <FigmaIcon name="plus" />
          </button>
          {/* The hint is drawn over the field, so it stays on one line and ends in an ellipsis when narrow */}
          <span className={styles.field}>
            <textarea
              ref={field}
              rows={1}
              value={text}
              onChange={(e) => (setText(e.target.value), setActive(0))}
              onKeyDown={keys}
              aria-label="Ask the AI"
            />
            {!text && <span className={styles.hint} aria-hidden>Ask, or teach a rule: “Rule: …”</span>}
          </span>
          <button type="button" className={styles.ctxBtn} aria-pressed={contextOpen || (picking && !onPick)} onClick={(e) => onContext(e.currentTarget)}>
            <LayoutDashboard size={14} />
            Context
            {!!thread.ctx.length && <b className={styles.count}>{thread.ctx.length}</b>}
          </button>
          <button type="button" className={styles.pickBtn} aria-label="Pick context on the dashboard" title="Pick context on the dashboard" aria-pressed={picking} onClick={(e) => (onPick ? onPick() : onContext(e.currentTarget))}>
            <SquareMousePointer size={15} />
          </button>
          <button type="button" className={styles.send} aria-label="Send" disabled={!text.trim()} onClick={go}>
            <FigmaIcon name="arrowUp" />
          </button>
        </div>
        {plusEl && (
          <PlusMenu
            anchor={plusEl}
            onClose={() => setPlusEl(null)}
            onFiles={addPhoto}
            onContext={() => onContext(plusEl)}
            onPick={() => (onPick ? onPick() : onContext(plusEl))}
            onCommand={command}
          />
        )}
      </div>
      {size !== "s" && <ModelBar />}
    </div>
  );
}
