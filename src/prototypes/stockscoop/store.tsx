"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { AssetKind, Sector } from "./data";
import type { Lot } from "./positions";
import type { Source } from "./sources";

export type Tab = "home" | "markets" | "news" | "settings" | "search";
/** A news group: a named set of assets the feed can be narrowed to. "For you" follows the follows */
/** A wallet: a broker, exchange or bank connected to the app. Each holds some of the assets */
/** card: a broker or exchange account; bank: a bank account; hot: a self-custody app wallet; cold: a hardware wallet kept offline */
export type MarketFilter = { kinds: AssetKind[]; sectors: Sector[]; move: "any" | "up" | "down"; /** Only what a story moved */ news: boolean; sort: "cap" | "up" | "down" | "name" };
export const NO_FILTER: MarketFilter = { kinds: [], sectors: [], move: "any", news: false, sort: "cap" };
export type WalletType = "card" | "bank" | "hot" | "cold";
export type Wallet = { id: string; name: string; kind: string; type: WalletType; mark: string; /** A photo of the real thing, for the small picture */ art?: "coinbase"; /** One colour: its light and dark ends are worked out from it */ bg: string; last4?: string; /** Public address of a crypto wallet */ address?: string; /** The network that address is on */ net?: string; assets: string[]; /** Positions changed by buying in the app */ lots?: Record<string, Lot> };
export type Alert = { id: string; asset: string; dir: "above" | "below"; price: number };
/** An order that waits for its price. `usd` is the money a buy holds until then; an Exit is the take profit and stop loss of something already bought */
export type Order = { id: string; asset: string; wallet: string; side: "buy" | "sell"; type: "Limit" | "Market" | "Stop" | "Exit"; price?: number; qty: number; usd: number; tp?: number; sl?: number };
/** Something withdrawn. `to` is an address on `net`, or a person; `name` is how it reads in a list */
export type Sent = { id: string; asset: string; qty: number; fee: number; net?: string; to: string; name: string; from: string; when: string; done: boolean; /** Asked for again every week or month: prepared on the day, sent only once confirmed */ repeat?: "week" | "month" };
/** A trade with a person. `pay`: the user pays; `theirs`: the other side has to act; `release`: the user lets the coins go */
export type P2POrder = { id: string; side: "buy" | "sell"; asset: string; qty: number; /** In `cur`, as the bank will show it */ cash: number; cur: string; who: string; tone: number; by: string; mins: number; wallet: string; when: string; stage: "pay" | "theirs" | "release" | "done" | "cancelled"; /** When it closes by itself; 0 starts the clock at the first look */ until: number; /** What it was paid from */ from?: string; /** What was said after the greeting */ chat?: P2PMsg[] };
/** `app` is a line from the app itself: something happened to the order. `pdf` is the payment receipt */
export type P2PMsg = { by: "me" | "them" | "app"; text: string; pdf?: boolean; /** Something picked from this device. It stays here: nothing is uploaded */ file?: { name: string; size: string; /** A picture shows itself */ src?: string } };
/** What the user pays with, or is paid to. Only the last digits are kept */
export type PayCard = { id: string; brand: "Visa" | "Mastercard"; last4: string; bank: string; bg: string };
export type BankAccount = { id: string; name: string; last4: string };
export type Activity = { id: string; text: string; wallet: string; when: string; /** Set when money or coins came in, went out or were converted: History is made of these */ move?: Move };
/** `own` is between two of the user's accounts. `toWallet` is the account it reached, when that is one of the user's. `send` is the withdrawal it belongs to, which knows when the network confirmed */
export type Move = { way: "in" | "out" | "own" | "swap"; amount: string; /** What arrived, when it is not the amount that left: another coin, or less the network fee */ got?: string; from: string; to: string; by: string; fee?: string; /** What the payment is for, as the user wrote it */ note?: string; wait?: boolean; toWallet?: string; send?: string };
/** `on` is the system permission: without it nothing below matters */
export type Notes = { on: boolean; high: boolean; alerts: boolean; summary: boolean; /** Where a notification shows */ lock: boolean; center: boolean; banner: boolean; sound: boolean; badge: boolean; quiet: boolean; from: string; to: string };
const NOTES: Notes = { on: true, high: true, alerts: true, summary: false, lock: true, center: true, banner: true, sound: true, badge: true, quiet: true, from: "22:00", to: "08:00" };
/** `password` is only when it was set, never the password itself; without one the account signs in through `by` */
export type Profile = { name: string; email: string; phone?: string; by?: "Apple" | "Google"; password?: string; passkey?: boolean; twoStep?: boolean; /** Other devices that are signed in */ devices?: { name: string; when: string }[] };
/** A news group narrows the feed: by what stories are about, by who wrote them, or both. An empty side means any */
export type NewsGroup = { id: string; name: string; topics: string[]; from: string[] };
/** An investment group is a folder of assets in Markets. It has nothing to do with the news groups */
export type AssetGroup = { id: string; name: string; assets: string[] };
/** A part of the onboarding that lights up what to press. `end`: it is finished, and the next part is offered */
export type TourId = "card" | "source" | "story" | "follow";
export type AppScreen = "splash" | "onboarding" | "kyc" | "main";
export type Kyc = "none" | "pending" | "verified";
export type Theme = "system" | "light" | "dark";
export type WidgetKind = "portfolio" | "mover" | "watchlist" | "news";
/** My Assets rows show the money in the position, or the price of one share/coin */
export type AssetShow = "value" | "price";
/** The Markets highlight: the held coin with the biggest gain, or the biggest loss */
export type MoverMode = "gain" | "loss";

/** Everything that belongs to one account; the rest of the state belongs to the phone */
export type AccountData = Pick<State, "account" | "profile" | "kyc" | "follows" | "groups" | "wallets" | "lists" | "alerts" | "activity" | "orders" | "sends" | "p2p" | "cards" | "banks" | "cash" | "tags" | "notes" | "assetShow" | "moverMode" | "homeView" | "newsGroup" | "newsPrio" | "newsOff" | "newsSeen" | "sources" | "setup">;

/** Where a case screen starts the prototype */
export type Start = "springboard" | "registration" | "kyc" | "onboarding" | "home" | "asset" | "widgets";

export type State = {
  /** On the Home Screen, or inside the app */
  inApp: boolean;
  screen: AppScreen;
  onboarded: boolean;
  /** The account in use, the others signed in on this phone, and whether registration is adding one more */
  account: string;
  parked: AccountData[];
  joining: boolean;
  kyc: Kyc;
  tab: Tab;
  asset: string | null;
  news: string | null;
  theme: Theme;
  assetShow: AssetShow;
  moverMode: MoverMode;
  follows: string[];
  groups: NewsGroup[];
  wallets: Wallet[];
  /** Investment groups, the chips in Markets */
  lists: AssetGroup[];
  alerts: Alert[];
  activity: Activity[];
  orders: Order[];
  sends: Sent[];
  p2p: P2POrder[];
  cards: PayCard[];
  banks: BankAccount[];
  /** Cash moved in this session, per wallet: what left it, and what is still on its way to it */
  cash: Record<string, { out: number; coming: number }>;
  /** Hashtags per asset, once the user has changed them */
  tags: Record<string, string[]>;
  notes: Notes;
  profile: Profile;
  /** Views and filters that survive switching tabs */
  homeView: "overall" | "assets" | "news";
  newsGroup: string;
  newsPrio: string[];
  newsOff: string[];
  /** What Markets shows, and in what order */
  market: MarketFilter;
  newsSeen: boolean;
  /** Social accounts and links the user added; their stories lead the feed */
  sources: Source[];
  /** The Add a Source sheet is open. It opens from Home, News and Settings */
  addingSource: boolean;
  /** The first tasks inside the app, shown on Home after registration until done or hidden */
  setup: { on: boolean; follow: boolean; /** The first task was put off, so the total takes its place back */ skip?: boolean; /** The old news behind a story was opened */ read?: boolean };
  /** Goes up with each refresh: the prices are new, so everything that shows one draws again */
  tick: number;
  tour: { id: TourId; step: number; end?: boolean } | null;
  /** Home Screen: the page shown, jiggle mode, the widget gallery, and the widgets on the pages after the first */
  page: number;
  editing: boolean;
  gallery: boolean;
  pages: WidgetKind[][];
  /** Where the app icon sits, so the app opens from it and closes back into it */
  origin: { x: number; y: number };
  /** Bumps on every jump, so screens reset their own local state */
  epoch: number;
};

/** A new account: nothing verified, nothing added, and the first tasks waiting on Home */
export const FRESH: Partial<State> = {
  onboarded: true,
  screen: "main",
  tab: "home",
  kyc: "none",
  asset: null,
  news: null,
  homeView: "overall",
  newsGroup: "you",
  newsSeen: false,
  sources: [],
  addingSource: false,
  setup: { on: true, follow: false },
  tour: null,
  wallets: [],
  activity: [],
  orders: [],
  sends: [],
  p2p: [],
  cards: [],
  banks: [],
  notes: { ...NOTES, on: false },
};

const ICON_ORIGIN = { x: 0.62, y: 0.47 };

export function initial(start: Start): State {
  const base: State = {
    inApp: false,
    screen: "splash",
    onboarded: false,
    account: "nikita",
    parked: [],
    joining: false,
    kyc: "none",
    tab: "home",
    asset: null,
    news: null,
    theme: "system",
    assetShow: "value",
    moverMode: "gain",
    follows: ["aapl", "nvda", "sol"],
    wallets: [
      { id: "watch", name: "TFdhs…Xfdio", kind: "Watched · Tron", type: "hot", mark: "T", address: "TFdhsMASi45ub7Qe4ZE36UT5G6cU4Xfdio", net: "Tron", bg: "#c92f5e", assets: ["usdt"], lots: { usdt: { qty: 6420.5, avg: 1, start: 6420.5 } } },
      { id: "coinbase", name: "Coinbase", kind: "Stocks & crypto", type: "card", mark: "C", art: "coinbase", last4: "0937", bg: "#4063ea", assets: ["aapl", "spx", "ge", "nvda", "sol", "usdt", "eth", "btc"], lots: { eth: { qty: 0.35, avg: 2980, start: 0.35 }, btc: { qty: 0.0041, avg: 88200, start: 0.0041 } } },
      { id: "kraken", name: "Kraken", kind: "Crypto exchange", type: "card", mark: "K", last4: "6618", bg: "#7a5ae8", assets: ["usdt", "eth", "btc"], lots: { usdt: { qty: 1250, avg: 1, start: 1250 }, eth: { qty: 0.8, avg: 3120, start: 0.8 }, btc: { qty: 0.021, avg: 91400, start: 0.021 } } },
      { id: "xtb", name: "XTB", kind: "Stocks", type: "card", mark: "X", last4: "3042", bg: "#1f9a6c", assets: ["aapl", "nvda"], lots: { aapl: { qty: 14, avg: 196, start: 14 }, nvda: { qty: 20, avg: 121, start: 20 } } },
      { id: "cold", name: "Cold Wallet", kind: "Hardware · Bitcoin", type: "cold", mark: "◆", address: "bc1q937yrnujckpak28lrdjg0eel92ue3gm36kcwf9", net: "Bitcoin", bg: "#b8671c", assets: ["btc"] },
    ],
    lists: [
      { id: "all", name: "All", assets: [] },
      { id: "tech", name: "Tech", assets: ["aapl", "nvda", "msft", "googl", "amzn", "meta", "nflx", "amd", "tsm", "asml", "avgo"] },
      { id: "indices", name: "Indices", assets: ["spx", "ndx", "dji", "wig"] },
      { id: "crypto", name: "Crypto", assets: ["btc", "eth", "sol", "usdt", "bnb", "xrp", "doge", "trx", "avax", "link", "usdc"] },
    ],
    alerts: [],
    activity: [
      { id: "a0", text: "Deposit $1,000 · PKO Bank → Coinbase", wallet: "coinbase", when: "Yesterday", move: { way: "in", amount: "$1,000", from: "PKO Bank ··7305", to: "Coinbase", by: "Bank transfer" } },
      { id: "a1", text: "Withdraw 120 USDT · Coinbase → TQ7cn…LaYyN", wallet: "coinbase", when: "Yesterday", move: { way: "out", amount: "120 USDT", got: "118 USDT", from: "Coinbase", to: "TQ7cn…LaYyN", by: "Crypto", fee: "2 USDT", send: "s0" } },
      { id: "a2", text: "Sold 150 USDT to marek_fx", wallet: "coinbase", when: "Yesterday", move: { way: "out", amount: "150 USDT", from: "Coinbase", to: "marek_fx", by: "P2P, for zł 543" } },
      { id: "a6", text: "Converted 500 USDT to 0.0052 BTC · Kraken", wallet: "kraken", when: "Last week", move: { way: "swap", amount: "500 USDT", got: "0.0052 BTC", from: "Kraken", to: "Kraken", by: "Convert" } },
      { id: "a3", text: "Deposit $200 · Apple Pay → Kraken", wallet: "kraken", when: "Last week", move: { way: "in", amount: "$200", from: "Apple Pay", to: "Kraken", by: "Apple Pay", fee: "$3" } },
      { id: "a4", text: "Withdraw $300 · Coinbase → PKO Bank ··7305", wallet: "coinbase", when: "Last week", move: { way: "out", amount: "$300", from: "Coinbase", to: "PKO Bank ··7305", by: "Bank transfer" } },
      { id: "a5", text: "Deposit zł 2,000 · mBank → XTB", wallet: "xtb", when: "Last month", move: { way: "in", amount: "zł 2,000", from: "mBank ··4418", to: "XTB", by: "Bank transfer" } },
    ],
    orders: [],
    sends: [{ id: "s0", asset: "usdt", qty: 120, fee: 2, net: "trc20", to: "TQ7cn5d4gEYkbUrMWeWQLGsCmrG6dLaYyN", name: "TQ7cn…LaYyN", from: "coinbase", when: "Yesterday", done: true }],
    p2p: [
      { id: "20481175", side: "buy", asset: "usdt", qty: 109.2896, cash: 400, cur: "PLN", who: "CoinHouse", tone: 5310, by: "Bank transfer", mins: 6, wallet: "coinbase", when: "Today", stage: "pay", until: 0 },
      { id: "20476302", side: "sell", asset: "usdt", qty: 150, cash: 543, cur: "PLN", who: "marek_fx", tone: 1284, by: "BLIK", mins: 2, wallet: "coinbase", when: "Yesterday", stage: "done", until: 1 },
      { id: "20469918", side: "buy", asset: "eth", qty: 0.05, cash: 141, cur: "EUR", who: "olena.trade", tone: 412, by: "Revolut", mins: 3, wallet: "coinbase", when: "3 days ago", stage: "cancelled", until: 1 },
    ],
    cards: [
      { id: "visa", brand: "Visa", last4: "5510", bank: "PKO Bank", bg: "#2457c5" },
      { id: "mc", brand: "Mastercard", last4: "2204", bank: "mBank", bg: "#3a3a3c" },
    ],
    banks: [
      { id: "pko", name: "PKO Bank", last4: "7305" },
      { id: "mbank", name: "mBank", last4: "4418" },
    ],
    cash: {},
    tags: {},
    notes: NOTES,
    profile: { name: "Nikita Kowalski", email: "nikita@example.com", phone: "+48 512 000 415", password: "Changed in March", passkey: true, twoStep: false, devices: [{ name: "MacBook Air", when: "Warsaw · Yesterday" }, { name: "iPad", when: "Kraków · 3 weeks ago" }] },
    homeView: "overall",
    newsGroup: "you",
    newsPrio: ["High", "Medium", "Low"],
    newsOff: [],
    market: NO_FILTER,
    newsSeen: false,
    sources: [],
    addingSource: false,
    setup: { on: false, follow: false },
    tour: null,
    tick: 0,
    groups: [
      { id: "tech", name: "Tech", topics: ["Apple", "Chips", "AI", "Cloud", "Streaming"], from: [] },
      { id: "markets", name: "Markets", topics: ["Index", "Rates", "Banks", "Gold", "Oil"], from: [] },
      { id: "crypto", name: "Crypto", topics: ["Crypto"], from: [] },
    ],
    page: 0,
    editing: false,
    gallery: false,
    pages: [["portfolio", "mover", "watchlist"], ["news"]],
    origin: ICON_ORIGIN,
    epoch: 0,
  };
  // someone who already uses the app keeps a second account on the phone
  const second: AccountData = {
    ...base,
    account: "anna",
    profile: { name: "Anna Kowalska", email: "anna@example.com", password: "Changed last year", passkey: true },
    kyc: "verified",
    follows: ["ge", "spx", "btc"],
    wallets: [{ id: "family", name: "Family Broker", kind: "Stocks", type: "card", mark: "F", last4: "2260", bg: "#2f7d6b", assets: ["ge", "spx"], lots: { ge: { qty: 85, avg: 112.4, start: 85 }, spx: { qty: 2, avg: 5210, start: 2 } } }],
    activity: [],
    sends: [],
    p2p: [],
    cards: [{ id: "visa", brand: "Visa", last4: "8031", bank: "PKO Bank", bg: "#2457c5" }],
    banks: [{ id: "pko", name: "PKO Bank", last4: "1190" }],
  };
  switch (start) {
    case "springboard":
      return base;
    case "registration":
      return { ...base, inApp: true, screen: "onboarding" };
    case "kyc":
      return { ...base, ...FRESH, inApp: true, screen: "kyc" };
    case "onboarding":
      return { ...base, ...FRESH, inApp: true, kyc: "verified" };
    case "home":
      return { ...base, inApp: true, screen: "main", onboarded: true, kyc: "verified", parked: [second] };
    case "asset":
      return { ...base, inApp: true, screen: "main", onboarded: true, kyc: "verified", asset: "aapl", parked: [second] };
    case "widgets":
      return { ...base, onboarded: true, kyc: "verified", page: 1, parked: [second] };
  }
}

type Ctx = { s: State; set: (patch: Partial<State> | ((s: State) => Partial<State>)) => void };
const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ start, children }: { start: Start; children: ReactNode }) {
  const [s, setS] = useState(() => initial(start));
  const set: Ctx["set"] = (patch) => setS((prev) => ({ ...prev, ...(typeof patch === "function" ? patch(prev) : patch) }));
  return <StoreCtx.Provider value={{ s, set }}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("StockScoop store missing");
  return c;
}
