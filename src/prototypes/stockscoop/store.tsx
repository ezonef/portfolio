"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

export type Tab = "home" | "markets" | "news" | "search";
export type AppScreen = "splash" | "onboarding" | "kyc" | "main";
export type Kyc = "none" | "pending" | "verified";
export type Theme = "system" | "light" | "dark";
export type WidgetKind = "portfolio" | "watchlist" | "news";

/** Where a prototype step starts, and the stage the journey rail lights up */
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
  /** Home Screen: jiggle mode, the widget gallery, and the StockScoop widgets placed */
  editing: boolean;
  gallery: boolean;
  widgets: WidgetKind[];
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
    editing: false,
    gallery: false,
    widgets: [],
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
      return { ...base, inApp: true, screen: "main", onboarded: true, kyc: "verified", widgets: ["portfolio"] };
    case "asset":
      return { ...base, inApp: true, screen: "main", onboarded: true, kyc: "verified", asset: "aapl", widgets: ["portfolio"] };
    case "widgets":
      return { ...base, onboarded: true, kyc: "verified", editing: true, gallery: true };
  }
}

/** Which step of the journey the state is on */
export function stageOf(s: State): Start {
  if (!s.inApp) return s.editing || s.widgets.length ? "widgets" : "springboard";
  if (s.screen === "splash" || s.screen === "onboarding") return "onboarding";
  if (s.screen === "kyc") return "kyc";
  return s.asset || s.news ? "asset" : "home";
}

type Ctx = { s: State; set: (patch: Partial<State> | ((s: State) => Partial<State>)) => void; jump: (to: Start) => void };
const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ start, children }: { start: Start; children: ReactNode }) {
  const [s, setS] = useState(() => initial(start));
  const set: Ctx["set"] = (patch) => setS((prev) => ({ ...prev, ...(typeof patch === "function" ? patch(prev) : patch) }));
  // A jump keeps the theme, everything else starts the step afresh
  const jump = (to: Start) => setS((prev) => ({ ...initial(to), theme: prev.theme, epoch: prev.epoch + 1 }));
  return <StoreCtx.Provider value={{ s, set, jump }}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("StockScoop store missing");
  return c;
}
