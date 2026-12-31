"use client";

import { MainApp } from "./App";
import { Kyc } from "./Kyc";
import { Onboarding } from "./Onboarding";
import { Phone } from "./Phone";
import { Springboard } from "./Springboard";
import { StoreProvider, useStore, type Start } from "./store";

/** Just the phone, on the case's own backdrop. Each case screen starts it at a different point of the path */
function Device() {
  const { s: st } = useStore();
  return <Phone home={<Springboard />} app={st.screen === "onboarding" ? <Onboarding /> : st.screen === "kyc" ? <Kyc /> : <MainApp />} />;
}

const make = (start: Start) => {
  const Screen = () => (
    <StoreProvider start={start}>
      <Device />
    </StoreProvider>
  );
  Screen.displayName = `StockScoop(${start})`;
  return Screen;
};

export const FromHomeScreen = make("springboard");
export const RegistrationScreen = make("registration");
export const KycScreen = make("kyc");
export const OnboardingScreen = make("onboarding");
export const HomeScreen = make("home");
export const AssetScreen = make("asset");
export const WidgetsScreen = make("widgets");
export default FromHomeScreen;
