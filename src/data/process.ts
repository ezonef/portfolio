import type { WallCard } from "@/components/site/CardWall/CardWall";
/**
 * My design process — the page's words. Everything in [brackets] is a placeholder: replace it with your own.
 * Layout: src/app/process/page.tsx. Illustrations are Hairline figures (public/hairline).
 */

export const processHero = {
  title: ["I design the system.", "The screens follow."],
  lead: "Most of my time goes into framing the problem and the rules behind an interface. Once those are written down, screens come fast — and every state is already covered.",
};

export const processFacts = [
  { label: "Focus", value: "B2B · admin · systems" },
  { label: "Platforms", value: "Web · iOS" },
  { label: "Works with", value: "PMs · devs · AI" },
  { label: "Ends with", value: "Dev-ready system" },
];

/** Read one line at a time as you scroll */
export const timeStatements = [
  "Drawing a screen is cheap now.",
  "Deciding what it should do is not.",
  "So that's where my time goes.",
];

export const ai = {
  tag: "AI in my workflow",
  title: ["AI does the typing.", "I make the calls."],
  noTrust:
    "Where I don't trust it: research conclusions, accessibility sign-off and anything a user will rely on. Those I check by hand.",
  toolkit: [
    { name: "Claude Code", use: "Prototypes and front end" },
    { name: "Figma + Variables", use: "The source of truth" },
    { name: "Custom skills", use: "Component architecture, design audits" },
    { name: "Hairline", use: "The illustrations on this page" },
  ],
};

/**
 * Before / after AI, stage by stage of the classic process (Discover → Deliver).
 * Each dot is a feature, placed by the hours that stage took. With AI, prototyping shrinks
 * and the time goes into discovery and definition — better decisions, and a shorter project.
 * `median` is the typical hours for a mid-size B2B feature; `spread` is how much features differ
 * (log scale: 0.3 ≈ most features within ±35% of the median, with a long tail of slow ones).
 */
const STAGES = ["Discover", "Define", "Ideate", "Prototype", "Test", "Deliver"];
const BEFORE = [
  { median: 4, spread: 0.35 },
  { median: 3, spread: 0.3 },
  { median: 6, spread: 0.35 },
  { median: 12, spread: 0.3 },
  { median: 3.5, spread: 0.35 },
  { median: 5, spread: 0.3 },
];
const AFTER = [
  { median: 7, spread: 0.3 },
  { median: 5, spread: 0.3 },
  { median: 3, spread: 0.35 },
  { median: 3.5, spread: 0.4 },
  { median: 4, spread: 0.3 },
  { median: 1.5, spread: 0.4 },
];

export const drawingTime = {
  title: ["Where the hours go,", "before and after AI."],
  text: "Each dot is a feature I shipped, placed by the hours one stage of it took. AI drafts the prototypes and the handoff, so those stages shrink — and the saved hours go into discovery and definition. Better-decided features, in less time overall.",
  columns: [
    ...STAGES.map((label, i) => ({ label, ...BEFORE[i] })),
    ...STAGES.map((label, i) => ({ label, ...AFTER[i] })),
  ],
  /** Index of the column where AI entered the workflow */
  aiFrom: STAGES.length,
  note: "Hours per stage of a feature · one dot per feature",
};

export type Step = {
  id: string;
  /** The stage of the process, matching the bottom bar */
  tag: string;
  title: string;
  /** One string per paragraph */
  text: string[];
  figure: "deck" | "ripple" | "states";
};

export const steps: Step[] = [
  {
    id: "architecture",
    tag: "Define",
    title: "Organising the architecture",
    text: [
      "Before any screen: the objects, who can do what, and where everything lives. AI drafts the map from interviews, docs and the existing product; I decide what is one thing and what is two, and what belongs together.",
      "The result is one map of entities, roles and navigation that the whole team signs off — so nobody argues about structure once the screens start, and every later decision has a place to go.",
    ],
    figure: "deck",
  },
  {
    id: "pains",
    tag: "Ideate",
    title: "Business pains, and how they get solved",
    text: [
      "Every flow starts from a cost — lost hours, support tickets, churn, a deal that stalls on a missing feature. I rank the pains by what they cost the business, not by how loud they are.",
      "Each pain gets a change in the product and a number that proves it worked. AI helps me explore many directions fast; I keep the ones that move that number and drop the rest before they reach a sprint.",
    ],
    figure: "ripple",
  },
  {
    id: "system",
    tag: "Prototype",
    title: "Building the system",
    text: [
      "Tokens and components first, so one decision updates every screen that uses it — instead of fifty frames by hand. Screens are assembled from the library, and the prototype runs in code on test data.",
      "Then every state on purpose: empty, loading, error, long text, no permission. Developers get a system they can build from, not a pile of pictures to guess at.",
    ],
    figure: "states",
  },
];

/** What a team gets from working with me: their product gets better without their process breaking */
export const skills = {
  tag: "What you get",
  title: ["I improve your product.", "I don't rebuild it."],
  text: "You keep your team, your process and your users' habits. I add what moves your numbers — and fit my work around the way you like to work.",
  items: [
    { kind: "plain", scene: "workflow", kicker: "Your process", name: "Your tools, your sprints", stat: "I add on top" },
    {
      kind: "accent",
      tone: "a",
      scene: "addons",
      name: "Better, not different",
      text: "New features slot into the app your users already know — same look, same habits, nothing to relearn.",
    },
    {
      kind: "metric",
      kicker: "Your metrics",
      name: "Your metric sets the goal",
      figure: "2×",
      caption: "card activations — the one number the team asked to move. I work on what you need, not on ideas you didn't ask for.",
      before: 31,
      after: 64,
    },
    {
      kind: "accent",
      tone: "b",
      scene: "setup",
      name: "Your setup stays. I add to it.",
      text: "Your process, your team and your release rhythm stay as they are — I add improvements on top. Nothing to migrate, nothing to relearn.",
    },
    {
      kind: "statement",
      note: "How I start",
      name: "Your problem first. Pixels second.",
      text: "Before any screen I find out what is actually broken — and fix that, not what looks old.",
    },
    { kind: "plain", scene: "week", kicker: "Predictable", name: "A demo every week", stat: "No surprises" },
    { kind: "plain", scene: "validation", kicker: "Less risk", name: "Tested before it's built", stat: "Less rework" },
  ] as WallCard[],
};

export const collaborationIntro = "Short loops and written decisions, so the team always knows where the design is.";

export const collaboration = [
  { when: "Weekly", what: "Demo call: what changed, what is next, open questions." },
  { when: "Daily", what: "Async updates in Figma comments, Slack, Telegram…" },
  { when: "Always", what: "A shared decision log so nobody re-argues settled questions." },
];
