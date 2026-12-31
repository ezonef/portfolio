"use client";

import { ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { MethodPicker, Picker, type Option } from "./methods";
import { assetById } from "./data";
import { bought, heldIn } from "./positions";
import { AddWallet } from "./NewWallet";
import type { State, Wallet, WalletType, Move } from "./store";
import { Pill, SlideConfirm } from "./ui";
import s from "./stockscoop.module.css";

export type { Option };
export type End = { label: string; pick: string; options: Option[]; value: string; onPick: (id: string) => void; /** A card or a bank account: the list can also add one */ kind?: "card" | "bank"; /** The list can add an account of these types */ adds?: WalletType[]; /** Chosen on another page */ onOpen?: () => void };

/** One end of a payment: what it is, and that it can be changed */
export function RouteRow({ label, option: o, onClick }: { label: string; option?: Option; onClick?: () => void }) {
  return (
    <button type="button" className={s.routeRow} disabled={!onClick} onClick={onClick}>
      <em>{label}</em>
      <span className={s.routeArt}>{o?.art}</span>
      <span className={s.routeText}><b>{o?.title ?? "Choose"}</b><span>{o?.sub ?? "Nothing added yet"}</span></span>
      {onClick && <ChevronRight className={s.rowChevron} size={16} strokeWidth={2.4} aria-hidden />}
    </button>
  );
}

/** Every money sheet has the same three parts: where from and where to, the amount with its keypad, one button that says what will happen. When it moves money there and then, `slide` makes it a slide.
 *  Tap an end to change it */
export function PayForm({ ends, pad, action, slide, disabled, hint, onSubmit }: { /** "Slide to buy $50" */ slide?: string; ends: End[]; pad: ReactNode; action: string; disabled: boolean; hint?: string; onSubmit: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const cur = open === null ? null : ends[open];
  return (
    <form className={s.pay} onSubmit={(e) => (e.preventDefault(), !disabled && !slide && onSubmit())}>
      <div className={s.route}>
        {ends.map((e, i) => <RouteRow key={e.label} label={e.label} option={e.options.find((x) => x.id === e.value) ?? e.options[0]} onClick={e.onOpen ?? (e.kind || e.adds || e.options.length > 1 ? () => setOpen(i) : undefined)} />)}
      </div>
      {pad}
      <div className={s.payDo}>{slide && !disabled ? <SlideConfirm label={slide} onConfirm={onSubmit} /> : <Pill block disabled={disabled} onClick={onSubmit}>{action}</Pill>}</div>
      {hint && <p className={s.payHint}>{hint}</p>}
      {cur?.kind && <MethodPicker kind={cur.kind} title={cur.pick} value={cur.value} onPick={cur.onPick} onClose={() => setOpen(null)} />}
      {cur && !cur.kind && !adding && <Picker title={cur.pick} options={cur.options} value={cur.value} onPick={cur.onPick} onClose={() => setOpen(null)} add="Add an Account" onAdd={cur.adds ? () => setAdding(true) : undefined} />}
      {cur?.adds && adding && <AddWallet types={cur.adds} onClose={() => setAdding(false)} onAdded={(w) => (cur.onPick(w.id), setAdding(false), setOpen(null))} />}
    </form>
  );
}

export const num = (raw: string) => Number(raw) || 0;
export const log = (p: State, text: string, wallet: string, /** Money that came in or went out */ move?: Move): State["activity"] => [{ id: `a${p.activity.length}${Date.now()}`, text, wallet, when: "Just now", move }, ...p.activity];
export const plus = (cash: State["cash"], id: string, by: { out?: number; coming?: number }) => {
  const c = cash[id] ?? { out: 0, coming: 0 };
  return { ...cash, [id]: { out: c.out + (by.out ?? 0), coming: c.coming + (by.coming ?? 0) } };
};

/** Dollars on the way reach the account by themselves. A bank takes a day; here it is a few seconds, so what comes next can be seen */
export const arrive = (set: (f: (p: State) => Partial<State>) => void, id: string, usd: number, /** The line in the activity that waits */ text: string) =>
  setTimeout(() => set((p) => {
    const at = p.activity.findIndex((x) => x.wallet && x.text === text && x.move?.wait);
    return { cash: plus(p.cash, id, { out: -usd, coming: -usd }), activity: p.activity.map((x, i) => (i === at ? { ...x, move: { ...x.move!, wait: false } } : x)) };
  }), 10000);

/** Coins that can move: only those in an exchange account. Cold and hot wallets are watch-only */
export type Coin = { w: string; id: string };
export const coinsIn = (wallets: Wallet[]): Coin[] => wallets.filter((w) => w.type === "card").flatMap((w) => heldIn(w).filter((id) => assetById(id).kind === "Crypto").map((id) => ({ w: w.id, id })));
/** The exchange account that coins arrive in */
export const exchangeOf = (wallets: Wallet[]) => wallets.find((w) => w.type === "card" && /crypto/i.test(w.kind));
/** Money that came in: it stays as cash, or becomes the asset the user chose at the price they saw */
export const credit = (p: State, w: string, asset: string | null, usd: number): Partial<State> =>
  asset ? { wallets: p.wallets.map((x) => (x.id === w ? bought(x, asset, usd) : x)) } : { cash: plus(p.cash, w, { out: -usd }) };
