"use client";

import { ArrowDownToLine, ArrowUpFromLine, ChartCandlestick, CircleDollarSign, Repeat } from "lucide-react";
import { useState, type ReactNode } from "react";
import { assetById, money, type Asset } from "./data";
import { AppleDeposit, BankDeposit, CryptoDeposit } from "./Deposit";
import { BANK_TAGS, BankArt, CURRENCIES, CurMark, MethodPicker, Picker, ibanOk, WAY_ICONS, openFirst, bankName, bankOption, cash, signOf, type WayId } from "./methods";
import { type Person } from "./MoneyWays";
import { NewRecipient, TransferPage, lastUsed } from "./BankTransfer";
import { ConvertFlow } from "./Convert";
import { P2PFlow, isOpen } from "./P2P";
import { PayForm, arrive, log, num, plus, type End, type Option } from "./PayForm";
import { fmt, takes } from "./nets";
import { bought, heldIn, lotOf, received, roundQty, sent } from "./positions";
import { useStore, type BankAccount, type Wallet, type Move } from "./store";
import { WalletArt, cashText, walletCash } from "./wallet";
import { Advanced } from "./Trade";
import { CashCheck, WithdrawFlow, type CashOrder } from "./Withdraw";
import { AmountPad, Avatar, Chip, ChoiceCard, Flow, Group, Mark, Row, Sheet, Unit, cx } from "./ui";
import s from "./stockscoop.module.css";

export type MoveKind = "deposit" | "withdraw" | "convert";
export const MONEY: { id: MoveKind; label: string; icon: ReactNode }[] = [
  { id: "deposit", label: "Deposit", icon: <ArrowDownToLine size={20} /> },
  { id: "withdraw", label: "Withdraw", icon: <ArrowUpFromLine size={20} /> },
  { id: "convert", label: "Convert", icon: <Repeat size={20} /> },
];

/* ---------- the ways money can come in, as cards ---------- */

type Way = { id: WayId; title: string; text: string; tags: string[] };
const WAYS: { head: string; ways: Way[] }[] = [
  { head: "From your own money", ways: [
    { id: "bank", title: "Bank Transfer", text: "Straight from the bank you linked. For any amount", tags: BANK_TAGS },
    { id: "apple", title: "Apple Pay", text: "From a card, with Face ID. Up to $1,000", tags: ["1.5% fee", "Instant"] },
  ] },
  { head: "Crypto", ways: [
    { id: "receive", title: "Receive Crypto", text: "By address or QR code", tags: ["No fee", "A few minutes"] },
    { id: "p2p", title: "P2P Trading", text: "Buy coins directly from people", tags: ["No fee", "About 15 min"] },
  ] },
];
/* ---------- cash going out. Paying in has its own screens, one for each way ---------- */

/** What can be sent: money in any currency, and what the account holds. `what` is a currency code or an asset */
function WhatSheet({ from, held, value, onPick, onClose }: { from: Wallet; held: string[]; value: string; onPick: (id: string) => void; onClose: () => void }) {
  const pick = (id: string) => (onPick(id), onClose());
  return (
    <Sheet title="What You Send" onClose={onClose}>
      <Group header="Money" footer="The account holds dollars. Other currencies are converted at today’s rate.">
        {Object.entries(CURRENCIES).map(([id, c]) => <Row key={id} lead={<CurMark id={id} size={32} />} title={id} sub={c.name} checked={id === value} onClick={() => pick(id)} />)}
      </Group>
      {!!held.length && (
        <Group header={`Held in ${from.name}`}>
          {held.map((id) => {
            const a = assetById(id);
            const { qty } = lotOf(from, id);
            return <Row key={id} lead={<Mark mark={a.mark} color={a.color} size={32} />} title={a.ticker} sub={a.name} trail={<span className={s.allocTrail}><b>{fmt(qty)}</b>{money(qty * a.price)}</span>} checked={id === value} onClick={() => pick(id)} />;
          })}
        </Group>
      )}
    </Sheet>
  );
}
const round = (n: number) => Math.round(n * 100) / 100;

/** To the user's bank, another account of theirs or a wallet of their own, on one page: the account it leaves, the place it reaches, the amount and what it is for. Then `onReview` for the last look and the slide */
function BankWithdraw({ onBack, onFill, onReview }: { onBack: () => void; onFill: (id: string) => void; onReview: (o: CashOrder) => void }) {
  const { s: st, set } = useStore();
  const brokers = st.wallets.filter((w) => w.type === "card");
  const last = lastUsed(st, "out");
  const [a, setA] = useState(brokers[0].id);
  const [b, setB] = useState("new");
  const [iban, setIban] = useState("");
  const [holder, setHolder] = useState(st.profile.name);
  const [raw, setRaw] = useState("");
  const [cur, setCur] = useState("USD");
  const [purpose, setPurpose] = useState("");
  const [open, setOpen] = useState<"from" | "to" | "cur" | "get" | null>(null);
  const [want, setWant] = useState("");
  const from = brokers.find((w) => w.id === a) ?? brokers[0];
  const bank = st.banks.find((x) => x.id === b);
  const no = iban.replace(/\s/g, "");
  const fresh: BankAccount | undefined = !bank && ibanOk(no) && holder.trim() ? { id: no, name: no.slice(4, 8) === "1090" ? "Santander" : "Bank", last4: no.slice(-4) } : undefined;
  // their own places: another account takes the dollars, a wallet outside takes a coin bought with them, which only an exchange sells
  const own = [...brokers.filter((w) => w.id !== from.id), ...(/crypto/i.test(from.kind) ? st.wallets.filter((w) => w.type !== "card" && takes(w).length) : [])];
  const mine = own.find((w) => w.id === b);
  const to = bank ?? fresh;
  const fits = mine && mine.type !== "card" ? takes(mine) : [];
  const fit = fits.find((x) => x.coin === want) ?? fits[0];
  const coin = fit && assetById(fit.coin);
  const { rate } = CURRENCIES[cur];
  const n = num(raw);
  const out = round(n * rate);
  const limit = Math.max(0, walletCash(from, st.cash));
  const typed = cash(n, cur);
  const qty = coin ? roundQty(Math.max(0, out / coin.price - fit.net.fee)) : 0;
  const gets = coin ? `${fmt(qty)} ${coin.ticker}` : typed;
  const least = coin ? fit.net.min * coin.price : 0;
  const inCur = (v: number) => cash(Math.floor((v / rate) * 100) / 100, cur);
  const error = !limit || !n ? undefined : out > limit ? `Not enough cash: ${inCur(limit)} available` : out < least ? `At least ${cash(Math.ceil(least / rate), cur)} for ${fit.net.name}` : undefined;
  const coinsOf = (w: Wallet) => takes(w).map((x) => assetById(x.coin).ticker).join(", ");
  const optionOf = (w: Wallet): Option => ({ id: w.id, art: <WalletArt w={w} />, title: w.name, sub: w.type === "card" ? `${cashText(walletCash(w, st.cash))} available` : `Gets ${coinsOf(w)}` });
  const submit = () => {
    if (!limit) return onFill(from.id);
    const about = purpose.trim() || undefined;
    const base = { out: cashText(out), note: about, rate: cur === "USD" ? undefined : `1 ${cur} = $${rate}`, from: optionOf(from), wait: true, person: false };
    if (mine) {
      const send = () => {
        const id = `s${Date.now()}`;
        const text = `Transfer ${typed} · ${from.name} → ${mine.name}`;
        const move: Move = { way: coin ? "out" : "own", amount: typed, got: coin ? gets : undefined, from: from.name, to: mine.name, by: "Bank transfer", fee: coin ? `${fmt(fit.net.fee)} ${coin.ticker}` : undefined, note: about, toWallet: mine.id, wait: !coin, send: coin ? id : undefined };
        if (!coin) {
          arrive(set, mine.id, out, text);
          set((p) => ({ cash: plus(plus(p.cash, from.id, { out }), mine.id, { coming: out }), activity: log(p, text, from.id, move) }));
          return text;
        }
        set((p) => ({
          cash: plus(p.cash, from.id, { out }),
          sends: [{ id, asset: coin.id, qty: roundQty(qty + fit.net.fee), fee: fit.net.fee, net: fit.net.id, to: mine.address!, name: mine.name, from: from.id, when: "Just now", done: false }, ...p.sends],
          activity: log(p, text, from.id, move),
        }));
        // the coins are there once the network confirms them
        setTimeout(() => set((p) => ({ wallets: p.wallets.map((x) => (x.id === mine.id ? received(x, coin.id, qty, out / qty) : x)), sends: p.sends.map((x) => (x.id === id ? { ...x, done: true } : x)) })), 8000);
        return text;
      };
      return onReview({ ...base, get: gets, fee: coin ? `${fmt(fit.net.fee)} ${coin.ticker}` : "None", to: optionOf(mine), eta: coin ? fit.net.eta : "1–2 business days", send });
    }
    if (!to) return;
    const send = () => {
      const move: Move = { way: "out", amount: typed, from: from.name, to: bankName(to), by: "Bank transfer", note: about, wait: true };
      const text = `Withdraw ${typed} · ${from.name} → ${bankName(to)}`;
      set((p) => ({ cash: plus(p.cash, from.id, { out }), banks: p.banks.some((x) => x.id === to.id) ? p.banks : [...p.banks, to], activity: log(p, text, from.id, move) }));
      return text;
    };
    onReview({ ...base, get: typed, fee: "None", to: bankOption(to), eta: "1–2 business days", send });
  };
  return (
    <TransferPage
      title="Bank Transfer"
      onBack={onBack}
      from={{ head: "From", cards: brokers.map((w) => ({ id: w.id, art: <WalletArt w={w} />, title: w.name, sub: `···· ${w.last4} | ${w.kind}`, strong: cashText(walletCash(w, st.cash)), star: w.name === last?.from })), value: from.id, onPick: setA, onAll: () => setOpen("from") }}
      to={{
        head: "Recipient", value: mine || bank ? b : "new", onPick: setB, onAll: () => setOpen("to"),
        cards: [...st.banks.map((x) => ({ id: x.id, art: <BankArt />, title: x.name, sub: `···· ${x.last4}`, strong: "No fee", star: bankName(x) === last?.to })), ...own.map((w) => ({ id: w.id, art: <WalletArt w={w} />, title: w.name, sub: w.type === "card" ? `···· ${w.last4} | ${w.kind}` : (w.net ?? "Your wallet"), strong: w.type === "card" ? cashText(walletCash(w, st.cash)) : `Gets ${coinsOf(w)}`, star: w.name === last?.to }))],
        first: <NewRecipient iban={iban} onIban={setIban} name={holder} onName={setHolder} onSaved={() => setOpen("to")} />,
      }}
      sum={{
        value: raw, onChange: setRaw, error,
        unit: <Unit label="Currency" art={<CurMark id={cur} size={24} />} name={cur} onClick={() => setOpen("cur")} />,
        note: <><span>{!limit ? `${from.name} has no cash to withdraw` : coin ? <>{n ? <>Gets about <b>{gets}</b></> : `${fit.net.name} · fee ${fmt(fit.net.fee)} ${coin.ticker}`}</> : cur !== "USD" && n ? <><b>{cashText(out)}</b> leaves {from.name}</> : "No fee · 1–2 business days"}</span>{fits.length > 1 && coin && <Unit say="Get" label="What it gets" art={<Mark mark={coin.mark} color={coin.color} size={24} />} name={coin.ticker} onClick={() => setOpen("get")} />}{!!limit && !(fits.length > 1) && <Chip onClick={() => setRaw(String(Math.floor((limit / rate) * 100) / 100))}>Max {inCur(limit)}</Chip>}</>,
      }}
      purpose={purpose}
      onPurpose={setPurpose}
      action={!limit ? `Add Money to ${from.name}` : !to && !mine ? "Enter the Recipient" : n ? "Continue" : "Enter an Amount"}
      disabled={!!limit && (!n || !!error || (!to && !mine))}
      onSubmit={submit}
    >
      {open === "cur" && <Picker title="Currency" options={Object.entries(CURRENCIES).map(([id, c]) => ({ id, art: <CurMark id={id} size={32} />, title: id, sub: c.name }))} value={cur} onPick={setCur} onClose={() => setOpen(null)} />}
      {open === "get" && <Picker title="What It Gets" options={fits.map(({ coin: id, net }) => { const x = assetById(id); return { id, art: <Mark mark={x.mark} color={x.color} size={32} />, title: x.ticker, sub: net.name }; })} value={coin?.id ?? ""} onPick={setWant} onClose={() => setOpen(null)} />}
      {open === "from" && <Picker title="Withdraw From" options={brokers.map(optionOf)} value={from.id} onPick={setA} onClose={() => setOpen(null)} />}
      {open === "to" && <MethodPicker kind="bank" title="Withdraw To" value={b} more={own.map(optionOf)} onPick={setB} onClose={() => setOpen(null)} />}
    </TransferPage>
  );
}

/** Dollars or coins to a person: the amount here, then `onReview` for the last look and the slide */
function CashForm({ person, start, onPerson, onReview }: { person: Person; /** The account it leaves */ start: string; /** Back to choosing who gets it */ onPerson: () => void; onReview: (o: CashOrder) => void }) {
  const { s: st, set } = useStore();
  const brokers = st.wallets.filter((w) => w.type === "card");
  const [raw, setRaw] = useState("");
  const [what, setWhat] = useState("USD");
  const [a, setA] = useState(start);
  const [choosing, setChoosing] = useState(false);
  const from = brokers.find((w) => w.id === a) ?? brokers[0];
  const held = heldIn(from);
  const asset = held.includes(what) ? assetById(what) : null;
  const cur = !asset && CURRENCIES[what] ? what : "USD";
  const { rate } = CURRENCIES[cur];
  const asOption = (w: Wallet): Option => {
    const coming = st.cash[w.id]?.coming ?? 0;
    return { id: w.id, art: <WalletArt w={w} />, title: w.name, sub: asset ? `${fmt(lotOf(w, asset.id).qty)} ${asset.ticker}` : `${cashText(walletCash(w, st.cash))} available${coming ? ` · ${cashText(coming)} on the way` : ""}` };
  };

  const n = num(raw);
  const out = round(n * rate); // dollars that leave the account
  const limit = asset ? lotOf(from, asset.id).qty : Math.max(0, walletCash(from, st.cash));
  const short = asset ? n > limit : out > limit;
  const error = !short ? undefined : asset ? `You have ${fmt(limit)} ${asset.ticker} in ${from.name}` : `Not enough cash: ${cashText(limit)} available`;
  const typed = asset ? `${fmt(n)} ${asset.ticker}` : cash(n, cur);
  const outText = asset ? typed : cashText(out);
  const note = asset && n ? `≈ ${money(n * asset.price)} · no fee` : cur !== "USD" && n ? `${outText} from ${from.name} · no fee` : "No fee · arrives at once";
  const most = asset ? limit : Math.floor((limit / rate) * 100) / 100;
  const chips = asset ? [["25%", roundQty(limit / 4)], ["50%", roundQty(limit / 2)], ["Max", limit]] as const : [[cash(100, cur), 100], [cash(500, cur), 500], ["Max", most]] as const;

  /** Another account may not hold the asset: then the number typed would turn into dollars, so it starts over */
  const takeFrom = (id: string) => {
    setA(id);
    if (asset && !(lotOf(brokers.find((w) => w.id === id)!, asset.id).qty > 0)) {
      setWhat("USD");
      setRaw("");
    }
  };
  const send = () => {
    const text = `Sent ${typed} · ${from.name} → ${person.name}`;
    const move: Move = { way: "out", amount: typed, from: from.name, to: person.name, by: "StockScoop user" };
    set((p) => {
      if (asset) return { wallets: p.wallets.map((x) => (x.id === from.id ? sent(x, asset.id, n) : x)), activity: log(p, text, from.id, move) };
      return { cash: plus(p.cash, from.id, { out }), activity: log(p, text, from.id, move) };
    });
    return text;
  };

  const mine: End = { label: "From", pick: "Take From", options: brokers.map(asOption), value: from.id, onPick: takeFrom, adds: ["card"] };
  const them: Option = { id: "x", art: <Avatar name={person.name} size={34} tone={person.tone} />, title: person.name, sub: person.contact };
  const theirs: End = { label: "To", pick: "", options: [them], value: "x", onPick: () => {}, onOpen: onPerson };
  const submit = () => {
    onReview({ out: outText, get: typed, fee: "None", rate: cur === "USD" ? undefined : `1 ${cur} = $${rate}`, from: asOption(from), to: them, eta: "At once", wait: false, person: true, send });
  };
  return (
    <>
      <PayForm
        ends={[mine, theirs]}
        pad={
          <AmountPad
            value={raw}
            onChange={setRaw}
            {...(asset ? { suffix: asset.ticker } : signOf(cur))}
            decimals={asset ? 6 : 2}
            tool={
              <Unit label="What you send" art={asset ? <Mark mark={asset.mark} color={asset.color} size={24} /> : <CurMark id={cur} size={24} />} name={asset?.ticker ?? cur} onClick={() => setChoosing(true)} />
            }
            note={note}
            error={error}
            chips={chips.map(([label, v]) => ({ label, value: String(v) }))}
          />
        }
        action={n ? `Send ${typed}` : "Enter an Amount"}
        disabled={!n || !!error}
        onSubmit={submit}
      />
      {choosing && <WhatSheet from={from} held={held} value={asset?.id ?? cur} onPick={(x) => x !== what && (setWhat(x), setRaw(""))} onClose={() => setChoosing(false)} />}
    </>
  );
}

/** Moving money: every step can be left at once with the cross on the right */
export const MoneySheet = (p: { kind: MoveKind; onClose: () => void }) => <Flow onClose={p.onClose}>{(exit) => <MoneySteps {...p} onClose={exit} />}</Flow>;

/** Paying in, one decision to a screen: first the way, as cards that say what it costs and how long it takes, then the screens of that way. Withdrawing and converting have flows of their own */
function MoneySteps({ kind: asked, onClose }: { kind: MoveKind; onClose: () => void }) {
  const { s: st } = useStore();
  /** An empty account found on the way out: the flow turns into paying in, with that account already chosen */
  const [into, setInto] = useState("");
  const kind = into ? "deposit" : asked;
  const [way, setWay] = useState<Way | null>(null);
  const [order, setOrder] = useState<CashOrder | null>(null);
  const [looking, setLooking] = useState(false);
  const review = (o: CashOrder) => (setOrder(o), setLooking(true));
  const check = looking && order && <CashCheck order={order} onBack={() => setLooking(false)} onClose={onClose} />;
  const fill = (id: string) => (setWay(null), setInto(id));
  // the way used last carries a label, so a habit is one glance and one tap
  const used = st.activity.find((a) => a.text.startsWith("Deposit"))?.text ?? "";
  const lastWay = !used ? null : used.includes("Apple Pay") ? "apple" : "bank";
  if (kind === "withdraw") return <><WithdrawFlow onClose={onClose} onFill={fill} cash={(p, again, from) => <CashForm person={p} start={from} onPerson={again} onReview={review} />} bank={(back) => <BankWithdraw onBack={back} onFill={fill} onReview={review} />} />{check}</>;
  if (kind === "convert") return <ConvertFlow onClose={onClose} />;
  const waiting = st.p2p.filter(isOpen).length;
  if (way) {
    // each way in works differently, so each has its own screens
    const go = { onBack: () => setWay(null), onClose, into };
    if (way.id === "bank") return <BankDeposit {...go} />;
    if (way.id === "apple") return <AppleDeposit {...go} />;
    if (way.id === "receive") return <CryptoDeposit onBack={go.onBack} />;
    return <P2PFlow side="buy" onBack={go.onBack} />;
  }
  return (
    <Sheet title="Deposit" onClose={onClose} onBack={into ? () => setInto("") : undefined}>
      <div className={s.moneyWays}>
        {openFirst(WAYS, waiting).map((g) => (
          <Group key={g.head} header={g.head}>
            <div className={s.choices}>
              {g.ways.map((w) => <ChoiceCard key={w.id} icon={WAY_ICONS[w.id]} title={w.title} text={w.text} tags={w.tags} badge={w.id === "p2p" && waiting ? `${waiting} open` : w.id === lastWay ? "Last used" : undefined} urgent={w.id === "p2p" && !!waiting} onClick={() => setWay(w)} />)}
            </div>
          </Group>
        ))}
      </div>
    </Sheet>
  );
}

/** Buying asks first how: Simple is an amount and one button, Advanced is an exchange ticket with the order book and exits.
 *  Simple buys for an amount of money, from the cash in a broker. The position and the cash change at once, and the order is in the wallet's activity */
export const BuySheet = (p: { a: Asset; onClose: () => void; onDone: (text: string) => void }) => <Flow onClose={p.onClose}>{(exit) => <BuySteps {...p} onClose={exit} />}</Flow>;
function BuySteps({ a, onClose, onDone }: { a: Asset; onClose: () => void; onDone: (text: string) => void }) {
  const { s: st, set } = useStore();
  const crypto = a.kind === "Crypto";
  // an exchange for crypto only doesn't sell stocks; the wallet that already holds it comes first, then the one with the most cash
  const from = st.wallets
    .filter((w) => w.type === "card" && (crypto || !/^crypto/i.test(w.kind)))
    .sort((x, y) => Number(y.assets.includes(a.id)) - Number(x.assets.includes(a.id)) || walletCash(y, st.cash) - walletCash(x, st.cash));
  const [id, setId] = useState(from[0]?.id ?? "");
  const [raw, setRaw] = useState("");
  const [how, setHow] = useState<"simple" | "advanced" | null>(null);
  const w = from.find((x) => x.id === id);
  if (!w)
    return (
      <Sheet title={`Buy ${a.ticker}`} detent="medium" onClose={onClose}>
        <div className={s.empty}><p>Buying goes through a broker. Connect one in Settings, Wallets; crypto wallets are watch-only.</p></div>
      </Sheet>
    );
  if (!how)
    return (
      <Sheet title={`Buy ${a.ticker}`} onClose={onClose}>
        <div className={cx(s.choices, s.howBuy)}>
          <ChoiceCard icon={<CircleDollarSign size={22} />} title="Simple" text="Enter an amount and buy at today’s price" tags={["One step", "Fills at once"]} onClick={() => setHow("simple")} />
          <ChoiceCard icon={<ChartCandlestick size={22} />} title="Advanced" text="Set your own price, with the order book in view" tags={["Limit and stop orders", "Stop loss", "Take profit"]} onClick={() => setHow("advanced")} />
        </div>
      </Sheet>
    );
  if (how === "advanced") return <Advanced a={a} from={from} onBack={() => setHow(null)} onClose={onClose} onDone={onDone} />;
  const amount = num(raw);
  const cash = walletCash(w, st.cash);
  const unit = crypto ? a.ticker : "shares";
  const buy = () => {
    const text = `Bought ${cashText(amount)} of ${a.ticker}`;
    set((p) => ({ wallets: p.wallets.map((x) => (x.id === w.id ? bought(x, a.id, amount) : x)), cash: plus(p.cash, w.id, { out: amount }), activity: log(p, text, w.id) }));
    onDone(text);
  };
  return (
    <Sheet title={`Buy ${a.ticker}`} onClose={onClose} onBack={() => setHow(null)}>
      <PayForm
        ends={[{ label: "From", pick: "Pay From", options: from.map((x) => ({ id: x.id, art: <WalletArt w={x} />, title: x.name, sub: `${cashText(walletCash(x, st.cash))} available` })), value: w.id, onPick: setId }]}
        pad={
          <AmountPad
            value={raw}
            onChange={setRaw}
            unit="$"
            note={amount ? `≈ ${roundQty(amount / a.price)} ${unit} · ${money(a.price)} each` : `${money(a.price)} ${crypto ? `per ${a.ticker}` : "per share"}`}
            error={amount > cash ? `Not enough cash: ${cashText(cash)} available` : undefined}
            chips={[...[50, 200].map((v) => ({ label: money(v, 0), value: String(v) })), { label: "Max", value: String(Math.max(0, cash)) }]}
          />
        }
        action={amount ? `Buy ${cashText(amount)} of ${a.ticker}` : "Enter an Amount"}
        slide={`Slide to buy ${cashText(amount)} of ${a.ticker}`}
        disabled={!amount || amount > cash}
        hint="Placed at your broker at the market price, so the final amount can differ slightly."
        onSubmit={buy}
      />
    </Sheet>
  );
}
