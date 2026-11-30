"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { START_SETTINGS, type AiSettings } from "./Settings";
import { START_RULES, START_SKILLS, answer, intentOf, ruleText, type Answer, type Ctx, type Rule, type SkillDef } from "./script";

export type Msg = { id: string; from: "user" | "ai"; text?: string; ctx?: Ctx[]; answer?: Answer; /** Blocks shown so far while the answer comes in */ shown?: number; thinking?: boolean; decided?: string };
export type Thread = { id: string; title: string; msgs: Msg[]; ctx: Ctx[] };

const seed = (id: string, title: string, q: string, ctx: Ctx[] = []): Thread => {
  const a = answer(q, ctx, START_RULES);
  return { id, title, ctx: [], msgs: [{ id: `${id}-q`, from: "user", text: q, ctx }, { id: `${id}-a`, from: "ai", answer: a, shown: a.blocks.length }] };
};
const START: Thread[] = [
  { id: "new", title: "New chat", msgs: [], ctx: [] },
  seed("t1", "Why CPA rose on Trail Max", "Why did CPA rise on Trail Max?", [{ id: "b1", kind: "dashboard", label: "Trail Max", rows: ["ad1", "ad2", "ad3", "ad4", "ad5", "ad6", "ad7"] }]),
  seed("t2", "Creatives to look at", "Check my creatives"),
  seed("t3", "Weekly overview", "Weekly overview"),
  // The dashboard widget keeps its own conversation; it starts as a new, empty chat
  { id: "widget", title: "New chat", msgs: [], ctx: [] },
];

type Store = {
  threads: Thread[];
  active: string;
  open: (id: string) => void;
  newChat: () => void;
  /** A new empty chat that doesn't take over the AI page, for the side panel */
  createChat: () => string;
  rename: (id: string, title: string) => void;
  /** The chat the dashboard widget shows; the buyer can switch it to any other chat */
  widgetChat: string;
  setWidgetChat: (id: string) => void;
  /** The model answers come from, how hard it thinks, and how much of today's limit is used (%) */
  model: string;
  setModel: (id: string) => void;
  effort: string;
  setEffort: (e: string) => void;
  usage: number;
  /** What is typed in each chat's input, kept while the buyer looks elsewhere */
  drafts: Record<string, string>;
  setDraft: (thread: string, text: string) => void;
  send: (thread: string, text: string) => void;
  decide: (thread: string, msg: string, option: string) => void;
  addCtx: (thread: string, c: Ctx) => void;
  removeCtx: (thread: string, id: string) => void;
  /** Picking context on the dashboard: which conversation the picks go to */
  picking: string | null;
  setPicking: (thread: string | null) => void;
  rules: Rule[];
  /** The playbook as a whole: off, the AI reads the data without the buyer's rules */
  skillOn: boolean;
  skills: SkillDef[];
  setSkills: (fn: (s: SkillDef[]) => SkillDef[]) => void;
  setSkillOn: (on: boolean) => void;
  setRules: (fn: (r: Rule[]) => Rule[]) => void;
  /** The AI's settings: what is set in the window shapes the chats (models, options, the reading line) */
  prefs: AiSettings;
  setPrefs: (p: Partial<AiSettings>) => void;
  /** Which section of the prototype is open: the dashboard or the AI page */
  view: View;
  setView: (v: View) => void;
};
export type View = "dashboard" | "ai";
const Ai = createContext<Store | null>(null);
export const useAi = () => useContext(Ai)!;
/** The dashboard asks this; outside the AI prototype there is nothing to pick for */
export const useMaybeAi = () => useContext(Ai);

const THINK = 1100;
const STEP = 260;

export function AiProvider({ children, picking: startPicking = null, thread = "new", view: startView = "ai" }: { children: ReactNode; picking?: string | null; thread?: string; view?: View }) {
  const [view, setView] = useState<View>(startView);
  const [threads, setThreads] = useState<Thread[]>(START);
  const [active, setActive] = useState(thread);
  const [picking, setPicking] = useState<string | null>(startPicking);
  const [rules, setRulesState] = useState<Rule[]>(START_RULES);
  const [skills, setSkills] = useState<SkillDef[]>(START_SKILLS);
  const skillOn = skills.find((k) => k.id === "skill-playbook")?.on ?? false;
  const setSkillOn = (on: boolean) => setSkills((l) => l.map((k) => (k.id === "skill-playbook" ? { ...k, on } : k)));
  const [model, setModel] = useState("m1");
  const [widgetChat, setWidgetChat] = useState("widget");
  const [effort, setEffort] = useState("Medium");
  const [usage, setUsage] = useState(62);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [prefs, setPrefsState] = useState<AiSettings>(START_SETTINGS);
  const skillRef = useRef(skillOn);
  skillRef.current = skillOn;
  const rulesRef = useRef(rules);
  const threadsRef = useRef(threads);
  threadsRef.current = threads;
  rulesRef.current = rules;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const seq = useRef(0);

  const patch = useCallback((id: string, fn: (t: Thread) => Thread) => setThreads((l) => l.map((t) => (t.id === id ? fn(t) : t))), []);
  const patchMsg = useCallback((thread: string, msg: string, p: Partial<Msg>) => patch(thread, (t) => ({ ...t, msgs: t.msgs.map((m) => (m.id === msg ? { ...m, ...p } : m)) })), [patch]);

  const send = useCallback(
    (thread: string, text: string) => {
      const q = text.trim();
      if (!q) return;
      seq.current += 1;
      const n = seq.current;
      const ctx = threadsRef.current.find((t) => t.id === thread)?.ctx ?? [];
      const a = answer(q, ctx, skillRef.current ? rulesRef.current : rulesRef.current.map((r) => ({ ...r, on: false })));
      patch(thread, (t) => ({
        ...t,
        title: t.title === "New chat" ? q.slice(0, 40) : t.title,
        ctx: [],
        msgs: [...t.msgs, { id: `u${n}`, from: "user", text: q, ctx }, { id: `a${n}`, from: "ai", thinking: true, shown: 0, answer: a }],
      }));
      setUsage((u) => Math.min(100, u + 3));
      if (intentOf(q) === "teach") setRulesState((r) => [...r, { id: `r${Date.now()}`, text: ruleText(q), on: true, effect: "custom" }]);
      a.blocks.forEach((_, i) => timers.current.push(setTimeout(() => patchMsg(thread, `a${n}`, { thinking: false, shown: i + 1 }), THINK + i * STEP)));
    },
    [patch, patchMsg],
  );

  /**
   * There is one new chat at a time: going to it again opens the same one, with the text and files
   * left in it, rather than a blank copy. A fresh one is made only once that one has been sent.
   */
  const emptyChat = (prefix: string) => {
    const open = threadsRef.current.find((t) => !t.msgs.length && t.id !== "widget");
    if (open) return open.id;
    seq.current += 1;
    const id = `${prefix}${seq.current}`;
    const fresh = { id, title: "New chat", msgs: [], ctx: [] };
    threadsRef.current = [fresh, ...threadsRef.current];
    setThreads((l) => [fresh, ...l]);
    return id;
  };

  const store: Store = {
    threads,
    active,
    open: setActive,
    drafts,
    widgetChat,
    setWidgetChat,
    model,
    setModel,
    effort,
    setEffort,
    usage,
    setDraft: (thread, text) => setDrafts((d) => ({ ...d, [thread]: text })),
    rename: (id, title) => patch(id, (t) => ({ ...t, title: title.trim() || t.title })),
    createChat: () => emptyChat("p"),
    newChat: () => setActive(emptyChat("n")),
    send,
    decide: (thread, msg, option) => patchMsg(thread, msg, { decided: option }),
    addCtx: (thread, c) => patch(thread, (t) => ({ ...t, ctx: t.ctx.some((x) => x.id === c.id) ? t.ctx.filter((x) => x.id !== c.id) : [...t.ctx, c] })),
    removeCtx: (thread, id) => patch(thread, (t) => ({ ...t, ctx: t.ctx.filter((x) => x.id !== id) })),
    picking,
    setPicking,
    rules,
    skillOn,
    skills,
    setSkills: (fn) => setSkills(fn),
    setSkillOn,
    setRules: (fn) => setRulesState(fn),
    prefs,
    // A new default model is also the one the chats answer with from now on
    setPrefs: (p) => (setPrefsState((x) => ({ ...x, ...p })), p.model && setModel(p.model)),
    view,
    setView,
  };
  return <Ai.Provider value={store}>{children}</Ai.Provider>;
}
