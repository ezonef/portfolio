import { assetById, type Asset } from "./data";
import type { Wallet } from "./store";

/** What a wallet holds of an asset. `start` is what it held when the day began, so a purchase made today adds to the value,
 *  not to today's change. Until something is bought, the wallet holds what the broker reported */
export type Lot = { qty: number; avg: number; start: number };

export const lotOf = (w: Wallet, id: string): Lot => {
  const a = assetById(id);
  return w.lots?.[id] ?? (w.assets.includes(id) ? { qty: a.qty, avg: a.avg, start: a.qty } : { qty: 0, avg: 0, start: 0 });
};
/** Fractions stay readable: 44.0971 shares, 0.120517 BTC */
export const roundQty = (q: number) => Number(q.toFixed(q < 1 ? 6 : 4));

const sum = (w: Wallet, f: (l: Lot, a: Asset) => number) => w.assets.reduce((n, id) => n + f(lotOf(w, id), assetById(id)), 0);
export const walletValue = (w: Wallet) => sum(w, (l, a) => l.qty * a.price);
/** The value the day began with, at today's prices: cash is counted from it, so buying never makes more cash */
export const walletStart = (w: Wallet) => sum(w, (l, a) => l.start * a.price);
export const walletDay = (w: Wallet) => sum(w, (l, a) => (l.start * a.price * a.change) / (100 + a.change));
export const totalOf = (ws: Wallet[]) => ws.reduce((n, w) => n + walletValue(w), 0);
export const dayOf = (ws: Wallet[]) => ws.reduce((n, w) => n + walletDay(w), 0);

/** Each asset held across the wallets, with the amount and the average cost of the whole position */
export const holdingsOf = (ws: Wallet[]): Asset[] =>
  [...new Set(ws.flatMap((w) => w.assets))].flatMap((id) => {
    const lots = ws.filter((w) => w.assets.includes(id)).map((w) => lotOf(w, id));
    const qty = lots.reduce((n, l) => n + l.qty, 0);
    return qty > 0 ? [{ ...assetById(id), qty: roundQty(qty), avg: lots.reduce((n, l) => n + l.qty * l.avg, 0) / qty }] : [];
  });

/** A purchase at today's price */
export const bought = (w: Wallet, id: string, usd: number, price = assetById(id).price): Wallet => {
  const l = lotOf(w, id);
  const qty = l.qty + usd / price;
  return { ...w, assets: w.assets.includes(id) ? w.assets : [...w.assets, id], lots: { ...w.lots, [id]: { qty: roundQty(qty), avg: (l.qty * l.avg + usd) / qty, start: l.start } } };
};

/** What a wallet still holds: a coin converted to the last fraction stays in its day, but not in its list */
export const heldIn = (w: Wallet) => w.assets.filter((id) => lotOf(w, id).qty > 0);

/** Coins that left the wallet, and coins that came into it at what they cost before */
export const sent = (w: Wallet, id: string, qty: number): Wallet => ({ ...w, lots: { ...w.lots, [id]: { ...lotOf(w, id), qty: roundQty(Math.max(0, lotOf(w, id).qty - qty)) } } });
export const received = (w: Wallet, id: string, qty: number, avg: number): Wallet => bought(w, id, qty * avg, avg);

/** What an exchange keeps when one coin becomes another */
export const CONVERT_FEE = 0.005;
