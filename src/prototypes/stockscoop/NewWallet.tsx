"use client";

import { useState, type ReactNode } from "react";
import { money } from "./data";
import { useStore, type Wallet, type WalletType } from "./store";
import { NETWORKS, READ_ONLY, SAMPLE_ADDRESS, WATCH_ONLY, glowOf, shortAddress, totalGlow, walletGlow } from "./wallet";
import { BigName, Chip, Field, Flip, Pill, Sheet } from "./ui";
import s from "./stockscoop.module.css";

/** Everything you own as one number, straight on the page: the total is not a wallet, so it is not drawn as a card */
export function Total({ name, label, value, note, children, onClick, tour }: { /** Its name for the onboarding */ tour?: string; /** Large, above everything */ name?: ReactNode; label: string; value: string; note?: ReactNode; children?: ReactNode; onClick?: () => void }) {
  const [whole, cents] = value.split(".");
  const Tag = onClick ? "button" : "div";
  return (
    <Tag className={s.total} data-tour={tour} {...(onClick && { type: "button" as const, onClick })}>
      {name}
      <span className={s.totalLabel}>{label}</span>
      <b><Flip>{whole}</Flip>{cents && <small>.<Flip>{cents}</Flip></small>}</b>
      {note && <span className={s.totalNote}>{note}</span>}
      {children}
    </Tag>
  );
}

/** Where a wallet's glow is while the swipe is at `at`: it comes in from its side as the one before leaves by the other. The easing is in the CSS */
const glowAt = (page: number, at: number) => {
  const d = Math.max(-1, Math.min(1, page - at));
  return { opacity: String(1 - Math.abs(d)), transform: `translateX(${(d * 22).toFixed(2)}%)` };
};
export const moveGlow = (el: Element | null | undefined, at: number) => el?.querySelectorAll<HTMLElement>("[data-glow]").forEach((g) => Object.assign(g.style, glowAt(Number(g.dataset.glow), at)));

/** The light in a dark head, falling from the top: one glow per wallet in its colour, and a plain grey one for the total, page 0 */
export function HeadGlow({ wallets, at }: { wallets: Wallet[]; at: number }) {
  return (
    <div className={s.headGlow} aria-hidden>
      <i data-glow={0} style={{ background: `${totalGlow(2.2)}, var(--glow-end)`, ...glowAt(0, at) }} />
      {wallets.map((w, i) => <i key={w.id} data-glow={i + 1} style={{ background: `${glowOf(w.bg, 2.2)}, var(--glow-end)`, ...glowAt(i + 1, at) }} />)}
    </div>
  );
}

const WALLET_TYPES: { id: WalletType; label: string; kind: string }[] = [
  { id: "card", label: "Broker", kind: "Brokerage account" },
  { id: "bank", label: "Bank", kind: "Bank account" },
  { id: "hot", label: "Hot Wallet", kind: "Self-custody app" },
  { id: "cold", label: "Cold Wallet", kind: "Hardware" },
];
const SWATCHES = ["#7a5ae8", "#1f9a6c", "#c92f5e", "#4063ea", "#b98412", "#66758f"];

export function Swatches({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const [first] = useState(value); // a colour from outside the set stays on offer
  return (
    <>
      <span className={s.formHead}>Colour</span>
      <div className={s.swatches} role="radiogroup" aria-label="Colour">
        {(SWATCHES.includes(first) ? SWATCHES : [first, ...SWATCHES.slice(0, 5)]).map((c, i) => <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={`Colour ${i + 1}`} style={{ background: walletGlow(c) }} onClick={() => onChange(c)} />)}
      </div>
    </>
  );
}

/** A wallet being added by hand: what it is, what to call it, how to read it (account number, IBAN or a public address), its colour.
 *  `wallet` is what it looks like so far, `head` and `form` are its page: the same head as any wallet, drawn as you type */
export function useNewWallet(onAdded: (w: Wallet) => void, types = WALLET_TYPES.map((x) => x.id)) {
  const { s: st, set } = useStore();
  const [type, setType] = useState<WalletType>("card");
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [net, setNet] = useState<(typeof NETWORKS)[number]>("Bitcoin");
  const [addr, setAddr] = useState("");
  const [bg, setBg] = useState(SWATCHES[0]);
  const crypto = type === "hot" || type === "cold";
  const meta = WALLET_TYPES.find((x) => x.id === type)!;
  const digits = number.replace(/\s/g, "");
  const last4 = digits.slice(-4);
  const numberError = !crypto && number && (type === "bank" ? digits.length < 15 && "An IBAN has at least 15 characters" : last4.length < 4 && "Enter at least the last 4 digits");
  const addrError = crypto && addr && addr.replace(/\s/g, "").length < 8 && "This doesn’t look like a full address";
  const ok = name.trim() && (crypto ? addr && !addrError : digits && !numberError);
  const title = name.trim() || "New wallet";
  const wallet: Wallet = { id: "new", name: title, kind: crypto ? `${meta.kind} · ${net}` : meta.kind, type, mark: title[0].toUpperCase(), bg, last4: crypto ? undefined : last4, address: crypto ? addr.trim() : undefined, net: crypto ? net : undefined, assets: [] };
  const clear = () => (setType("card"), setName(""), setNumber(""), setAddr(""), setBg(SWATCHES[0]));
  const add = () => {
    const w: Wallet = { ...wallet, id: `w${Date.now()}` };
    // the first broker of a new account brings its positions, so the total has something to show
    if (type === "card" && !st.wallets.length) Object.assign(w, { assets: ["aapl", "nvda"], lots: { aapl: { qty: 14, avg: 196, start: 14 }, nvda: { qty: 20, avg: 121, start: 20 } } });
    set((p) => ({ wallets: [...p.wallets, w] }));
    clear();
    onAdded(w);
  };
  return {
    wallet,
    clear,
    button: <Pill size="s" disabled={!ok} data-tour="wallet-save" onClick={add}>Add</Pill>,
    head: <Total key="new" name={<BigName value={name} onChange={setName} placeholder="Wallet Name" />} label={wallet.kind} value={money(0)} note={crypto ? (addr ? shortAddress(addr.trim()) : `${net} address`) : `···· ${last4 || "····"}`} />,
    form: (
      <>
        <div className={s.chipRow} role="radiogroup" aria-label="Wallet type" data-tour="wallet-type">
          {WALLET_TYPES.filter((x) => types.includes(x.id)).map((x) => <Chip key={x.id} role="radio" selected={type === x.id} onClick={() => setType(x.id)}>{x.label}</Chip>)}
        </div>
        <div className={s.formStack}>
          {crypto ? (
            <>
              <div className={s.chipRow} style={{ padding: 0 }} role="radiogroup" aria-label="Network">
                {NETWORKS.map((n) => <Chip key={n} role="radio" selected={net === n} onClick={() => setNet(n)}>{n}</Chip>)}
              </div>
              <div className={s.tourBox} data-tour="wallet-number" data-sample={SAMPLE_ADDRESS[net]} data-min={8}><Field label={type === "cold" ? "Public key or address (never the seed phrase)" : "Public address"} value={addr} onChange={setAddr} placeholder="Paste an address" mono error={addrError || undefined} /></div>
              <button type="button" className={s.pasteBtn} onClick={() => setAddr(SAMPLE_ADDRESS[net])}>Paste from Clipboard</button>
            </>
          ) : (
            <div className={s.tourBox} data-tour="wallet-number" data-sample={type === "bank" ? "PL61 1090 1014 0000 0712 1981 2874" : "4417"} data-min={type === "bank" ? 15 : 4}><Field label={type === "bank" ? "IBAN" : "Account number"} value={number} onChange={setNumber} placeholder={type === "bank" ? "PL61 1090 1014 0000 0712 1981 2874" : "Last 4 digits"} mono error={numberError || undefined} /></div>
          )}
          <Swatches value={bg} onChange={setBg} />
          <span className={s.formHint}>{crypto ? WATCH_ONLY : READ_ONLY}</span>
        </div>
      </>
    ),
  };
}

/** Adding a wallet where no wallet is open yet, so it gets a sheet. `types` leaves only the kinds that fit there */
export function AddWallet({ onClose, onAdded, types }: { onClose: () => void; onAdded: (w: Wallet) => void; types?: WalletType[] }) {
  const draft = useNewWallet(onAdded, types);
  return (
    <Sheet named title={draft.wallet.name} onClose={onClose} trailing={draft.button} glow={<HeadGlow wallets={[draft.wallet]} at={1} />} head={draft.head}>
      {draft.form}
    </Sheet>
  );
}
