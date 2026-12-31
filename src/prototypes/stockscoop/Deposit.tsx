"use client";

import { ArrowRight, Building2, Check, ChevronDown, ChevronRight, Hash, Landmark, ScanFace, Share, ShieldCheck, UserRound, Wallet as WalletIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ASSETS, assetById, money } from "./data";
import { AppleLogo } from "./logos";
import { BankArt, CURRENCIES, CardArt, CurMark, MethodPicker, Picker, bankName, bankOption, cardName, cardOption, cash, signOf, type Option } from "./methods";
import { TransferPage, lastUsed } from "./BankTransfer";
import { QrArt } from "./MoneyWays";
import { AddWallet } from "./NewWallet";
import { DEPOSIT_ADDRESS, NETS, NetMark, NetSheet, fmt, takes } from "./nets";
import { RouteRow, arrive, credit, exchangeOf, log, num, plus } from "./PayForm";
import { lotOf, received, roundQty } from "./positions";
import { useStore, type Wallet, type Move } from "./store";
import { Address, WalletArt, cashText, walletCash } from "./wallet";
import { AmountInput, CopyRow, Disclosure, Facts, GlassIcon, Group, Keypad, Mark, Note, Outcome, Pill, Row, Segmented, Sheet, SlideConfirm, TaskPage, Unit, shareText, useToast, type Tap, SearchField } from "./ui";
import s from "./stockscoop.module.css";

const COINS = ASSETS.filter((a) => a.kind === "Crypto");
const round = (n: number) => Math.round(n * 100) / 100;
const MIN = 10; // dollars
type Go = { onBack: () => void; onClose: () => void; /** The account to pay into, when it is known already */ into?: string };

/* ---------- what every way of paying in shares: an amount in some currency, and what it turns into ---------- */

/** The amount, its currency, what the user gets for it and in which account. The screens differ; the arithmetic does not */
function useDeposit({ into, start = "", feeRate = 0, max, currencies = Object.keys(CURRENCIES) }: { into?: string; start?: string; feeRate?: number; /** Dollars at a time */ max: number; currencies?: string[] }) {
  const { s: st, set } = useStore();
  // money can land in a broker account, or be bought as a coin and sent to a wallet of the user's own
  const places = st.wallets.filter((w) => w.type === "card" || takes(w).length).sort((x, y) => Number(y.type === "card") - Number(x.type === "card"));
  const [raw, setRaw] = useState(start);
  // the number typed is what leaves the bank, or what should land: 150 dollars need not be worked out in zloty
  const [side, setSide] = useState<"pay" | "get">("pay");
  const [cur, setCur] = useState(currencies[0]);
  const [want, setWant] = useState("usd");
  const [wid, setWid] = useState(into || (places[0]?.id ?? ""));
  const [open, setOpen] = useState<"cur" | "get" | "to" | "new" | null>(null);
  const w = places.find((x) => x.id === wid) ?? places[0];
  const fits = w && w.type !== "card" ? takes(w) : null; // null: an account here, not a wallet outside
  const fit = fits?.find((x) => x.coin === want) ?? fits?.[0];
  const net = fit?.net;
  const trades = !fits && !!w && /crypto/i.test(w.kind); // only an exchange can hold coins
  const asset = fit ? assetById(fit.coin) : trades && want !== "usd" ? assetById(want) : null;
  const typed = num(raw);
  const n = side === "pay" ? typed : typed ? round(((typed + (asset ? (net?.fee ?? 0) : 0)) * (asset?.price ?? 1)) / CURRENCIES[cur].rate) : 0;
  const usd = side === "get" && !asset ? typed : round(n * CURRENCIES[cur].rate);
  const fee = round(n * feeRate);
  const qty = side === "get" ? typed : asset ? roundQty(Math.max(0, usd / asset.price - (net?.fee ?? 0))) : usd;
  const min = Math.max(MIN, net && asset ? net.min * asset.price : 0);
  const limit = (v: number) => cash(Math.round(v / CURRENCIES[cur].rate), cur);
  const error = !n ? undefined : usd < min * 0.99 ? `At least ${limit(min)}` : usd > max * 1.01 ? `Up to ${limit(max)} at a time` : undefined;
  const got = asset ? `${fmt(qty)} ${asset.ticker}` : money(qty);
  const rate = asset ? `1 ${asset.ticker} = ${cash(round(asset.price / CURRENCIES[cur].rate), cur)}` : cur === "USD" ? "" : `1 ${cur} = $${CURRENCIES[cur].rate}`;
  const turn = (to: "pay" | "get") => to !== side && (setRaw(n ? String(to === "get" ? qty : n) : ""), setSide(to));
  const options: Record<"cur" | "get" | "to", Option[]> = {
    cur: currencies.map((id) => ({ id, art: <CurMark id={id} size={32} />, title: id, sub: CURRENCIES[id].name })),
    get: fits ? fits.map(({ coin, net: x }) => ({ id: coin, art: <Mark mark={assetById(coin).mark} color={assetById(coin).color} size={32} />, title: assetById(coin).ticker, sub: x.name })) : [{ id: "usd", art: <CurMark id="USD" size={32} />, title: "USD", sub: "Keep it as cash" }, ...(trades ? COINS.map((c) => ({ id: c.id, art: <Mark mark={c.mark} color={c.color} size={32} />, title: c.ticker, sub: `${c.name} · ${money(c.price)}` })) : [])],
    to: places.map((x) => ({ id: x.id, art: <WalletArt w={x} />, title: x.name, sub: x.type === "card" ? `${cashText(walletCash(x, st.cash))} available` : `${takes(x).map((t) => assetById(t.coin).ticker).join(", ")} · ${x.net ?? "your wallet"}` })),
  };
  const picker = open === "new" ? (
    <AddWallet types={["card", "hot", "cold"]} onClose={() => setOpen(null)} onAdded={(x) => (setWid(x.id), setOpen(null))} />
  ) : open && (
    <Picker
      title={open === "cur" ? "Currency" : open === "get" ? "What You Get" : "Deposit To"}
      options={options[open]}
      value={open === "cur" ? cur : open === "get" ? (asset?.id ?? "usd") : (w?.id ?? "")}
      onPick={open === "cur" ? setCur : open === "get" ? setWant : setWid}
      onClose={() => setOpen((x) => (x === "new" ? x : null))}
      add="Add an Account or Wallet"
      onAdd={open === "to" ? () => setOpen("new") : undefined}
    />
  );
  /** Paid: the money is in the account at once; a wallet outside gets the coins when its network confirms */
  const deliver = (text: string, move: Move) => {
    if (!w) return;
    set((p) => ({ ...(fits ? {} : credit(p, w.id, asset?.id ?? null, usd)), activity: log(p, text, w.id, move) }));
    if (fits && asset) setTimeout(() => set((p) => ({ wallets: p.wallets.map((x) => (x.id === w.id ? received(x, asset.id, qty, usd / qty) : x)) })), 8000);
  };
  return { side, turn, places, setCur, typed, decimals: side === "get" && asset ? 6 : 2, options, value: { to: w?.id ?? "", get: asset?.id ?? "usd" }, pick: { to: setWid, get: setWant }, w, outside: !!fits, net, deliver, raw, setRaw, cur, n, usd, fee, asset, qty, got, rate, error, ok: !!n && !error, open: setOpen, picker, to: options.to.find((x) => x.id === w?.id) };
}
type D = ReturnType<typeof useDeposit>;
/** The questions before the amount, one list at a time: which account it tops up, and what it becomes there */
function DepositStep({ d, ask, title, onPick, onBack, onClose }: { d: D; ask: "to" | "get"; title: string; onPick: () => void; onBack: () => void; onClose: () => void }) {
  return (
    <>
      <Picker title={title} options={d.options[ask]} value={d.value[ask]} onPick={(id) => (d.pick[ask](id), onPick())} onBack={onBack} onClose={onClose} add="Add an Account or Wallet" onAdd={ask === "to" ? () => d.open("new") : undefined} />
      {d.picker}
    </>
  );
}
const NoBroker = ({ title, onBack }: { title: string; onBack: () => void }) => <TaskPage title={title} onBack={onBack}><div className={s.empty}><p>Money comes in through a broker or an exchange account. Add one first, in Settings, Wallets.</p></div></TaskPage>;

const CurUnit = ({ d, say }: { d: D; say?: string }) => <Unit say={say} art={<CurMark id={d.cur} size={24} />} name={d.cur} label="Currency" onClick={() => d.open("cur")} />;
const GetUnit = ({ d, say }: { d: D; say?: string }) => <Unit say={say} art={d.asset ? <Mark mark={d.asset.mark} color={d.asset.color} size={24} /> : <CurMark id="USD" size={24} />} name={d.asset?.ticker ?? "USD"} label="You get" onClick={() => d.open("get")} />;

const CARD_FEE = 0.015;

/** The bank asks its owner before it lets the money go */
function BankCheck({ bank, what, from, onPass, onClose }: { bank: string; what: string; from: string; onPass: () => void; onClose: () => void }) {
  const pass = useRef(onPass);
  pass.current = onPass;
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => (ok ? pass.current() : setOk(true)), ok ? 900 : 3200);
    return () => clearTimeout(t);
  }, [ok]);
  return (
    <Sheet title="Approve Payment" onClose={onClose}>
      <div className={s.bankCheck} role="status">
        <span data-ok={ok || undefined}>{ok ? <Check size={34} strokeWidth={2.4} /> : <ShieldCheck size={34} />}</span>
        <h3>{ok ? "Approved" : `Open your ${bank} app`}</h3>
        <p>{ok ? "Finishing the payment" : "Your bank sent a request there. Check the amount and approve it."}</p>
      </div>
      <Facts rows={[["To", "StockScoop"], ["Account", from], ["Amount", what]]} />
    </Sheet>
  );
}

const netRows = (d: D): [string, string][] => (d.net && d.asset ? [["Network", d.net.name], ["Network fee", `${fmt(d.net.fee)} ${d.asset.ticker}`]] : []);
const Paid = ({ d, onClose, children }: { d: D; onClose: () => void; children: ReactNode }) => (
  <DonePage wait={d.outside} title={d.outside ? "Coins are on their way" : "Deposit completed"} amount={d.got} onClose={onClose}>
    {d.outside ? <>They reach <b>{d.w!.name}</b> once {d.net!.name} confirms them. </> : <>It’s in <b>{d.w!.name}</b> now. </>}{children}
  </DonePage>
);

export const DonePage = ({ title, amount, onClose, children, wait }: { title: string; amount: string; onClose: () => void; children: ReactNode; wait?: boolean }) => (
  <TaskPage end onBack={onClose} foot={<Pill block onClick={onClose}>Done</Pill>}>
    <Outcome state={wait ? "wait" : "done"} title={title} amount={amount}>{children}</Outcome>
  </TaskPage>
);

/* ---------- bank: the account is linked, so the app sends for it and the bank approves ---------- */

const RAILS: Record<string, { rail: string; time: string; rows: [string, string][] }> = {
  EUR: { rail: "SEPA", time: "1 business day, often minutes", rows: [["IBAN", "LT12 1000 0111 0100 1000"], ["BIC", "SAMPLT22"]] },
  PLN: { rail: "Elixir", time: "Same business day", rows: [["Account number", "61 1090 1014 0000 0712 1981 2874"], ["BIC", "SAMPPLPW"]] },
  USD: { rail: "ACH or wire", time: "1–2 business days", rows: [["Routing number", "110000000"], ["Account number", "000123456789"]] },
  GBP: { rail: "Faster Payments", time: "A few minutes", rows: [["Sort code", "60-16-13"], ["Account number", "31926819"]] },
};

export function BankDeposit({ onBack, onClose, into }: Go) {
  const { s: st, set } = useStore();
  const d = useDeposit({ into, max: 50000, currencies: ["PLN", "EUR", "USD", "GBP"] });
  const [bid, setBid] = useState(st.banks[0]?.id ?? "");
  const [picking, setPicking] = useState(false);
  const [step, setStep] = useState<"form" | "review" | "sent">("form");
  const [purpose, setPurpose] = useState("");
  const [asking, setAsking] = useState(false);
  /** From the last look back to the form, with the list that changes that line already open */
  const edit = (what: "from" | "to") => (setStep("form"), what === "from" ? setPicking(true) : d.open("to"));
  const [toast, show] = useToast();
  const bank = st.banks.find((b) => b.id === bid) ?? st.banks[0];
  if (!d.w) return <NoBroker title="Bank Transfer" onBack={onBack} />;
  const w = d.w;
  const rail = RAILS[d.cur] ?? RAILS.EUR;
  const last = lastUsed(st, "in");
  const sum = cash(d.n, d.cur);
  const sent = () => {
    const text = `Deposit ${sum} · ${bankName(bank!)} → ${w.name}`;
    if (!d.outside) arrive(set, w.id, d.usd, text);
    set((p) => ({ cash: d.outside ? p.cash : plus(p.cash, w.id, { coming: d.usd }), activity: log(p, text, w.id, { way: "in", amount: sum, from: bankName(bank!), to: w.name, by: "Bank transfer", note: purpose.trim() || undefined, wait: true }) }));
    setAsking(false);
    setStep("sent");
  };
  return (
    <>
      <TransferPage
        title="Bank Transfer"
        onBack={onBack}
        from={{ head: "From", cards: st.banks.map((b) => ({ id: b.id, art: <BankArt />, title: b.name, sub: `···· ${b.last4}`, strong: `${rail.rail} · no fee`, star: bankName(b) === last?.from })), value: bank?.id ?? "", onPick: setBid, onAll: () => setPicking(true) }}
        to={{ head: "To", cards: d.places.map((x) => ({ id: x.id, art: <WalletArt w={x} />, title: x.name, sub: x.type === "card" ? `···· ${x.last4} | ${x.kind}` : (x.net ?? "Your wallet"), strong: x.type === "card" ? cashText(walletCash(x, st.cash)) : `Gets ${takes(x).map((y) => assetById(y.coin).ticker).join(", ")}`, star: x.name === last?.to })), value: w.id, onPick: d.pick.to, onAll: () => d.open("to") }}
        sum={{
          value: d.raw, onChange: d.setRaw, error: d.error, unit: <CurUnit d={d} />,
          note: <><span>{d.n ? <>You get {d.asset || d.cur !== "USD" ? "about " : ""}<b>{d.got}</b></> : d.rate || "You get the same amount, no fee"}</span>{d.options.get.length > 1 && <GetUnit d={d} say="Get" />}</>,
        }}
        purpose={purpose}
        onPurpose={setPurpose}
        action={!bank ? "Add a Bank Account" : d.n ? "Continue" : "Enter an Amount"}
        disabled={!!bank && !d.ok}
        onSubmit={() => (bank ? setStep("review") : setPicking(true))}
      >
        {d.picker}
        {picking && <MethodPicker kind="bank" title="Send From" value={bank?.id ?? ""} onPick={setBid} onClose={() => setPicking(false)} />}
      </TransferPage>
      {step !== "form" && bank && (
        <TaskPage
          title="Confirm Transfer"
          onBack={() => setStep("form")}
          foot={
            <>
              <p className={s.sendWarn}>{bank.name} asks you to approve it. {d.asset ? `${d.asset.ticker} is bought once the money is here: you see the price then, and confirm.` : ""}</p>
              <SlideConfirm waiting={asking} label={`Slide to send ${sum}`} onConfirm={() => setAsking(true)} />
            </>
          }
        >
          <div className={s.sendHero}>
            <h3>Send {sum}</h3>
            <span>You get {d.asset || d.cur !== "USD" ? "about " : ""}{d.got} · no fee</span>
          </div>
          <div className={s.routeWrap}>
            <div className={s.route}>
              <RouteRow label="From" option={bankOption(bank)} onClick={() => edit("from")} />
              <RouteRow label="To" option={d.to} onClick={() => edit("to")} />
            </div>
          </div>
          <Disclosure label="See Details" open="Hide Details">
              <div className={s.copyList}>
                <CopyRow icon={<Hash size={22} aria-hidden />} label="Reference" value="SS 4820 1175" onCopied={show} />
                <CopyRow icon={<UserRound size={22} aria-hidden />} label="Recipient" value="StockScoop Sample Ltd" onCopied={show} />
                {rail.rows.map(([l, v]) => <CopyRow key={l} icon={/number|IBAN/.test(l) && !/Routing/.test(l) ? <Landmark size={22} aria-hidden /> : <Building2 size={22} aria-hidden />} label={l} value={v} onCopied={show} />)}
              </div>
              <Facts rows={[!!purpose.trim() && ["Purpose", purpose.trim()], ["Sent by", rail.rail], !!d.rate && ["Rate", d.rate], ...netRows(d), ["Arrives", rail.time]]} />
          </Disclosure>
          {toast}
        </TaskPage>
      )}
      {asking && bank && <BankCheck bank={bank.name} what={sum} from={bankName(bank)} onPass={sent} onClose={() => setAsking(false)} />}
      {step === "sent" && bank && <DonePage wait title="Your transfer is on its way" amount={sum} onClose={onClose}>{bankName(bank)} sent it. Usual time: <b>{rail.time.toLowerCase()}</b>. We’ll tell you when it reaches {w.name}.{d.asset && ` Then you confirm the ${d.asset.ticker} price.`}</DonePage>}
    </>
  );
}

/* ---------- Apple Pay: pick an amount, and the system's sheet does the rest ---------- */

const TILES = [25, 50, 100, 200, 500];

export function AppleDeposit({ onBack, onClose, into }: Go) {
  const { s: st } = useStore();
  const d = useDeposit({ into, start: "100", feeRate: CARD_FEE, max: 1000 });
  const [other, setOther] = useState(false);
  const [adding, setAdding] = useState(false);
  const [paying, setPaying] = useState(false);
  const [done, setDone] = useState(false);
  const [step, setStep] = useState<"to" | "get" | "form">("to");
  const choice = d.options.get.length > 1; // a stock broker takes dollars and nothing else
  if (!d.w) return <NoBroker title="Apple Pay" onBack={onBack} />;
  if (step === "to") return <DepositStep d={d} ask="to" title="Account to Top Up" onPick={() => setStep("get")} onBack={onBack} onClose={onClose} />;
  if (step === "get" && choice) return <DepositStep d={d} ask="get" title="What to Top Up" onPick={() => setStep("form")} onBack={() => setStep("to")} onClose={onClose} />;
  const w = d.w;
  const total = cash(round(d.n + d.fee), d.cur);
  const get = d.side === "get";
  const typing = other || (get && !!d.asset); // round numbers make no sense for a coin
  const tile = (v: number) => cash(v, get ? "USD" : d.cur);
  const pay = () => {
    d.deliver(`Deposit ${d.got} · Apple Pay → ${w.name}`, { way: "in", amount: d.got, from: "Apple Pay", to: w.name, by: "Apple Pay", fee: cash(d.fee, d.cur) });
    setPaying(false);
    setDone(true);
  };
  return (
    <>
      <TaskPage
        title="Apple Pay"
        onBack={() => setStep(choice ? "get" : "to")}
        foot={<>{typing && <Keypad value={d.raw} onChange={d.setRaw} decimals={d.decimals} />}<button type="button" className={s.applePay} disabled={!d.ok} onClick={() => (st.cards.length ? setPaying(true) : setAdding(true))} aria-label={`Pay ${total} with Apple Pay`}><AppleLogo size={20} />Pay</button></>}
      >
        <div className={s.appleTop}>
          <Segmented small label="The amount is" options={[{ value: "pay", label: "I pay" }, { value: "get", label: "I get" }]} value={d.side} onChange={d.turn} />
          <AmountInput value={d.raw} onChange={d.setRaw} onFocus={() => setOther(true)} {...(!get ? signOf(d.cur) : d.asset ? { unit: d.asset.ticker } : signOf("USD"))} decimals={d.decimals} max={64} error={!!d.error} />
          <p role={d.error ? "alert" : undefined} data-error={d.error ? true : undefined}>{d.error ?? (d.n ? `You pay ${total} and get ${d.got}` : "Pick an amount")}</p>
          <div><CurUnit d={d} say="Pay" /><ArrowRight size={16} strokeWidth={2.4} aria-hidden /><GetUnit d={d} say="Get" /></div>
        </div>
        {!typing && (
          <div className={s.tiles} role="radiogroup" aria-label="Amount">
            {TILES.map((v) => <button key={v} type="button" role="radio" aria-checked={d.typed === v} onClick={() => d.setRaw(String(v))}>{tile(v)}</button>)}
            <button type="button" role="radio" aria-checked={!TILES.includes(d.typed) && !!d.typed} onClick={() => (d.setRaw(""), setOther(true))}>Other</button>
          </div>
        )}
        <Facts rows={[["Fee, 1.5%", cash(d.fee, d.cur)], ["To", <button key="to" type="button" className={s.factPick} onClick={() => d.open("to")}>{w.name}</button>], ...netRows(d), ["Arrives", d.net?.eta ?? "At once"]]} />
        {adding && <MethodPicker kind="card" title="Pay With" value="" onPick={() => setPaying(true)} onClose={() => setAdding(false)} />}
        {d.picker}
      </TaskPage>
      {paying && <AppleSheet rows={[["StockScoop deposit", cash(d.n, d.cur)], ["Card fee", cash(d.fee, d.cur)]]} total={total} onPass={pay} onClose={() => setPaying(false)} />}
      {done && <Paid d={d} onClose={onClose}>You paid {total} with Apple Pay.</Paid>}
    </>
  );
}

/** The system's payment sheet: the card, what it is for, the total. The side button and a look at the phone pay */
function AppleSheet({ rows, total, onPass, onClose }: { rows: [string, string][]; total: string; onPass: () => void; onClose: () => void }) {
  const { cards } = useStore().s;
  const [cid, setCid] = useState(cards[0].id);
  const [picking, setPicking] = useState(false);
  const [at, setAt] = useState<"ask" | "scan" | "ok">("ask");
  const pass = useRef(onPass);
  pass.current = onPass;
  useEffect(() => {
    if (at === "ask") return;
    const t = setTimeout(() => (at === "scan" ? setAt("ok") : pass.current()), at === "scan" ? 1700 : 1000);
    return () => clearTimeout(t);
  }, [at]);
  const card = cards.find((c) => c.id === cid) ?? cards[0];
  return (
    <Sheet title="Apple Pay" onClose={onClose}>
      <div className={s.paySheet}>
        <button type="button" disabled={at !== "ask"} onClick={() => setPicking(true)}><CardArt c={card} /><span><b>{card.bank}</b>{cardName(card)}</span><ChevronDown size={18} aria-hidden /></button>
        <div>
          {rows.map(([l, v]) => <span key={l}>{l}<em>{v}</em></span>)}
          <span data-total="">Total<b>{total}</b></span>
        </div>
        <button type="button" className={s.sideButton} data-at={at} disabled={at !== "ask"} onClick={() => setAt("scan")}>
          {at === "ok" ? <Check size={40} /> : at === "scan" ? <ScanFace size={40} /> : <i aria-hidden />}
          <span role="status">{at === "ok" ? "Done" : at === "scan" ? "Face ID" : "Confirm with Side Button"}</span>
        </button>
      </div>
      {picking && <Picker title="Card" options={cards.map(cardOption)} value={card.id} onPick={setCid} onClose={() => setPicking(false)} />}
    </Sheet>
  );
}

/* ---------- crypto from outside: the coin, the network, and then the address ---------- */

export function CryptoDeposit({ onBack }: { onBack: () => void }) {
  const { wallets } = useStore().s;
  const w = exchangeOf(wallets);
  const [q, setQ] = useState("");
  const [coin, setCoin] = useState<string | null>(null);
  const [net, setNet] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  if (!w) return <TaskPage title="Receive Crypto" onBack={onBack}><div className={s.empty}><p>Receiving needs an exchange account. Add one in Settings, Wallets.</p></div></TaskPage>;
  const nets = coin ? NETS[coin] : [];
  const picked = nets.find((n) => n.id === net);
  const hits = COINS.filter((c) => (c.ticker + c.name).toLowerCase().includes(q.trim().toLowerCase()));
  // always asked: the sender has to pick the same one, so the user must have seen it
  const choose = (id: string) => (setCoin(id), setNet(null), setAsking(true));
  return (
    <>
      <TaskPage title="Select Coin" onBack={onBack}>
        <SearchField value={q} onChange={setQ} label="Search coins" />
        <div className={s.coinList}>
          <Group header="Coin List">
            {hits.map((c) => <Row key={c.id} lead={<Mark mark={c.mark} color={c.color} size={32} />} title={c.ticker} sub={`${c.name} · ${NETS[c.id].length} networks`} trail={<span className={s.allocTrail}><b>{fmt(lotOf(w, c.id).qty)}</b>{money(lotOf(w, c.id).qty * c.price)}</span>} onClick={() => choose(c.id)} />)}
            {!hits.length && <div className={s.empty}><p>No coin by that name.</p></div>}
          </Group>
        </div>
      </TaskPage>
      {coin && picked && <AddressPage w={w} coin={coin} netId={picked.id} onNetwork={() => setAsking(true)} onBack={() => setNet(null)} />}
      {asking && coin && (
        <NetSheet title={`Network for ${assetById(coin).ticker}`} nets={nets} value={net} sub={(n) => `${n.eta} · ${n.blocks} confirmation${n.blocks > 1 ? "s" : ""}`} footer="Pick the same network in the app you send from. If they differ, the coins are lost." onPick={(id) => (setNet(id), setAsking(false))} onClose={() => setAsking(false)} />
      )}
    </>
  );
}

function AddressPage({ w, coin, netId, onNetwork, onBack }: { w: Wallet; coin: string; netId: string; onNetwork: () => void; onBack: () => void }) {
  const [toast, show] = useToast();
  const a = assetById(coin);
  const net = NETS[coin].find((n) => n.id === netId)!;
  const to = DEPOSIT_ADDRESS[net.chain];
  const copy = (tap?: Tap) => (navigator.clipboard?.writeText(to).catch(() => {}), show(tap ? "Copied" : "Address copied", true, tap));
  return (
    <TaskPage title={<span className={s.coinTitle}><Mark mark={a.mark} color={a.color} size={22} />Receive {a.ticker}</span>} onBack={onBack} trailing={<GlassIcon label="Share the address" onClick={() => shareText(to, copy)}><Share size={20} /></GlassIcon>}>
      <div className={s.receive}><span className={s.qrBox}><QrArt text={to} /><i><Mark mark={a.mark} color={a.color} size={34} /></i></span></div>
      <div className={s.sendBox}>
        <button type="button" aria-label={`Network: ${net.name}. Change`} onClick={onNetwork}><NetMark net={net} size={24} /><span><em>Network</em><b>{net.name}</b></span><ChevronRight className={s.rowChevron} size={16} strokeWidth={2.4} aria-hidden /></button>
        <button type="button" aria-label={`Copy the ${net.name} address`} onClick={copy}><WalletIcon size={22} aria-hidden /><span><em>Address in {w.name}</em><b className={s.addrFull}><Address v={to} /></b></span></button>
      </div>
      <div className={s.noteWrap}><Note>Send only {a.ticker} on {net.name}. Anything else sent here is lost.</Note></div>
      <Facts rows={[["Minimum deposit", `${net.min / 10} ${a.ticker}`], ["Arrives after", `${net.blocks} confirmation${net.blocks > 1 ? "s" : ""}`], ["Usual time", net.eta]]} />
      {toast}
    </TaskPage>
  );
}
