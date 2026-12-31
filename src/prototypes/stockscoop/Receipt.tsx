"use client";

import { Share } from "lucide-react";
import { AppIcon, GlassIcon, Sheet, shareText, useToast } from "./ui";
import s from "./stockscoop.module.css";

export type Paper = { /** The number of the operation, also in the file name */ no: string; title: string; amount: string; status: string; when: string; rows: [string, string][] };
export const paperText = (p: Paper) => [`${p.title} ${p.amount}`, `${p.status} · ${p.when}`, ...p.rows.map(([l, v]) => `${l}: ${v}`), `Receipt ${p.no}, StockScoop`].join("\n");

/** A receipt as the PDF looks: one white page in either theme. It is only shown; nothing is downloaded */
export function PdfSheet({ paper: p, onClose }: { paper: Paper; onClose: () => void }) {
  const [toast, show] = useToast();
  return (
    <Sheet title={`Receipt ${p.no}.pdf`} onClose={onClose} trailing={<GlassIcon label="Share the receipt" onClick={() => shareText(paperText(p), () => show("Copied", true))}><Share size={18} /></GlassIcon>}>
      <div className={s.paperWrap}>
        <article className={s.paper} aria-label={`Receipt ${p.no}`}>
          <header><AppIcon size={30} /><b>StockScoop</b><span>Receipt<br />{p.no}</span></header>
          <h3>{p.title}</h3>
          <strong>{p.amount}</strong>
          <p>{p.status} · {p.when}</p>
          <dl>{p.rows.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
          <footer>StockScoop Sample Ltd · Made by the app, valid without a signature<span>Page 1 of 1</span></footer>
        </article>
      </div>
      {toast}
    </Sheet>
  );
}
