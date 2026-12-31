"use client";

import { Check } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Field, LayerHost } from "./ui";
import s from "./stockscoop.module.css";

/** Steps that registration, verification and the account settings share, so each looks and works the same everywhere */

/** The prototype sends nothing: this is the code the system offers to fill in */
export const CODE = "482913";
export const isEmail = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim());

/** Pages and sheets opened outside the main app lie over it the same way */
export function Shell({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  return <LayerHost.Provider value={host}><div className={s.app} ref={setHost}>{host && children}</div></LayerHost.Provider>;
}

/** How far along a task is */
export const Progress = ({ at, of }: { at: number; of: number }) => (
  <span className={s.obSteps} role="img" aria-label={`Step ${at} of ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} data-on={i < at || undefined} />)}</span>
);

/** The question a step asks, over its fields */
export const Ask = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className={s.obHead}><h2>{title}</h2>{children && <p>{children}</p>}</div>
);

/** The keyboard is ready as soon as the question is; the case page around the phone must not jump to it */
export function StepForm({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => ref.current?.querySelector("input")?.focus({ preventScroll: true }), []);
  return <form ref={ref} className={s.stepForm} noValidate onSubmit={(e) => (e.preventDefault(), onSubmit())}>{children}<button type="submit" hidden /></form>;
}

/** The six digits that were sent. The last one sends itself: there is nothing left to confirm */
export function CodeInput({ to, from = "Mail", onDone }: { to: string; from?: "Mail" | "Messages"; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [arrived, setArrived] = useState(false);
  const [wait, setWait] = useState(30);
  const ok = code === CODE;
  const wrong = code.length === 6 && !ok;
  useEffect(() => {
    if (arrived) return;
    const t = setTimeout(() => setArrived(true), 1400);
    return () => clearTimeout(t);
  }, [arrived]);
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  const next = useRef(onDone);
  next.current = onDone;
  useEffect(() => {
    if (!ok) return;
    const t = setTimeout(() => next.current(), 550);
    return () => clearTimeout(t);
  }, [ok]);
  return (
    <StepForm onSubmit={() => {}}>
      <Ask title="Enter the code">We sent it to <b>{to}</b></Ask>
      <div className={s.code} data-error={wrong || undefined} data-ok={ok || undefined}>
        <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" aria-label="Six-digit code" aria-invalid={wrong || undefined} />
        {Array.from({ length: 6 }, (_, i) => <i key={i} data-now={i === Math.min(code.length, 5) || undefined} aria-hidden>{code[i]}</i>)}
      </div>
      <div className={s.codeUnder}>
        {wrong ? <span role="alert">That code doesn’t match</span> : <span role="status">{ok ? "Confirmed" : from === "Mail" ? "Didn’t get it? Check spam." : "Didn’t get it?"}</span>}
        {wait ? <span>Resend in 0:{String(wait).padStart(2, "0")}</span> : <button type="button" className={s.textBtn} onClick={() => (setCode(""), setArrived(false), setWait(30))}>Resend Code</button>}
      </div>
      {arrived && !ok && (
        <button type="button" className={s.codeFill} onClick={() => setCode(CODE)}>
          <small>From {from}</small>
          {CODE.slice(0, 3)} {CODE.slice(3)}
        </button>
      )}
    </StepForm>
  );
}

const RULES: [string, (v: string) => boolean][] = [
  ["At least 8 characters", (v) => v.length >= 8],
  ["A capital letter", (v) => /\p{Lu}/u.test(v)],
  ["A number", (v) => /\d/.test(v)],
];
export const strong = (v: string) => RULES.every(([, ok]) => ok(v));

/** A new password, with its rules ticked off as they are met. Shown on demand, so it is typed only once */
export function NewPassword({ label = "Password", value, onChange }: { label?: string; value: string; onChange: (v: string) => void }) {
  return (
    <>
      <Field label={label} value={value} onChange={onChange} type="password" autoComplete="new-password" />
      <ul className={s.rules}>
        {RULES.map(([text, ok]) => <li key={text} data-ok={ok(value) || undefined}><span aria-hidden>{ok(value) && <Check size={12} strokeWidth={3} />}</span>{text}<span className={s.sr}>{ok(value) ? ", done" : ""}</span></li>)}
      </ul>
    </>
  );
}
