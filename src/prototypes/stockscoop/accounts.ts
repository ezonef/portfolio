import { FRESH, initial, type AccountData, type State } from "./store";

/** Several people, or one person's several accounts, on one phone. The one in use lives in the state itself;
 *  the others wait here whole, so coming back finds everything as it was. Appearance belongs to the phone, not to an account */
const KEYS = ["account", "profile", "kyc", "follows", "groups", "wallets", "lists", "alerts", "activity", "orders", "sends", "p2p", "cards", "banks", "cash", "tags", "notes", "assetShow", "moverMode", "homeView", "newsGroup", "newsPrio", "newsOff", "newsSeen", "sources", "setup"] as const satisfies readonly (keyof AccountData)[];

const pick = (p: AccountData) => Object.fromEntries(KEYS.map((k) => [k, p[k]])) as AccountData;

/** Switch to a waiting account; the current one takes its place in the list */
export const switchTo = (p: State, id: string): Partial<State> => {
  const next = p.parked.find((x) => x.account === id);
  if (!next) return {};
  return { ...pick(next), parked: p.parked.map((x) => (x.account === id ? pick(p) : x)), asset: null, news: null, tour: null, addingSource: false, joining: false, onboarded: true, screen: "main" };
};

/** Sign out of the current account: the next one opens, or registration when there is none */
export const signOut = (p: State): Partial<State> => {
  const [next, ...rest] = p.parked;
  return next
    ? { ...pick(next), parked: rest, asset: null, news: null, tour: null }
    : { screen: "onboarding", onboarded: false, joining: false, tour: null, tab: "home" };
};

/** Register: the only account on the phone, or one more beside those already signed in. The identity check comes next */
export const register = (p: State, profile?: State["profile"]): Partial<State> => {
  const blank = pick(initial("springboard"));
  const account = `u${Date.now()}`;
  if (!p.joining) return { ...blank, ...FRESH, screen: "kyc", account, profile: profile ?? blank.profile };
  // a second account starts with nothing connected
  return { ...blank, ...FRESH, screen: "kyc", account, profile: profile ?? { name: "Nikita Kowalski", email: APPLE_RELAY }, parked: [pick(p), ...p.parked], joining: false };
};
/** Continue with Apple can hide the real address behind a relay one */
export const APPLE_RELAY = "nk7f2@relay.example";
export const signedIn = (p: State, email: string) => p.joining && [p.profile, ...p.parked.map((x) => x.profile)].some((x) => x.email.toLowerCase() === email.trim().toLowerCase());
