"use client";

import { ArrowLeftRight, Check, ChevronDown, ChevronRight, CircleQuestionMark, CircleUserRound, ClipboardClock, ClipboardPaste, Globe, Plus, ScanFace, ScanLine, UserRound, Wallet as WalletIcon, X } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { assetById, money } from "./data";
import { QrArt, Recipient, type Person } from "./MoneyWays";
import { BANK_TAGS, WAY_ICONS, openFirst, type WayId } from "./methods";
import { NETS, NetMark, NetSheet, fmt, ownFor, type Net } from "./nets";
import { AddWallet } from "./NewWallet";
import { P2PFlow, isOpen } from "./P2P";
import { RouteRow, log, num, type Option } from "./PayForm";
import { heldIn, lotOf, received, roundQty, sent } from "./positions";
import { useStore, type Sent, type Wallet } from "./store";
import { Address, SAMPLE_ADDRESS, WalletArt, cashText, chainOf, shortAddress, walletCash, type Cash } from "./wallet";
import { AmountInput, Avatar, Chip, ChoiceCard, Facts, GlassIcon, Group, Keypad, Mark, Note, Outcome, Pill, Row, SearchField, Sheet, SlideConfirm, TaskPage } from "./ui";
import s from "./stockscoop.module.css";

const recentTo = (sends: Sent[], coin: string) => sends.filter((x, i) => x.asset === coin && x.net && sends.findIndex((y) => y.to === x.to) === i);
const today = () => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

type Way = Exclude<WayId, "apple" | "receive">;
type Step = "bank" | "asset" | "to" | "amount" | "p2p" | "cash" | "confirm" | "status" | "history" | "detail";
type Dest = { to: string; name: string; net?: Net; person?: Person };
type Sum = { out: number; get: number };
type Repeat = "once" | "week" | "month";
const REPEAT: Record<Repeat, string> = { once: "One Time", week: "Every Week", month: "Every Month" };
type Nav = { onBack: () => void; trailing?: ReactNode };

/** A coin or dollars, told the same way */
const USD = { id: "usd", ticker: "USD", name: "US Dollar", mark: "$", color: "#3d6b52", price: 1 };
const thingOf = (id: string) => (id === "usd" ? USD : assetById(id));
const haveOf = (w: Wallet, id: string, cash: Cash) => (id === "usd" ? Math.max(0, walletCash(w, cash)) : lotOf(w, id).qty);
const inUsd = (id: string, n: number) => n * thingOf(id).price;
/** What can go each way: an address takes coins, a person takes dollars too. A bank transfer has a page of its own */
const takesIt = (way: Way, id: string) => way === "person" || id !== "usd";
/** What an account can send this way, the largest first */
const sendable = (w: Wallet, cash: Cash, way: Way) =>
  [...heldIn(w).filter((id) => assetById(id).kind === "Crypto"), ...(walletCash(w, cash) > 0 ? ["usd"] : [])]
    .filter((id) => takesIt(way, id))
    .sort((a, b) => inUsd(b, haveOf(w, b, cash)) - inUsd(a, haveOf(w, a, cash)));

/** Withdrawing, step by step: the way, the account it leaves, what leaves it, who gets it, how much, a last look, a passkey, and where it is. One withdrawal is one coin from one account to one place.
 *  Coins leave at once; they reach one of the user's own wallets when the network confirms. */
export function WithdrawFlow({ cash, bank, onFill, onClose }: { /** Pay into an account that has nothing to send */ onFill: (id: string) => void; cash: (person: Person, again: () => void, from: string) => ReactNode; /** To the user's bank: one page that asks everything */ bank: (back: () => void) => ReactNode; onClose: () => void }) {
  const { s: st, set } = useStore();
  const accounts = st.wallets.filter((w) => w.type === "card");
  const [path, setPath] = useState<Step[]>([]);
  const [from, setFrom] = useState("");
  /** The list of accounts is open: as the second step, or over the assets to change it */
  const [picking, setPicking] = useState(false);
  const [coin, setCoin] = useState("");
  const [way, setWay] = useState<Way>("address");
  const [dest, setDest] = useState<Dest | null>(null);
  const [sum, setSum] = useState<Sum | null>(null);
  const [repeat, setRepeat] = useState<Repeat>("once");
  const [checking, setChecking] = useState(false);
  const [open, setOpen] = useState("");
  const [help, setHelp] = useState(false);
  const go = (step: Step) => setPath((p) => [...p, step]);
  const pop = () => (path.length > 1 ? setPath((p) => p.slice(0, -1)) : (setPath([]), setPicking(way !== "bank")));
  if (!accounts.length)
    return (
      <Sheet title="Withdraw" onClose={onClose}>
        <div className={s.empty}><p>Withdrawing needs a broker or exchange account. Add one in Settings, Wallets; wallets you only watch can’t send.</p></div>
      </Sheet>
    );
  const w = accounts.find((x) => x.id === from);
  const first = !path.length;
  const clear = () => {
    setDest(null);
    setSum(null);
    setRepeat("once");
  };
  const start = (x: Way) => (clear(), setWay(x), x === "bank" ? go("bank") : setPicking(true));
  const choose = (id: string) => {
    if (id !== from) clear();
    setFrom(id);
    setPicking(false);
    if (first) go("asset");
  };
  const pick = (id: string) => {
    if (id !== coin) clear();
    setCoin(id);
    go(way === "p2p" ? "p2p" : "to");
  };
  const sendTo = (d: Dest) => {
    setDest(d);
    go(coin === "usd" ? "cash" : "amount");
  };
  /** From the last look straight back to the step that set it, with what was typed there */
  const edit = (step: "to" | "amount") => setPath((p) => p.slice(0, p.indexOf(step) + 1));

  const submit = () => {
    if (!w || !dest || !sum) return;
    const id = `s${Date.now()}`;
    const { net } = dest;
    const { ticker } = assetById(coin);
    const mine = st.wallets.find((x) => x.address === dest.to);
    const cost = lotOf(w, coin).avg;
    const x: Sent = { id, asset: coin, qty: sum.out, fee: net?.fee ?? 0, net: net?.id, to: dest.to, name: dest.name, from: w.id, when: "Just now", done: !net, repeat: repeat === "once" ? undefined : repeat };
    set((p) => ({
      sends: [x, ...p.sends],
      wallets: p.wallets.map((y) => (y.id === w.id ? sent(y, coin, sum.out) : y)),
      activity: log(p, `Withdraw ${fmt(sum.out)} ${ticker} · ${w.name} → ${dest.name}`, w.id, { way: "out", amount: `${fmt(sum.out)} ${ticker}`, got: net ? `${fmt(sum.get)} ${ticker}` : undefined, from: w.name, to: dest.name, by: net ? "Crypto" : "StockScoop user", fee: net ? `${net.fee} ${ticker}` : undefined, send: id, toWallet: mine?.id }),
    }));
    // the network confirms on its own time, with the page open or closed
    if (net) setTimeout(() => set((p) => ({ sends: p.sends.map((y) => (y.id === id ? { ...y, done: true } : y)), wallets: mine ? p.wallets.map((y) => (y.id === mine.id ? received(y, coin, sum.get, cost) : y)) : p.wallets })), 8000);
    setOpen(id);
    setChecking(false);
    go("status");
  };
  // one button beside the cross, so the title keeps its room: questions come up at the address, the past ones at the amount
  const about = <GlassIcon label="About withdrawing" onClick={() => setHelp(true)}><CircleQuestionMark size={20} /></GlassIcon>;
  const past = <GlassIcon label="Withdrawal history" onClick={() => go("history")}><ClipboardClock size={20} /></GlassIcon>;
  const nav: Nav = { onBack: pop };
  const page = (step: Step) => {
    const seen = st.sends.find((x) => x.id === open);
    if (step === "bank") return bank(pop);
    if (!w) return null;
    switch (step) {
      case "asset":
        return <AssetStep nav={nav} title={way === "p2p" ? "Coin to Sell" : "Select Asset"} w={w} ids={sendable(w, st.cash, way)} onAccount={() => setPicking(true)} onPick={pick} />;
      case "to":
        if (way === "person") return <TaskPage {...nav} title="Send To"><Recipient onPick={(p) => sendTo({ to: p.contact, name: p.name, person: p })} /></TaskPage>;
        return <AddressStep nav={{ ...nav, trailing: about }} coin={coin} onHistory={() => go("history")} onNext={sendTo} />;
      case "amount":
        return dest && <AmountStep key={`${dest.to}${dest.net?.id}`} start={sum?.out ?? 0} nav={{ ...nav, trailing: past }} w={w} id={coin} dest={dest} repeat={repeat} onRepeat={setRepeat} onNext={(v) => (setSum(v), go("confirm"))} />;
      case "p2p":
        return <P2PFlow side="sell" coin={coin} from={w.id} onBack={pop} />;
      case "cash":
        return dest?.person && <TaskPage {...nav} title="Send Money">{cash(dest.person, pop, w.id)}</TaskPage>;
      case "confirm":
        return dest && sum && <ConfirmStep checking={checking} nav={nav} w={w} coin={coin} dest={dest} sum={sum} repeat={repeat} onEdit={edit} onNext={() => setChecking(true)} />;
      case "status":
        return seen && <StatusStep nav={{ onBack: onClose }} x={seen} onHistory={() => go("history")} />;
      case "detail":
        return seen && <StatusStep nav={nav} x={seen} full />;
      case "history":
        return (
          <TaskPage {...nav} title="Withdrawal History">
            <Group>
              {st.sends.map((x) => {
                const c = assetById(x.asset);
                return <Row key={x.id} lead={<Mark mark={c.mark} color={c.color} size={36} />} title={c.ticker} sub={`${x.name} · ${x.when}`} trail={<span className={s.allocTrail}><b>−{fmt(x.qty)}</b>{x.done ? "Completed" : "Processing"}</span>} onClick={() => (setOpen(x.id), go("detail"))} />;
              })}
              {!st.sends.length && <div className={s.empty}><p>No withdrawals yet.</p></div>}
            </Group>
          </TaskPage>
        );
    }
  };
  return (
    <>
      {path.map((step, i) => <Fragment key={`${i}${step}`}>{page(step)}</Fragment>)}
      {first && <MethodSheet onPick={start} onClose={onClose} />}
      {picking && <FromSheet accounts={accounts} way={way} onPick={choose} onFill={onFill} onBack={first ? () => setPicking(false) : undefined} onClose={first ? onClose : () => setPicking(false)} />}
      {checking && sum && <PasskeySheet what={`${fmt(sum.out)} ${thingOf(coin).ticker}`} onPass={submit} onClose={() => setChecking(false)} />}
      {help && <HelpSheet onClose={() => setHelp(false)} />}
    </>
  );
}

const HELP = [
  ["Which network do I pick?", "The one the receiving wallet shows next to its address. If the networks differ, the coins are lost."],
  ["Where does the fee go?", "To the network, not to StockScoop. It comes out of the amount you send."],
  ["How long does it take?", "From a minute to half an hour. The status changes by itself, and we email you."],
  ["Can I cancel?", "No. Once the network has it, nobody can take it back. Send a small amount first if the address is new."],
];
const HelpSheet = ({ onClose }: { onClose: () => void }) => (
  <Sheet title="About Withdrawing" onClose={onClose}>
    <dl className={s.faq}>{HELP.map(([q, x]) => <div key={q}><dt>{q}</dt><dd>{x}</dd></div>)}</dl>
  </Sheet>
);

/** Which account the money leaves. An empty one leads to paying in, so the list is never a dead end */
function FromSheet({ accounts, way, onPick, onFill, onBack, onClose }: { accounts: Wallet[]; way: Way; onPick: (id: string) => void; onFill: (id: string) => void; onBack?: () => void; onClose: () => void }) {
  const { cash } = useStore().s;
  const [adding, setAdding] = useState(false);
  const list = accounts.filter((w) => way === "person" || /crypto/i.test(w.kind)); // a stock broker holds no coins
  const holds = (w: Wallet) => {
    const ids = sendable(w, cash, way);
    const coins = ids.filter((id) => id !== "usd").length;
    return [ids.length > coins && `${cashText(walletCash(w, cash))} in cash`, !!coins && `${coins} coin${coins > 1 ? "s" : ""}`].filter(Boolean).join(" · ");
  };
  if (adding) return <AddWallet types={["card"]} onClose={() => setAdding(false)} onAdded={() => setAdding(false)} />;
  return (
    <Sheet title="Withdraw From" onClose={onClose} onBack={onBack}>
      <Group footer={list.some(holds) ? "Wallets you only watch aren’t here: StockScoop can’t send from them." : "Nothing here can be sent this way now. Add money to an account, and it can be withdrawn from here."}>
        {list.map((w) => {
          const has = holds(w);
          return <Row key={w.id} lead={<WalletArt w={w} />} title={w.name} sub={has || "Nothing to send this way"} trail={has ? undefined : <span className={s.rowAct}>Add Money</span>} chevron onClick={() => (has ? onPick(w.id) : onFill(w.id))} />;
        })}
        <Row lead={<span className={s.payAdd}><Plus size={18} /></span>} title="Add an Account" onClick={() => setAdding(true)} />
      </Group>
    </Sheet>
  );
}

/** What leaves the account: one coin, or dollars. A tap leads on */
function AssetStep({ nav, title, w, ids, onAccount, onPick }: { nav: Nav; title: string; w: Wallet; ids: string[]; onAccount: () => void; onPick: (id: string) => void }) {
  const { cash } = useStore().s;
  const [q, setQ] = useState("");
  const v = q.trim().toLowerCase();
  const hits = ids.filter((id) => (thingOf(id).ticker + thingOf(id).name).toLowerCase().includes(v));
  return (
    <TaskPage {...nav} title={title}>
      <SearchField value={q} onChange={setQ} label="Search assets" />
      <button type="button" className={s.accPick} onClick={onAccount}><WalletIcon size={22} aria-hidden /><b>{w.name}</b><ChevronDown size={16} strokeWidth={2.6} aria-hidden /></button>
      <div className={s.coinList}>
        {!!hits.length && (
          <Group header="Coin List">
            {hits.map((id) => {
              const t = thingOf(id);
              const have = haveOf(w, id, cash);
              return <Row key={id} lead={<Mark mark={t.mark} color={t.color} size={32} />} title={t.ticker} sub={t.name} trail={<span className={s.allocTrail}><b>{fmt(have)}</b>{money(have * t.price)}</span>} onClick={() => onPick(id)} />;
            })}
          </Group>
        )}
        {!hits.length && <div className={s.empty}><p>{v ? "Nothing by that name in this account." : "Nothing to withdraw here yet."}</p></div>}
      </div>
    </TaskPage>
  );
}

/** The first question: how it leaves. What can go that way decides which accounts and assets are offered next */
function MethodSheet({ onPick, onClose }: { onPick: (w: Way) => void; onClose: () => void }) {
  const { s: st } = useStore();
  const by = st.activity.find((x) => x.move?.way === "out" && WAY_BY[x.move.by ?? ""])?.move?.by;
  const last = by && WAY_BY[by];
  const waiting = st.p2p.filter(isOpen).length;
  const groups: { head: string; ways: { id: Way; title: string; text: string; tags: string[] }[] }[] = [
    { head: "To yourself", ways: [{ id: "bank", title: "Bank Transfer", text: "To your bank, another account or your wallet", tags: BANK_TAGS }] },
    { head: "Crypto", ways: [
      { id: "address", title: "Crypto Address", text: "To another exchange or wallet", tags: ["Network fee", "A few minutes"] },
      { id: "p2p", title: "P2P Trading", text: "Sell coins directly to people", tags: ["No fee", "About 15 min"] },
    ] },
    { head: "To someone else", ways: [{ id: "person", title: "StockScoop User", text: "By email, phone or user ID", tags: ["No fee", "Instant"] }] },
  ];
  return (
    <Sheet title="Withdraw" onClose={onClose}>
      <div className={s.moneyWays}>
        {openFirst(groups, waiting).map((g) => (
          <Group key={g.head} header={g.head}>
            <div className={s.choices}>{g.ways.map((w) => <ChoiceCard key={w.id} icon={WAY_ICONS[w.id]} title={w.title} text={w.text} tags={w.tags} badge={w.id === "p2p" && waiting ? `${waiting} open` : w.id === last ? "Last used" : undefined} urgent={w.id === "p2p" && !!waiting} onClick={() => onPick(w.id)} />)}</div>
          </Group>
        ))}
      </div>
    </Sheet>
  );
}
/** The way a past withdrawal went, by what the activity calls it */
const WAY_BY: Record<string, Way> = { Crypto: "address", "StockScoop user": "person", "Bank transfer": "bank" };

/** Where it goes. The address picks its network when it can; when two networks share the format, the user does. A mismatch stops here */
function AddressStep({ nav, coin, onNext, onHistory }: { nav: Nav; coin: string; onNext: (d: Dest) => void; onHistory: () => void }) {
  const { s: st } = useStore();
  const a = assetById(coin);
  const nets = NETS[coin];
  const [v, setV] = useState("");
  const [picked, setPicked] = useState("");
  const [over, setOver] = useState<"net" | "book" | "scan" | null>(null);
  // the network is the next question, so it is asked as soon as the page is in
  const asks = nets.length > 1;
  useEffect(() => {
    if (!asks) return;
    const t = setTimeout(() => setOver((x) => x ?? "net"), 320);
    return () => clearTimeout(t);
  }, [asks]);
  const chain = chainOf(v);
  const fits = nets.filter((n) => n.chain === chain);
  const net = nets.find((n) => n.id === picked) ?? (nets.length === 1 ? nets[0] : fits.length === 1 ? fits[0] : undefined);
  const an = chain === "Ethereum" ? "an" : "a";
  const error = v.length < 10 ? "" : !chain ? "This doesn’t look like a full address" : !fits.length ? `This is ${an} ${chain} address. ${a.ticker} can’t go there` : net && net.chain !== chain ? `This is ${an} ${chain} address. Change the network or the address` : "";
  const cheap = [...nets].sort((x, y) => x.fee - y.fee)[0];
  const recent = recentTo(st.sends, coin);
  const book = ownFor(st.wallets, coin);
  const fill = (to: string, id?: string) => (setV(to), setPicked(id ?? ""), setOver(null));
  const sample = SAMPLE_ADDRESS[(nets.find((n) => n.id === picked) ?? nets[0]).chain];
  const next = () => (error || !chain ? undefined : net ? onNext({ to: v, name: st.wallets.find((w) => w.address === v)?.name ?? shortAddress(v), net }) : setOver("net"));
  return (
    <TaskPage {...nav} title="Enter Address" foot={<Pill block disabled={!chain || !!error} onClick={next}>Next</Pill>}>
      <div className={s.addrTop}>
        <span className={s.netChip} data-off={!net || undefined}><Chip onClick={() => setOver("net")}>{net ? <NetMark net={net} size={18} /> : <Globe size={17} aria-hidden />}{net?.tag ?? "Select network"}</Chip></span>
        <div className={s.addrInput} data-empty={!v || undefined}>
          <div aria-hidden>{v ? <Address v={v} /> : <span>Address</span>}{"\u200b"}</div>
          <textarea value={v} rows={1} onChange={(e) => setV(e.target.value.replace(/\s/g, ""))} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), next())} aria-label={`${a.ticker} address`} aria-invalid={!!error || undefined} spellCheck={false} autoCapitalize="off" autoCorrect="off" />
        </div>
        {error && <p className={s.addrError} role="alert">{error}</p>}
        <div className={s.addrTools}>
          <Chip onClick={() => setOver("book")}><CircleUserRound size={16} aria-hidden />Address Book</Chip>
          <Chip onClick={() => fill(sample, picked)}><ClipboardPaste size={16} aria-hidden />Paste</Chip>
          <Chip onClick={() => setOver("scan")}><ScanLine size={16} aria-hidden />Scan</Chip>
          {v && <Chip onClick={() => fill("")}><X size={16} aria-hidden />Clear</Chip>}
        </div>
        {v && !error && net && cheap.id !== net.id && <Note>Withdrawing {a.ticker} on {cheap.name} has the lowest fee now, {cheap.fee} {a.ticker}. The receiving wallet has to support it.</Note>}
      </div>
      {!v && !!recent.length && (
        <section className={s.recentTo}>
          <button type="button" onClick={onHistory}>Recent Withdrawals<ChevronRight size={18} aria-hidden /></button>
          {recent.slice(0, 4).map((x) => <button key={x.id} type="button" onClick={() => fill(x.to, x.net)}><span>{x.to}</span><i>{nets.find((n) => n.id === x.net)?.tag}</i></button>)}
        </section>
      )}
      {over === "net" && (
        <NetSheet title="Select Network" nets={nets} value={net?.id} sub={(n) => `Fee ${fmt(n.fee)} ${a.ticker} · ${n.eta.toLowerCase()}`} off={(n) => (chain && n.chain !== chain ? "Doesn’t match this address" : undefined)} footer="The receiving wallet has to support the same network. Coins sent on another one are lost." onPick={(id) => (setPicked(id), setOver(null))} onClose={() => setOver(null)} />
      )}
      {over === "book" && (
        <Sheet title="Address Book" onClose={() => setOver(null)}>
          {!!book.length && <Group header="Your wallets">{book.map(({ w, net: n }) => <Row key={w.id} lead={<WalletArt w={w} />} title={w.name} sub={`${n.tag} · ${shortAddress(w.address!)}`} onClick={() => fill(w.address!, n.id)} />)}</Group>}
          {!!recent.length && <Group header="Sent before">{recent.map((x) => <Row key={x.id} title={shortAddress(x.to)} sub={`${nets.find((n) => n.id === x.net)?.name} · ${x.when}`} onClick={() => fill(x.to, x.net)} />)}</Group>}
          {!book.length && !recent.length && <div className={s.empty}><p>No {a.ticker} addresses yet. The ones you send to are kept here.</p></div>}
        </Sheet>
      )}
      {over === "scan" && <Scan address={sample} onFound={(x) => fill(x, picked)} onClose={() => setOver(null)} />}
    </TaskPage>
  );
}

/** The camera, looking for a code. A prototype has no camera, so it finds the sample one */
function Scan({ address, onFound, onClose }: { address: string; onFound: (a: string) => void; onClose: () => void }) {
  const found = useRef(onFound);
  found.current = onFound;
  useEffect(() => {
    const t = setTimeout(() => found.current(address), 1900);
    return () => clearTimeout(t);
  }, [address]);
  return (
    <Sheet title="Scan QR Code" onClose={onClose}>
      <div className={s.scan} role="status" aria-label="Looking for a QR code"><QrArt text={address} /><i aria-hidden /></div>
      <p className={s.payHint}>Point the camera at the code of the receiving address.</p>
    </Sheet>
  );
}

/** How much. Either side can be typed: what leaves the account, or what should arrive after the fee. The keypad steps aside for the details */
function AmountStep({ start, nav, w, id, dest, repeat, onRepeat, onNext }: { /** Kept when only the address was changed */ start: number; nav: Nav; w: Wallet; id: string; dest: Dest; repeat: Repeat; onRepeat: (r: Repeat) => void; onNext: (x: Sum) => void }) {
  const { s: st } = useStore();
  const a = assetById(id);
  const [raw, setRaw] = useState(start ? String(start) : "");
  const [exact, setExact] = useState(false); // the number is what arrives
  const [typing, setTyping] = useState(true);
  const [more, setMore] = useState(false);
  const [timing, setTiming] = useState(false);
  const min = dest.net?.min ?? 0;
  const have = lotOf(w, id).qty;
  const fee = dest.net?.fee ?? 0;
  const n = num(raw);
  const out = n ? roundQty(exact ? n + fee : n) : 0;
  const get = Math.max(0, roundQty(out - fee));
  const error = out > have ? `You have ${fmt(have)} ${a.ticker}${exact ? `, and the fee is ${fee}` : ""}` : out && out < min ? `The minimum on this network is ${min} ${a.ticker}` : "";
  const known = !dest.net || st.wallets.some((x) => x.address === dest.to) || st.sends.some((x) => x.to === dest.to);
  const ok = !!n && !!get && !error;
  return (
    <TaskPage
      {...nav}
      title={<span className={s.coinTitle}><Mark mark={a.mark} color={a.color} size={22} />Send {a.ticker}</span>}
      foot={<>{typing && <Keypad value={raw} onChange={setRaw} decimals={6} />}<Pill block disabled={!ok} onClick={() => onNext({ out, get })}>Withdraw</Pill></>}
    >
      <form className={s.sendForm} onSubmit={(e) => (e.preventDefault(), ok && onNext({ out, get }))}>
        <span className={s.netChip}><Chip onClick={() => setTiming(true)}>{REPEAT[repeat]}<ChevronDown size={15} strokeWidth={2.4} aria-hidden /></Chip></span>
        <div className={s.sendTop}>
          <span>Available {fmt(have)} {a.ticker}</span>
          <div>
            <AmountInput value={raw} onChange={setRaw} onFocus={() => setTyping(true)} suffix={a.ticker} decimals={6} max={46} error={!!error} />
            <Chip onClick={() => setRaw(String(exact ? Math.max(0, roundQty(have - fee)) : have))}>Max</Chip>
          </div>
          {error ? <em role="alert">{error}</em> : <span>≈ {money(n * a.price)}</span>}
        </div>
        <Facts
          rows={[
            ["Send", `${fmt(out)} ${a.ticker}`],
            ["Network fee", fee ? `−${fmt(fee)} ${a.ticker}` : "None"],
            [<>Receive{!!fee && <button type="button" aria-pressed={exact} aria-label="Type the amount that should arrive" onClick={() => (setExact(!exact), n && setRaw(String(exact ? out : get)))}><ArrowLeftRight size={15} /></button>}</>, <b key="r">{fmt(get)} {a.ticker}</b>],
            more && ["Arrives", dest.net?.eta ?? "At once"],
            more && ["Minimum", min ? `${min} ${a.ticker}` : "None"],
            more && ["Left today", "$100,000 of $100,000"],
          ]}
        />
        {!known && have >= min && <Note>You haven’t withdrawn to this address recently. Try a small amount first to make sure the address is right. <button type="button" onClick={() => (setExact(false), setRaw(String(min)))}>Minimum amount</button></Note>}
        <button type="button" className={s.sendMore} aria-expanded={more} aria-label={more ? "Fewer details" : "More details"} onClick={() => (setMore(!more), setTyping(more))}><ChevronDown size={20} /></button>
      </form>
      {timing && (
        <Sheet title="How Often" onClose={() => setTiming(false)}>
          <Group footer="A repeated withdrawal is prepared on its day and waits for you. Nothing leaves until you confirm it.">
            {(Object.keys(REPEAT) as Repeat[]).map((r) => <Row key={r} title={REPEAT[r]} checked={r === repeat} onClick={() => (onRepeat(r), setTiming(false))} />)}
          </Group>
        </Sheet>
      )}
    </TaskPage>
  );
}

/** Where it goes, in full, and that it can be changed */
function DestBox({ dest, onEdit }: { dest: Dest; onEdit: () => void }) {
  const chevron = <ChevronRight className={s.rowChevron} size={16} strokeWidth={2.4} aria-hidden />;
  return (
    <div className={s.sendBox}>
      {dest.net && <button type="button" onClick={onEdit}><NetMark net={dest.net} size={24} /><span><em>Network</em><b>{dest.net.name}</b></span>{chevron}<i className={s.sendTip}>Make sure the network is right</i></button>}
      <button type="button" onClick={onEdit}>
        {dest.person ? <Avatar name={dest.person.name} size={24} tone={dest.person.tone} /> : <UserRound size={22} aria-hidden />}
        <span><em>{dest.person ? dest.name : "Address"}</em><b className={s.addrFull}><Address v={dest.to} /></b></span>
        {chevron}
      </button>
    </div>
  );
}

function StatusFoot({ onHistory, onClose }: { onHistory?: () => void; onClose: () => void }) {
  const { set } = useStore();
  return <>{onHistory && <Pill block onClick={onHistory}>View History</Pill>}<Pill kind="plain" block onClick={() => (set({ tab: "home", asset: null }), onClose())}>Home</Pill></>;
}

/** The last look: what arrives, on which network, to whom. Tap any of them to change it. A slide, not a tap, because it can't be undone */
function ConfirmStep({ checking, nav, w, coin, dest, sum, repeat, onEdit, onNext }: { checking: boolean; nav: Nav; w: Wallet; coin: string; dest: Dest; sum: Sum; repeat: Repeat; onEdit: (step: "to" | "amount") => void; onNext: () => void }) {
  const a = assetById(coin);
  return (
    <TaskPage
      {...nav}
      title="Confirm Order"
      foot={
        <>
          <p className={s.sendWarn}>{dest.net ? "Make sure the address is right and on the same network. " : "Make sure it goes to the right person. "}Transactions can’t be undone.</p>
          <SlideConfirm waiting={checking} label="Slide to confirm" onConfirm={onNext} />
        </>
      }
    >
      <div className={s.sendHero}>
        <h3>Receive {fmt(sum.get)} {a.ticker}</h3>
        <span>≈ {money(sum.get * a.price)}</span>
      </div>
      <DestBox dest={dest} onEdit={() => onEdit("to")} />
      <Facts rows={[["Withdraw amount", <button key="a" type="button" className={s.factPick} onClick={() => onEdit("amount")}>{fmt(sum.out)} {a.ticker}</button>], ["Network fee", dest.net ? `−${fmt(dest.net.fee)} ${a.ticker}` : "None"], ["Recipient gets", <b key="g">{fmt(sum.get)} {a.ticker}</b>], ["From", w.name], repeat !== "once" && ["Repeats", REPEAT[repeat]]]} />
    </TaskPage>
  );
}

/** Money on its way out: the same last look, slide and passkey as for coins. `send` is what happens once the passkey agrees */
export type CashOrder = { out: string; get: string; fee: string; /** What it is for, as typed */ note?: string; rate?: string; from: Option; to: Option; eta: string; wait: boolean; person: boolean; send: () => void };

export function CashCheck({ order: o, onBack, onClose }: { order: CashOrder; onBack: () => void; onClose: () => void }) {
  const [checking, setChecking] = useState(false);
  const [sentOff, setSentOff] = useState(false);
  if (sentOff)
    return (
      <TaskPage end onBack={onClose} foot={<Pill block onClick={onClose}>Done</Pill>}>
        <Outcome state={o.wait ? "wait" : "done"} title={o.wait ? "Payment is processing" : "Money sent"} amount={o.get}>{o.wait ? <>Usual time: {o.eta}. It goes to <b>{o.to.title}</b>.</> : <>It’s with <b>{o.to.title}</b> now.</>}</Outcome>
      </TaskPage>
    );
  return (
    <>
      <TaskPage title="Confirm Order" onBack={onBack} foot={<><p className={s.sendWarn}>Make sure it goes to the right {o.person ? "person" : "account"}. Transactions can’t be undone.</p><SlideConfirm waiting={checking} label="Slide to confirm" onConfirm={() => setChecking(true)} /></>}>
        <div className={s.sendHero}><h3>{o.person ? "Send" : "Receive"} {o.get}</h3></div>
        <div className={s.routeWrap}><div className={s.route}><RouteRow label="From" option={o.from} onClick={onBack} /><RouteRow label="To" option={o.to} onClick={onBack} /></div></div>
        <Facts rows={[[o.person ? "You send" : "Withdraw amount", <button key="a" type="button" className={s.factPick} onClick={onBack}>{o.out}</button>], ["Fee", o.fee === "None" ? o.fee : `−${o.fee}`], !!o.note && ["Purpose", o.note], !!o.rate && ["Rate", o.rate], [o.person ? "Recipient gets" : "You get", <b key="g">{o.get}</b>], ["Arrives", o.eta]]} />
      </TaskPage>
      {checking && <PasskeySheet verb={o.person ? "send" : "withdraw"} what={o.out} onPass={() => (o.send(), setChecking(false), setSentOff(true))} onClose={() => setChecking(false)} />}
    </>
  );
}

/** The passkey: a page that says what it is for, and over it the system asks for a face, so nobody approves something they did not start */
export function PasskeySheet({ what, verb = "withdraw", onPass, onClose }: { what: string; verb?: string; onPass: () => void; onClose: () => void }) {
  const [scan, setScan] = useState<"idle" | "scan" | "ok" | "off">("idle");
  const [open, setOpen] = useState(true);
  const pass = useRef(onPass);
  pass.current = onPass;
  useEffect(() => {
    if (scan === "off") return;
    const t = setTimeout(() => (scan === "idle" ? setScan("scan") : scan === "scan" ? setScan("ok") : pass.current()), scan === "idle" ? 900 : scan === "scan" ? 2000 : 800);
    return () => clearTimeout(t);
  }, [scan]);
  return (
    <Sheet title="Security Check" onClose={onClose}>
      <div className={s.check}>
        <div className={s.checkWhat}>
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><b>You’re trying to <em>{verb}</em></b><ChevronDown size={20} aria-hidden /></button>
          {open && <span>Amount<b>{what}</b></span>}
          {open && <p>Didn’t start this? Stop and close this page.</p>}
        </div>
        <h3>Verify with a Passkey</h3>
        <p>Your device may ask for a fingerprint, your face or the screen lock.</p>
        <svg viewBox="0 0 120 120" width={120} height={120} fill="none" stroke="currentColor" strokeWidth={2.6} aria-hidden>
          <path d="M17 88a46 46 0 1 1 86 0" /><path d="M33 88c3-12 14-18 27-18s24 6 27 18" /><rect x={14} y={88} width={92} height={24} rx={3} /><path d="M27 100h15M52 100h16M78 100h15" /><circle cx={60} cy={50} r={12} fill="var(--ss-warn)" stroke="none" />
        </svg>
        <span className={s.checkWait} role="status">{scan === "off" ? <Pill size="m" onClick={() => setScan("scan")}>Try Again</Pill> : <><i aria-hidden><u /><u /><u /><u /></i>{scan === "ok" ? "Verified" : "Verifying with Passkey"}</>}</span>
      </div>
      {(scan === "scan" || scan === "ok") && (
        <Sheet title="Sign In" onClose={() => setScan((x) => (x === "ok" ? x : "off"))}>
          <div className={s.passkey}><span>{scan === "ok" ? <Check size={44} /> : <ScanFace size={52} />}</span><p>Use Face ID to confirm with your StockScoop passkey</p></div>
        </Sheet>
      )}
    </Sheet>
  );
}

/** Where a withdrawal is: on its way until the network confirms, then done, by itself. From the history it opens with everything about it */
function StatusStep({ nav, x, full, onHistory }: { nav: Nav; x: Sent; full?: boolean; onHistory?: () => void }) {
  const { s: st } = useStore();
  const a = assetById(x.asset);
  const net = NETS[x.asset].find((n) => n.id === x.net);
  const amount = `${x.qty.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 })} ${a.ticker}`;
  return (
    <TaskPage {...nav} end={!full} title={full ? "Withdrawal Details" : undefined} foot={onHistory && <StatusFoot onHistory={onHistory} onClose={nav.onBack} />}>
      <Outcome state={x.done ? "done" : "wait"} title={x.done ? "Withdrawal completed" : "Payment is processing"} amount={amount}>
        {x.done ? <>It reached <b>{x.name}</b>.</> : <>Expected completion time: <b>{today()}, {net?.by}</b>.<br />You’ll get an email once the withdrawal is complete.</>}
        {x.repeat && <><br />Next {x.repeat} we’ll prepare it again and ask you to confirm.</>}
      </Outcome>
      {full && (
        <Facts
          rows={[
            ["To", x.name],
            net && ["Network", net.name],
            ["Network fee", x.fee ? `${fmt(x.fee)} ${a.ticker}` : "None"],
            ["Received", `${fmt(roundQty(x.qty - x.fee))} ${a.ticker}`],
            ["Wallet", st.wallets.find((w) => w.id === x.from)?.name ?? "Removed account"],
            ["Date", x.when],
          ]}
        />
      )}
    </TaskPage>
  );
}
