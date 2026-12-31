"use client";

import { X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { money, type Asset } from "./data";
import { log, num, plus } from "./PayForm";
import { bought, lotOf, roundQty, sent } from "./positions";
import { useStore, type Order, type State, type Wallet } from "./store";
import { cashText, walletCash } from "./wallet";
import { Change, Chip, Group, Pill, Row, Segmented, Sheet, SlideConfirm, StepField, Toggle, cx } from "./ui";
import s from "./stockscoop.module.css";

/** One step of the price: ten dollars for Bitcoin, ten cents for a stock */
const tickOf = (price: number) => 10 ** (Math.floor(Math.log10(price)) - 3);
const places = (tick: number) => Math.max(0, -Math.round(Math.log10(tick)));
/** What open orders to sell already hold, so the same share is not sold twice */
const heldBack = (p: State, w: string, id: string) => p.orders.filter((o) => o.wallet === w && o.asset === id && o.side === "sell").reduce((n, o) => n + o.qty, 0);
const fmtQty = (q: number) => (q >= 1000 ? `${(q / 1000).toFixed(1)}K` : q.toFixed(q >= 100 ? 0 : q >= 1 ? 2 : 4));

/** The order book: who sells above the price, who buys below it. The bar is the depth, everything from the middle up to that line. Tap a line to take its price */
function Book({ a, onPrice }: { a: Asset; onPrice: (price: string) => void }) {
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setBeat((b) => b + 1), 1400);
    return () => clearInterval(t);
  }, []);
  const tick = tickOf(a.price);
  const { asks, bids, most } = useMemo(() => {
    const noise = (n: number) => { const v = Math.sin(n * 91.7 + a.seed * 13.1) * 43758.5; return v - Math.floor(v); };
    const side = (dir: 1 | -1) => {
      let sum = 0;
      return Array.from({ length: 7 }, (_, i) => {
        // a few lines change on each beat, not all of them
        const qty = ((0.25 + noise(i * dir + 40) + i * 0.12 + 0.4 * noise(i + 9 * dir + Math.floor((beat + i * 3) / 4) * 7)) * 60000) / a.price;
        return { price: a.price + dir * tick * (i + 1), qty, sum: (sum += qty) };
      });
    };
    const up = side(1);
    const down = side(-1);
    return { asks: up.reverse(), bids: down, most: Math.max(up[0].sum, down[6].sum) };
  }, [a, beat, tick]);
  const dp = places(tick);
  const line = (l: { price: number; qty: number; sum: number }, side: "ask" | "bid") => {
    const text = l.price.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
    return (
      <button key={`${side}${text}`} type="button" className={s.bookLine} data-side={side} aria-label={`${side === "ask" ? "Seller" : "Buyer"} at ${text}. Use this price`} onClick={() => onPrice(l.price.toFixed(dp))}>
        <i style={{ transform: `scaleX(${l.sum / most})` }} aria-hidden />
        <b>{text}</b>
        <span>{fmtQty(l.qty)}</span>
      </button>
    );
  };
  return (
    <div className={s.book} role="group" aria-label="Order book">
      <span className={s.bookHead}><span>Price</span><span>{a.kind === "Crypto" ? a.ticker : "Shares"}</span></span>
      {asks.map((l) => line(l, "ask"))}
      <button type="button" className={cx(s.bookMid, a.change >= 0 ? s.up : s.down)} aria-label={`Last price ${money(a.price)}. Use this price`} onClick={() => onPrice(a.price.toFixed(2))}>{money(a.price)}</button>
      {bids.map((l) => line(l, "bid"))}
    </div>
  );
}

const TYPES = ["Limit", "Market", "Stop"] as const;
type OrderType = (typeof TYPES)[number];
const ABOUT: Record<OrderType, string> = {
  Limit: "Waits until the price is yours, or better.",
  Market: "Fills at once, at the best price in the book.",
  Stop: "Sleeps until the price gets there, then fills at the market.",
};

/** The orders still waiting, with a way to call each one off. Money or coins they held come back at once */
export function OpenOrders({ a }: { a: Asset }) {
  const { s: st, set } = useStore();
  const mine = st.orders.filter((o) => o.asset === a.id);
  if (!mine.length) return null;
  const unit = a.kind === "Crypto" ? a.ticker : "shares";
  const cancel = (o: Order) =>
    set((p) => ({ orders: p.orders.filter((x) => x.id !== o.id), cash: o.side === "buy" ? plus(p.cash, o.wallet, { out: -o.usd }) : p.cash, activity: log(p, `Cancelled ${o.type.toLowerCase()} ${o.side} · ${a.ticker}`, o.wallet) }));
  return (
    <Group header={`Open orders · ${mine.length}`}>
      {mine.map((o) => (
        <Row
          key={o.id}
          title={<span>{o.type} <span className={o.side === "buy" ? s.up : s.down}>{o.side === "buy" ? "Buy" : "Sell"}</span>{o.price ? ` at ${money(o.price)}` : ""}</span>}
          sub={[`${o.qty} ${unit}`, o.tp && `profit ${money(o.tp)}`, o.sl && `stop ${money(o.sl)}`].filter(Boolean).join(" · ")}
          trail={<button type="button" className={s.orderX} aria-label={`Cancel ${o.type} ${o.side}`} onClick={() => cancel(o)}><X size={16} strokeWidth={2.4} /></button>}
        />
      ))}
    </Group>
  );
}

/** Buying the way an exchange does it: the ticket on the left, the live order book on the right, exits set before the order goes in.
 *  A market order, or a limit the market already meets, fills at once; anything else waits in Open orders and holds its money */
export function Advanced({ a, from, onBack, onClose, onDone }: { a: Asset; from: Wallet[]; onBack: () => void; onClose: () => void; onDone: (text: string) => void }) {
  const { s: st, set } = useStore();
  const tick = tickOf(a.price);
  const dp = places(tick);
  const [id, setId] = useState(from[0].id);
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [type, setType] = useState<OrderType>("Limit");
  const [price, setPrice] = useState(a.price.toFixed(dp));
  const [raw, setRaw] = useState("");
  const [exits, setExits] = useState(false);
  const [tp, setTp] = useState((a.price * 1.05).toFixed(dp));
  const [sl, setSl] = useState((a.price * 0.97).toFixed(dp));
  const w = st.wallets.find((x) => x.id === id) ?? from[0];
  const buy = side === "buy";
  const crypto = a.kind === "Crypto";
  const unit = crypto ? a.ticker : "shares";
  const cash = walletCash(w, st.cash);
  const have = roundQty(Math.max(0, lotOf(w, a.id).qty - heldBack(st, w.id, a.id)));
  const at = type === "Market" ? a.price : num(price);
  // a limit the market already meets fills at the market price, not at a worse one
  const now = type === "Market" || (type === "Limit" && (buy ? at >= a.price : at <= a.price));
  const fill = now ? a.price : at;
  const amount = num(raw);
  const usd = buy ? amount : amount * fill;
  const qty = roundQty(buy ? (fill ? amount / fill : 0) : amount);
  const guard = buy && exits;
  const priceError = type === "Market" ? "" : !at ? "Enter a price" : type === "Stop" && (buy ? at <= a.price : at >= a.price) ? `A stop to ${side} sits ${buy ? "above" : "below"} ${money(a.price)}` : "";
  const amountError = buy ? (amount > cash ? `${cashText(cash)} available` : "") : amount > have ? `${have} ${unit} available` : "";
  const tpError = guard && num(tp) <= fill ? "Has to be above your price" : "";
  const slError = guard && (!num(sl) || num(sl) >= fill) ? "Has to be below your price" : "";
  const ok = amount > 0 && qty > 0 && !priceError && !amountError && !tpError && !slError;
  const turn = (v: "buy" | "sell") => {
    setSide(v);
    setRaw("");
    if (type === "Stop") setPrice((a.price * (v === "buy" ? 1.02 : 0.98)).toFixed(dp));
  };
  const change = (t: OrderType) => {
    setType(t);
    setPrice((t === "Stop" ? a.price * (buy ? 1.02 : 0.98) : a.price).toFixed(dp));
  };
  const most = buy ? cash : have;
  const part = (n: number) => String(buy ? Math.floor(most * n * 100) / 100 : roundQty(most * n));
  const submit = () => {
    const what = `${qty} ${unit === "shares" ? a.ticker : unit}`;
    const text = now ? `${buy ? "Bought" : "Sold"} ${what} at ${money(fill)}` : `${type} ${side} placed · ${what} at ${money(at)}`;
    const base = { asset: a.id, wallet: w.id, qty };
    set((p) => {
      const n = `o${Date.now()}`;
      const orders: Order[] = now
        ? guard ? [{ ...base, id: n, side: "sell", type: "Exit", usd: 0, tp: num(tp), sl: num(sl) }] : []
        : [{ ...base, id: n, side, type, price: at, usd: buy ? usd : 0, ...(guard && { tp: num(tp), sl: num(sl) }) }];
      return {
        orders: [...orders, ...p.orders],
        wallets: now ? p.wallets.map((x) => (x.id === w.id ? (buy ? bought(x, a.id, usd, fill) : sent(x, a.id, qty)) : x)) : p.wallets,
        cash: buy ? plus(p.cash, w.id, { out: usd }) : now ? plus(p.cash, w.id, { out: -usd }) : p.cash,
        activity: log(p, text, w.id),
      };
    });
    onDone(text);
  };
  return (
    <Sheet title={`${a.ticker} / USD`} steady onClose={onClose} onBack={onBack}>
      <div className={s.tradeTop}>
        <b>{money(a.price)}</b>
        <Change value={a.change} filled />
      </div>
      {from.length > 1 && (
        <div className={s.chipRow} role="radiogroup" aria-label="Account">
          {from.map((x) => <Chip key={x.id} role="radio" selected={x.id === w.id} onClick={() => (setId(x.id), setRaw(""))}>{x.name}</Chip>)}
        </div>
      )}
      <form className={s.trade} onSubmit={(e) => e.preventDefault()}>
        <div className={s.ticket}>
          <div className={s.sides} role="radiogroup" aria-label="Side">
            {(["buy", "sell"] as const).map((v) => <button key={v} type="button" role="radio" aria-checked={side === v} data-side={v} onClick={() => turn(v)}>{v === "buy" ? "Buy" : "Sell"}</button>)}
          </div>
          <Segmented options={TYPES} value={type} onChange={change} label="Order type" small />
          {type === "Market" ? <p className={s.marketPrice}>Best market price</p> : <StepField label={type === "Stop" ? "Stop price, $" : "Price, $"} value={price} onChange={setPrice} step={tick} decimals={2} error={priceError} />}
          <StepField label={buy ? "Total, $" : `Amount, ${unit}`} value={raw} onChange={setRaw} step={buy ? 50 : crypto ? 0.1 : 1} decimals={buy ? 2 : 6} max={most} placeholder="0" error={amountError} />
          <div className={s.parts} role="group" aria-label="Part of what is available">
            {[25, 50, 75, 100].map((n) => <button key={n} type="button" aria-pressed={!!amount && raw === part(n / 100)} disabled={!most} onClick={() => setRaw(part(n / 100))}>{n === 100 ? "Max" : `${n}%`}</button>)}
          </div>
          {buy && (
            <>
              <div className={s.exitRow}><span>Take profit / stop loss</span><Toggle on={exits} onChange={setExits} label="Take profit and stop loss" /></div>
              {exits && (
                <>
                  <StepField label="Take profit, $" value={tp} onChange={setTp} step={tick * 10} decimals={2} error={tpError} />
                  <StepField label="Stop loss, $" value={sl} onChange={setSl} step={tick * 10} decimals={2} error={slError} />
                </>
              )}
            </>
          )}
        </div>
        <Book a={a} onPrice={(v) => (type === "Market" && setType("Limit"), setPrice(v))} />
      </form>
      <dl className={s.tradeSum}>
        <div><dt>Available</dt><dd>{buy ? cashText(cash) : `${have} ${unit}`}</dd></div>
        <div><dt>{buy ? "You get" : "You receive"}</dt><dd>{buy ? `≈ ${qty} ${unit}` : `≈ ${money(usd)}`}</dd></div>
        {guard && !tpError && !slError && !!qty && <div><dt>Profit / loss at exit</dt><dd><span className={s.up}>+{money((num(tp) - fill) * qty)}</span> / <span className={s.down}>−{money((fill - num(sl)) * qty)}</span></dd></div>}
      </dl>
      <div className={s.tradeDo}>
        <div className={s.slot} data-side={side}>
          {ok ? <SlideConfirm label={now ? `Slide to ${side} ${a.ticker}` : `Slide to place ${type.toLowerCase()} ${side}`} doneLabel={now ? "Done" : "Placed"} onConfirm={submit} /> : <Pill block disabled className={buy ? s.pillBuy : s.pillSell}>{!amount ? "Enter an Amount" : now ? `${buy ? "Buy" : "Sell"} ${a.ticker} Now` : `Place ${type} ${buy ? "Buy" : "Sell"}`}</Pill>}
        </div>
        <p className={s.payHint}>{type === "Limit" && now ? "The market already meets this price, so it fills at once." : ABOUT[type]}</p>
      </div>
      <OpenOrders a={a} />
    </Sheet>
  );
}

