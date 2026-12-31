"use client";

import { BookUser, ChevronDown, ChevronRight, Landmark, ScanLine, Star } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ibanOk } from "./methods";
import type { State } from "./store";
import { AmountInput, Field, Keypad, Pill, Rail, TaskPage } from "./ui";
import s from "./stockscoop.module.css";

/* ---------- a bank transfer on one page, coming in or going out: from, to, how much, what for ---------- */

export type PayCardInfo = { id: string; art: ReactNode; title: string; sub: string; /** The line that matters most: what is in it */ strong: string; /** Used the last time */ star?: boolean };
type Side = { head: string; cards: PayCardInfo[]; value: string; onPick: (id: string) => void; /** The whole list, with adding a new one */ onAll: () => void; /** A card before the others, for someone who isn't in the list yet. Its id is "new" */ first?: ReactNode };

/** The two ends of the latest bank transfer this way: their cards get the star */
export const lastUsed = (st: State, way: "in" | "out") => st.activity.find((a) => a.move?.by === "Bank transfer" && (a.move.way === way || (way === "out" && a.move.way === "own")))?.move;

/** Cards side by side: the one in the middle is the one chosen */
function CardRail({ head, cards, value, onPick, onAll, first }: Side) {
  const ids = [...(first ? ["new"] : []), ...cards.map((c) => c.id)];
  return (
    <section className={s.payRail}>
      <div><h2>{head}</h2><button type="button" onClick={onAll}>See All<ChevronRight size={16} strokeWidth={2.4} aria-hidden /></button></div>
      <Rail index={Math.max(0, ids.indexOf(value))} onIndex={(i) => onPick(ids[i])} label={head} labels={[]}>
        {first && <div className={s.payTile} data-on={value === "new" || undefined}>{first}</div>}
        {cards.map((c) => (
          <div key={c.id} className={s.payTile} data-on={c.id === value || undefined} onClick={() => onPick(c.id)}>
            <span className={s.payTileArt}>{c.art}{c.star && <i role="img" aria-label="Used last"><Star size={10} fill="currentColor" aria-hidden /></i>}</span>
            <span className={s.payTileText}><b>{c.title}</b><span>{c.sub}</span><strong>{c.strong}</strong></span>
          </div>
        ))}
      </Rail>
    </section>
  );
}

export function TransferPage({ title, onBack, from, to, sum, purpose, onPurpose, action, disabled, onSubmit, children }: {
  title: string; onBack: () => void; from: Side; to: Side;
  sum: { value: string; onChange: (v: string) => void; error?: string; /** The currency, which opens a list */ unit: ReactNode; note: ReactNode };
  purpose: string; onPurpose: (v: string) => void; action: string; disabled: boolean; onSubmit: () => void; /** Lists that open over the page */ children?: ReactNode;
}) {
  const [typing, setTyping] = useState(false); // the keypad is up only while the amount is typed
  return (
    <TaskPage title={title} onBack={onBack} foot={<>{typing && <Keypad value={sum.value} onChange={sum.onChange} />}<Pill block disabled={disabled} onClick={onSubmit}>{action}</Pill></>}>
      <div onPointerDown={(e) => !(e.target as HTMLElement).closest("[data-sum]") && setTyping(false)}>
        <CardRail {...from} />
        <CardRail {...to} />
        <div className={s.payBox}>
          <div data-sum="" data-error={sum.error ? true : undefined} onFocus={(e) => (setTyping(true), setTimeout(() => e.target.closest("[data-sum]")?.scrollIntoView({ block: "center", behavior: "smooth" }), 60))}>
            <em>Amount</em>
            <span><AmountInput value={sum.value} onChange={sum.onChange} max={22} placeholder="00.00" error={!!sum.error} />{sum.unit}</span>
          </div>
          <div className={s.payNote} data-error={sum.error ? true : undefined} role={sum.error ? "alert" : undefined}>{sum.error ?? sum.note}</div>
          <Field label="Payment purpose" value={purpose} onChange={(v) => onPurpose(v.slice(0, 80))} autoComplete="off" />
        </div>
      </div>
      {children}
    </TaskPage>
  );
}

/** Someone new: an account number, typed, scanned or taken from the saved ones, and the name on it */
export function NewRecipient({ iban, onIban, name, onName, onSaved }: { iban: string; onIban: (v: string) => void; name: string; onName: (v: string) => void; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const v = iban.replace(/\s/g, "");
  const wrong = v.length >= 15 && !ibanOk(v);
  const put = (x: string) => onIban(x.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 34).replace(/(.{4})(?=.)/g, "$1 "));
  return (
    <div className={s.payNew}>
      <div data-error={wrong || undefined}>
        <Landmark size={20} aria-hidden />
        <input value={iban} onChange={(e) => put(e.target.value)} placeholder="IBAN" aria-label="IBAN" aria-invalid={wrong || undefined} autoComplete="off" />
        <button type="button" aria-label="Scan an account number" onClick={() => put("PL61109010140000071219812874")}><ScanLine size={20} /></button>
        <button type="button" aria-label="Saved accounts" onClick={onSaved}><BookUser size={20} /></button>
      </div>
      {wrong && <p role="alert">This IBAN has a mistake in it</p>}
      <button type="button" className={s.payName} aria-expanded={open} onClick={() => setOpen(!open)}>Recipient name<ChevronDown size={16} strokeWidth={2.4} aria-hidden /></button>
      {open && <input value={name} onChange={(e) => onName(e.target.value)} aria-label="Recipient name" placeholder="Name and surname" autoComplete="off" />}
    </div>
  );
}
