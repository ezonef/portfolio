/** StockScoop test data: assets, holdings, news and price series. Nothing here is live market data. */

export type AssetKind = "Stock" | "Index" | "Crypto";
export type Asset = {
  id: string;
  ticker: string;
  name: string;
  kind: AssetKind;
  price: number;
  change: number; // % today
  /** logo: a letter or two on a colour */
  mark: string;
  color: string;
  /** shares held once a broker is connected */
  qty: number;
  avg: number;
  tags: string[];
  seed: number;
  stats: [string, string][];
};

export const ASSETS: Asset[] = [
  { id: "aapl", ticker: "AAPL", name: "Apple Inc.", kind: "Stock", price: 238.42, change: 1.24, mark: "A", color: "#1c1c1e", qty: 42, avg: 181.3, tags: ["Apple", "Stock", "Supply chain"], seed: 3, stats: [["Open", "236.10"], ["High", "239.80"], ["Low", "235.42"], ["Volume", "48.2M"], ["Mkt cap", "3.58T"], ["P/E", "36.4"]] },
  { id: "spx", ticker: "S&P", name: "S&P 500", kind: "Index", price: 6104.28, change: -0.42, mark: "500", color: "#3a3a3c", qty: 3, avg: 5420, tags: ["Index", "US market"], seed: 7, stats: [["Open", "6129.9"], ["High", "6131.2"], ["Low", "6088.4"], ["52W high", "6178.6"], ["52W low", "4953.6"], ["Div. yield", "1.3%"]] },
  { id: "dji", ticker: "DJI", name: "Dow Jones Industrial", kind: "Index", price: 44236.42, change: 0.38, mark: "DJ", color: "#2457c5", qty: 0, avg: 0, tags: ["Index", "US market"], seed: 11, stats: [["Open", "44069"], ["High", "44301"], ["Low", "44012"], ["52W high", "45073"], ["52W low", "37611"], ["Div. yield", "1.7%"]] },
  { id: "ge", ticker: "GE", name: "GE Aerospace", kind: "Stock", price: 138.42, change: -2.06, mark: "GE", color: "#2f6fb5", qty: 60, avg: 121.5, tags: ["Aerospace", "Stock"], seed: 5, stats: [["Open", "141.30"], ["High", "141.88"], ["Low", "137.90"], ["Volume", "6.1M"], ["Mkt cap", "151B"], ["P/E", "38.1"]] },
  { id: "nvda", ticker: "NVDA", name: "NVIDIA", kind: "Stock", price: 184.9, change: 2.87, mark: "N", color: "#4d8a1e", qty: 25, avg: 132.4, tags: ["Chips", "AI", "Stock"], seed: 13, stats: [["Open", "180.20"], ["High", "185.60"], ["Low", "179.88"], ["Volume", "211M"], ["Mkt cap", "4.51T"], ["P/E", "52.7"]] },
  { id: "sol", ticker: "SOL", name: "Solana", kind: "Crypto", price: 178.42, change: 4.12, mark: "S", color: "#7a3fe0", qty: 18, avg: 141.2, tags: ["Crypto", "Layer 1"], seed: 17, stats: [["Open", "171.30"], ["High", "180.05"], ["Low", "169.92"], ["Volume 24h", "4.2B"], ["Mkt cap", "86B"], ["Supply", "484M"]] },
  { id: "btc", ticker: "BTC", name: "Bitcoin", kind: "Crypto", price: 97412.5, change: 1.36, mark: "₿", color: "#e8891c", qty: 0.12, avg: 64100, tags: ["Crypto"], seed: 19, stats: [["Open", "98256"], ["High", "98610"], ["Low", "96880"], ["Volume 24h", "38B"], ["Mkt cap", "1.93T"], ["Supply", "19.8M"]] },
];

export const assetById = (id: string) => ASSETS.find((a) => a.id === id)!;

/** One line on what each asset is, for its page */
export const ABOUT: Record<string, string> = {
  aapl: "Designs and sells iPhone, Mac and iPad, and the services that run on them.",
  spx: "Five hundred of the largest US companies, weighted by their market value.",
  dji: "Thirty large US companies, weighted by share price.",
  ge: "Builds jet engines and aerospace systems for airlines and militaries.",
  nvda: "Designs graphics chips, now the main hardware in AI data centres.",
  sol: "A blockchain built for fast, cheap transactions, and its token, SOL.",
  btc: "The first cryptocurrency: a digital currency with a capped supply of 21 million.",
};

/** Market cap and 24h volume in $ billions, for the market table on Overall. Indices have no market cap */
export const MARKET: Record<string, { cap: number | null; vol: number | null }> = {
  aapl: { cap: 3580, vol: 11.5 },
  spx: { cap: null, vol: null },
  dji: { cap: null, vol: null },
  ge: { cap: 151, vol: 0.9 },
  nvda: { cap: 4510, vol: 39 },
  sol: { cap: 86, vol: 4.2 },
  btc: { cap: 1930, vol: 38 },
};

/** Watchlists — the "folders" from the first version, now lists on the Markets tab */
export const LISTS: { id: string; name: string; ids: string[] }[] = [
  { id: "all", name: "All", ids: ASSETS.map((a) => a.id) },
  { id: "tech", name: "Tech", ids: ["aapl", "nvda", "ge"] },
  { id: "index", name: "Indices", ids: ["spx", "dji"] },
  { id: "crypto", name: "Crypto", ids: ["sol", "btc"] },
];

export type Priority = "High" | "Medium" | "Low";
export type News = {
  id: string;
  asset: string;
  title: string;
  body: string;
  channel: string;
  /** How far to trust the source: a newsroom with editors, or the trade press */
  trust: "Verified outlet" | "Trade press";
  ago: string;
  priority: Priority;
  tags: string[];
  /** the past period that looked like this, for "Similar period" */
  similar: { when: string; move: string; recovery: string; seed: number; /** % move inside the period, and where it ended after */ pct: number; after: number };
};

export const NEWS: News[] = [
  { id: "n1", asset: "aapl", title: "Apple shares dip on supply chain report", body: "Apple Inc. shares slipped after a report of slower assembly at two suppliers in Asia ahead of the spring launch.", channel: "Reuters", trust: "Verified outlet", ago: "22 min", priority: "High", tags: ["Apple", "Supply chain"], similar: { when: "May 2022", move: "−9% in 3 weeks", recovery: "Back in 6 weeks", seed: 23, pct: -9, after: 0 } },
  { id: "n2", asset: "nvda", title: "NVIDIA beats estimates, guides higher", body: "Data centre revenue grew 62% year on year; the company raised next quarter’s outlook above consensus.", channel: "Bloomberg", trust: "Verified outlet", ago: "1 h", priority: "High", tags: ["Chips", "AI", "Earnings"], similar: { when: "Feb 2024", move: "+16% next day", recovery: "Held for 2 months", seed: 29, pct: 16, after: 16 } },
  { id: "n3", asset: "spx", title: "S&P 500 eases as yields tick up", body: "The index slipped 0.4% as the 10-year yield rose to 4.38% before Fed minutes on Wednesday.", channel: "FT", trust: "Verified outlet", ago: "2 h", priority: "Medium", tags: ["Index", "Rates"], similar: { when: "Oct 2023", move: "−5% in 4 weeks", recovery: "Back in 5 weeks", seed: 31, pct: -5, after: 0 } },
  { id: "n4", asset: "sol", title: "Solana network fees hit a yearly low", body: "Average fees fell under $0.001 after the validator upgrade, while daily active addresses rose 12%.", channel: "CoinDesk", trust: "Trade press", ago: "3 h", priority: "Low", tags: ["Crypto", "Layer 1"], similar: { when: "Mar 2024", move: "+22% in 2 weeks", recovery: "Gave back half", seed: 37, pct: 22, after: 11 } },
  { id: "n5", asset: "ge", title: "GE Aerospace trims delivery forecast", body: "Engine deliveries will land at the low end of guidance as a casting supplier catches up.", channel: "WSJ", trust: "Verified outlet", ago: "5 h", priority: "Medium", tags: ["Aerospace", "Supply chain"], similar: { when: "Jul 2023", move: "−7% in 2 weeks", recovery: "Back in 8 weeks", seed: 41, pct: -7, after: 0 } },
  { id: "n6", asset: "btc", title: "Bitcoin ETFs see a third day of outflows", body: "Spot funds lost $412M on Monday as the price hovered under $98,000.", channel: "The Block", trust: "Trade press", ago: "6 h", priority: "Low", tags: ["Crypto", "ETF"], similar: { when: "Aug 2024", move: "−12% in 10 days", recovery: "Back in 4 weeks", seed: 43, pct: -12, after: 0 } },
  { id: "n7", asset: "aapl", title: "Apple opens Vision tools to more developers", body: "The update lets third-party apps share one space, a step toward wider business use.", channel: "Bloomberg", trust: "Verified outlet", ago: "7 h", priority: "Medium", tags: ["Apple", "Vision"], similar: { when: "Jun 2023", move: "+4% in 2 weeks", recovery: "Held for 1 month", seed: 47, pct: 4, after: 4 } },
  { id: "n8", asset: "nvda", title: "Cloud providers raise AI spending plans again", body: "Three large buyers lifted next year’s budgets, with most of the increase going to data centre chips.", channel: "Reuters", trust: "Verified outlet", ago: "9 h", priority: "Medium", tags: ["Chips", "AI"], similar: { when: "Apr 2024", move: "+11% in 3 weeks", recovery: "Held for 6 weeks", seed: 53, pct: 11, after: 11 } },
  { id: "n9", asset: "sol", title: "Solana wallet makers agree on one login standard", body: "Five wallets will share a sign-in format, so apps no longer need a separate button for each.", channel: "The Block", trust: "Trade press", ago: "11 h", priority: "Low", tags: ["Crypto", "Wallets"], similar: { when: "Nov 2023", move: "+8% in 1 week", recovery: "Gave back half", seed: 59, pct: 8, after: 4 } },
  { id: "n10", asset: "dji", title: "Dow edges up as banks lead", body: "Lenders gained ahead of their quarterly reports while energy names slipped with oil.", channel: "WSJ", trust: "Verified outlet", ago: "12 h", priority: "Low", tags: ["Index", "Banks"], similar: { when: "Jan 2024", move: "+2% in 2 weeks", recovery: "Held for 1 month", seed: 61, pct: 2, after: 2 } },
  { id: "n11", asset: "aapl", title: "Services revenue sets another record", body: "Subscriptions and the App Store grew 14%, making up for flat iPhone sales in the quarter.", channel: "FT", trust: "Verified outlet", ago: "1 d", priority: "Medium", tags: ["Apple", "Earnings"], similar: { when: "Aug 2023", move: "+6% in 1 week", recovery: "Held for 2 months", seed: 67, pct: 6, after: 6 } },
  { id: "n12", asset: "nvda", title: "New export rules leave most chip sales untouched", body: "Analysts expect less than 3% of revenue to be affected by the updated list.", channel: "WSJ", trust: "Verified outlet", ago: "1 d", priority: "Low", tags: ["Chips", "Regulation"], similar: { when: "Oct 2023", move: "−8% in 2 weeks", recovery: "Back in 3 weeks", seed: 71, pct: -8, after: 0 } },
  { id: "n13", asset: "btc", title: "Bitcoin miners sell less of what they mine", body: "Reserves rose for a fourth week, the longest run since spring.", channel: "CoinDesk", trust: "Trade press", ago: "1 d", priority: "Low", tags: ["Crypto", "Mining"], similar: { when: "Feb 2024", move: "+18% in 3 weeks", recovery: "Held for 1 month", seed: 73, pct: 18, after: 18 } },
  { id: "n14", asset: "sol", title: "Solana validators vote to raise block limits", body: "The change adds room for about a fifth more transactions and takes effect next month.", channel: "CoinDesk", trust: "Trade press", ago: "2 d", priority: "Medium", tags: ["Crypto", "Layer 1"], similar: { when: "May 2024", move: "+9% in 10 days", recovery: "Gave back half", seed: 79, pct: 9, after: 4 } },
];

/** A small seeded random, so every chart draws the same each time */
function rand(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** A price walk of n points that ends at `end` and drifts by about `trend` over the period */
export function series(seed: number, n = 60, end = 100, trend = 0.08, vol = 0.025) {
  const r = rand(seed);
  const out: number[] = [];
  let v = 1;
  for (let i = 0; i < n; i++) {
    v *= 1 + (r() - 0.5) * vol * 2 + trend / n;
    out.push(v);
  }
  const k = end / out[n - 1];
  return out.map((x) => x * k);
}

/** A price walk whose first and last points differ by exactly `change` %, so a small chart never contradicts the number beside it */
export function moved(seed: number, n: number, end: number, change: number) {
  const r = rand(seed);
  const start = end / (1 + change / 100);
  const swing = Math.max(Math.abs(end - start), end * 0.002);
  let walk = 0;
  const raw = Array.from({ length: n }, () => (walk += r() - 0.5));
  const peak = Math.max(...raw.map(Math.abs)) || 1;
  return raw.map((v, i) => {
    const k = i / (n - 1);
    const noise = v - raw[0] - (raw[n - 1] - raw[0]) * k; // zero at both ends
    return start + (end - start) * k + (noise / peak) * swing * 0.45;
  });
}

/**
 * The shape of a past reaction: calm before, the move inside the marked period (points 18–40), then where it went after.
 * Drawn from the numbers it is labelled with, so the chart and the caption agree.
 */
export function reaction(seed: number, pct: number, after: number, n = 60) {
  const r = rand(seed);
  const level = (i: number) => {
    if (i < 18) return 0;
    if (i < 40) return (pct * (i - 18)) / 22;
    return pct + ((after - pct) * (i - 40)) / (n - 41);
  };
  return Array.from({ length: n }, (_, i) => 100 * (1 + level(i) / 100) + (r() - 0.5) * 1.6);
}

export type Candle = { o: number; h: number; l: number; c: number };
export function candles(seed: number, n = 32, end = 100): Candle[] {
  const closes = series(seed, n + 1, end, 0.06, 0.03);
  const r = rand(seed + 1);
  return closes.slice(1).map((c, i) => {
    const o = closes[i];
    const span = Math.abs(c - o) + c * 0.006;
    return { o, c, h: Math.max(o, c) + span * r() * 0.8, l: Math.min(o, c) - span * r() * 0.8 };
  });
}

export const RANGES = ["1D", "1W", "1M", "3M", "1Y", "All"] as const;
export type Range = (typeof RANGES)[number];
export const RANGE_SEED: Record<Range, number> = { "1D": 1, "1W": 2, "1M": 3, "3M": 4, "1Y": 5, All: 6 };
export const RANGE_TREND: Record<Range, number> = { "1D": 0.012, "1W": 0.02, "1M": 0.05, "3M": 0.09, "1Y": 0.28, All: 0.9 };

export const money = (v: number, digits = 2) => `$${v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
export const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}%`;

/** Portfolio value from holdings */
export const holdings = () => ASSETS.filter((a) => a.qty > 0);
export const portfolioValue = () => holdings().reduce((s, a) => s + a.qty * a.price, 0);
export const portfolioDay = () => holdings().reduce((s, a) => s + (a.qty * a.price * a.change) / (100 + a.change), 0);

export const COUNTRIES = ["Poland", "Germany", "Ukraine", "United Kingdom", "United States", "Spain", "France"];
export const DOCUMENTS = [
  { id: "id", label: "ID card", note: "Front and back", sides: 2 },
  { id: "passport", label: "Passport", note: "Photo page", sides: 1 },
  { id: "license", label: "Driver’s licence", note: "Front and back", sides: 2 },
] as const;
export type DocId = (typeof DOCUMENTS)[number]["id"];
