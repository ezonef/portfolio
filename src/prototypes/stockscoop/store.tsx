"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

export type Tab = "home" | "markets" | "news" | "settings" | "search";
/** A news group: a named set of assets the feed can be narrowed to. "For you" follows the follows */
/** A wallet: a broker, exchange or bank connected to the app. Each holds some of the assets */
export type Wallet = { id: string; name: string; kind: string; mark: string; bg: string; assets: string[] };
export type NewsGroup = { id: string; name: string; assets: string[] };
export type AppScreen = "splash" | "onboarding" | "kyc" | "main";
export type Kyc = "none" | "pending" | "verified";
export type Theme = "system" | "light" | "dark";
export type WidgetKind = "portfolio" | "mover" | "watchlist" | "news";

/** Where a case screen starts the prototype */
export type Start = "springboard" | "onboarding" | "kyc" | "home" | "asset" | "widgets";

export type State = {
  /** On the Home Screen, or inside the app */
  inApp: boolean;
  screen: AppScreen;
  onboarded: boolean;
  kyc: Kyc;
  tab: Tab;
  asset: string | null;
  news: string | null;
  theme: Theme;
  follows: string[];
  groups: NewsGroup[];
  wallets: Wallet[];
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

const ICON_ORIGIN = { x: 0.62, y: 0.47 };

export function initial(start: Start): State {
  const base: State = {
    inApp: false,
    screen: "splash",
    onboarded: false,
    kyc: "none",
    tab: "home",
    asset: null,
    news: null,
    theme: "system",
    follows: ["aapl", "nvda", "sol"],
    wallets: [
      { id: "revolut", name: "Revolut", kind: "Stocks", mark: "R", bg: "linear-gradient(135deg, #3a3d45 0%, #121316 100%)", assets: ["aapl", "spx", "ge", "nvda"] },
      { id: "coinbase", name: "Coinbase", kind: "Crypto", mark: "C", bg: "linear-gradient(135deg, #5b7cff 0%, #1c2fb0 100%)", assets: ["sol", "btc"] },
    ],
    groups: [
      { id: "tech", name: "Tech", assets: ["aapl", "nvda"] },
      { id: "markets", name: "Markets", assets: ["spx", "dji", "ge"] },
      { id: "crypto", name: "Crypto", assets: ["sol", "btc"] },
    ],
    page: 0,
    editing: false,
    gallery: false,
    pages: [["portfolio", "mover", "watchlist"], ["news"]],
    origin: ICON_ORIGIN,
    epoch: 0,
  };
  switch (start) {
    case "springboard":
      return base;
    case "onboarding":
      return { ...base, inApp: true, screen: "onboarding" };
    case "kyc":
      return { ...base, inApp: true, screen: "kyc", onboarded: true };
    case "home":
      return { ...base, inApp: true, screen: "main", onboarded: true, kyc: "verified" };
    case "asset":
      return { ...base, inApp: true, screen: "main", onboarded: true, kyc: "verified", asset: "aapl" };
    case "widgets":
      return { ...base, onboarded: true, kyc: "verified", page: 1 };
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
