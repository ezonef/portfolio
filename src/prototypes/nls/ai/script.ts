/**
 * The AI's scripted reading of the test data. It never acts: it links metrics that move together,
 * applies the buyer's own rules from the skill, and leaves the decision to the buyer.
 */
import { ACCOUNTS, leafNodes, money, type Leaf } from "../product/data";

export type Row = Leaf & { id: string; name: string; account: string };
export const ROWS: Row[] = ACCOUNTS.flatMap((a) => leafNodes(a.children).map((n) => ({ ...n.leaf!, id: n.id, name: n.name, account: a.name })));

/** Something the buyer handed the AI to read: a whole widget, or one row of a table */
export type Ctx = { id: string; kind: "widget" | "row" | "dashboard" | "file" | "skill"; label: string; rows: string[]; /** A photo's preview */ thumb?: string };

export type Rule = { id: string; text: string; on: boolean; /** What the rule changes in a reading */ effect: "landing" | "early" | "pause" | "fatigue" | "custom" };
export const START_RULES: Rule[] = [
  { id: "r1", text: "If CPA rises while CTR holds, check the landing page before the bid", on: true, effect: "landing" },
  { id: "r2", text: "Don't judge a creative before it has spent $300", on: true, effect: "early" },
  { id: "r3", text: "ROAS under 2× after $300 spend: a candidate to pause. I decide", on: true, effect: "pause" },
  { id: "r4", text: "Frequency above 3 means the audience has seen it enough", on: false, effect: "fatigue" },
];

/** A skill: saved instructions the AI follows. The playbook's are the rules above; the others keep their own */
export type SkillDef = { id: string; name: string; hint: string; on: boolean; items: string[] };
export const START_SKILLS: SkillDef[] = [
  { id: "skill-playbook", name: "Buyer playbook", hint: "Your rules for reading metrics", on: true, items: [] },
  { id: "skill-report", name: "Weekly report", hint: "Summary in the format you send the team", on: true, items: ["Start with spend, revenue and ROAS for the week", "Then the three accounts that moved most, with one reason each", "End with what you plan to check next week"] },
  { id: "skill-creatives", name: "Creative checklist", hint: "What to check before scaling a creative", on: false, items: ["At least $300 spent and 3 days live", "CTR above the account average", "Landing CR not lower than last week"] },
];

export type Step = { label: string; value: string; delta: string; tone: "bad" | "good" | "flat"; note: string };
export type Block =
  | { t: "text"; text: string }
  | { t: "chain"; title: string; steps: Step[] }
  | { t: "rows"; title: string; cols: string[]; rows: { name: string; cells: string[]; tag?: { text: string; tone: "bad" | "good" | "muted" } }[] }
  | { t: "rule"; rule: string }
  | { t: "decide"; options: string[] }
  | { t: "sources"; items: string[] };
export type Answer = { blocks: Block[]; /** What the AI read, said while it works */ reading: string; /** Questions worth asking next, offered over the input */ next?: string[] };

const stats = (rows: Row[]) => {
  const spend = rows.reduce((n, r) => n + r.spend, 0);
  const revenue = rows.reduce((n, r) => n + r.revenue, 0);
  const purchases = rows.reduce((n, r) => n + r.purchases, 0);
  return { spend, revenue, purchases, roas: spend ? revenue / spend : 0, cpa: purchases ? spend / purchases : 0 };
};
const scopeOf = (ctx: Ctx[]) => {
  const ids = new Set(ctx.flatMap((c) => c.rows));
  const rows = ids.size ? ROWS.filter((r) => ids.has(r.id)) : ROWS;
  return { rows, label: ctx.length ? ctx.map((c) => c.label).join(", ") : "all accounts" };
};
const ruleOn = (rules: Rule[], e: Rule["effect"]) => rules.find((r) => r.on && r.effect === e);

export type Intent = "explain" | "creatives" | "overview" | "teach";
export function intentOf(text: string): Intent {
  const t = text.toLowerCase();
  if (/^(rule|always|never|правило|всегда|никогда)\b|remember|запомни/.test(t)) return "teach";
  if (/creative|креатив|ads?\b|pause/.test(t)) return "creatives";
  if (/overview|month|week|обзор|summary/.test(t)) return "overview";
  return "explain";
}

/** Why CPA moved: the metrics that moved with it, in the order one drives the next */
function explain(ctx: Ctx[], rules: Rule[]): Answer {
  const { rows, label } = scopeOf(ctx);
  const s = stats(rows);
  const landing = ruleOn(rules, "landing");
  const fatigue = ruleOn(rules, "fatigue");
  const steps: Step[] = [
    { label: "CPM", value: "$9.40", delta: "+11%", tone: "bad", note: "Traffic got a little pricier" },
    { label: "CTR", value: "1.8%", delta: "−0.1 pt", tone: "flat", note: "People still click" },
    { label: "Landing CR", value: "3.1%", delta: "−14%", tone: "bad", note: "Fewer clicks turn into orders" },
    { label: "CPA", value: money(s.cpa), delta: "+36%", tone: "bad", note: "CPM ÷ CTR ÷ landing CR" },
    { label: "ROAS", value: `${s.roas.toFixed(2)}×`, delta: "−1.6", tone: "bad", note: "Order value held, so it follows CPA" },
  ];
  if (fatigue) steps.splice(1, 0, { label: "Frequency", value: "3.4", delta: "+0.9", tone: "bad", note: "Above your limit of 3" });
  const blocks: Block[] = [
    {
      t: "text",
      text: landing
        ? `CPA on ${label} rose 36%, and the biggest part of it happens after the click: landing CR fell 14%. CPM grew 11% too, but CTR held, so the ads still work and the page is the first place to look.`
        : `CPA on ${label} rose 36%. The two metrics that moved most are CPM (+11%) and landing CR (−14%). Without a rule for this case I can't say which one you should act on.`,
    },
    { t: "chain", title: "How the metrics connect", steps },
  ];
  if (landing) blocks.push({ t: "rule", rule: landing.text });
  if (fatigue) blocks.push({ t: "rule", rule: fatigue.text });
  blocks.push(
    { t: "decide", options: landing ? ["Check the landing page", "Raise the bid anyway", "Wait one more day"] : ["Look at the landing page", "Look at the bid", "Teach me which matters"] },
    { t: "sources", items: [`${rows.length} ads`, "Tracker · landing CR", "Ads · CPM, CTR", "Confirmed revenue"] },
  );
  return { reading: `Reading ${rows.length} ads from ${label}`, blocks };
}

/** Which creatives work, read through the buyer's spend and ROAS rules */
function creatives(ctx: Ctx[], rules: Rule[]): Answer {
  const { rows, label } = scopeOf(ctx);
  const early = ruleOn(rules, "early");
  const pause = ruleOn(rules, "pause");
  const list = [...rows].filter((r) => r.spend > 0).sort((a, b) => b.revenue / b.spend - a.revenue / a.spend);
  const tagOf = (r: Row): { text: string; tone: "bad" | "good" | "muted" } | undefined => {
    const roas = r.revenue / r.spend;
    if (early && r.spend < 300) return { text: "Too early", tone: "muted" };
    if (pause && roas < 2) return { text: "Candidate to pause", tone: "bad" };
    if (!pause && roas < 2) return { text: "Low ROAS", tone: "bad" };
    if (roas >= 4) return { text: "Works", tone: "good" };
    return undefined;
  };
  const candidates = list.filter((r) => tagOf(r)?.text === "Candidate to pause" || tagOf(r)?.text === "Low ROAS");
  const blocks: Block[] = [
    {
      t: "text",
      text: candidates.length
        ? `${list.length} creatives in ${label}. ${candidates.length} fall under your pause rule${early ? `, and ${list.filter((r) => r.spend < 300).length} are too early to judge` : ""}. I don't pause anything: the list is for you.`
        : `${list.length} creatives in ${label}, and none of them falls under your pause rule.`,
    },
    {
      t: "rows",
      title: "Creatives by ROAS",
      cols: ["Spend", "CPA", "ROAS"],
      rows: list.slice(0, 7).map((r) => ({ name: r.name, cells: [money(r.spend), r.purchases ? money(r.spend / r.purchases) : "—", `${(r.revenue / r.spend).toFixed(2)}×`], tag: tagOf(r) })),
    },
  ];
  if (early) blocks.push({ t: "rule", rule: early.text });
  if (pause) blocks.push({ t: "rule", rule: pause.text });
  blocks.push(
    { t: "decide", options: candidates.length ? [`I'll pause ${candidates[0].name}`, "Keep them running", "Show me their landing CR"] : ["Show me the best one", "Compare with last week"] },
    { t: "sources", items: [`${list.length} creatives`, "Ads · spend", "Confirmed revenue"] },
  );
  return { reading: `Comparing ${list.length} creatives from ${label}`, blocks };
}

function overview(ctx: Ctx[]): Answer {
  const { rows, label } = scopeOf(ctx);
  const s = stats(rows);
  return {
    reading: `Summing ${rows.length} ads from ${label}`,
    blocks: [
      { t: "text", text: `This week ${label} spent ${money(s.spend)} and returned ${money(s.revenue)}. Revenue grew faster than spend, but the gap narrowed over the last two days.` },
      {
        t: "chain",
        title: "What moved together",
        steps: [
          { label: "Spend", value: money(s.spend), delta: "+12%", tone: "flat", note: "Budgets scaled" },
          { label: "Purchases", value: String(s.purchases), delta: "+9%", tone: "good", note: "Grew slower than spend" },
          { label: "CPA", value: money(s.cpa), delta: "+3%", tone: "bad", note: "Spend ÷ purchases: each order costs more" },
          { label: "ROAS", value: `${s.roas.toFixed(2)}×`, delta: "+0.3", tone: "good", note: "Still up: orders got bigger" },
        ],
      },
      { t: "decide", options: ["Keep budgets as they are", "Scale the best account", "Look again tomorrow"] },
      { t: "sources", items: [`${rows.length} ads`, "Ads · spend", "Confirmed revenue"] },
    ],
  };
}

/** What to ask after each kind of answer */
const NEXT: Record<Intent, string[]> = {
  explain: ["Which ads lost the most landing CR?", "Compare with last week", "Check my creatives"],
  creatives: ["Which creative should I scale?", "Why did CPA rise?", "Weekly overview"],
  overview: ["Why did CPA rise?", "Check my creatives", "Which account moved most?"],
  teach: ["Why did CPA rise?", "Check my creatives"],
};

export const nextFor = (question: string) => NEXT[intentOf(question)];

export function answer(text: string, ctx: Ctx[], rules: Rule[]): Answer {
  return { ...read(text, ctx, rules), next: nextFor(text) };
}

function read(text: string, ctx: Ctx[], rules: Rule[]): Answer {
  const intent = intentOf(text);
  if (intent === "teach")
    return {
      reading: "Adding a rule to Buyer playbook",
      blocks: [
        { t: "text", text: "Saved to your skill. I'll read the metrics this way from now on and show the rule whenever it changes an answer." },
        { t: "rule", rule: ruleText(text) },
      ],
    };
  if (intent === "creatives") return creatives(ctx, rules);
  if (intent === "overview") return overview(ctx);
  return explain(ctx, rules);
}

/** The rule a buyer typed in the chat, without the "rule:" in front */
export const ruleText = (text: string) => {
  const t = text.replace(/^(rule|правило)\s*[:—-]?\s*/i, "").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};
