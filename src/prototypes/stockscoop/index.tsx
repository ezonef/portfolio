"use client";

import { Step } from "@/components/ui/Step/Step";
import { MainApp } from "./App";
import { Kyc } from "./Kyc";
import { Onboarding } from "./Onboarding";
import { Phone } from "./Phone";
import { Springboard } from "./Springboard";
import { StoreProvider, stageOf, useStore, type Start } from "./store";
import s from "./stockscoop.module.css";

/** The whole path, in the order a new user walks it. Each case screen starts on one of these */
const JOURNEY: { id: Start; title: string; try: string[] }[] = [
  { id: "springboard", title: "Home Screen", try: ["Tap the StockScoop icon: the app opens out of it", "Hold the wallpaper to edit the Home Screen", "The bar at the bottom always goes home"] },
  { id: "onboarding", title: "Onboarding", try: ["Three ideas, one page each", "Pick what you follow, it builds the feed", "Notifications are asked after the value, never first"] },
  { id: "kyc", title: "KYC", try: ["Pick a document, the camera takes it by itself", "A selfie ring fills as the head turns", "“Later” keeps watchlists and news working"] },
  { id: "home", title: "Home", try: ["Drag across the chart to read any point", "Switch the range under it", "Open the avatar: identity, theme, widgets"] },
  { id: "asset", title: "Asset & news", try: ["Line or candles, any range", "Add or remove a hashtag", "Open a story: the similar period in history"] },
  { id: "widgets", title: "Widgets", try: ["Swipe through three widgets, add one", "Tap Done, then tap the widget", "It opens the app where it points"] },
];

function Journey() {
  const { s: st, jump } = useStore();
  const stage = stageOf(st);
  const cur = JOURNEY.find((j) => j.id === stage)!;
  return (
    <div className={s.stage}>
      <nav className={s.rail} aria-label="User journey">
        <span className="mono-label">The path</span>
        {JOURNEY.map((j, i) => (
          <Step key={j.id} number={String(i + 1).padStart(2, "0")} title={j.title} active={j.id === stage} onClick={() => jump(j.id)} data-hint="each" />
        ))}
      </nav>
      <Phone home={<Springboard />} app={st.screen === "onboarding" ? <Onboarding /> : st.screen === "kyc" ? <Kyc /> : <MainApp />} />
      <aside className={s.notes} aria-live="polite">
        <span className="mono-label">Try</span>
        <h3 className="heading-h4">{cur.title}</h3>
        <ul>
          {cur.try.map((t) => <li key={t} className="body-s">{t}</li>)}
        </ul>
        <span className={`mono-xs ${s.notesFoot}`}>iOS 27 · Liquid Glass · test data</span>
      </aside>
    </div>
  );
}

const make = (start: Start) => {
  const Screen = () => (
    <StoreProvider start={start}>
      <Journey />
    </StoreProvider>
  );
  Screen.displayName = `StockScoop(${start})`;
  return Screen;
};

export const FromHomeScreen = make("springboard");
export const OnboardingScreen = make("onboarding");
export const KycScreen = make("kyc");
export const HomeScreen = make("home");
export const AssetScreen = make("asset");
export const WidgetsScreen = make("widgets");
export default FromHomeScreen;
