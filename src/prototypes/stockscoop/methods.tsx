"use client";

import { Landmark, Plus, QrCode, UserRound, UsersRound, WalletMinimal } from "lucide-react";
import { useState, type ReactNode } from "react";
import { AppleLogo } from "./logos";
import { useStore, type BankAccount, type PayCard } from "./store";
import { Field, Group, Mark, Pill, Row, Sheet, cx } from "./ui";
import s from "./stockscoop.module.css";

/* ---------- the ways money moves: one picture for each, the same coming in and going out ---------- */

export type WayId = "apple" | "bank" | "person" | "address" | "receive" | "p2p";
export const WAY_ICONS: Record<WayId, ReactNode> = {
  apple: <AppleLogo size={21} />,
  bank: <Landmark size={22} />,
  person: <UserRound size={22} />,
  address: <WalletMinimal size={22} />,
  receive: <QrCode size={22} />,
  p2p: <UsersRound size={22} />,
};
export const BANK_TAGS = ["No fee", "1–2 business days"];

/* ---------- what can be chosen ---------- */

/** What waits for the user goes over everything else: the way an open order belongs to, in a group of its own */
export const openFirst = <W extends { id: WayId }>(groups: { head: string; ways: W[] }[], open: number) => {
  const p2p = groups.flatMap((g) => g.ways).find((w) => w.id === "p2p");
  if (!open || !p2p) return groups;
  return [{ head: open > 1 ? "Open orders" : "Open order", ways: [p2p] }, ...groups.map((g) => ({ ...g, ways: g.ways.filter((w) => w !== p2p) })).filter((g) => g.ways.length)];
};

export type Option = { id: string; art: ReactNode; title: string; sub: string };

/** A short list to choose one from. `onAdd` puts a new one in it without leaving. With `onBack` it is a step of a task: a choice leads on by itself, and the cross leaves the task */
export function Picker({ title, options, value, onPick, onClose, onBack, add, onAdd, footer }: { title: string; options: Option[]; value: string; onPick: (id: string) => void; onClose: () => void; onBack?: () => void; add?: string; onAdd?: () => void; footer?: string }) {
  return (
    <Sheet title={title} onClose={onClose} onBack={onBack}>
      <Group footer={footer}>
        {options.map((o) => <Row key={o.id} lead={o.art} title={o.title} sub={o.sub} checked={o.id === value} onClick={() => (onPick(o.id), !onBack && onClose())} />)}
        {onAdd && <Row lead={<span className={s.payAdd}><Plus size={18} /></span>} title={add} onClick={onAdd} />}
      </Group>
    </Sheet>
  );
}

/* ---------- currencies ---------- */

type Currency = { name: string; sign: string; /** Dollars for one */ rate: number; color: string };
export const CURRENCIES: Record<string, Currency> = {
  USD: { name: "US Dollar", sign: "$", rate: 1, color: "#3d6b52" },
  EUR: { name: "Euro", sign: "€", rate: 1.17, color: "#2f55a4" },
  PLN: { name: "Polish Zloty", sign: "zł", rate: 0.275, color: "#b3263c" },
  GBP: { name: "British Pound", sign: "£", rate: 1.34, color: "#5a3f8f" },
  UAH: { name: "Ukrainian Hryvnia", sign: "₴", rate: 0.0222, color: "#1f6fc0" },
};
export const CurMark = ({ id, size }: { id: string; size: number }) => <Mark mark={CURRENCIES[id].sign} color={CURRENCIES[id].color} size={size} />;
export const cash = (n: number, cur: string) => {
  const v = n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
  const { sign } = CURRENCIES[cur];
  return sign.length > 1 ? `${sign}\u00a0${v}` : `${sign}${v}`;
};
/** A currency always stands before the number, also in a large amount */
export const signOf = (cur: string) => ({ unit: CURRENCIES[cur].sign });

/* ---------- cards and bank accounts ---------- */

export const cardName = (c: PayCard) => `${c.brand} ··${c.last4}`;
export const bankName = (b: BankAccount) => `${b.name} ··${b.last4}`;
export function CardArt({ c }: { c: PayCard }) {
  return (
    <span className={cx(s.walletArtCard, s.payCard)} style={{ background: `linear-gradient(150deg, color-mix(in srgb, ${c.bg} 86%, #fff), ${c.bg})` }} data-brand={c.brand} aria-hidden>
      <i />
      {c.brand === "Visa" ? <em>VISA</em> : <u />}
    </span>
  );
}
export const BankArt = () => <span className={s.payIcon} aria-hidden><Landmark size={18} /></span>;
export const cardOption = (c: PayCard): Option => ({ id: c.id, art: <CardArt c={c} />, title: cardName(c), sub: c.bank });
export const bankOption = (b: BankAccount): Option => ({ id: b.id, art: <BankArt />, title: bankName(b), sub: "Your account" });

const luhn = (v: string) => v.length === 16 && [...v].reverse().reduce((n, d, i) => n + (i % 2 ? (Number(d) * 2 > 9 ? Number(d) * 2 - 9 : Number(d) * 2) : Number(d)), 0) % 10 === 0;

/** A new card. This is a prototype, so it offers a test number and says not to type a real one. Only the last digits are kept */
export function AddCard({ onClose, onAdded }: { onClose: () => void; onAdded: (id: string) => void }) {
  const { s: st, set } = useStore();
  const [no, setNo] = useState("");
  const [exp, setExp] = useState("");
  const [cvv, setCvv] = useState("");
  const [holder, setHolder] = useState("");
  const digits = no.replace(/\D/g, "");
  const [mm, yy] = exp.split("/").map(Number);
  const brand = /^4/.test(digits) ? "Visa" : /^(5[1-5]|2[2-7])/.test(digits) ? "Mastercard" : null;
  const same = st.cards.some((c) => c.last4 === digits.slice(-4) && c.brand === brand);
  const noError = digits.length < 16 ? undefined : !luhn(digits) ? "Check the number: a digit is wrong" : !brand ? "Visa and Mastercard only" : same ? "You already added this card" : undefined;
  const now = new Date();
  const expError = exp.length < 5 ? undefined : mm < 1 || mm > 12 ? "Month is 01 to 12" : (2000 + yy) * 12 + mm < now.getFullYear() * 12 + now.getMonth() + 1 ? "This card has expired" : undefined;
  const ok = digits.length === 16 && !noError && exp.length === 5 && !expError && cvv.length === 3 && !!holder.trim();
  const save = () => {
    if (!ok || !brand) return;
    const id = `c${Date.now()}`;
    set((p) => ({ cards: [...p.cards, { id, brand, last4: digits.slice(-4), bank: "New card", bg: "#6b4fa0" }] }));
    onAdded(id);
  };
  return (
    <Sheet title="Add a Card" onClose={onClose}>
      <form className={s.formStack} noValidate onSubmit={(e) => (e.preventDefault(), save())}>
        <button type="button" className={s.pasteBtn} onClick={() => (setNo("4242 4242 4242 4242"), setExp("12/30"), setCvv("123"), setHolder(st.profile.name.toUpperCase()))}>Fill In a Test Card</button>
        <Field label="Card number" value={no} onChange={(v) => setNo(v.replace(/\D/g, "").slice(0, 16).replace(/(.{4})(?=.)/g, "$1 "))} placeholder="0000 0000 0000 0000" inputMode="decimal" autoComplete="off" mono error={noError} />
        <Field label="Name on card" value={holder} onChange={(v) => setHolder(v.toUpperCase())} placeholder="NAME SURNAME" autoComplete="off" />
        <div className={s.formRow}>
          <Field label="Expires" value={exp} onChange={(v) => { const d = v.replace(/\D/g, "").slice(0, 4); setExp(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d); }} placeholder="MM/YY" inputMode="decimal" autoComplete="off" mono error={expError} />
          <Field label="CVV" value={cvv} onChange={(v) => setCvv(v.replace(/\D/g, "").slice(0, 3))} placeholder="3 digits" inputMode="decimal" autoComplete="off" mono />
        </div>
        <span className={s.formHint}>This is a prototype, so don’t enter a real card. Nothing is sent, and only the last four digits stay on the screen.</span>
      </form>
      <div className={s.sheetActions}><Pill block disabled={!ok} onClick={save}>Add Card</Pill></div>
    </Sheet>
  );
}

export const ibanOk = (v: string) => /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(v) && [...(v.slice(4) + v.slice(0, 4))].reduce((n, c) => Number(`${n}${parseInt(c, 36)}`) % 97, 0) === 1;

/** A new bank account: whose it is, the IBAN and the bank. The control digits catch a typo before any money moves. An account has no CVV or expiry date: those belong to cards */
export function AddBank({ onClose, onAdded }: { onClose: () => void; onAdded: (id: string) => void }) {
  const { s: st, set } = useStore();
  const [holder, setHolder] = useState(st.profile.name);
  const [name, setName] = useState("");
  const [bic, setBic] = useState("");
  const [no, setNo] = useState("");
  const v = no.replace(/\s/g, "").toUpperCase();
  const error = v.length >= 15 && !ibanOk(v) ? "This IBAN has a mistake in it" : undefined;
  const bicError = bic.length >= 8 && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bic) ? "A BIC has 8 or 11 characters" : undefined;
  const ok = !!holder.trim() && !!name.trim() && v.length >= 15 && !error && bic.length >= 8 && !bicError;
  const save = () => {
    if (!ok) return;
    const id = `b${Date.now()}`;
    set((p) => ({ banks: [...p.banks, { id, name: name.trim(), last4: v.slice(-4) }] }));
    onAdded(id);
  };
  return (
    <Sheet title="Add a Bank Account" onClose={onClose}>
      <form className={s.formStack} noValidate onSubmit={(e) => (e.preventDefault(), save())}>
        <button type="button" className={s.pasteBtn} onClick={() => (setHolder(st.profile.name), setName("Santander"), setBic("WBKPPLPP"), setNo("PL61 1090 1014 0000 0712 1981 2874"))}>Fill In a Sample</button>
        <Field label="Account holder" value={holder} onChange={setHolder} placeholder="Name and surname" autoComplete="off" />
        <Field label="IBAN" value={no} onChange={(x) => setNo(x.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 34).replace(/(.{4})(?=.)/g, "$1 "))} placeholder="PL00 0000 0000 0000" autoComplete="off" mono error={error} />
        <div className={s.formRow}>
          <Field label="Bank" value={name} onChange={setName} placeholder="Name of the bank" autoComplete="off" />
          <Field label="BIC / SWIFT" value={bic} onChange={(x) => setBic(x.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11))} placeholder="ABCDPLPW" autoComplete="off" mono error={bicError} />
        </div>
        <span className={s.formHint}>The account has to be in your own name. Transfers from other people are sent back.</span>
      </form>
      <div className={s.sheetActions}><Pill block disabled={!ok} onClick={save}>Add Account</Pill></div>
    </Sheet>
  );
}

/** Choosing a card or a bank account, with adding one inside the choice */
export function MethodPicker({ kind, title, value, more = [], onPick, onClose, onBack }: { kind: "card" | "bank"; /** Other places that can be chosen here too */ more?: Option[]; title: string; value: string; onPick: (id: string) => void; onClose: () => void; /** As in Picker */ onBack?: () => void }) {
  const { s: st } = useStore();
  const options = [...(kind === "card" ? st.cards.map(cardOption) : st.banks.map(bankOption)), ...more];
  const [adding, setAdding] = useState(false);
  const Add = kind === "card" ? AddCard : AddBank;
  const added = (id: string) => (onPick(id), !onBack && onClose());
  // with nothing to choose from, it opens on adding the first one
  if (adding || !options.length) return <Add onClose={() => (options.length ? setAdding(false) : (onBack ?? onClose)())} onAdded={added} />;
  return <Picker title={title} options={options} value={value} onPick={onPick} onClose={onClose} onBack={onBack} add={kind === "card" ? "Add a Card" : "Add a Bank Account"} onAdd={() => setAdding(true)} />;
}
