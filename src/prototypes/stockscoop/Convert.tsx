"use client";

import { ArrowRight, ArrowUpDown, ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ASSETS, assetById, money } from "./data";
import { DonePage } from "./Deposit";
import { CardArt, CURRENCIES, cardName } from "./methods";
import { fmt, takes } from "./nets";
import { RouteRow, coinsIn, exchangeOf, log, num, plus } from "./PayForm";
import { CONVERT_FEE, lotOf, received, roundQty, sent } from "./positions";
import { useStore, type Sent, type State, type Move } from "./store";
import { WalletArt, cashText, walletCash } from "./wallet";
import { AmountPad, Facts, Group, Mark, Pill, Row, Sheet, SlideConfirm, TaskPage } from "./ui";
import { PasskeySheet } from "./Withdraw";
import s from "./stockscoop.module.css";

/** One end of a conversion: a coin, or dollars, in one place */
type Place = { kind: "wallet" | "card"; place: string };
type End = Place & { coin: string };
type Side = "from" | "to";
const COINS = ASSETS.filter((a) => a.kind === "Crypto").map((a) => a.id);
const CARD_FEE = 0.015;
const CARD_MAX = 1000;

const unitOf = (coin: string) => (coin === "usd" ? { ticker: "USD", name: "US Dollar", price: 1, mark: CURRENCIES.USD.sign, color: CURRENCIES.USD.color } : assetById(coin));
const cents = (n: number) => Math.floor(n * 100) / 100;
const qtyText = (n: number, coin: string) => (coin === "usd" ? money(n) : `${fmt(n)} ${unitOf(coin).ticker}`);
const CoinMark = ({ coin, size }: { coin: string; size: number }) => <Mark mark={unitOf(coin).mark} color={unitOf(coin).color} size={size} />;
const isExchange = (st: State, id: string) => /crypto/i.test(st.wallets.find((w) => w.id === id)?.kind ?? "");

const placeOf = (st: State, e: End) => {
  const w = e.kind === "wallet" ? st.wallets.find((x) => x.id === e.place) : undefined;
  const c = e.kind === "card" ? st.cards.find((x) => x.id === e.place) : undefined;
  return { w, c, name: w?.name ?? (c ? cardName(c) : "Removed"), net: w && w.type !== "card" ? takes(w).find((x) => x.coin === e.coin)?.net : undefined };
};
const haveOf = (st: State, e: End) => {
  const { w } = placeOf(st, e);
  return !w ? CARD_MAX : e.coin === "usd" ? walletCash(w, st.cash) : lotOf(w, e.coin).qty;
};
/** Whether an end can take the other side: accounts and cards send and receive, a watched wallet only receives */
const canSend = (st: State, e: End) => e.kind === "card" || placeOf(st, e).w?.type === "card";

/** What a place can give, and what it can take. The most useful one is first, so it is the one chosen to begin with */
const gives = (st: State, p: Place): string[] => {
  if (p.kind === "card") return ["usd"];
  const w = st.wallets.find((x) => x.id === p.place);
  if (w?.type !== "card") return [];
  const held = coinsIn([w]).map((x) => x.id).sort((x, y) => lotOf(w, y).qty * unitOf(y).price - lotOf(w, x).qty * unitOf(x).price);
  return [...held, ...(walletCash(w, st.cash) > 0 ? ["usd"] : [])];
};
const accepts = (st: State, p: Place): string[] => {
  if (p.kind === "card") return ["usd"];
  const w = st.wallets.find((x) => x.id === p.place);
  if (!w) return [];
  if (w.type !== "card") return takes(w).map((x) => x.coin);
  return isExchange(st, w.id) ? ["usdt", ...COINS.filter((x) => x !== "usdt"), "usd"] : ["usd"];
};
/** A conversion needs two different coins: the same one somewhere else is a transfer */
const pairOf = (st: State, from: Place, to: Place, keep: { from?: string; to?: string } = {}) => {
  const a = gives(st, from);
  const b = accepts(st, to);
  const put = <T,>(xs: T[], x?: T) => (x && xs.includes(x) ? [x, ...xs.filter((y) => y !== x)] : xs);
  // only the target is fixed: the source is what gives way
  if (keep.to && !keep.from && b.includes(keep.to)) {
    const x = a.find((y) => y !== keep.to);
    if (x) return { from: x, to: keep.to };
  }
  for (const x of put(a, keep.from)) for (const y of put(b, keep.to)) if (x !== y) return { from: x, to: y };
  return null;
};
const WATCHED = "Wallets you only watch aren’t here: StockScoop can’t convert from them.";
/** Where the result lands unless the user says otherwise: the same place, or an exchange account when it holds nothing but dollars */
const homeOf = (st: State, from: Place): Place | undefined =>
  [from, ...st.wallets.filter((w) => w.type === "card").map((w) => ({ kind: "wallet" as const, place: w.id }))].find((y) => pairOf(st, from, y));
const PlaceArt = ({ e }: { e: Place }) => {
  const { w, c } = placeOf(useStore().s, { ...e, coin: "" });
  return c ? <CardArt c={c} /> : w ? <WalletArt w={w} /> : null;
};

/** Accounts, cards and wallets, to choose one from. The coin comes later: most of the time the one it holds the most of is right */
function Places({ side, value, from, onPick }: { side: Side; value: Place | null; /** Chosen already, when this is the list of where to */ from?: Place; onPick: (e: Place) => void }) {
  const { s: st } = useStore();
  const out = side === "from";
  const accounts = st.wallets.filter((w) => w.type === "card");
  const outside = out ? [] : st.wallets.filter((w) => w.type === "hot" || w.type === "cold"); // only watched: they receive, and can't send
  const row = (e: Place, lead: ReactNode, title: string, sub: string, why: string, trail?: ReactNode) => {
    const can = out ? !!homeOf(st, e) : !!from && !!pairOf(st, from, e);
    const r = <Row key={e.place} lead={lead} title={title} sub={can ? sub : why} trail={can ? trail : undefined} checked={!!value && value.kind === e.kind && value.place === e.place} onClick={can ? () => onPick(e) : undefined} />;
    return can ? r : <div key={e.place} className={s.rowOff}>{r}</div>;
  };
  return (
    <>
      <Group header="Accounts" footer={out && !st.cards.length ? WATCHED : undefined}>
        {accounts.map((w) => {
          const coins = coinsIn([w]);
          const cash = walletCash(w, st.cash);
          const names = [...coins.map((x) => unitOf(x.id).ticker), ...(cash > 0 ? ["USD"] : [])].join(", ");
          return row({ kind: "wallet", place: w.id }, <WalletArt w={w} />, w.name, out ? names : isExchange(st, w.id) ? "Any coin, or dollars" : "Dollars", out ? "Nothing to convert" : "Holds only dollars, the same you convert from", <span className={s.allocTrail}><b>{money(coins.reduce((n, x) => n + lotOf(w, x.id).qty * unitOf(x.id).price, cash))}</b></span>);
        })}
      </Group>
      {!!st.cards.length && <Group header="Cards" footer={out ? WATCHED : undefined}>{st.cards.map((c) => row({ kind: "card", place: c.id }, <CardArt c={c} />, cardName(c), `${c.bank} · dollars, 1.5% fee`, out ? "Needs an exchange account to buy coins" : "Takes only dollars, the same you convert from"))}</Group>}
      {!!outside.length && (
        <Group header="Crypto wallets">
          {outside.map((w) => row({ kind: "wallet", place: w.id }, <WalletArt w={w} />, w.name, `Gets ${takes(w).map((x) => unitOf(x.coin).ticker).join(", ")} · ${w.net ?? ""}`, takes(w).length ? `Takes only ${unitOf(takes(w)[0].coin).ticker}, the coin you convert from` : "Its network isn’t supported"))}
        </Group>
      )}
    </>
  );
}

/** The coins one side can be, with what is there or what one costs */
function Coins({ side, end, ids, onPick }: { side: Side; end: End; ids: string[]; onPick: (coin: string) => void }) {
  const { s: st } = useStore();
  return (
    <Group>
      {ids.map((id) => {
        const u = unitOf(id);
        const have = haveOf(st, { ...end, coin: id });
        return <Row key={id} lead={<CoinMark coin={id} size={34} />} title={u.ticker} sub={u.name} trail={side === "from" && end.kind === "wallet" ? <span className={s.allocTrail}><b>{id === "usd" ? cashText(have) : fmt(have)}</b>{id === "usd" ? "cash" : money(have * u.price)}</span> : <span className={s.allocTrail}>{money(u.price)}</span>} checked={id === end.coin} onClick={() => onPick(id)} />;
      })}
    </Group>
  );
}

/** Converting: first only which account or card; both coins and the amount are on one page after that, then a last look and a slide. The result stays in the same account unless another is chosen on that page.
 *  Inside an account it is done at once. When a card pays or the money leaves the exchange, a passkey follows the slide */
export function ConvertFlow({ onClose }: { onClose: () => void }) {
  const { s: st, set } = useStore();
  const [step, setStep] = useState(0); // which account, amount, last look, done
  const [from, setFrom] = useState<End | null>(null);
  const [to, setTo] = useState<End | null>(null);
  const [chosen, setChosen] = useState(false); // the user picked where it goes
  const [raw, setRaw] = useState("");
  const [open, setOpen] = useState<{ side: Side; what: "place" | "coin" } | null>(null);
  const [checking, setChecking] = useState(false);
  const [receipt, setReceipt] = useState({ got: "", name: "", eta: "", id: "" });

  /** Both ends at once, with coins that differ. What was typed stays only while the coin does */
  const put = (x: Place, y: Place, keep: { from?: string; to?: string }) => {
    const p = pairOf(st, x, y, keep);
    if (!p) return false;
    if (p.from !== from?.coin || x.place !== from.place) setRaw("");
    setFrom({ ...x, coin: p.from });
    setTo({ ...y, coin: p.to });
    return true;
  };
  const pickFrom = (x: Place) => {
    // a target the user chose stays; one the app filled in moves along
    const same = x.place === from?.place;
    if (to && (same || chosen) && put(x, to, { from: same ? from.coin : undefined, to: to.coin })) return;
    setChosen(false);
    const home = homeOf(st, x);
    if (home) put(x, home, { to: to?.coin });
  };
  const pickTo = (y: Place) => from && (setChosen(true), put(from, y, { from: from.coin, to: to?.coin }));

  const a = from && unitOf(from.coin);
  const b = to && unitOf(to.coin);
  const src = from && placeOf(st, from);
  const dst = to && placeOf(st, to);
  const have = from ? haveOf(st, from) : 0;
  const n = num(raw);
  const gross = a ? n * a.price : 0;
  const rateFee = gross * CONVERT_FEE;
  const cardFee = gross * CARD_FEE * (Number(from?.kind === "card") + Number(to?.kind === "card"));
  const net = dst?.net;
  const whole = b ? (gross - rateFee - cardFee) / b.price : 0;
  const got = to?.coin === "usd" ? cents(whole) : Math.max(0, roundQty(whole - (net?.fee ?? 0)));
  const error = !a || !b || !n ? undefined
    : n > have ? (from.kind === "card" ? `Up to ${cashText(CARD_MAX)} at a time by card` : `You have ${qtyText(have, from.coin)} in ${src!.name}`)
    : net && whole < net.min ? `At least ${net.min} ${b.ticker} on this network`
    : got <= 0 ? "Too little to convert" : undefined;
  const ok = !!n && !!got && !error;
  const outside = !!dst?.w && dst.w.type !== "card";
  const guarded = from?.kind === "card" || to?.kind === "card" || outside;
  const eta = net?.eta ?? "At once";

  const option = (e: End | null, side: Side) => {
    if (!e) return undefined;
    const u = unitOf(e.coin);
    return { id: side, art: <CoinMark coin={e.coin} size={34} />, title: u.ticker, sub: side === "from" && e.kind === "wallet" ? `${e.coin === "usd" ? cashText(haveOf(st, e)) : fmt(haveOf(st, e))} available` : u.name };
  };
  const swap = from && to && canSend(st, to) && canSend(st, from) && haveOf(st, to) > 0 && accepts(st, from).includes(from.coin) ? () => (setFrom(to), setTo(from), setRaw("")) : undefined;
  const part = (k: number) => String(from?.coin === "usd" ? cents(have * k) : roundQty(have * k));

  const finish = () => {
    if (!from || !to || !ok || !src || !dst || !a || !b) return;
    const id = `s${Date.now()}`;
    const land = (p: State): State["wallets"] => p.wallets.map((w) => (w.id === to.place ? received(w, to.coin, got, gross / got) : w));
    const text = `Converted ${qtyText(n, from.coin)} to ${qtyText(got, to.coin)} · ${src.name}${to.place === from.place ? "" : ` → ${dst.name}`}`;
    // coins bought with a card came in; what goes to a card or a wallet outside went out
    const way = from.kind === "card" ? "in" : net || to.kind === "card" ? "out" : to.place !== from.place ? "own" : "swap";
    const move: Move = { way, amount: way === "in" ? qtyText(got, to.coin) : qtyText(n, from.coin), got: way === "in" ? undefined : qtyText(got, to.coin), fee: net ? qtyText(net.fee, to.coin) : undefined, from: src.name, to: dst.name, by: "Convert", send: net ? id : undefined, toWallet: way !== "in" && to.kind === "wallet" && to.place !== from.place ? to.place : undefined };
    set((p) => {
      let { wallets, cash } = p;
      if (from.kind === "wallet") {
        if (from.coin === "usd") cash = plus(cash, from.place, { out: n });
        else wallets = wallets.map((w) => (w.id === from.place ? sent(w, from.coin, n) : w));
      }
      if (to.kind === "wallet" && !outside) {
        if (to.coin === "usd") cash = plus(cash, to.place, { out: -got });
        else wallets = land({ ...p, wallets });
      }
      // coins that leave the exchange are a withdrawal too, so they are in its history
      const x: Sent | null = net ? { id, asset: to.coin, qty: roundQty(got + net.fee), fee: net.fee, net: net.id, to: dst.w!.address!, name: dst.name, from: from.kind === "wallet" ? from.place : (exchangeOf(p.wallets)?.id ?? ""), when: "Just now", done: false } : null;
      return { wallets, cash, sends: x ? [x, ...p.sends] : p.sends, activity: log(p, text, from.kind === "wallet" ? from.place : to.place, move) };
    });
    if (net) setTimeout(() => set((p) => ({ wallets: land(p), sends: p.sends.map((x) => (x.id === id ? { ...x, done: true } : x)) })), 8000);
    setReceipt({ got: qtyText(got, to.coin), name: dst.name, eta, id: net ? id : "" });
    setChecking(false);
    setStep(3);
  };

  const show = (side: Side, what: "place" | "coin", back?: boolean) => () => (back && setStep(1), setOpen({ side, what }));
  const route = (back?: boolean) => (
    <div>
      <div className={s.places}>
        {from && src && <button type="button" aria-label={`From ${src.name}. Change`} onClick={show("from", "place", back)}><PlaceArt e={from} /><b>{src.name}</b><ChevronDown size={16} strokeWidth={2.6} aria-hidden /></button>}
        {to && dst && to.place !== from?.place && <><ArrowRight size={18} strokeWidth={2.4} aria-hidden /><button type="button" aria-label={`To ${dst.name}. Change`} onClick={show("to", "place", back)}><PlaceArt e={to} /><b>{dst.name}</b><ChevronDown size={16} strokeWidth={2.6} aria-hidden /></button></>}
      </div>
      <div className={s.route} data-swap={(!back && !!swap) || undefined}>
        <RouteRow label="From" option={option(from, "from")} onClick={show("from", "coin", back)} />
        <RouteRow label="To" option={option(to, "to")} onClick={show("to", to ? "coin" : "place", back)} />
        {!back && swap && <button type="button" className={s.routeSwap} aria-label="Swap from and to" onClick={swap}><ArrowUpDown size={18} /></button>}
      </div>
    </div>
  );
  const mine = from ? gives(st, from).filter((x) => !to || accepts(st, to).some((y) => y !== x)) : [];
  const theirs = from && to ? accepts(st, to).filter((y) => gives(st, from).some((x) => x !== y)) : [];
  const waiting = !!receipt.id && !st.sends.find((x) => x.id === receipt.id)?.done;
  return (
    <>
      {!step && <Sheet title="Convert From" onClose={onClose}><Places side="from" value={from} onPick={(e) => (pickFrom(e), setStep(1))} /></Sheet>}
      {step >= 1 && from && a && (
        <TaskPage title="Convert" onBack={() => setStep(0)} foot={<Pill block disabled={!ok} onClick={() => setStep(2)}>{!to ? "Choose Where To" : n ? "Review" : "Enter an Amount"}</Pill>}>
          <div className={s.pay}>
            {route()}
            <AmountPad
              value={raw}
              onChange={setRaw}
              unit={from.coin === "usd" ? "$" : undefined}
              suffix={from.coin === "usd" ? undefined : a.ticker}
              decimals={from.coin === "usd" ? 2 : 6}
              error={error}
              note={!to || !b ? "Choose where it goes" : n ? `≈ ${qtyText(got, to.coin)}${from.coin === "usd" || to.coin === "usd" ? "" : ` · ${money(gross)}`}` : `1 ${a.ticker} = ${qtyText(to.coin === "usd" ? cents(a.price * (1 - CONVERT_FEE)) : roundQty((a.price * (1 - CONVERT_FEE)) / b.price), to.coin)}`}
              chips={have ? [{ label: "25%", value: part(0.25) }, { label: "50%", value: part(0.5) }, { label: "Max", value: part(1) }] : undefined}
            />
          </div>
          {open?.what === "place" && (
            <Sheet title={open.side === "from" ? "Convert From" : "Convert To"} onClose={() => setOpen(null)}>
              {open.side === "from" ? <Places side="from" value={from} onPick={(e) => (pickFrom(e), setOpen(null))} /> : <Places side="to" value={to} from={from} onPick={(e) => (pickTo(e), setOpen(null))} />}
            </Sheet>
          )}
          {open?.what === "coin" && (
            <Sheet title={open.side === "from" ? "What You Convert" : "What You Get"} onClose={() => setOpen(null)}>
              {open.side === "from" ? <Coins side="from" end={from} ids={mine} onPick={(x) => (to ? put(from, to, { from: x, to: to.coin }) : setFrom({ ...from, coin: x }), setOpen(null))} /> : to && dst && <><Group header="Arrives in"><Row lead={<PlaceArt e={to} />} title={dst.name} chevron onClick={() => setOpen({ side: "to", what: "place" })} /></Group><Coins side="to" end={to} ids={theirs} onPick={(x) => (put({ ...from }, to, x === from.coin ? { to: x } : { from: from.coin, to: x }), setOpen(null))} /></>}
            </Sheet>
          )}
        </TaskPage>
      )}
      {step >= 2 && from && to && a && b && src && dst && (
        <TaskPage
          title="Confirm Conversion"
          onBack={() => setStep(1)}
          foot={
            <>
              <p className={s.sendWarn}>{outside ? "Make sure the wallet is right. " : ""}A conversion can’t be undone.</p>
              <SlideConfirm label="Slide to convert" waitLabel="Converting" doneLabel="Converted" waiting={guarded ? checking : undefined} onConfirm={guarded ? () => setChecking(true) : finish} />
            </>
          }
        >
          <div className={s.sendHero}>
            <h3>Get {qtyText(got, to.coin)}</h3>
            <span>For {qtyText(n, from.coin)}</span>
          </div>
          <div className={s.routeWrap}>{route(true)}</div>
          <Facts
            rows={[
              ["Amount", <button key="a" type="button" className={s.factPick} onClick={() => setStep(1)}>{qtyText(n, from.coin)}</button>],
              ["Conversion fee, 0.5%", money(rateFee)],
              !!cardFee && ["Card fee", money(cardFee)],
              !!net && ["Network", net.name],
              !!net && ["Network fee", `${fmt(net.fee)} ${b.ticker}`],
              ["Arrives", eta],
            ]}
          />
        </TaskPage>
      )}
      {checking && from && <PasskeySheet verb="convert" what={qtyText(n, from.coin)} onPass={finish} onClose={() => setChecking(false)} />}
      {step === 3 && (
        <DonePage wait={waiting} title={waiting ? "Coins are on their way" : "Converted"} amount={receipt.got} onClose={onClose}>
          {waiting ? <>Usual time: {receipt.eta.toLowerCase()}. They go to <b>{receipt.name}</b>.</> : receipt.id ? <>They reached <b>{receipt.name}</b>.</> : <>It’s in <b>{receipt.name}</b> now.</>}
        </DonePage>
      )}
    </>
  );
}
