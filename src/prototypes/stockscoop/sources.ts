import { ASSETS, NEWS, type News, type Priority } from "./data";

/** Where a source lives: a social network, or a single link the user pasted */
export type NetworkId = "x" | "reddit" | "telegram" | "youtube";
export type Source = { id: string; kind: NetworkId | "link"; name: string; stories: News[] };

type Seed = { asset: string; title: string; body: string; ago: string; priority: Priority; tags: string[]; like: string };
export type Network = { id: NetworkId; label: string; field: string; placeholder: string; ideas: string[]; clean: (raw: string) => string; read: number; unit: string; seeds: Seed[] };

/** The last part of a pasted profile link, without the prefix */
const tail = (raw: string) => raw.trim().replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").pop()!.replace(/^@/, "");

/** Accounts and posts are made up. `like` is the story whose past period looks the same */
export const NETWORKS: Network[] = [
  {
    id: "x", label: "X", field: "Account", placeholder: "@account or a profile link", ideas: ["@chipnotes_demo", "@fedwatch_demo"], clean: (r) => tail(r) && `@${tail(r)}`, read: 42, unit: "posts",
    seeds: [
      { asset: "nvda", title: "Two cloud buyers doubled their chip orders for spring", body: "A thread on order books: two large buyers moved their spring deliveries forward and doubled the volume.", ago: "12 min", priority: "Medium", tags: ["Chips", "AI"], like: "n8" },
      { asset: "spx", title: "Fed speakers sound calmer about rates this week", body: "Three speeches in a row dropped the line about further increases. The minutes come out on Wednesday.", ago: "3 h", priority: "Low", tags: ["Rates", "Index"], like: "n3" },
    ],
  },
  {
    id: "reddit", label: "Reddit", field: "Community", placeholder: "r/community or a link", ideas: ["r/supplychain_demo", "r/longterm_demo"], clean: (r) => tail(r) && `r/${tail(r)}`, read: 68, unit: "posts",
    seeds: [
      { asset: "aapl", title: "Suppliers’ hiring posts point to a slower spring line", body: "Members compared job listings at two assembly suppliers: openings are down by a third since last month.", ago: "35 min", priority: "Medium", tags: ["Apple", "Supply chain"], like: "n1" },
      { asset: "ge", title: "Casting backlog is easing, two machinists say", body: "Two people who work with aerospace castings report shorter queues than in autumn.", ago: "5 h", priority: "Low", tags: ["Aerospace", "Supply chain"], like: "n5" },
    ],
  },
  {
    id: "telegram", label: "Telegram", field: "Channel", placeholder: "Channel name or a t.me link", ideas: ["onchain_demo", "marketopen_demo"], clean: (r) => tail(r) && `t.me/${tail(r)}`, read: 57, unit: "messages",
    seeds: [
      { asset: "sol", title: "Validators signal yes on larger blocks", body: "The channel’s running count has 71% of stake in favour, with two days left to vote.", ago: "8 min", priority: "Medium", tags: ["Crypto", "Layer 1"], like: "n14" },
      { asset: "btc", title: "A long-dormant wallet moved 900 BTC", body: "The coins went to a new address, not to an exchange, so nothing was sold yet.", ago: "2 h", priority: "Low", tags: ["Crypto"], like: "n6" },
    ],
  },
  {
    id: "youtube", label: "YouTube", field: "Channel", placeholder: "@channel or a link", ideas: ["@earningsdesk_demo", "@macrominute_demo"], clean: (r) => tail(r) && `@${tail(r)}`, read: 9, unit: "videos",
    seeds: [
      { asset: "aapl", title: "Services margin explained before the report", body: "A 14-minute breakdown of why services now bring in more profit than the iPhone line grows.", ago: "1 h", priority: "Medium", tags: ["Apple", "Earnings"], like: "n11" },
      { asset: "dji", title: "What bank earnings usually do to the Dow", body: "The host goes through the last eight quarters and the days that followed.", ago: "9 h", priority: "Low", tags: ["Index", "Banks"], like: "n10" },
    ],
  },
];

const past = (id: string) => NEWS.find((n) => n.id === id)!.similar;

/** What reading a social account turns up */
export function readAccount(net: Network, name: string): News[] {
  return net.seeds.map((x, i) => ({ id: `${net.id}-${name}-${i}`, asset: x.asset, title: x.title, body: x.body, channel: name, trust: "Social post", ago: x.ago, priority: x.priority, tags: x.tags, similar: past(x.like) }));
}

export const SAMPLE_LINK = "https://chipwire.example/nvidia-supplier-adds-second-packaging-line";

/** A web address, with or without https; null when it isn’t one */
export function parseLink(raw: string): URL | null {
  const t = raw.trim();
  if (!t || /\s/.test(t)) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    return /^https?:$/.test(u.protocol) && /\.[a-z]{2,}$/i.test(u.hostname) ? u : null;
  } catch {
    return null;
  }
}

const WORDS: Record<string, RegExp> = {
  aapl: /\b(apple|aapl|iphone)\b/, nvda: /\b(nvidia|nvda|gpu)\b/, sol: /\b(solana|sol)\b/, btc: /\b(bitcoin|btc)\b/,
  ge: /\b(ge|aerospace)\b/, spx: /\b(s p|sp500|spx|fed|rates)\b/, dji: /\b(dow|dji)\b/,
  tsla: /\b(tesla|tsla)\b/, msft: /\b(microsoft|msft)\b/, googl: /\b(google|alphabet|googl)\b/, amzn: /\b(amazon|amzn)\b/, meta: /\b(meta|facebook|instagram)\b/, nflx: /\b(netflix|nflx)\b/, amd: /\bamd\b/, ba: /\b(boeing)\b/, gld: /\bgold\b/, xrp: /\bxrp\b/, doge: /\b(doge|dogecoin)\b/,
};
const wordsOf = (u: URL) => {
  let path = u.pathname;
  try { path = decodeURIComponent(path); } catch { /* a stray % in the address: read it as it is */ }
  return (path.split("/").filter(Boolean).pop() ?? "").replace(/\.\w+$/, "").replace(/[-_+]+/g, " ").trim();
};

/** The asset an address is about, or null when the user has to say */
export const guessAsset = (u: URL) => ASSETS.find((a) => WORDS[a.id]?.test(wordsOf(u).toLowerCase()))?.id ?? null;

export function readLink(u: URL, asset: string): News {
  const a = ASSETS.find((x) => x.id === asset)!;
  const host = u.hostname.replace(/^www\./, "");
  const words = wordsOf(u).replace(/\b(nvidia)\b/gi, "NVIDIA").replace(/\b(btc|etf|gpu|ai|sol)\b/gi, (x) => x.toUpperCase());
  const title = /[a-z]/i.test(words) ? words[0].toUpperCase() + words.slice(1) : `A story about ${a.name}`;
  return { id: `link-${u.href}`, asset, title, body: `Saved from your link and matched to ${a.ticker}.`, channel: host, trust: "Your link", ago: "1 min", priority: "Medium", tags: a.tags.slice(0, 2), similar: (NEWS.find((n) => n.asset === asset) ?? NEWS.find((n) => ASSETS.find((x) => x.id === n.asset)!.kind === a.kind) ?? NEWS[0]).similar };
}
