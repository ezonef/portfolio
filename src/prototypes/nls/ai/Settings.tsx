"use client";

import { BookOpen, Brain, ChevronDown, Cpu, Layers, Lock, Plus, Settings2, ShieldCheck, Trash2, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Layer, MenuRow, Popover, Toggle } from "../product/ui";
import { Skill } from "./AiPage";
import { useAi } from "./store";
import ps from "../product/product.module.css";
import styles from "./ai.module.css";

export type Section = "general" | "models" | "context" | "memory" | "skills" | "permissions" | "privacy";
const NAV: ({ id: Section; label: string; icon: ReactNode } | "line")[] = [
  { id: "general", label: "General", icon: <Settings2 size={16} /> },
  { id: "models", label: "Models", icon: <Cpu size={16} /> },
  "line",
  { id: "context", label: "Context", icon: <Layers size={16} /> },
  { id: "memory", label: "Memory", icon: <Brain size={16} /> },
  { id: "skills", label: "Skills", icon: <BookOpen size={16} /> },
  "line",
  { id: "permissions", label: "Permissions", icon: <ShieldCheck size={16} /> },
  { id: "privacy", label: "Privacy", icon: <Lock size={16} /> },
];

type Model = { id: string; name: string; provider: string; note: string; on: boolean };
const START_MODELS: Model[] = [
  { id: "m1", name: "NLS Analyst", provider: "Built in", note: "Tuned on ad metrics. Fast, reads up to 90 days", on: true },
  { id: "m2", name: "Claude", provider: "Anthropic", note: "Long reasoning over many accounts", on: true },
  { id: "m3", name: "GPT", provider: "OpenAI", note: "General model through your own key", on: false },
];
const PROVIDERS = ["Anthropic", "OpenAI", "Google", "Your own endpoint"];

/** Everything the buyer sets once: kept while the prototype is open, so closing the window loses nothing */
export type AiSettings = {
  model: string;
  length: string;
  language: string;
  showReading: boolean;
  models: Model[];
  attach: Record<string, boolean>;
  period: string;
  sources: Record<string, boolean>;
  memory: boolean;
  memories: string[];
  suggest: boolean;
  keep: string;
  share: boolean;
};
export const START_SETTINGS: AiSettings = {
  model: "m1",
  length: "Normal",
  language: "Same as the question",
  showReading: true,
  models: START_MODELS,
  attach: { filters: true, period: true, picked: true },
  period: "7 days",
  sources: { ads: true, tracker: true, revenue: true, crm: false },
  memory: true,
  memories: ["Works with Nutra offers in PL and DE", "Target CPA is $100", "Reviews creatives on Mondays"],
  suggest: true,
  keep: "90 days",
  share: false,
};

/** One setting: name and what it does on the left, its control on the right */
function Row({ title, hint, tag, children }: { title: string; hint?: ReactNode; tag?: string; children?: ReactNode }) {
  return (
    <div className={styles.setRow}>
      <div>
        <p className={styles.setTitle}>{title}{tag && <span className={styles.setTag}>{tag}</span>}</p>
        {hint && <p className={styles.setHint}>{hint}</p>}
      </div>
      {children && <div className={styles.setControl}>{children}</div>}
    </div>
  );
}

function Seg({ options, value, onChange, label }: { options: string[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className={`${ps.seg} ${styles.setSeg}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)}>{o}</button>
      ))}
    </div>
  );
}

/** A select built from the NLS field and menu */
function Select({ value, options, onChange, label, width = 220 }: { value: string; options: { id: string; label: string; hint?: string }[]; onChange: (id: string) => void; label: string; width?: number }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  return (
    <>
      <button type="button" className={ps.select} style={{ width }} aria-label={label} aria-expanded={!!el} onClick={(e) => setEl(el ? null : e.currentTarget)}>
        <span>{options.find((o) => o.id === value)?.label ?? value}</span>
        <ChevronDown size={14} />
      </button>
      {el && (
        <Popover anchor={el} onClose={() => setEl(null)} width={width + 40}>
          {options.map((o) => (
            <MenuRow key={o.id} hint={o.hint} selected={o.id === value} onClick={() => (onChange(o.id), setEl(null))}>{o.label}</MenuRow>
          ))}
        </Popover>
      )}
    </>
  );
}

function AddModel({ onAdd }: { onAdd: (m: Model) => void }) {
  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState(PROVIDERS[0]);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  if (!open)
    return (
      <button type="button" className={styles.setAdd} onClick={() => setOpen(true)}>
        <Plus size={15} /> Add model
      </button>
    );
  const add = () => {
    onAdd({ id: `m${Date.now()}`, name: name.trim() || provider, provider, note: key ? "Connected with your key" : "Waiting for a key", on: true });
    setOpen(false);
    setName("");
    setKey("");
  };
  return (
    <div className={styles.setForm}>
      <Row title="Provider">
        <Select label="Provider" value={provider} options={PROVIDERS.map((p) => ({ id: p, label: p }))} onChange={setProvider} />
      </Row>
      <Row title="Model">
        <input className={styles.setInput} value={name} onChange={(e) => setName(e.target.value)} placeholder="Model name" aria-label="Model name" />
      </Row>
      <Row title="API key" hint="Stored for your workspace only. The prototype keeps nothing.">
        <input className={styles.setInput} type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-…" aria-label="API key" />
      </Row>
      <div className={styles.setFormActions}>
        <button type="button" className={ps.softBtn} onClick={() => setOpen(false)}>Cancel</button>
        <button type="button" className={ps.primaryBtn} onClick={add}>Connect</button>
      </div>
    </div>
  );
}

function Body({ section, s, set }: { section: Section; s: AiSettings; set: (p: Partial<AiSettings>) => void }) {
  const ai = useAi();
  const [memo, setMemo] = useState("");
  const active = s.models.filter((m) => m.on);
  switch (section) {
    case "general":
      return (
        <>
          <Row title="Default model" hint="Used for new chats and the dashboard widget.">
            <Select label="Default model" value={ai.model} options={active.map((m) => ({ id: m.id, label: m.name, hint: m.provider }))} onChange={ai.setModel} />
          </Row>
          <Row title="Answer length" hint="How much the AI writes before the chain of metrics.">
            <Seg label="Answer length" options={["Short", "Normal", "Detailed"]} value={s.length} onChange={(length) => set({ length })} />
          </Row>
          <Row title="Language" hint="The language of answers.">
            <Select label="Language" value={s.language} options={["Same as the question", "English", "Polish", "German", "Ukrainian"].map((l) => ({ id: l, label: l }))} onChange={(language) => set({ language })} />
          </Row>
          <Row title="Show what the AI reads" hint="A line with the data it is reading while the answer comes in.">
            <Toggle on={s.showReading} label="Show what the AI reads" onChange={() => set({ showReading: !s.showReading })} />
          </Row>
          <Row title="Suggest options" hint="Ends each answer with options for you to choose. Choosing one never changes the account.">
            <Toggle on={s.suggest} label="Suggest options" onChange={() => set({ suggest: !s.suggest })} />
          </Row>
        </>
      );
    case "models":
      return (
        <>
          <p className={styles.setLead}>Models the AI can use. Turn one off to hide it from the model picker; the default always stays on.</p>
          <ul className={styles.setList}>
            {s.models.map((m) => (
              <li key={m.id}>
                <span className={styles.setModelIcon}><Cpu size={16} /></span>
                <div>
                  <p className={styles.setTitle}>
                    {m.name}
                    <span className={styles.setTag}>{m.provider}</span>
                    {m.id === ai.model && <span className={styles.setTag} data-tone="on">Default</span>}
                  </p>
                  <p className={styles.setHint}>{m.note}</p>
                </div>
                <Toggle on={m.on} disabled={m.id === ai.model} label={`Use ${m.name}`} onChange={() => set({ models: s.models.map((x) => (x.id === m.id ? { ...x, on: !x.on } : x)) })} />
              </li>
            ))}
          </ul>
          <AddModel onAdd={(m) => set({ models: [...s.models, m] })} />
        </>
      );
    case "context":
      return (
        <>
          <p className={styles.setLead}>What goes with every question, on top of what you pick on the dashboard.</p>
          <Row title="Dashboard filters" hint="The accounts, buyers and tags the dashboard is filtered by.">
            <Toggle on={s.attach.filters} label="Attach dashboard filters" onChange={() => set({ attach: { ...s.attach, filters: !s.attach.filters } })} />
          </Row>
          <Row title="Period" hint="The dates the AI compares when a question doesn’t name them.">
            <Seg label="Default period" options={["7 days", "14 days", "30 days"]} value={s.period} onChange={(period) => set({ period })} />
          </Row>
          <Row title="Picked widgets and rows" hint="Keep what you picked for the next question in the same chat.">
            <Toggle on={s.attach.picked} label="Keep picked context" onChange={() => set({ attach: { ...s.attach, picked: !s.attach.picked } })} />
          </Row>
          <p className={styles.setGroup}>Data sources</p>
          {[
            ["ads", "Ad platforms", "Spend, CPM, CTR from Facebook, TikTok and Google"],
            ["tracker", "Tracker", "Clicks and landing conversion"],
            ["revenue", "Confirmed revenue", "Orders after returns"],
            ["crm", "CRM", "Customer lifetime value", "Not connected"],
          ].map(([id, title, hint, tag]) => (
            <Row key={id} title={title} hint={hint} tag={tag}>
              <Toggle on={s.sources[id]} disabled={!!tag} label={`Read ${title}`} onChange={() => set({ sources: { ...s.sources, [id]: !s.sources[id] } })} />
            </Row>
          ))}
        </>
      );
    case "memory":
      return (
        <>
          <Row title="Remember facts from chats" hint="Things you tell the AI about your work, so you don’t repeat them. You see and edit all of them here.">
            <Toggle on={s.memory} label="Remember facts from chats" onChange={() => set({ memory: !s.memory })} />
          </Row>
          <p className={styles.setGroup}>Saved · {s.memories.length}</p>
          <ul className={styles.rules} data-off={!s.memory || undefined}>
            {s.memories.map((m, i) => (
              <li key={m}>
                <input value={m} aria-label="Memory" onChange={(e) => set({ memories: s.memories.map((x, j) => (j === i ? e.target.value : x)) })} />
                <button type="button" className={styles.iconGhost} aria-label="Forget" onClick={() => set({ memories: s.memories.filter((_, j) => j !== i) })}>
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
          <div className={styles.addRule}>
            <input value={memo} onChange={(e) => setMemo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && memo.trim() && (set({ memories: [...s.memories, memo.trim()] }), setMemo(""))} placeholder="Add a fact, e.g. “Weekends always convert worse”" aria-label="New memory" />
            <button type="button" className={ps.primaryBtn} disabled={!memo.trim()} onClick={() => (set({ memories: [...s.memories, memo.trim()] }), setMemo(""))}>Add</button>
          </div>
        </>
      );
    case "skills":
      return <Skills />;
    case "permissions":
      return (
        <>
          <p className={styles.setLead}>The AI has your rights in NLS and never more. Anything that changes an account stays with you.</p>
          <Row title="Read metrics" hint="Everything you can see on dashboards and tables." tag="Always on">
            <Toggle on label="Read metrics" disabled />
          </Row>
          <Row title="Suggest options" hint="Options at the end of an answer. Choosing one only records your decision.">
            <Toggle on={s.suggest} label="Suggest options" onChange={() => set({ suggest: !s.suggest })} />
          </Row>
          <Row title="Change budgets, bids or statuses" hint="Not available to the AI. You make these changes yourself." tag="Off by design">
            <Toggle on={false} label="Change budgets" disabled />
          </Row>
          <p className={styles.setNote}>{ai.rules.filter((r) => r.on).length} rules from your playbook shape how the AI reads data. None of them lets it act.</p>
        </>
      );
    case "privacy":
      return (
        <>
          <Row title="Keep chats" hint="Older chats are deleted with their context.">
            <Select label="Keep chats" width={160} value={s.keep} options={["30 days", "90 days", "1 year", "Forever"].map((l) => ({ id: l, label: l }))} onChange={(keep) => set({ keep })} />
          </Row>
          <Row title="Share chats with the team" hint="Teammates see your chats and can continue them.">
            <Toggle on={s.share} label="Share chats with the team" onChange={() => set({ share: !s.share })} />
          </Row>
          <Row title="Delete all chats" hint="Your playbook and memory stay.">
            <button type="button" className={styles.setDanger}>Delete chats</button>
          </Row>
        </>
      );
  }
}

/** Skills: a list with an on/off for each; one opens to its rules or instructions */
function Skills() {
  const ai = useAi();
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const skill = ai.skills.find((k) => k.id === open);
  const patch = (id: string, p: Partial<(typeof ai.skills)[number]>) => ai.setSkills((l) => l.map((k) => (k.id === id ? { ...k, ...p } : k)));
  if (skill)
    return (
      <>
        <button type="button" className={styles.setBack} onClick={() => setOpen(null)}>
          <ChevronDown size={15} style={{ rotate: "90deg" }} /> Skills
        </button>
        {skill.id === "skill-playbook" ? (
          <Skill embedded />
        ) : (
          <div className={styles.skill} data-embedded>
            <div className={styles.skillHead}>
              <span className={styles.skillIcon}><BookOpen size={18} /></span>
              <div>
                <input className={styles.skillName} value={skill.name} aria-label="Skill name" onChange={(e) => patch(skill.id, { name: e.target.value })} />
                <p>{skill.hint}</p>
              </div>
            </div>
            <p className={styles.blockLabel}>Instructions · {skill.items.length}</p>
            <ul className={styles.rules}>
              {skill.items.map((it, i) => (
                <li key={i}>
                  <input value={it} aria-label="Instruction" onChange={(e) => patch(skill.id, { items: skill.items.map((x, j) => (j === i ? e.target.value : x)) })} />
                  <button type="button" className={styles.iconGhost} aria-label="Delete instruction" onClick={() => patch(skill.id, { items: skill.items.filter((_, j) => j !== i) })}>
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
            <div className={styles.addRule}>
              <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && draft.trim() && (patch(skill.id, { items: [...skill.items, draft.trim()] }), setDraft(""))} placeholder="Add an instruction" aria-label="New instruction" />
              <button type="button" className={ps.primaryBtn} disabled={!draft.trim()} onClick={() => (patch(skill.id, { items: [...skill.items, draft.trim()] }), setDraft(""))}>Add</button>
            </div>
            <p className={styles.skillNote}>Call it in a chat with @{skill.name}.</p>
          </div>
        )}
      </>
    );
  return (
    <>
      <p className={styles.setLead}>Saved instructions the AI follows. Turn one off to keep it out of answers; call any of them in a chat with @.</p>
      <ul className={styles.setList}>
        {ai.skills.map((k) => (
          <li key={k.id} className={styles.setSkillRow}>
            <button type="button" className={styles.setSkillOpen} onClick={() => setOpen(k.id)}>
              <span className={styles.setModelIcon}><BookOpen size={16} /></span>
              <div>
                <p className={styles.setTitle}>{k.name}</p>
                <p className={styles.setHint}>{k.id === "skill-playbook" ? `${ai.rules.filter((r) => r.on).length} rules · ${k.hint}` : `${k.items.length} instructions · ${k.hint}`}</p>
              </div>
            </button>
            <Toggle on={k.on} label={`Use ${k.name}`} onChange={() => patch(k.id, { on: !k.on })} />
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={styles.setAdd}
        onClick={() => {
          const id = `skill-${Date.now()}`;
          ai.setSkills((l) => [...l, { id, name: "New skill", hint: "Your own instructions", on: true, items: [] }]);
          setOpen(id);
        }}
      >
        <Plus size={15} /> New skill
      </button>
    </>
  );
}

/** The AI's settings window: sections on the left, rows with one control each on the right */
export function SettingsModal({ start = "general", s, set, onClose }: { start?: Section; s: AiSettings; set: (p: Partial<AiSettings>) => void; onClose: () => void }) {
  const [section, setSection] = useState<Section>(start);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const shown = NAV;
  const title = (NAV.find((n) => n !== "line" && n.id === section) as { label: string }).label;
  return (
    <Layer onClose={onClose}>
      <section className={styles.settings} role="dialog" aria-label="AI settings">
        <header className={styles.settingsHead}>
          <h3>Settings</h3>
          <button type="button" className={ps.iconBtn} aria-label="Close" onClick={onClose}><X size={18} /></button>
        </header>
        <div className={styles.settingsBody}>
          <nav className={styles.settingsNav} aria-label="Settings sections">
            {shown.map((n, i) =>
              n === "line" ? (
                i > 0 && shown[i - 1] !== "line" && i < shown.length - 1 ? <hr key={i} /> : null
              ) : (
                <button key={n.id} type="button" aria-current={n.id === section || undefined} onClick={() => setSection(n.id)}>
                  {n.icon}
                  {n.label}
                </button>
              ),
            )}
          </nav>
          <div className={styles.settingsMain}>
            <h4>{title}</h4>
            <Body section={section} s={s} set={set} />
          </div>
        </div>
      </section>
    </Layer>
  );
}
