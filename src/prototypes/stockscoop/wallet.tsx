import { Eye, KeyRound } from "lucide-react";
import { money } from "./data";
import { CoinbaseLogo } from "./logos";
import { walletStart } from "./positions";
import type { Wallet } from "./store";
import { cx } from "./ui";
import s from "./stockscoop.module.css";

/** Cash a wallet can move: brokers keep a little, the bank holds the salary, crypto wallets are watch-only. What left it is gone at once */
export type Cash = Record<string, { out: number; coming: number }>;
export const walletCash = (w: Wallet, cash: Cash) => (w.type === "bank" ? 2400 : w.type === "card" ? Math.round(walletStart(w) * 0.03) : 0) - (cash[w.id]?.out ?? 0);
/** Cents only when there are some */
export const cashText = (v: number) => money(v, Number.isInteger(v) ? 0 : 2);
/** An address is long: the two ends are enough to recognise it */
export const shortAddress = (a: string) => (a.length > 14 ? `${a.slice(0, 5)}…${a.slice(-5)}` : a);
/** An address with its two ends marked: they are what people compare */
export const Address = ({ v }: { v: string }) => (v.length < 20 ? <>{v}</> : <><em>{v.slice(0, 6)}</em>{v.slice(6, -6)}<em>{v.slice(-6)}</em></>);

/** One rule for what the app may do, said the same way everywhere */
export const READ_ONLY = "StockScoop never trades or moves money on its own. Every order, transfer and exchange waits for you to confirm it.";
export const WATCH_ONLY = "Watch-only: StockScoop reads the balance from the public address. It never asks for keys.";

/** A wallet has one colour, a hex. Its tones are worked out here, not in CSS, so every browser gets them */
const labOf = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const n = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * n, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * n, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * n];
};
/** The colour with its lightness held between two values, so it is never too light for white text */
const tone = (hex: string, min: number, max: number, dim = 1, chroma = 1, alpha = 1) => {
  const [l, a, b] = labOf(hex);
  return `oklab(${Math.min(max, Math.max(min, l * dim)).toFixed(3)} ${(a * chroma).toFixed(3)} ${(b * chroma).toFixed(3)} / ${alpha})`;
};
export const walletGlow = (hex: string, alpha = 1) => tone(hex, 0.42, 0.54, 1, 1.15, alpha);
const hot = (hex: string, alpha: number) => tone(hex, 0.46, 0.55, 1.08, 1.3, alpha);
/** Large, the colour is a light: brightest at the top in the middle, wide, and gone by the bottom. `wide` is how much wider than the screen the layer is */
export const glowOf = (hex: string, wide = 1) =>
  `radial-gradient(${75 / wide}% 46% at 50% 0, ${hot(hex, 0.95)}, ${hot(hex, 0.5)} 45%, ${hot(hex, 0)}), ` +
  `radial-gradient(${180 / wide}% 100% at 50% 0, ${walletGlow(hex)}, ${walletGlow(hex, 0.88)} 22%, ${walletGlow(hex, 0.58)} 44%, ${walletGlow(hex, 0.28)} 66%, ${walletGlow(hex, 0.08)} 85%, ${walletGlow(hex, 0)})`;
/** The total has no colour of its own: the same light in grey, reaching further down */
export const totalGlow = (wide = 1) =>
  `radial-gradient(${200 / wide}% 100% at 50% 0, #56565b, rgb(74 74 79 / 92%) 24%, rgb(62 62 67 / 74%) 46%, rgb(52 52 57 / 44%) 68%, rgb(46 46 50 / 16%) 86%, rgb(44 44 48 / 0%))`;
export const glowBg = (hex: string) => `${glowOf(hex)}, #0b0b0c`;
const toneBg = (hex: string) => `linear-gradient(150deg, ${tone(hex, 0.24, 0.5)}, ${tone(hex, 0.14, 0.26, 0.5, 0.7)})`;

/** A wallet drawn small, by what it is: a photo of the real device, a drawn card for accounts, an eye for an address that is only watched */
export function WalletArt({ w }: { w: Pick<Wallet, "type" | "bg" | "mark" | "art" | "address"> }) {
  if (w.type === "cold") return <span className={s.artCold} aria-hidden />;
  if (w.type === "hot")
    return (
      <span className={s.artHot} style={{ background: toneBg(w.bg) }} aria-hidden>
        {w.address ? <Eye size={17} strokeWidth={2.2} /> : <KeyRound size={16} strokeWidth={2.2} />}
      </span>
    );
  if (w.art === "coinbase")
    return (
      <span className={cx(s.walletArtCard, s.artCoinbase)} aria-hidden>
        <CoinbaseLogo size={13} />
        <em>VISA</em>
      </span>
    );
  return (
    <span className={s.walletArtCard} style={{ background: toneBg(w.bg) }} aria-hidden>
      <i />
      <b>{w.mark}</b>
    </span>
  );
}

export const NETWORKS = ["Bitcoin", "Ethereum", "Solana", "Tron"] as const;
export type Network = (typeof NETWORKS)[number];
/** Made up, in the right format for each network */
export const SAMPLE_ADDRESS: Record<Network, string> = {
  Bitcoin: "bc1qtfwwqltsjqf6h5graeeeex7ervydu284rxqfxh",
  Ethereum: "0x7c76fb008f86bebb2737f6a6f0fb23c6f5da2cec",
  Solana: "AXgo8c4MkaacXsr7yc4GDJ3r7ZVc2qz5VMgZfZDmJVZb",
  Tron: "ToVKf58ZTBqNAYT3j5qcdsyuMNmPfYetW5",
};
const B58 = "[1-9A-HJ-NP-Za-km-z]";
const FORMATS: [Network, RegExp][] = [
  ["Ethereum", /^0x[0-9a-f]{40}$/i],
  ["Bitcoin", new RegExp(`^(bc1[a-z0-9]{25,59}|[13]${B58}{25,33})$`)],
  ["Tron", new RegExp(`^T${B58}{33}$`)],
  ["Solana", new RegExp(`^${B58}{36,44}$`)],
];
/** A whole address shows its network by its format; anything else is not an address yet */
export const chainOf = (address: string): Network | null => FORMATS.find(([, re]) => re.test(address))?.[0] ?? null;
