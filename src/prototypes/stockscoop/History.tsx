"use client";

import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, FileText, Repeat, Share, WalletCards } from "lucide-react";
import { useState } from "react";
import { ASSETS } from "./data";
import { CURRENCIES, CurMark } from "./methods";
import { NETS } from "./nets";
import { PdfSheet, paperText, type Paper } from "./Receipt";
import { useStore, type Activity, type Move, type State } from "./store";
import { Chip, CopyRow, Facts, FilterIcon, GlassIcon, Group, Mark, Pill, PushPage, Row, RangeSlider, Segmented, Sheet, shareText, cx, useToast } from "./ui";
import { WalletArt } from "./wallet";
import s from "./stockscoop.module.css";

/* ---------- money that came in, went out or was converted: one record, read by Home, Settings and each account's page ---------- */

type Entry = Activity & { move: Move };
type Side = Move["way"];
/** Every deposit, withdrawal, transfer and conversion, newest first. For one account a transfer between your own accounts counts too: it came in or went out */
const movesOf = (st: State, wallet?: string) =>
  st.activity.filter((x): x is Entry => !!x.move && (!wallet || x.wallet === wallet || x.move.toWallet === wallet));
const sideOf = (x: Entry, wallet?: string): Side => (!wallet ? x.move.way : x.move.toWallet === wallet ? "in" : x.move.way === "own" ? "out" : x.move.way);
const TITLE: Record<Side, string> = { in: "Deposit", out: "Withdrawal", own: "Transfer", swap: "Conversion" };
const ICON = { in: ArrowDownToLine, out: ArrowUpFromLine, own: ArrowLeftRight, swap: Repeat };
/** A conversion is named as one wherever the coins ended up */
const kindOf = (x: Entry, wallet?: string): Side => (x.move.by === "Convert" ? "swap" : sideOf(x, wallet));
const signed = (x: Entry, side: Side) => (side === "in" ? `+${x.move.got ?? x.move.amount}` : side === "out" ? `−${x.move.amount}` : x.move.amount);
/** A withdrawal to a network says itself when it is confirmed */
const onItsWay = (st: State, x: Entry) => (x.move.send ? !st.sends.find((y) => y.id === x.move.send)?.done : !!x.move.wait);

function MoveRow({ x, wallet, dated, onClick }: { x: Entry; wallet?: string; /** Under a day already, so the row says how it went */ dated?: boolean; onClick: () => void }) {
  const { s: st } = useStore();
  const side = sideOf(x, wallet);
  const kind = kindOf(x, wallet);
  const Icon = ICON[kind];
  return (
    <Row
      lead={<Icon size={20} className={s.moveIcon} data-kind={kind} />}
      title={TITLE[kind]}
      sub={side === "swap" ? `To ${x.move.got} · ${x.move.from}` : !wallet ? `${x.move.from} → ${x.move.to}` : side === "in" ? `From ${x.move.from}` : `To ${x.move.to}`}
      trail={<span className={s.allocTrail}><b data-in={side === "in" || undefined}>{signed(x, side)}</b>{onItsWay(st, x) ? <i className={s.moveWait}>On its way</i> : dated ? "Completed" : x.when}</span>}
      onClick={onClick}
    />
  );
}

/** Eight digits, the same ones each time */
const numberOf = (id: string) => String(40000000 + [...id].reduce((n, c) => (n * 131 + c.charCodeAt(0)) % 59999999, 7));

/** Everything about one of them */
function MoveSheet({ x, wallet, onClose }: { x: Entry; wallet?: string; onClose: () => void }) {
  const { s: st } = useStore();
  const [toast, show] = useToast();
  const side = sideOf(x, wallet);
  const sent = st.sends.find((y) => y.id === x.move.send);
  const net = sent && NETS[sent.asset]?.find((n) => n.id === sent.net);
  const [reading, setReading] = useState(false);
  const title = TITLE[kindOf(x, wallet)];
  const status = onItsWay(st, x) ? "On its way" : "Completed";
  const rows = ([["From", x.move.from], ["To", x.move.to], ["Method", x.move.by], x.move.got && (side === "in" ? ["Sent", x.move.amount] : ["Arrives", x.move.got]), net && ["Network", net.name], ["Fee", x.move.fee ?? "None"], x.move.note && ["Purpose", x.move.note]] as ([string, string] | "" | undefined)[]).filter((r) => !!r) as [string, string][];
  const paper: Paper = { no: numberOf(x.id), title, amount: signed(x, side), status, when: x.when, rows: sent ? [...rows, ["Address", sent.to]] : rows };
  return (
    <Sheet title={title} onClose={onClose} trailing={<GlassIcon label="Share" onClick={() => shareText(paperText(paper), () => show("Copied", true))}><Share size={18} /></GlassIcon>}>
      <div className={s.moveHead}><b>{signed(x, side)}</b><span>{status} · {x.when}</span></div>
      <Facts rows={rows} />
      {net && <div className={s.moveCopy}><div className={s.copyList}><CopyRow icon={<WalletCards size={22} aria-hidden />} label="Address" value={sent.to} onCopied={show} /></div></div>}
      <div className={s.sheetActions}><Pill kind="tonal" block icon={<FileText size={18} />} onClick={() => setReading(true)}>View PDF</Pill></div>
      {reading && <PdfSheet paper={paper} onClose={() => setReading(false)} />}
      {toast}
    </Sheet>
  );
}

/* ---------- the filter: which account, how much, in what, how long ago ---------- */

const PERIODS = [{ value: "any", label: "Any Time" }, { value: "week", label: "7 Days" }, { value: "month", label: "30 Days" }] as const;
/** Dollars the slider stops at: close together where most amounts are. The last one has no upper end */
const STOPS = [0, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, Infinity];
const ALL: [number, number] = [0, Infinity];
type Filter = { accounts: string[]; coins: string[]; /** Dollars, from and to */ sum: [number, number]; period: (typeof PERIODS)[number]["value"] };
const NO_FILTER: Filter = { accounts: [], coins: [], sum: ALL, period: "any" };
const RECENT = ["Just now", "Today", "Yesterday"];
/** What an amount is in, read from the way it is written: "120 USDT", "$1,000", "zł 2,000" */
const coinOf = (amount: string) => ASSETS.find((a) => amount.endsWith(` ${a.ticker}`))?.ticker ?? Object.keys(CURRENCIES).find((c) => amount.startsWith(CURRENCIES[c].sign));
const coinsOf = (x: Entry) => [...new Set([x.move.amount, x.move.got].map((v) => v && coinOf(v)).filter((v) => !!v))] as string[];
/** What it came to in dollars, whatever it was in */
const usdOf = (x: Entry) => {
  const c = coinOf(x.move.amount) ?? "USD";
  return Number(x.move.amount.replace(/[^\d.]/g, "")) * (CURRENCIES[c]?.rate ?? ASSETS.find((a) => a.ticker === c)?.price ?? 1);
};
const placesOf = (x: Entry) => [x.wallet, x.move.toWallet].filter((v) => !!v) as string[];
const passes = (x: Entry, f: Filter) =>
  (!f.accounts.length || placesOf(x).some((v) => f.accounts.includes(v))) &&
  (!f.coins.length || coinsOf(x).some((v) => f.coins.includes(v))) &&
  usdOf(x) >= f.sum[0] && usdOf(x) <= f.sum[1] &&
  (f.period === "any" || RECENT.includes(x.when) || (f.period === "month" && x.when === "Last week"));

function MoveFilters({ list, wallet, f, onChange, onClose }: { /** What the filter works on, so it offers only what is there and counts what is left */ list: Entry[]; wallet?: string; f: Filter; onChange: (f: Filter) => void; onClose: () => void }) {
  const { s: st } = useStore();
  const all = movesOf(st, wallet);
  const accounts = st.wallets.filter((w) => all.some((x) => placesOf(x).includes(w.id)));
  // what the history already has comes first, then everything else the app knows
  const used = new Set(all.flatMap(coinsOf));
  const order = (xs: string[]) => [...xs].sort((a, b) => Number(used.has(b)) - Number(used.has(a)));
  const kinds = [
    { head: "Money", ids: order(Object.keys(CURRENCIES)) },
    { head: "Crypto", ids: order(ASSETS.filter((a) => a.kind === "Crypto").map((a) => a.ticker)) },
    { head: "Stocks and indices", ids: order(ASSETS.filter((a) => a.kind !== "Crypto").map((a) => a.ticker)) },
  ];
  const art = (id: string) => {
    const a = ASSETS.find((x) => x.ticker === id);
    return a ? <Mark mark={a.mark} color={a.color} size={28} /> : <CurMark id={id} size={28} />;
  };
  const flip = (xs: string[], x: string) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  const n = list.filter((x) => passes(x, f)).length;
  // a folded group still says that something in it is on
  const picked = (k: number) => (k ? <span className={s.foldCount}>{k} selected</span> : undefined);
  return (
    <Sheet title="Filter" onClose={onClose} trailing={<Pill size="s" kind="tonal" onClick={() => onChange(NO_FILTER)}>Reset</Pill>}>
      {!wallet && <Group header="Account" fold="moves-account" action={picked(f.accounts.length)}><div className={s.tagWrap}>{accounts.map((w) => <Chip key={w.id} art={<WalletArt w={w} />} selected={f.accounts.includes(w.id)} onClick={() => onChange({ ...f, accounts: flip(f.accounts, w.id) })}>{w.name}</Chip>)}</div></Group>}
      <Group header="Amount"><RangeSlider stops={STOPS} value={f.sum} onChange={(sum) => onChange({ ...f, sum })} label="Amount" sign="$" /></Group>
      {kinds.map((k) => <Group key={k.head} header={k.head} fold={`moves-${k.head}`} action={picked(k.ids.filter((c) => f.coins.includes(c)).length)}><div className={s.tagWrap}>{k.ids.map((c) => <Chip key={c} art={art(c)} selected={f.coins.includes(c)} onClick={() => onChange({ ...f, coins: flip(f.coins, c) })}>{c}</Chip>)}</div></Group>)}
      <Group header="Period"><Segmented large options={[...PERIODS]} value={f.period} onChange={(period) => onChange({ ...f, period })} label="Period" /></Group>
      <div className={cx(s.sheetActions, s.sheetStick)}><Pill block disabled={!n} onClick={onClose}>{n ? `Show ${n} Operation${n > 1 ? "s" : ""}` : "Nothing Matches"}</Pill></div>
    </Sheet>
  );
}

/** The whole history, by day. With `wallet`, only what touched that account */
export function MovesPage({ wallet, onBack }: { wallet?: string; onBack: () => void }) {
  const { s: st } = useStore();
  const [show, setShow] = useState<"all" | "in" | "out" | "swap">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [f, setF] = useState(NO_FILTER);
  const [filtering, setFiltering] = useState(false);
  const all = movesOf(st, wallet);
  const kind = all.filter((x) => show === "all" || kindOf(x, wallet) === show);
  const list = kind.filter((x) => passes(x, f));
  const active = f.accounts.length + f.coins.length + Number(f.period !== "any") + Number(f.sum[0] !== ALL[0] || f.sum[1] !== ALL[1]);
  const dayOf = (x: Entry) => (x.when === "Just now" ? "Today" : x.when);
  const days = [...new Set(list.map(dayOf))];
  const seen = all.find((x) => x.id === open);
  return (
    <PushPage title="History" onBack={onBack} trailing={<FilterIcon on={active} onClick={() => setFiltering(true)} />}>
      <div className={s.moveFilter}><Segmented large label="Show" options={[{ value: "all", label: "All" }, { value: "in", label: "Deposits" }, { value: "out", label: "Withdrawals" }, { value: "swap", label: "Converted" }]} value={show} onChange={setShow} /></div>
      {days.map((d) => <Group key={d} header={d}>{list.filter((x) => dayOf(x) === d).map((x) => <MoveRow key={x.id} x={x} wallet={wallet} dated onClick={() => setOpen(x.id)} />)}</Group>)}
      {!list.length && !!kind.length && <div className={s.empty}><p>Nothing here matches the filters.</p><Pill size="m" kind="tonal" onClick={() => setF(NO_FILTER)}>Reset Filters</Pill></div>}
      {filtering && <MoveFilters list={kind} wallet={wallet} f={f} onChange={setF} onClose={() => setFiltering(false)} />}
      {!kind.length && <div className={s.empty}><p>{show === "in" ? "No deposits yet." : show === "out" ? "No withdrawals yet." : show === "swap" ? "Nothing converted yet." : "Deposits, withdrawals and conversions show up here."}</p></div>}
      {seen && <MoveSheet x={seen} wallet={wallet} onClose={() => setOpen(null)} />}
    </PushPage>
  );
}

/** On an account's own page: the last three, and the way to all of them */
export function RecentMoves({ wallet }: { wallet: string }) {
  const { s: st } = useStore();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const list = movesOf(st, wallet);
  const seen = list.find((x) => x.id === open);
  return (
    <Group header="History" action={list.length > 3 ? <button type="button" className={s.textBtn} onClick={() => setAll(true)}>See All</button> : undefined}>
      {list.slice(0, 3).map((x) => <MoveRow key={x.id} x={x} wallet={wallet} onClick={() => setOpen(x.id)} />)}
      {!list.length && <div className={s.empty}><p>Nothing yet.</p></div>}
      {seen && <MoveSheet x={seen} wallet={wallet} onClose={() => setOpen(null)} />}
      {all && <MovesPage wallet={wallet} onBack={() => setAll(false)} />}
    </Group>
  );
}
