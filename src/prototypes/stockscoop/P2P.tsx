"use client";

import { ArrowUp, ChevronDown, ChevronRight, ClipboardClock, FileText, Hash, Image as ImageIcon, Landmark, Lock, Paperclip, Plus, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ASSETS, assetById, money } from "./data";
import { AddBank, CURRENCIES, Picker, bankOption, cardOption, cash, signOf, type Option } from "./methods";
import { fmt } from "./nets";
import { RouteRow, exchangeOf, log, num } from "./PayForm";
import { bought, lotOf, received, roundQty, sent } from "./positions";
import { PdfSheet } from "./Receipt";
import { useStore, type P2PMsg, type P2POrder, type State, type Move } from "./store";
import { AmountPad, Avatar, Chip, Confirm, CopyRow, Facts, GlassIcon, Group, Mark, Note, Outcome, Pill, Row, Segmented, Sheet, SlideConfirm, TaskPage, cx, useToast } from "./ui";
import s from "./stockscoop.module.css";

const COINS = ASSETS.filter((a) => a.kind === "Crypto");
type Offer = { who: string; orders: number; rate: number; /** Against the market price */ k: number; /** Dollars */ min: number; max: number; pay: string[]; mins: number };
/** The best price first */
const OFFERS: Offer[] = [
  { who: "nova_exchange", orders: 8210, rate: 99.6, k: 0.003, min: 50, max: 2000, pay: ["BLIK", "Bank transfer"], mins: 2 },
  { who: "marek_fx", orders: 1284, rate: 99.2, k: 0.004, min: 50, max: 800, pay: ["BLIK", "Revolut"], mins: 2 },
  { who: "kasia.k", orders: 936, rate: 99.4, k: 0.005, min: 20, max: 600, pay: ["BLIK"], mins: 3 },
  { who: "CoinHouse", orders: 5310, rate: 98.7, k: 0.007, min: 100, max: 3000, pay: ["Bank transfer"], mins: 6 },
  { who: "dmytro_v", orders: 2047, rate: 98.9, k: 0.007, min: 30, max: 1200, pay: ["Revolut", "Bank transfer"], mins: 4 },
  { who: "baltic.otc", orders: 3672, rate: 99.1, k: 0.008, min: 500, max: 10000, pay: ["Bank transfer"], mins: 8 },
  { who: "tomek88", orders: 318, rate: 97.8, k: 0.009, min: 10, max: 300, pay: ["BLIK", "Revolut"], mins: 2 },
  { who: "olena.trade", orders: 412, rate: 99.8, k: 0.011, min: 20, max: 500, pay: ["Revolut", "Bank transfer"], mins: 3 },
  { who: "hexpay", orders: 1590, rate: 98.4, k: 0.012, min: 50, max: 1500, pay: ["Revolut"], mins: 3 },
  { who: "anna_m", orders: 154, rate: 100, k: 0.013, min: 10, max: 250, pay: ["BLIK", "Bank transfer"], mins: 5 },
  { who: "SatoshiBar", orders: 6893, rate: 99.0, k: 0.014, min: 200, max: 5000, pay: ["Bank transfer", "Revolut"], mins: 7 },
  { who: "piotr.w", orders: 721, rate: 98.1, k: 0.016, min: 20, max: 900, pay: ["BLIK"], mins: 4 },
  { who: "quickswap_pl", orders: 2465, rate: 97.9, k: 0.018, min: 10, max: 700, pay: ["BLIK", "Revolut", "Bank transfer"], mins: 1 },
  { who: "vika_crypto", orders: 87, rate: 98.9, k: 0.021, min: 10, max: 200, pay: ["Revolut"], mins: 6 },
];
const PAYS = ["BLIK", "Revolut", "Bank transfer"];
const detailsOf = (pay: string, who: string): [string, string] => (pay === "BLIK" ? ["Phone for BLIK", "+48 600 100 200"] : pay === "Revolut" ? ["Revolut tag", `@${who.replace(/\W/g, "")}`] : ["Account number", "27 1140 2004 0000 3002 0135 5387"]);

/* ---------- orders: they live in the store, so leaving the screen does not lose one ---------- */

const HOLD = 15 * 60 * 1000;
type Set = (f: (p: State) => Partial<State>) => void;
export const isOpen = (o: P2POrder) => o.stage !== "done" && o.stage !== "cancelled";
const say = (p: State, id: string, ...m: P2PMsg[]) => p.p2p.map((x) => (x.id === id ? { ...x, chat: [...(x.chat ?? []), ...m] } : x));
/** The next stage of an order, and what the chat says about it */
const move = (p: State, id: string, stage: P2POrder["stage"], ...m: P2PMsg[]) => say(p, id, ...m).map((x) => (x.id === id ? { ...x, stage } : x));
const coinsOf = (o: P2POrder) => `${fmt(o.qty)} ${assetById(o.asset).ticker}`;
const priceText = (o: P2POrder) => `${cash(Math.round((o.cash / o.qty) * 100) / 100, o.cur)} per ${assetById(o.asset).ticker}`;

/** The other person takes a moment to do their part, whether or not anyone is looking */
/** A finished trade, as History shows it */
const moveOf = (p: State, o: P2POrder): Move => {
  const mine = p.wallets.find((x) => x.id === o.wallet)?.name ?? "Your account";
  return { way: o.side === "buy" ? "in" : "out", amount: coinsOf(o), from: o.side === "buy" ? o.who : mine, to: o.side === "buy" ? mine : o.who, by: `P2P, for ${cash(o.cash, o.cur)}` };
};
const answer = (set: Set, id: string, ms = 6000) =>
  setTimeout(() => set((p) => {
    const o = p.p2p.find((x) => x.id === id);
    if (o?.stage !== "theirs") return {};
    if (o.side === "sell") return { p2p: move(p, id, "release", { by: "them", text: "", pdf: true }, { by: "them", text: `Paid ${cash(o.cash, o.cur)} by ${o.by}. Please check and release.` }) };
    const usd = o.cash * CURRENCIES[o.cur].rate;
    return { p2p: move(p, id, "done", { by: "app", text: `${o.who} released ${coinsOf(o)}` }, { by: "them", text: "The money is here. Thanks for the trade!" }), wallets: p.wallets.map((x) => (x.id === o.wallet ? bought(x, o.asset, usd, usd / o.qty) : x)), activity: log(p, `Bought ${fmt(o.qty)} ${assetById(o.asset).ticker} from ${o.who}`, o.wallet, moveOf(p, o)) };
  }), ms);
/** Coins on sale left the wallet for escrow, so a cancelled sale brings them back */
const cancel = (p: State, id: string): Partial<State> => {
  const o = p.p2p.find((x) => x.id === id);
  if (!o || !isOpen(o)) return {};
  return { p2p: move(p, id, "cancelled", { by: "app", text: o.side === "sell" ? "Order cancelled. Your coins are back from escrow" : "Order cancelled" }), wallets: o.side === "sell" ? p.wallets.map((x) => (x.id === o.wallet ? received(x, o.asset, o.qty, lotOf(x, o.asset).avg) : x)) : p.wallets };
};

/** Time left on each order. An unpaid one closes by itself when its time is up */
function useClocks() {
  const { s: st, set } = useStore();
  const [now, setNow] = useState(() => Date.now());
  const ticking = st.p2p.some(isOpen);
  const store = useRef({ p2p: st.p2p, set });
  useEffect(() => {
    store.current = { p2p: st.p2p, set };
  });
  useEffect(() => {
    if (!ticking) return;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      const { p2p, set: write } = store.current;
      const late = p2p.find((x) => (x.stage === "pay" || (x.stage === "theirs" && x.side === "sell")) && x.until && x.until <= at);
      if (late) write((p) => cancel(p, late.id));
      if (p2p.some((x) => !x.until)) write((p) => ({ p2p: p.p2p.map((x) => (x.until ? x : { ...x, until: at + HOLD })) }));
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [ticking]);
  return (o: P2POrder) => {
    const left = Math.max(0, Math.round(((o.until || now + HOLD) - now) / 1000));
    return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  };
}

/** A finished order is closed by the seller: releasing the coins is the last thing that happens in it */
const closedBy = (o: P2POrder) => (o.stage !== "done" ? undefined : o.side === "buy" ? o.who : "You");
const stateOf = (o: P2POrder, clock: string) =>
  o.stage === "pay" ? `Pay within ${clock}` : o.stage === "release" ? "Paid: check and release" : o.stage === "done" ? `Completed · ${o.when}` : o.stage === "cancelled" ? `Cancelled · ${o.when}` : o.side === "buy" ? "Seller checks the payment" : `Buyer pays, ${clock} left`;

function OrderRow({ o, clock, onClick }: { o: P2POrder; clock: string; onClick: () => void }) {
  const a = assetById(o.asset);
  return <div className={s.openOrder}><Row lead={<Mark mark={a.mark} color={a.color} size={36} />} title={`${o.side === "buy" ? "Buy" : "Sell"} ${fmt(o.qty)} ${a.ticker}`} sub={stateOf(o, clock)} trail={<span className={s.allocTrail}><b>{cash(o.cash, o.cur)}</b>{o.who}</span>} onClick={onClick} /></div>;
}

/** An order is a talk with the other side. What has to be done now is a card over the field; paying, releasing and everything known about the order open from it */
function ChatPage({ o, clock, onBack }: { o: P2POrder; clock: string; onBack: () => void }) {
  const { set } = useStore();
  const [view, setView] = useState<"chat" | "details" | "act">("chat");
  const [text, setText] = useState("");
  const [file, setFile] = useState(false);
  const [adding, setAdding] = useState(false);
  const [photo, setPhoto] = useState<P2PMsg["file"]>();
  const picker = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const a = assetById(o.asset);
  const amount = cash(o.cash, o.cur);
  const coins = coinsOf(o);
  const buying = o.side === "buy";
  const closer = closedBy(o);
  const lines: P2PMsg[] = [
    { by: "them", text: buying ? "Hi! Pay from an account in your own name, please. I release the coins as soon as the money is here." : `Hi! I’ll pay by ${o.by} and send you the receipt here.` },
    ...(o.chat ?? []),
  ];
  const count = lines.length + (isOpen(o) ? 0 : 1);
  useEffect(() => {
    const page = box.current?.parentElement;
    page?.scrollTo({ top: page.scrollHeight, behavior: "smooth" });
  }, [count]);
  const write = () => {
    const v = text.trim();
    if (!v) return;
    setText("");
    set((p) => ({ p2p: say(p, o.id, { by: "me", text: v }) }));
    setTimeout(() => set((p) => {
      const now = p.p2p.find((x) => x.id === o.id);
      return { p2p: say(p, o.id, { by: "them", text: !now || !isOpen(now) ? "Thanks, see you next time!" : now.stage === "theirs" && buying ? "Got it, checking my bank now." : "I’m here, no rush." }) };
    }), 2200);
  };
  const receipt = () => {
    set((p) => ({ p2p: say(p, o.id, { by: "me", text: "", pdf: true }) }));
    answer(set, o.id);
  };
  /** The system's own picker, for pictures only or for any file */
  const browse = (accept: string) => {
    if (!picker.current) return;
    picker.current.accept = accept;
    picker.current.click();
  };
  const attach = (f?: File) => {
    if (!f) return;
    setAdding(false);
    const kb = Math.max(1, Math.round(f.size / 1024));
    const file = { name: f.name, size: kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1)} MB`, src: f.type.startsWith("image/") ? URL.createObjectURL(f) : undefined };
    set((p) => ({ p2p: say(p, o.id, { by: "me", text: "", file }) }));
    setTimeout(() => set((p) => ({ p2p: say(p, o.id, { by: "them", text: "Got it, thanks." }) })), 2200);
  };
  const told = !!o.chat?.some((m) => m.by === "me" && m.pdf);
  const canTell = o.stage === "theirs" && buying && !told;
  const [title, sub]: [string, ReactNode] =
    o.stage === "pay" ? [`Pay ${amount}`, <>Within <b className={s.count}>{clock}</b>, and you get {coins}</>]
    : o.stage === "release" ? [`Release ${coins}`, `Check your bank for ${amount} first`]
    : o.stage === "done" ? [buying ? `You got ${coins}` : `You sold ${coins}`, <>For {amount} · Closed by {buying ? "the seller" : "you"}</>]
    : o.stage === "cancelled" ? ["Order cancelled", `${coins} · ${o.when}`]
    : buying ? ["Seller checks the payment", told ? `Usually about ${o.mins} min` : "A receipt makes it faster"]
    : [`Waiting for ${amount}`, <>They have <b className={s.count}>{clock}</b> to pay by {o.by}</>];
  return (
    <>
      <TaskPage
        title={<span className={s.coinTitle}><Avatar name={o.who} size={26} tone={o.tone} />{o.who}</span>}
        onBack={onBack}
        foot={
          <>
            <div className={s.chatCard}>
              <div role="status"><Mark mark={a.mark} color={a.color} size={36} /><span><b>{title}</b><span>{sub}</span></span></div>
              <div>
                <Pill kind="tonal" size="m" onClick={() => setView("details")}>Details</Pill>
                {o.stage === "pay" && <Pill size="m" onClick={() => setView("act")}>Pay {amount}</Pill>}
                {o.stage === "release" && <Pill size="m" onClick={() => setView("act")}>Release</Pill>}
                {canTell && <Pill size="m" icon={<FileText size={17} />} onClick={receipt}>Send PDF</Pill>}
              </div>
            </div>
            {isOpen(o) ? <form className={s.chatSend} onSubmit={(e) => (e.preventDefault(), write())}>
              <button type="button" aria-label="Attach" onClick={() => setAdding(true)}><Plus size={22} strokeWidth={2.2} /></button>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message" aria-label={`Message to ${o.who}`} autoComplete="off" />
              <button type="submit" aria-label="Send" disabled={!text.trim()}><ArrowUp size={20} strokeWidth={2.4} /></button>
            </form> : <p className={s.chatShut}>This order is closed, so the chat is read-only.</p>}
          </>
        }
      >
        <div ref={box} className={s.chat} role="log" aria-label={`Chat with ${o.who}`}>
          {lines.map((m, i) =>
            m.file ? (
              m.file.src ? <button key={i} type="button" data-by={m.by} className={s.chatPhoto} aria-label={`Open ${m.file.name}`} onClick={() => setPhoto(m.file)}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local file */}
                  <img src={m.file.src} alt="" />
                </button>
              : <div key={i} data-by={m.by} className={s.chatFile}><FileText size={26} strokeWidth={1.7} aria-hidden /><span><b>{m.file.name}</b>{m.file.size}</span></div>
            ) : m.pdf ? <button key={i} type="button" data-by={m.by} className={s.chatFile} onClick={() => setFile(true)}><FileText size={26} strokeWidth={1.7} aria-hidden /><span><b>Receipt {o.id}.pdf</b>{amount} · 48 KB</span></button> : <p key={i} data-by={m.by}>{m.text}</p>,
          )}
          {!isOpen(o) && <div className={s.chatEnd} role="status"><span><Lock size={15} aria-hidden /></span><b>{closer ? `${closer} closed the order` : "Order cancelled"}</b>{closer ? (buying ? "The seller got the money and released the coins" : "You got the money and released the coins") : "No coins or money moved"}</div>}
        </div>
        <input ref={picker} type="file" hidden onChange={(e) => (attach(e.target.files?.[0]), (e.target.value = ""))} />
        {adding && (
          <Sheet title="Attach" onClose={() => setAdding(false)}>
            <Group>
              {canTell && <Row lead={<FileText size={24} strokeWidth={1.8} />} title="Payment Receipt" sub={`${amount}, as a PDF`} onClick={() => (setAdding(false), receipt())} />}
              <Row lead={<ImageIcon size={24} strokeWidth={1.8} />} title="Photo" sub="A screenshot or a picture" onClick={() => browse("image/*")} />
              <Row lead={<Paperclip size={24} strokeWidth={1.8} />} title="File" sub="From this device" onClick={() => browse("")} />
            </Group>
          </Sheet>
        )}
        {photo && (
          <Sheet title="Photo" onClose={() => setPhoto(undefined)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local file */}
            <img className={s.photoFull} src={photo.src} alt={photo.name} />
          </Sheet>
        )}
        {file && (
          <PdfSheet paper={{ no: o.id, title: "Payment", amount, status: "Sent", when: o.when, rows: [["From", buying ? (o.from ?? "Your account") : o.who], ["To", buying ? o.who : "You"], ["Paid by", o.by], ["Order number", o.id]] }} onClose={() => setFile(false)} />
        )}
      </TaskPage>
      {view === "details" && <OrderPage o={o} clock={clock} onBack={() => setView("chat")} />}
      {view === "act" && o.stage === "pay" && <PayPage o={o} clock={clock} onBack={() => setView("chat")} />}
      {view === "act" && o.stage === "release" && (
        <TaskPage title="Release Coins" onBack={() => setView("chat")} foot={<><p className={s.sendWarn}>Release only once the money is in your account. It can’t be undone.</p><SlideConfirm label="Slide to release" waitLabel="Releasing" doneLabel="Released" onConfirm={() => set((p) => ({ p2p: move(p, o.id, "done", { by: "app", text: `You released ${coins}` }, { by: "them", text: "Got them. Thanks for the trade!" }), activity: log(p, `Sold ${coins} to ${o.who}`, o.wallet, moveOf(p, o)) }))} /></>}>
          <div className={s.sendHero}><h3>Release {coins}</h3><span>{o.who} says {amount} is paid by {o.by}</span></div>
          <div className={s.noteWrap}><Note>Open your bank and check that exactly {amount} came from {o.who}. A receipt alone isn’t proof.</Note></div>
          <OrderFacts o={o} />
        </TaskPage>
      )}
    </>
  );
}

function OrderFacts({ o }: { o: P2POrder }) {
  const wallet = useStore().s.wallets.find((x) => x.id === o.wallet)?.name ?? "Removed account";
  const buying = o.side === "buy";
  return <Facts rows={[[buying ? "Seller" : "Buyer", o.who], ["Price", priceText(o)], [buying ? "Coins go to" : "Coins from", wallet], ["Payment", o.by], !!o.from && ["Paid from", o.from], ["Order number", o.id], !!closedBy(o) && ["Closed by", buying ? `${o.who}, the seller` : "You, the seller"]]} />;
}

/** Paying the seller: from which account or card, to whom, and the slide sends it. Nothing has to be done in another app */
function PayPage({ o, clock, onBack }: { o: P2POrder; clock: string; onBack: () => void }) {
  const { s: st, set } = useStore();
  const options = [...st.banks.map(bankOption), ...st.cards.map(cardOption)];
  const [id, setId] = useState(options[0]?.id ?? "");
  const [open, setOpen] = useState<"list" | "new" | null>(null);
  const [toast, show] = useToast();
  const from = options.find((x) => x.id === id) ?? options[0];
  const amount = cash(o.cash, o.cur);
  const [label, value] = detailsOf(o.by, o.who);
  const pay = () => {
    set((p) => ({ p2p: move(p, o.id, "theirs", { by: "app", text: `You paid ${amount} from ${from.title}` }).map((x) => (x.id === o.id ? { ...x, from: from.title } : x)) }));
    // the seller finds the money by themselves too, only later than with a receipt
    answer(set, o.id, 40000);
    onBack();
  };
  return (
    <TaskPage title="Pay the Seller" onBack={onBack} foot={<><p className={s.sendWarn}>The coins wait in escrow until {o.who} confirms the money.</p>{from ? <SlideConfirm label={`Slide to pay ${amount}`} onConfirm={pay} /> : <Pill block onClick={() => setOpen("new")}>Add a Bank Account</Pill>}</>}>
      <div className={s.sendHero}><h3>Pay {amount}</h3><span>Within <b className={s.count}>{clock}</b>, and you get {coinsOf(o)}</span></div>
      <div className={s.routeWrap}><div className={s.route}><RouteRow label="From" option={from} onClick={() => setOpen(from ? "list" : "new")} /></div></div>
      <div className={s.copyList}>
        <CopyRow icon={<UserRound size={22} aria-hidden />} label="Seller" value={o.who} onCopied={show} />
        <CopyRow icon={<Landmark size={22} aria-hidden />} label={label} value={value} onCopied={show} />
        <CopyRow icon={<Hash size={22} aria-hidden />} label="Order number" value={o.id} onCopied={show} />
      </div>
      {toast}
      {open === "list" && <Picker title="Pay From" options={options} value={from?.id ?? ""} onPick={setId} onClose={() => setOpen((x) => (x === "new" ? x : null))} add="Add a Bank Account" onAdd={() => setOpen("new")} />}
      {open === "new" && <AddBank onClose={() => setOpen(null)} onAdded={(x) => (setId(x), setOpen(null))} />}
    </TaskPage>
  );
}

/** Everything about one order, and the way out of it while it is open */
function OrderPage({ o, clock, onBack }: { o: P2POrder; clock: string; onBack: () => void }) {
  const { s: st, set } = useStore();
  const [asking, setAsking] = useState(false);
  const buying = o.side === "buy";
  const amount = cash(o.cash, o.cur);
  const coins = coinsOf(o);
  const wallet = st.wallets.find((x) => x.id === o.wallet)?.name ?? "Removed account";
  const stops = o.stage === "pay" || (o.stage === "theirs" && !buying);
  return (
    <TaskPage title="Order Details" onBack={onBack} foot={stops ? <Pill kind="destructive" block onClick={() => setAsking(true)}>Cancel Order</Pill> : undefined}>
      {o.stage === "done" ? (
        <Outcome state="done" title={buying ? "Coins received" : "Coins released"} amount={buying ? coins : amount}>{buying ? <>They’re in <b>{wallet}</b> now.</> : <>{coins} went to <b>{o.who}</b>.</>}</Outcome>
      ) : (
        <div className={s.sendHero}><h3>{buying ? "Buy" : "Sell"} {coins}</h3><span>{amount} · {stateOf(o, clock)}</span></div>
      )}
      <OrderFacts o={o} />
      {asking && <Confirm title="Cancel this order?" message={buying ? "Don’t cancel if you have already paid: the coins go back to the seller." : "Your coins come back from escrow."} action="Cancel Order" onCancel={() => setAsking(false)} onConfirm={() => (setAsking(false), set((p) => cancel(p, o.id)), onBack())} />}
    </TaskPage>
  );
}

/** Every order, on either side: the ones that still need something, and the finished ones */
function OrdersPage({ clockOf, onOpen, onBack }: { clockOf: (o: P2POrder) => string; onOpen: (id: string) => void; onBack: () => void }) {
  const { p2p } = useStore().s;
  const [view, setView] = useState<"open" | "past">(p2p.some(isOpen) ? "open" : "past");
  const list = p2p.filter((o) => isOpen(o) === (view === "open"));
  return (
    <TaskPage title="P2P Orders" onBack={onBack}>
      <div className={s.noteWrap}><Segmented options={[{ value: "open", label: "Open" }, { value: "past", label: "History" }]} value={view} onChange={setView} label="Orders" /></div>
      <div className={s.orderList}>
        <div className={s.offers}>
          {list.map((o) => <OrderRow key={o.id} o={o} clock={clockOf(o)} onClick={() => onOpen(o.id)} />)}
          {!list.length && <div className={s.empty}><p>{view === "open" ? "No open orders." : "Finished and cancelled orders show up here."}</p></div>}
        </div>
      </div>
    </TaskPage>
  );
}

/** Trading with a person: pick an offer, agree on the amount, and then the order, where one side pays outside the app and the other confirms.
 *  The coins wait in escrow until both have done their part. The filters and the newest open order stay above the offers while they scroll, and all orders are behind the button in the bar */
export function P2PFlow({ side, coin, from, onBack }: { side: "buy" | "sell"; /** The coin is already chosen */ coin?: string; /** And the account it leaves */ from?: string; onBack: () => void }) {
  const { s: st, set } = useStore();
  const w = st.wallets.find((x) => x.id === from) ?? exchangeOf(st.wallets);
  const coins = COINS.filter((c) => side === "buy" || (w && lotOf(w, c.id).qty > 0));
  const [id, setId] = useState(coin ?? "usdt");
  const [cur, setCur] = useState("PLN");
  const [pay, setPay] = useState("any");
  const [open, setOpen] = useState<"coin" | "cur" | "pay" | null>(null);
  const [o, setOffer] = useState<Offer | null>(null);
  const [raw, setRaw] = useState("");
  const [by, setBy] = useState("");
  const [step, setStep] = useState<"offers" | "amount">("offers");
  const [listing, setListing] = useState(false);
  const [seen, setSeen] = useState<string | null>(null);
  const clockOf = useClocks();
  const live = st.p2p.filter(isOpen);
  const order = st.p2p.find((x) => x.id === seen);

  const title = side === "buy" ? "Buy from People" : "Sell to People";
  if (!w || !coins.length) return <TaskPage title={title} onBack={onBack}><div className={s.empty}><p>{side === "buy" ? "P2P needs an exchange account for the coins. Add one in Settings, Wallets." : "Selling needs coins in an exchange account. Cold and hot wallets are watch-only."}</p></div></TaskPage>;
  const a = assetById(id);
  const rate = CURRENCIES[cur].rate;
  // to the cent, as it is shown: the coins are counted from the same price the user reads
  const priceOf = (x: Offer) => Math.round(((a.price * (side === "buy" ? 1 + x.k : 1 - x.k)) / rate) * 100) / 100;
  const local = (usd: number) => Math.round(usd / rate / 10) * 10;
  const paysOf = (x: Offer) => x.pay.filter((p) => p !== "BLIK" || cur === "PLN");
  const list = OFFERS.filter((x) => (pay === "any" ? paysOf(x).length : paysOf(x).includes(pay)));
  const price = o ? priceOf(o) : 0;
  const n = num(raw);
  const qty = price ? roundQty(n / price) : 0;
  const have = lotOf(w, a.id).qty;
  const max = o ? (side === "buy" ? local(o.max) : Math.min(local(o.max), Math.floor(have * price))) : 0;
  const min = o ? local(o.min) : 0;
  const error = !n || !o ? undefined : side === "sell" && qty > have ? `You have ${fmt(have)} ${a.ticker}` : n < min || n > max ? `This offer is for ${cash(min, cur)} to ${cash(local(o.max), cur)}` : undefined;
  const place = () => {
    const x: P2POrder = { id: String(Date.now()).slice(-8), side, asset: a.id, qty, cash: n, cur, who: o!.who, tone: o!.orders, by, mins: o!.mins, wallet: w.id, when: "Just now", stage: side === "buy" ? "pay" : "theirs", until: Date.now() + HOLD };
    set((p) => ({ p2p: [x, ...p.p2p], wallets: side === "sell" ? p.wallets.map((y) => (y.id === w.id ? sent(y, a.id, qty) : y)) : p.wallets }));
    if (side === "sell") answer(set, x.id);
    setSeen(x.id);
  };
  const start = (x: Offer) => (setOffer(x), setRaw(""), setBy(pay === "any" ? paysOf(x)[0] : pay), setStep("amount"));
  const options: Record<"coin" | "cur" | "pay", Option[]> = {
    coin: coins.map((c) => ({ id: c.id, art: <Mark mark={c.mark} color={c.color} size={32} />, title: c.ticker, sub: c.name })),
    cur: Object.entries(CURRENCIES).map(([k, c]) => ({ id: k, art: <Mark mark={c.sign} color={c.color} size={32} />, title: k, sub: c.name })),
    pay: [{ id: "any", art: null, title: "Any method", sub: "Show every offer" }, ...PAYS.map((p) => ({ id: p, art: null, title: p, sub: p === "BLIK" ? "In zloty only" : "Outside the app" }))],
  };
  return (
    <>
      <TaskPage
        title={title}
        onBack={onBack}
        trailing={
          <GlassIcon label={live.length ? `P2P orders, ${live.length} open` : "P2P orders"} onClick={() => setListing(true)}>
            <ClipboardClock size={20} />
            {!!live.length && <span className={s.countBadge} aria-hidden>{live.length}</span>}
          </GlassIcon>
        }
      >
        <div className={s.offersPin}>
        <div className={cx(s.chipRow, s.filterRow)}>
          {!coin && <Chip onClick={() => setOpen("coin")}><em>{side === "buy" ? "Buy" : "Sell"}</em>{a.ticker}<ChevronDown size={14} aria-hidden /></Chip>}
          <Chip onClick={() => setOpen("cur")}><em>{side === "buy" ? "With" : "Get"}</em>{cur}<ChevronDown size={14} aria-hidden /></Chip>
          <Chip onClick={() => setOpen("pay")}>{pay === "any" ? "Any method" : <><em>By</em>{pay}</>}<ChevronDown size={14} aria-hidden /></Chip>
        </div>
        {!!live.length && <div className={s.offers}><OrderRow o={live[0]} clock={clockOf(live[0])} onClick={() => setSeen(live[0].id)} />{live.length > 1 && <button type="button" className={s.offersMore} onClick={() => setListing(true)}>See All {live.length} Open Orders</button>}</div>}
        </div>
        <div className={s.offersHead}><h2>{side === "buy" ? "People who sell" : "People who buy"}</h2></div>
        <div className={s.offers}>
          {list.map((x) => (
            <button key={x.who} type="button" className={s.offer} onClick={() => start(x)}>
              <span className={s.offerWho}><Avatar name={x.who} size={28} tone={x.orders} /><b>{x.who}</b><em>{x.orders.toLocaleString("en-US")} orders · {x.rate}%</em></span>
              <span className={s.offerPrice}><b>{cash(Math.round(priceOf(x) * 100) / 100, cur)}</b><em>per {a.ticker}</em><ChevronRight className={s.rowChevron} size={16} strokeWidth={2.4} aria-hidden /></span>
              <span className={s.tags}><i>{cash(local(x.min), cur)}–{local(x.max).toLocaleString("en-US")}</i>{paysOf(x).map((p) => <i key={p}>{p}</i>)}<i>About {x.mins} min</i></span>
            </button>
          ))}
          {!list.length && <div className={s.empty}><p>No offers with {pay} in {cur} now. Try another payment or currency.</p></div>}
        </div>
        <p className={s.payHint}>Coins wait in escrow until both sides confirm the payment.</p>
        {open && open !== "pay" && <Picker title={open === "coin" ? (side === "buy" ? "Coin to Buy" : "Coin to Sell") : side === "buy" ? "Currency You Pay In" : "Currency You Get"} options={options[open]} value={open === "coin" ? id : cur} onPick={open === "coin" ? setId : setCur} onClose={() => setOpen(null)} />}
        {open === "pay" && step === "offers" && <Picker title={side === "buy" ? "How You Pay" : "How They Pay"} options={options.pay} value={pay} onPick={setPay} onClose={() => setOpen(null)} />}
      </TaskPage>
      {step !== "offers" && o && (
        <TaskPage title={`${side === "buy" ? "Buy" : "Sell"} ${a.ticker}`} onBack={() => (setStep("offers"), setOpen(null))} foot={<Pill block disabled={!n || !!error} onClick={place}>{n ? `${side === "buy" ? "Buy" : "Sell"} ${fmt(qty)} ${a.ticker}` : "Enter an Amount"}</Pill>}>
          <div className={s.pay}>
            <div className={s.route}>
              <button type="button" className={s.dealer} disabled={paysOf(o).length < 2} onClick={() => setOpen("pay")}>
                <Avatar name={o.who} size={36} tone={o.orders} />
                <span className={s.routeText}><b>{o.who}</b><span>{side === "buy" ? "You pay" : "They pay"} by {by}</span></span>
                {paysOf(o).length > 1 && <Chip>Change</Chip>}
              </button>
            </div>
            <AmountPad value={raw} onChange={setRaw} {...signOf(cur)} error={error} note={n ? `≈ ${fmt(qty)} ${a.ticker} · ${money(n * rate)}` : `${cash(Math.round(price * 100) / 100, cur)} per ${a.ticker}`} chips={max >= min ? [{ label: `Min ${cash(min, cur)}`, value: String(min) }, { label: `Max ${cash(max, cur)}`, value: String(max) }] : undefined} />
          </div>
          {open === "pay" && <Picker title="Payment" options={options.pay.filter((p) => paysOf(o).includes(p.id))} value={by} onPick={setBy} onClose={() => setOpen(null)} />}
        </TaskPage>
      )}
      {listing && <OrdersPage clockOf={clockOf} onOpen={setSeen} onBack={() => setListing(false)} />}
      {order && <ChatPage key={order.id} o={order} clock={clockOf(order)} onBack={() => (setSeen(null), setStep("offers"))} />}
    </>
  );
}
