"use client";

import { useState } from "react";
import { useStore } from "./store";
import { Avatar, Field, Group, Pill, Row } from "./ui";
import s from "./stockscoop.module.css";

/* ---------- to a person ---------- */

export type Person = { name: string; contact: string; tone: number };
const PEOPLE: Person[] = [
  { name: "Anna Kowalska", contact: "anna@example.com", tone: 1 },
  { name: "Marek Nowak", contact: "+48 600 100 200", tone: 2 },
  { name: "Olena Shevchenko", contact: "ID 4820 1175", tone: 3 },
];
const isContact = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || /^\+\d{9,15}$/.test(v.replace(/[\s()-]/g, "")) || /^(id)?\d{8}$/i.test(v.replace(/\s/g, ""));

/** Who gets it: someone from before, or anyone by email, phone or ID */
export function Recipient({ onPick }: { onPick: (p: Person) => void }) {
  const { profile } = useStore().s;
  const [q, setQ] = useState("");
  const [tried, setTried] = useState(false);
  const v = q.trim();
  const people = PEOPLE.filter((p) => p.contact !== profile.email);
  const hits = people.filter((p) => (p.name + p.contact).toLowerCase().includes(v.toLowerCase()));
  const own = v.toLowerCase() === profile.email.toLowerCase();
  const error = own ? "That’s your own account" : tried && !hits.length && !isContact(v) ? "Enter an email, a phone number with +, or an 8-digit ID" : undefined;
  const next = () => (own ? undefined : hits.length === 1 && v ? onPick(hits[0]) : isContact(v) ? onPick({ name: v, contact: "New recipient", tone: 0 }) : setTried(true));
  return (
    <form className={s.moneyForm} noValidate onSubmit={(e) => (e.preventDefault(), next())}>
      <div className={s.formStack}>
        <Field label="Email, phone or user ID" value={q} onChange={(x) => (setQ(x), setTried(false))} placeholder="name@example.com" error={error} />
      </div>
      {!!hits.length && (
        <Group header={v ? "Matches" : "Recent"}>
          {hits.map((p) => <Row key={p.contact} lead={<Avatar name={p.name} size={36} tone={p.tone} />} title={p.name} sub={p.contact} chevron onClick={() => onPick(p)} />)}
        </Group>
      )}
      <div className={s.moneyDo}><Pill block disabled={!v || own} onClick={next}>Continue</Pill></div>
    </form>
  );
}

/* ---------- coins from outside ---------- */

/** A code drawn from the address, the same one each time. A sample: it does not lead anywhere */
export function QrArt({ text }: { text: string }) {
  const n = 25;
  let h = 7;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) % 233280;
  const dots: string[] = [];
  const eye = (x: number, y: number) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      h = (h * 9301 + 49297) % 233280;
      if (!eye(x, y) && h / 233280 > 0.52) dots.push(`M${x} ${y}h1v1h-1z`);
    }
  return (
    <svg className={s.qr} viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="QR code of the address">
      <path d={dots.join("")} fill="currentColor" />
      {[[0, 0], [n - 7, 0], [0, n - 7]].map(([x, y]) => (
        <g key={`${x}${y}`}>
          <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={1.4} fill="none" stroke="currentColor" />
          <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.7} fill="currentColor" />
        </g>
      ))}
    </svg>
  );
}
