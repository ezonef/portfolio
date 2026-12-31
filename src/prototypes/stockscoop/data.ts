/** StockScoop test data: assets, holdings, news and price series. Nothing here is live market data. */

export type AssetKind = "Stock" | "ETF" | "Index" | "Crypto";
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
  { id: "ge", ticker: "GE", name: "GE Aerospace", kind: "Stock", price: 138.42, change: -2.1, mark: "GE", color: "#2f6fb5", qty: 60, avg: 121.5, tags: ["Aerospace", "Stock"], seed: 5, stats: [["Open", "141.39"], ["High", "141.88"], ["Low", "137.90"], ["Volume", "6.1M"], ["Mkt cap", "151B"], ["P/E", "38.1"]] },
  { id: "nvda", ticker: "NVDA", name: "NVIDIA", kind: "Stock", price: 184.9, change: 2.87, mark: "N", color: "#4d8a1e", qty: 25, avg: 132.4, tags: ["Chips", "AI", "Stock"], seed: 13, stats: [["Open", "180.20"], ["High", "185.60"], ["Low", "179.88"], ["Volume", "211M"], ["Mkt cap", "4.51T"], ["P/E", "52.7"]] },
  { id: "sol", ticker: "SOL", name: "Solana", kind: "Crypto", price: 178.42, change: 12.4, mark: "◎", color: "#101014", qty: 18, avg: 141.2, tags: ["Crypto", "Layer 1"], seed: 17, stats: [["Open", "158.74"], ["High", "180.05"], ["Low", "157.90"], ["Volume 24h", "9.6B"], ["Mkt cap", "86B"], ["Supply", "484M"]] },
  { id: "btc", ticker: "BTC", name: "Bitcoin", kind: "Crypto", price: 97412.5, change: 1.4, mark: "₿", color: "#f08c16", qty: 0.12, avg: 64100, tags: ["Crypto"], seed: 19, stats: [["Open", "96068"], ["High", "98610"], ["Low", "95740"], ["Volume 24h", "38B"], ["Mkt cap", "1.93T"], ["Supply", "19.8M"]] },
  { id: "eth", ticker: "ETH", name: "Ethereum", kind: "Crypto", price: 3412.6, change: -0.9, mark: "Ξ", color: "#627eea", qty: 0, avg: 0, tags: ["Crypto", "Layer 1"], seed: 23, stats: [["Open", "3443.6"], ["High", "3468.0"], ["Low", "3391.2"], ["Volume 24h", "17B"], ["Mkt cap", "411B"], ["Supply", "120M"]] },
  { id: "usdt", ticker: "USDT", name: "Tether", kind: "Crypto", price: 1, change: 0.01, mark: "₮", color: "#009393", qty: 843.15, avg: 1, tags: ["Crypto", "Stablecoin"], seed: 29, stats: [["Open", "1.000"], ["High", "1.001"], ["Low", "0.999"], ["Volume 24h", "92B"], ["Mkt cap", "139B"], ["Supply", "139B"]] },
];

/** New prices, close to the old ones: what a refresh brings. A dollar coin stays a dollar */
export function refreshPrices() {
  for (const a of ASSETS) {
    if (Math.abs(a.price - 1) < 0.02) continue;
    const step = (Math.random() < 0.5 ? -1 : 1) * (0.08 + Math.random() * 0.42);
    const digits = a.price < 1 ? 4 : 2;
    a.price = Number((a.price * (1 + step / 100)).toFixed(digits));
    a.change = Number((a.change + step).toFixed(2));
  }
}
export const assetById = (id: string) => ASSETS.find((a) => a.id === id)!;

/** Market cap and 24h volume in $ billions, for the market table on Overall. Indices have no market cap */
export const MARKET: Record<string, { cap: number | null; vol: number | null }> = {
  aapl: { cap: 3580, vol: 11.5 },
  spx: { cap: null, vol: null },
  dji: { cap: null, vol: null },
  ge: { cap: 151, vol: 0.9 },
  nvda: { cap: 4510, vol: 39 },
  sol: { cap: 86, vol: 9.6 },
  btc: { cap: 1930, vol: 38 },
  eth: { cap: 411, vol: 17 },
  usdt: { cap: 139, vol: 92 },
};

/* The rest of the market. Shorter to write down: the day's figures are worked out from the price and the move */
export const SECTORS = ["Tech", "Chips", "Finance", "Health", "Energy", "Consumer", "Industry"] as const;
export type Sector = (typeof SECTORS)[number];
type More = [id: string, ticker: string, name: string, kind: AssetKind, price: number, change: number, mark: string, color: string, sector: Sector | null, /** $ billions */ cap: number | null, vol: number | null, /** P/E of a stock, yearly fee of a fund, coins in circulation */ last: string];
const MORE: More[] = [
  ["msft", "MSFT", "Microsoft", "Stock", 448.2, 0.86, "M", "#0f6cbd", "Tech", 3330, 8.9, "35.8"],
  ["googl", "GOOGL", "Alphabet", "Stock", 192.4, 1.92, "G", "#3b78e7", "Tech", 2350, 6.1, "25.1"],
  ["amzn", "AMZN", "Amazon", "Stock", 226.1, -0.64, "a", "#c45500", "Tech", 2380, 8.4, "46.2"],
  ["meta", "META", "Meta Platforms", "Stock", 612.8, 3.14, "∞", "#0668e1", "Tech", 1550, 9.7, "28.9"],
  ["nflx", "NFLX", "Netflix", "Stock", 914.5, 4.35, "N", "#b1060f", "Tech", 391, 3.8, "51.7"],
  ["amd", "AMD", "AMD", "Stock", 124.6, -3.42, "AMD", "#1f7a5c", "Chips", 202, 4.9, "109"],
  ["tsm", "TSM", "Taiwan Semiconductor", "Stock", 201.7, 1.58, "TS", "#c4122f", "Chips", 1050, 3.1, "31.4"],
  ["asml", "ASML", "ASML", "Stock", 742.9, -1.27, "AS", "#10069f", "Chips", 292, 1.2, "38.6"],
  ["avgo", "AVGO", "Broadcom", "Stock", 229.3, 2.06, "B", "#a5121e", "Chips", 1070, 5.5, "187"],
  ["jpm", "JPM", "JPMorgan Chase", "Stock", 243.6, 1.33, "JP", "#5c3d1e", "Finance", 686, 2.2, "13.5"],
  ["v", "V", "Visa", "Stock", 316.8, 0.41, "V", "#1a1f71", "Finance", 621, 1.7, "32.5"],
  ["ma", "MA", "Mastercard", "Stock", 527.4, 0.52, "MC", "#cc3300", "Finance", 484, 1.3, "39.8"],
  ["brk", "BRK.B", "Berkshire Hathaway", "Stock", 456.1, 0.18, "BH", "#2c3e6b", "Finance", 984, 1.6, "9.2"],
  ["lly", "LLY", "Eli Lilly", "Stock", 778.3, -2.85, "L", "#d52b1e", "Health", 739, 2.9, "84.1"],
  ["nvo", "NVO", "Novo Nordisk", "Stock", 86.2, -4.71, "NN", "#001965", "Health", 387, 1.1, "27.3"],
  ["jnj", "JNJ", "Johnson & Johnson", "Stock", 146.9, 0.34, "JJ", "#c8102e", "Health", 354, 1.0, "21.2"],
  ["xom", "XOM", "Exxon Mobil", "Stock", 108.7, -1.16, "X", "#b3122a", "Energy", 478, 1.6, "13.4"],
  ["shel", "SHEL", "Shell", "Stock", 63.4, -0.88, "S", "#b88a00", "Energy", 195, 0.4, "12.6"],
  ["tsla", "TSLA", "Tesla", "Stock", 403.8, 5.62, "T", "#c1121f", "Consumer", 1300, 31, "110"],
  ["ko", "KO", "Coca-Cola", "Stock", 62.3, 0.27, "CC", "#c8001a", "Consumer", 268, 0.9, "25.7"],
  ["mcd", "MCD", "McDonald’s", "Stock", 291.5, -0.35, "Mc", "#a8231c", "Consumer", 209, 0.9, "25.5"],
  ["nke", "NKE", "Nike", "Stock", 75.1, -1.94, "NK", "#3a3a3c", "Consumer", 112, 0.8, "23.2"],
  ["dis", "DIS", "Disney", "Stock", 111.6, 0.73, "D", "#113ccf", "Consumer", 202, 0.9, "41.0"],
  ["ba", "BA", "Boeing", "Stock", 177.9, 2.21, "BA", "#1d4289", "Industry", 133, 1.5, "—"],
  ["cat", "CAT", "Caterpillar", "Stock", 366.2, 0.61, "CAT", "#8a6d00", "Industry", 177, 0.8, "16.9"],
  ["ndx", "NDX", "Nasdaq 100", "Index", 21326.1, 0.94, "100", "#0b7a91", null, null, null, "0.7%"],
  ["wig", "WIG20", "Warsaw 20", "Index", 2248.6, 0.57, "W20", "#b3263c", null, null, null, "5.1%"],
  ["voo", "VOO", "Vanguard S&P 500", "ETF", 561.2, -0.41, "VO", "#8c1d2f", null, 593, 3.1, "0.03%"],
  ["qqq", "QQQ", "Invesco Nasdaq 100", "ETF", 519.4, 0.92, "QQ", "#1b4fa0", null, 318, 16.4, "0.20%"],
  ["vwce", "VWCE", "Vanguard All-World", "ETF", 141.8, 0.23, "VW", "#6b2737", null, 19, 0.1, "0.22%"],
  ["gld", "GLD", "SPDR Gold", "ETF", 242.7, 1.08, "Au", "#9a7400", null, 74, 1.9, "0.40%"],
  ["bnb", "BNB", "BNB", "Crypto", 694.3, 0.82, "bsc", "#e0a800", null, 100, 1.9, "144M"],
  ["xrp", "XRP", "XRP", "Crypto", 2.31, -3.18, "X", "#3a4a5c", null, 132, 6.8, "57B"],
  ["doge", "DOGE", "Dogecoin", "Crypto", 0.32, 6.9, "Ð", "#a88c2a", null, 47, 3.9, "147B"],
  ["trx", "TRX", "TRON", "Crypto", 0.25, 1.21, "trx", "#e50914", null, 22, 0.9, "86B"],
  ["avax", "AVAX", "Avalanche", "Crypto", 37.6, 4.12, "avax", "#e84142", null, 15, 0.6, "410M"],
  ["link", "LINK", "Chainlink", "Crypto", 21.8, -2.44, "L", "#2a5ada", null, 14, 0.9, "638M"],
  ["usdc", "USDC", "USD Coin", "Crypto", 1, 0.01, "$", "#2775ca", null, 44, 8.2, "44B"],
];
const short = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : `${(n / 1e6).toFixed(1)}M`);
const capText = (b: number) => (b >= 1000 ? `${(b / 1000).toFixed(2)}T` : `${b}B`);
const flat = (id: string) => id === "usdc";
MORE.forEach(([id, ticker, name, kind, price, change, mark, color, sector, cap, vol, last], i) => {
  const open = price / (1 + change / 100);
  const wide = price * (flat(id) ? 0.001 : 0.004 + Math.abs(change) / 900);
  const num = (n: number) => (n >= 10000 ? String(Math.round(n)) : n.toFixed(price < 10 ? 3 : 2));
  const day: [string, string][] = [["Open", num(open)], ["High", num(Math.max(open, price) + wide)], ["Low", num(Math.min(open, price) - wide)]];
  const rest: [string, string][] =
    kind === "Index" ? [["52W high", num(price * 1.04)], ["52W low", num(price * 0.79)], ["Div. yield", last]]
    : kind === "Crypto" ? [["Volume 24h", capText(vol!)], ["Mkt cap", capText(cap!)], ["Supply", last]]
    : [["Volume", short((vol! * 1e9) / price)], [kind === "ETF" ? "Assets" : "Mkt cap", capText(cap!)], [kind === "ETF" ? "Yearly fee" : "P/E", last]];
  ASSETS.push({ id, ticker, name, kind, price, change, mark, color, qty: 0, avg: 0, tags: [...(sector ? [sector] : []), ...(flat(id) ? ["Stablecoin"] : []), kind], seed: 101 + i * 6, stats: [...day, ...rest] });
  MARKET[id] = { cap, vol };
});
/** The sector of a stock. The first nine say it here */
const OWN_SECTOR: Record<string, Sector> = { aapl: "Tech", nvda: "Chips", ge: "Industry" };
export const sectorOf = (id: string) => OWN_SECTOR[id] ?? MORE.find((m) => m[0] === id)?.[8] ?? null;

export type Priority = "High" | "Medium" | "Low";
export type News = {
  id: string;
  asset: string;
  title: string;
  body: string;
  channel: string;
  /** How far to trust the source: a newsroom with editors, the trade press, or something the user added */
  trust: "Verified outlet" | "Trade press" | "Social post" | "Your link";
  ago: string;
  priority: Priority;
  tags: string[];
  /** % the asset moved in the hour after the story came out, when the story is what moved it */
  impact?: number;
  /** the past period that looked like this, for "Similar period" */
  similar: { when: string; move: string; recovery: string; seed: number; /** % move inside the period, and where it ended after */ pct: number; after: number };
};

const minutesOf = (ago: string) => parseInt(ago) * (ago.endsWith("d") ? 1440 : ago.endsWith("h") ? 60 : 1);
export const NEWS: News[] = ([
  { id: "n1", impact: -0.8, asset: "aapl", title: "Apple shares dip on supply chain report", body: "Apple Inc. shares slipped after a report of slower assembly at two suppliers in Asia ahead of the spring launch.", channel: "Reuters", trust: "Verified outlet", ago: "22 min", priority: "High", tags: ["Apple", "Supply chain"], similar: { when: "May 2022", move: "−9% in 3 weeks", recovery: "Back in 6 weeks", seed: 23, pct: -9, after: 0 } },
  { id: "n2", impact: 2.4, asset: "nvda", title: "NVIDIA beats estimates, guides higher", body: "Data centre revenue grew 62% year on year; the company raised next quarter’s outlook above consensus.", channel: "Bloomberg", trust: "Verified outlet", ago: "1 h", priority: "High", tags: ["Chips", "AI", "Earnings"], similar: { when: "Feb 2024", move: "+16% next day", recovery: "Held for 2 months", seed: 29, pct: 16, after: 16 } },
  { id: "n3", impact: -0.5, asset: "spx", title: "S&P 500 eases as yields tick up", body: "The index slipped 0.4% as the 10-year yield rose to 4.38% before Fed minutes on Wednesday.", channel: "FT", trust: "Verified outlet", ago: "2 h", priority: "Medium", tags: ["Index", "Rates"], similar: { when: "Oct 2023", move: "−5% in 4 weeks", recovery: "Back in 5 weeks", seed: 31, pct: -5, after: 0 } },
  { id: "n4", impact: 1.1, asset: "sol", title: "Solana network fees hit a yearly low", body: "Average fees fell under $0.001 after the validator upgrade, while daily active addresses rose 12%.", channel: "CoinDesk", trust: "Trade press", ago: "3 h", priority: "Low", tags: ["Crypto", "Layer 1"], similar: { when: "Mar 2024", move: "+22% in 2 weeks", recovery: "Gave back half", seed: 37, pct: 22, after: 11 } },
  { id: "n5", impact: -1.9, asset: "ge", title: "GE Aerospace trims delivery forecast", body: "Engine deliveries will land at the low end of guidance as a casting supplier catches up.", channel: "WSJ", trust: "Verified outlet", ago: "5 h", priority: "Medium", tags: ["Aerospace", "Supply chain"], similar: { when: "Jul 2023", move: "−7% in 2 weeks", recovery: "Back in 8 weeks", seed: 41, pct: -7, after: 0 } },
  { id: "n6", impact: -0.6, asset: "btc", title: "Bitcoin ETFs see a third day of outflows", body: "Spot funds lost $412M on Monday as the price hovered under $98,000.", channel: "The Block", trust: "Trade press", ago: "6 h", priority: "Low", tags: ["Crypto", "ETF"], similar: { when: "Aug 2024", move: "−12% in 10 days", recovery: "Back in 4 weeks", seed: 43, pct: -12, after: 0 } },
  { id: "n7", asset: "aapl", title: "Apple opens Vision tools to more developers", body: "The update lets third-party apps share one space, a step toward wider business use.", channel: "Bloomberg", trust: "Verified outlet", ago: "7 h", priority: "Medium", tags: ["Apple", "Vision"], similar: { when: "Jun 2023", move: "+4% in 2 weeks", recovery: "Held for 1 month", seed: 47, pct: 4, after: 4 } },
  { id: "n8", impact: 0.9, asset: "nvda", title: "Cloud providers raise AI spending plans again", body: "Three large buyers lifted next year’s budgets, with most of the increase going to data centre chips.", channel: "Reuters", trust: "Verified outlet", ago: "9 h", priority: "Medium", tags: ["Chips", "AI"], similar: { when: "Apr 2024", move: "+11% in 3 weeks", recovery: "Held for 6 weeks", seed: 53, pct: 11, after: 11 } },
  { id: "n9", asset: "sol", title: "Solana wallet makers agree on one login standard", body: "Five wallets will share a sign-in format, so apps no longer need a separate button for each.", channel: "The Block", trust: "Trade press", ago: "11 h", priority: "Low", tags: ["Crypto", "Wallets"], similar: { when: "Nov 2023", move: "+8% in 1 week", recovery: "Gave back half", seed: 59, pct: 8, after: 4 } },
  { id: "n10", asset: "dji", title: "Dow edges up as banks lead", body: "Lenders gained ahead of their quarterly reports while energy names slipped with oil.", channel: "WSJ", trust: "Verified outlet", ago: "12 h", priority: "Low", tags: ["Index", "Banks"], similar: { when: "Jan 2024", move: "+2% in 2 weeks", recovery: "Held for 1 month", seed: 61, pct: 2, after: 2 } },
  { id: "n11", asset: "aapl", title: "Services revenue sets another record", body: "Subscriptions and the App Store grew 14%, making up for flat iPhone sales in the quarter.", channel: "FT", trust: "Verified outlet", ago: "1 d", priority: "Medium", tags: ["Apple", "Earnings"], similar: { when: "Aug 2023", move: "+6% in 1 week", recovery: "Held for 2 months", seed: 67, pct: 6, after: 6 } },
  { id: "n12", asset: "nvda", title: "New export rules leave most chip sales untouched", body: "Analysts expect less than 3% of revenue to be affected by the updated list.", channel: "WSJ", trust: "Verified outlet", ago: "1 d", priority: "Low", tags: ["Chips", "Regulation"], similar: { when: "Oct 2023", move: "−8% in 2 weeks", recovery: "Back in 3 weeks", seed: 71, pct: -8, after: 0 } },
  { id: "n13", asset: "btc", title: "Bitcoin miners sell less of what they mine", body: "Reserves rose for a fourth week, the longest run since spring.", channel: "CoinDesk", trust: "Trade press", ago: "1 d", priority: "Low", tags: ["Crypto", "Mining"], similar: { when: "Feb 2024", move: "+18% in 3 weeks", recovery: "Held for 1 month", seed: 73, pct: 18, after: 18 } },
  { id: "n14", asset: "sol", title: "Solana validators vote to raise block limits", body: "The change adds room for about a fifth more transactions and takes effect next month.", channel: "CoinDesk", trust: "Trade press", ago: "2 d", priority: "Medium", tags: ["Crypto", "Layer 1"], similar: { when: "May 2024", move: "+9% in 10 days", recovery: "Gave back half", seed: 79, pct: 9, after: 4 } },
  { id: "n15", impact: 4.1, asset: "tsla", title: "Tesla deliveries come in above forecasts", body: "The quarter’s count beat the average estimate by 4%, helped by a cheaper version of its best-selling car.", channel: "Reuters", trust: "Verified outlet", ago: "48 min", priority: "High", tags: ["Cars", "Earnings"], similar: { when: "Oct 2023", move: "+12% in 3 weeks", recovery: "Held for 2 months", seed: 83, pct: 12, after: 12 } },
  { id: "n16", impact: -3.9, asset: "nvo", title: "Novo Nordisk slips after a rival’s trial results", body: "A competing weight-loss medicine did better than expected in a late trial, and holders took profit.", channel: "Bloomberg", trust: "Verified outlet", ago: "2 h", priority: "High", tags: ["Health", "Trials"], similar: { when: "Dec 2023", move: "−11% in 4 weeks", recovery: "Recovered half", seed: 89, pct: -11, after: -5.5 } },
  { id: "n17", impact: 3.6, asset: "nflx", title: "Netflix adds more subscribers than expected", body: "The plan with adverts brought in over half of new sign-ups in the countries that have it.", channel: "WSJ", trust: "Verified outlet", ago: "3 h", priority: "High", tags: ["Streaming", "Earnings"], similar: { when: "Jan 2024", move: "+14% in 2 weeks", recovery: "Held for 2 months", seed: 97, pct: 14, after: 14 } },
  { id: "n18", impact: -2.8, asset: "amd", title: "AMD guides below estimates for its AI chips", body: "The company expects sales of data centre chips to stay flat next quarter while buyers wait for the new line.", channel: "Reuters", trust: "Verified outlet", ago: "4 h", priority: "High", tags: ["Chips", "AI", "Earnings"], similar: { when: "May 2024", move: "−9% in 3 weeks", recovery: "Back in 5 weeks", seed: 103, pct: -9, after: 0 } },
  { id: "n19", impact: 2.2, asset: "meta", title: "Meta’s advertising sales grow for a sixth quarter", body: "Prices per advert rose 10%, and short videos took a larger share of the time spent.", channel: "FT", trust: "Verified outlet", ago: "5 h", priority: "Medium", tags: ["Ads", "Earnings"], similar: { when: "Feb 2024", move: "+17% in 2 weeks", recovery: "Held for 2 months", seed: 107, pct: 17, after: 17 } },
  { id: "n20", impact: 5.3, asset: "doge", title: "Dogecoin jumps as trading volume doubles", body: "Most of the volume came from two exchanges, with no change in the network itself.", channel: "The Block", trust: "Trade press", ago: "1 h", priority: "Medium", tags: ["Crypto"], similar: { when: "Mar 2024", move: "+28% in 2 weeks", recovery: "Gave back half", seed: 109, pct: 28, after: 14 } },
  { id: "n21", impact: -2.1, asset: "lly", title: "Eli Lilly lowers its yearly sales outlook", body: "Wholesalers bought less stock than planned, though prescriptions kept growing.", channel: "Bloomberg", trust: "Verified outlet", ago: "6 h", priority: "Medium", tags: ["Health", "Guidance"], similar: { when: "Aug 2023", move: "−8% in 2 weeks", recovery: "Back in 5 weeks", seed: 113, pct: -8, after: 0 } },
  { id: "n22", impact: 1.0, asset: "jpm", title: "Large banks open the earnings season on a strong note", body: "Income from lending held up, and dealmaking had its best quarter in three years.", channel: "FT", trust: "Verified outlet", ago: "7 h", priority: "Medium", tags: ["Banks", "Earnings"], similar: { when: "Jan 2024", move: "+5% in 3 weeks", recovery: "Held for 2 months", seed: 127, pct: 5, after: 5 } },
  { id: "n23", impact: 0.9, asset: "gld", title: "Gold reaches a new high as buyers look for safety", body: "Central banks added to their reserves for another month, and the dollar eased.", channel: "Reuters", trust: "Verified outlet", ago: "8 h", priority: "Medium", tags: ["Gold", "Rates"], similar: { when: "Mar 2024", move: "+8% in 4 weeks", recovery: "Held for 2 months", seed: 131, pct: 8, after: 8 } },
  { id: "n24", impact: 1.7, asset: "ba", title: "Boeing raises the monthly output of its smaller jet", body: "The regulator agreed to the first increase since last year’s limit.", channel: "WSJ", trust: "Verified outlet", ago: "10 h", priority: "Medium", tags: ["Aerospace", "Regulation"], similar: { when: "Jul 2023", move: "+9% in 3 weeks", recovery: "Gave back half", seed: 137, pct: 9, after: 4.5 } },
  { id: "n25", impact: -2.0, asset: "xrp", title: "XRP falls as large holders move coins to exchanges", body: "Coins moved to an exchange are often about to be sold, so traders stepped back.", channel: "CoinDesk", trust: "Trade press", ago: "11 h", priority: "Low", tags: ["Crypto"], similar: { when: "Apr 2024", move: "−13% in 2 weeks", recovery: "Recovered half", seed: 139, pct: -13, after: -6.5 } },
  { id: "n26", impact: -1.5, asset: "nke", title: "Nike plans deeper discounts to clear older stock", body: "Margins will be lower for two quarters while newer models take over the shelves.", channel: "Bloomberg", trust: "Verified outlet", ago: "1 d", priority: "Low", tags: ["Retail", "Guidance"], similar: { when: "Jun 2023", move: "−7% in 2 weeks", recovery: "Back in 5 weeks", seed: 149, pct: -7, after: 0 } },
  { id: "n27", impact: -1.0, asset: "xom", title: "Oil slides as producers agree to pump more", body: "The increase starts next month and is a little larger than traders expected.", channel: "Reuters", trust: "Verified outlet", ago: "1 d", priority: "Medium", tags: ["Oil", "Energy"], similar: { when: "Nov 2023", move: "−6% in 4 weeks", recovery: "Stayed down", seed: 151, pct: -6, after: -6 } },
  { id: "n28", asset: "msft", title: "Microsoft adds data centres in three countries", body: "The new sites are for cloud customers who have to keep their data at home.", channel: "FT", trust: "Verified outlet", ago: "2 d", priority: "Low", tags: ["Cloud", "AI"], similar: { when: "Sep 2023", move: "+4% in 3 weeks", recovery: "Held for 2 months", seed: 157, pct: 4, after: 4 } },
] as News[]).sort((a, b) => minutesOf(a.ago) - minutesOf(b.ago));

/** A small seeded random, so every chart draws the same each time */
function rand(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** The story behind a past move. `day` is the first day's move in %, `volume` how many times the usual was traded */
export type PastNews = { title: string; body: string[]; channel: string; about: string; day: number; volume: number };
export type Period = News["similar"] & { news: PastNews; /** How alike the news was, % */ match: number };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** What was written then. The headline names the subject, so it is clear why the period counts as alike */
const PAST_UP = [
  (name: string, about: string) => ({ title: `${name} climbs on good ${about} news`, body: ["Buyers came in within the first hour, and trading was well above the average for the month.", `Analysts said the ${about} side had been the main doubt about ${name} for weeks. With it gone, funds that had stayed out began to buy again.`] }),
  (name: string, about: string) => ({ title: `${name} jumps after a surprise ${about} report`, body: ["The figures were better than most forecasts, and several analysts raised theirs the same day.", `Few had expected much from the ${about} report, so many traders were caught betting the other way. Closing those bets pushed the price up faster.`] }),
  (name: string, about: string) => ({ title: `${name} gains as ${about} worries ease`, body: ["What traders had feared did not happen, so those who had sold early bought back in.", `The ${about} question had weighed on ${name} since the month began. The rest of the market was calm that day, so the move was about this news alone.`] }),
];
const PAST_DOWN = [
  (name: string, about: string) => ({ title: `${name} falls on bad ${about} news`, body: ["Selling started right after the report, and trading was well above the average for the month.", `The ${about} side had looked settled, so the news took most holders by surprise. Short-term traders left first, and larger funds followed over the next days.`] }),
  (name: string, about: string) => ({ title: `${name} drops after a weak ${about} report`, body: ["The figures were below most forecasts, and several analysts cut theirs the same day.", `Some called the ${about} report a one-off, others the start of a slower year for ${name}. Buyers waited for the next figures before coming back.`] }),
  (name: string, about: string) => ({ title: `${name} slips as ${about} worries return`, body: ["Holders took profit while they waited for more details, and few were ready to buy.", `The ${about} question had come up before and was thought to be closed. ${name} gave no comment on the first day, which left room for guesses.`] }),
];
/** A tag as it reads inside a headline */
const PAST_ABOUT: Record<string, string> = { Earnings: "earnings", Guidance: "sales outlook", "Supply chain": "supply", Rates: "interest rate", Trials: "trial", ETF: "fund flow", "Layer 1": "network", Wallets: "wallet", Mining: "mining", Crypto: "crypto market", Vision: "product", Regulation: "regulation", Banks: "banking", Energy: "oil", AI: "AI" };
const PAST_BY = { crypto: ["CoinDesk", "The Block", "Reuters", "Bloomberg"], other: ["Reuters", "Bloomberg", "FT", "WSJ"] };
/** Why a past story counts as alike: the same signs, now and then. What differs is shown too, so the share can be checked */
export function alikeOf(n: News, p: Period): { label: string; now: string; then: string; same: boolean }[] {
  const pc = (v: number) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(1)}%`;
  const what = p.news.about[0].toUpperCase() + p.news.about.slice(1);
  const market = assetById("spx").change;
  const marketThen = p.match > 82 || p.seed % 2 ? market * 0.7 : -market * 1.4;
  const volume = 1.6 + (n.similar.seed % 6) / 10;
  const volumeThen = p.match > 88 ? volume + 0.1 : p.news.volume;
  return [
    { label: "Subject", now: what, then: what, same: true },
    ...(n.impact ? [{ label: "First day", now: pc(n.impact), then: pc(p.news.day), same: n.impact > 0 === p.news.day > 0 }] : []),
    { label: "Trading", now: `${volume.toFixed(1)}× usual`, then: `${volumeThen.toFixed(1)}× usual`, same: Math.abs(volume - volumeThen) <= 0.45 },
    { label: "Market", now: pc(market), then: pc(marketThen), same: market > 0 === marketThen > 0 },
  ];
}

/** Every past period like this story, the closest first. One is written down with the story; the older ones are made from its seed.
 *  They don't always agree: the same news does not move a price the same way each time */
export function periodsOf({ similar: x, asset, tags }: News): Period[] {
  const { name, kind } = assetById(asset);
  const papers = PAST_BY[kind === "Crypto" ? "crypto" : "other"];
  const about = PAST_ABOUT[tags.findLast((t) => PAST_ABOUT[t]) ?? ""] ?? "market";
  const short = name.replace(/ (Inc\.|Platforms|Chase|Industrial)$/, "");
  const newsOf = (i: number, pct: number, move: string, recovery: string): PastNews => {
    const story = (pct < 0 ? PAST_DOWN : PAST_UP)[(x.seed + i) % 3](short, about);
    const day = Math.round(pct * (0.16 + ((x.seed + i) % 5) * 0.03) * 10) / 10;
    return { ...story, body: [...story.body, `${short} moved ${move}. After that: ${recovery[0].toLowerCase()}${recovery.slice(1)}.`], channel: papers[(x.seed + i) % papers.length], about, day, volume: 1.4 + ((x.seed + i * 3) % 9) / 10 };
  };
  const r = rand(x.seed + 5);
  let at = MONTHS.indexOf(x.when.slice(0, 3)) + Number(x.when.slice(4)) * 12;
  let match = 90 + Math.floor(r() * 7);
  const out: Period[] = [{ ...x, match, news: newsOf(0, x.pct, x.move, x.recovery) }];
  for (let i = 1; i < 4; i++) {
    at -= 5 + Math.floor(r() * 9);
    match -= 5 + Math.floor(r() * 6);
    const size = Math.max(1, Math.round(Math.abs(x.pct) * (0.5 + r() * 0.8)));
    const p = i > 1 && r() < 0.45 ? -Math.sign(x.pct) * size : Math.sign(x.pct) * size;
    const weeks = 1 + Math.floor(r() * 4);
    const end = Math.floor(r() * 3);
    const long = 2 + Math.floor(r() * 6);
    const recovery = end === 0 ? (p < 0 ? `Back in ${long} weeks` : `Gone in ${long} weeks`) : end === 1 ? (p < 0 ? "Recovered half" : "Gave back half") : p < 0 ? "Stayed down" : "Held for 2 months";
    const move = `${p > 0 ? "+" : "−"}${size}% in ${weeks} week${weeks > 1 ? "s" : ""}`;
    out.push({ when: `${MONTHS[at % 12]} ${Math.floor(at / 12)}`, move, recovery, seed: x.seed + i * 7, pct: p, after: end === 0 ? 0 : end === 1 ? p / 2 : p, match, news: newsOf(i, p, move, recovery) });
  }
  return out;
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

/** A stablecoin hardly moves: its charts are drawn with this much of the usual swing */
export const calmOf = (a: Asset) => (a.tags.includes("Stablecoin") ? 0.01 : 1);

export type Candle = { o: number; h: number; l: number; c: number };
export function candles(seed: number, n = 32, end = 100, calm = 1): Candle[] {
  const closes = series(seed, n + 1, end, 0.06 * calm, 0.03 * calm);
  const r = rand(seed + 1);
  return closes.slice(1).map((c, i) => {
    const o = closes[i];
    const span = Math.abs(c - o) + c * 0.006 * calm;
    return { o, c, h: Math.max(o, c) + span * r() * 0.8, l: Math.min(o, c) - span * r() * 0.8 };
  });
}

export const RANGES = ["1D", "1W", "1M", "3M", "1Y", "All"] as const;
export type Range = (typeof RANGES)[number];
export const RANGE_SEED: Record<Range, number> = { "1D": 1, "1W": 2, "1M": 3, "3M": 4, "1Y": 5, All: 6 };
export const RANGE_TREND: Record<Range, number> = { "1D": 0.012, "1W": 0.02, "1M": 0.05, "3M": 0.09, "1Y": 0.28, All: 0.9 };

export const money = (v: number, digits = 2) => `$${v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
export const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}%`;


export const COUNTRIES = ["Poland", "Germany", "Ukraine", "United Kingdom", "United States", "Spain", "France"];
export const DOCUMENTS = [
  { id: "id", label: "ID card", note: "Front and back", sides: 2 },
  { id: "passport", label: "Passport", note: "Photo page", sides: 1 },
  { id: "license", label: "Driver’s licence", note: "Front and back", sides: 2 },
] as const;
export type DocId = (typeof DOCUMENTS)[number]["id"];
