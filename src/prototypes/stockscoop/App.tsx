"use client";

import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, ArrowUpRight, Bell, BellOff, ChartCandlestick, ChartLine, ChevronRight, House, KeyRound, LayoutGrid, Moon, Newspaper, Plus, RefreshCw, Search, Settings, Share, ShieldCheck, Sparkles, Star, Wallet as WalletIcon, X, ListFilter, BadgeCheck } from "lucide-react";
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ABOUT, ASSETS, MARKET, NEWS, RANGES, reaction, RANGE_SEED, RANGE_TREND, assetById, candles, money, moved, series, type Asset, type News, type Range } from "./data";
import { useStore, type AssetShow, type MoverMode, type NewsGroup, type Tab, type Theme, type Wallet, type WalletType } from "./store";
import { AppIcon, CandleChart, Change, Chip, Confirm, Field, Glass, GlassGroup, GlassIcon, Group, LayerHost, LineChart, Mark, NavBar, Page, Pill, PushPage, Rail, Row, Segmented, Sheet, Sparkline, Toggle, cx, useToast } from "./ui";
import s from "./stockscoop.module.css";

/* ---------- shared rows ---------- */

/** A row for an asset. Held ones show what the position is worth, or the price, as set in Settings; the line under says the other */
function AssetRow({ a, onOpen, held }: { a: Asset; onOpen: () => void; held?: boolean }) {
  const { s: st } = useStore();
  const unit = a.kind === "Crypto" ? a.ticker : "shares";
  const byValue = !!held && st.assetShow === "value";
  return (
    <button type="button" className={s.assetRow} onClick={onOpen}>
      <Mark mark={a.mark} color={a.color} />
      <span className={s.assetName}>
        <b>{a.ticker}</b>
        <span>{held ? `${a.qty} ${unit} · ${byValue ? money(a.price, 0) : money(a.qty * a.price, 0)}` : a.name}</span>
      </span>
      <Sparkline data={moved(a.seed, 28, a.price, a.change)} up={a.change >= 0} />
      <span className={s.assetPrice}>
        <b>{byValue ? money(a.qty * a.price) : money(a.price)}</b>
        <Change value={a.change} filled />
      </span>
    </button>
  );
}

function NewsCard({ n, onOpen, compact }: { n: News; onOpen: () => void; compact?: boolean }) {
  const a = assetById(n.asset);
  return (
    <button type="button" className={cx(s.newsCard, compact && s.newsCompact)} onClick={onOpen}>
      <span className={s.newsTop}>
        <span className={s.prio} data-p={n.priority}>{n.priority}</span>
        <Mark mark={a.mark} color={a.color} size={18} />
        <b>{a.ticker}</b>
        <span className={s.newsMeta}>{n.channel} · {n.ago}</span>
      </span>
      <span className={s.newsTitle}>{n.title}</span>
      {!compact && <span className={s.newsBody}>{n.body}</span>}
      <span className={s.newsTags}>
        {n.tags.map((t) => <span key={t} className={s.hash}>#{t}</span>)}
        <span className={s.similarLink}>Similar period <ChevronRight size={13} strokeWidth={2.6} /></span>
      </span>
    </button>
  );
}

/* ---------- wallets ---------- */

const walletValue = (w: Wallet) => w.assets.reduce((n, id) => { const a = assetById(id); return n + a.qty * a.price; }, 0);
const walletDay = (w: Wallet) => w.assets.reduce((n, id) => { const a = assetById(id); return n + (a.qty * a.price * a.change) / (100 + a.change); }, 0);
/** Cash a wallet can move: brokers keep a little, the bank holds the salary, crypto wallets are watch-only */
const walletCash = (w: Wallet) => (w.type === "bank" ? 2400 : w.type === "card" ? Math.round(walletValue(w) * 0.03) : 0);
const canMove = (w: Wallet) => w.type === "card" || w.type === "bank";
const holdingsOf = (ws: Wallet[]) => [...new Set(ws.flatMap((w) => w.assets))].map(assetById).filter((a) => a.qty > 0);
const totalOf = (ws: Wallet[]) => ws.reduce((n, w) => n + walletValue(w), 0);
const dayOf = (ws: Wallet[]) => ws.reduce((n, w) => n + walletDay(w), 0);

/** One rule for what the app may do, said the same way everywhere */
const READ_ONLY = "StockScoop reads balances and positions and never trades. Cash moves only between your linked brokers and bank.";
const WATCH_ONLY = "Watch-only: StockScoop reads the balance from the public address. It never asks for keys.";

/** A wallet drawn small, by what it is: a card for accounts, a device for cold storage, a key for app wallets */
function WalletArt({ w }: { w: Pick<Wallet, "type" | "bg" | "mark" | "last4"> }) {
  if (w.type === "cold")
    return (
      <span className={s.artCold} style={{ background: w.bg }} aria-hidden>
        <i />
        <b />
      </span>
    );
  if (w.type === "hot")
    return (
      <span className={s.artHot} style={{ background: w.bg }} aria-hidden>
        <KeyRound size={16} strokeWidth={2.2} />
      </span>
    );
  return (
    <span className={s.walletArtCard} style={{ background: w.bg }} aria-hidden>
      <i />
      <b>{w.mark}</b>
      <em>··{w.last4}</em>
    </span>
  );
}

/** Everything you own as one number, straight on the page: the total is not a wallet, so it is not drawn as a card */
function Total({ label, value, note, children }: { label: string; value: string; note?: ReactNode; children?: ReactNode }) {
  const [whole, cents] = value.split(".");
  return (
    <div className={s.total}>
      <span className={s.totalLabel}>{label}</span>
      <b>{whole}{cents && <small>.{cents}</small>}</b>
      {note && <span className={s.totalNote}>{note}</span>}
      {children}
    </div>
  );
}

function AllWallets({ children }: { children?: ReactNode }) {
  const { s: st } = useStore();
  const day = dayOf(st.wallets);
  return <Total label={`All wallets · ${st.wallets.length}`} value={money(totalOf(st.wallets))} note={<Change value={day} text={`${money(Math.abs(day))} today`} />}>{children}</Total>;
}

/** The head of Home: the total first, then each wallet's card to the side. Tap a card for that wallet */
function HomeRail({ front, setFront, locked, onVerify, onOpen }: { front: number; setFront: (i: number) => void; locked: "none" | "pending" | null; onVerify: () => void; onOpen: (id: string) => void }) {
  const { s: st } = useStore();
  if (locked)
    return (
      <Total label="Portfolio" value="$ — —" note={locked === "pending" ? "Your total shows up here once you’re verified." : "Verify once, then connect a wallet to see your total."}>
        {locked === "pending" ? <span className={s.reviewTag}>In review</span> : <Pill size="s" kind="glass" onClick={onVerify}>Verify Identity</Pill>}
      </Total>
    );
  return (
    <Rail index={front} onIndex={setFront} label="Wallets" labels={["All wallets", ...st.wallets.map((w) => w.name)]} className={s.homeRail}>
      <AllWallets>
        <Pill size="s" kind="glass" onClick={() => onOpen("all")}>All Wallets</Pill>
      </AllWallets>
      {st.wallets.map((w, i) => (
        <button key={w.id} type="button" className={s.wCard} style={{ background: w.bg }} aria-label={`${w.name}, ${money(walletValue(w))}. Open`} onClick={() => onOpen(w.id)}>
          <span className={s.wCardTop}>
            <b>{w.name}</b>
            <span className={s.wCardMark}>{w.mark}</span>
          </span>
          <span className={s.wCardValue}>{money(walletValue(w))}</span>
          <span className={s.wCardSub}>
            <Change value={walletDay(w)} text={`${money(Math.abs(walletDay(w)))} today`} />
          </span>
          <span className={s.wCardFoot}>
            <span>{w.assets.length ? `${w.kind} · ${w.assets.length} ${w.assets.length === 1 ? "asset" : "assets"}` : `${w.kind} · no assets yet`}</span>
            {!!w.assets.length && <Sparkline data={moved(53 + i * 4, 28, walletValue(w), (walletDay(w) / (walletValue(w) - walletDay(w))) * 100)} up={walletDay(w) >= 0} w={96} h={30} />}
          </span>
        </button>
      ))}
    </Rail>
  );
}

const WALLET_TYPES: { id: WalletType; label: string; kind: string }[] = [
  { id: "card", label: "Broker", kind: "Brokerage account" },
  { id: "bank", label: "Bank", kind: "Bank account" },
  { id: "hot", label: "Hot Wallet", kind: "Self-custody app" },
  { id: "cold", label: "Cold Wallet", kind: "Hardware · offline" },
];
const SWATCHES = [
  "linear-gradient(135deg, #3a3d45, #121316)",
  "linear-gradient(135deg, #b58a94, #8a6a85 45%, #5f6aa6)",
  "linear-gradient(135deg, #5b7cff, #1c2fb0)",
  "linear-gradient(135deg, #2fc28a, #0f6b4a)",
  "linear-gradient(135deg, #d9a21b, #8a6406)",
  "linear-gradient(135deg, #8b6cff, #4a2fb8)",
];
const NETWORKS = ["Bitcoin", "Ethereum", "Solana"] as const;
const SAMPLE_ADDRESS: Record<(typeof NETWORKS)[number], string> = { Bitcoin: "bc1q9h7…x4kz", Ethereum: "0x8f3a…c41e", Solana: "7xKX…9pQm" };

/** Add a wallet by hand: what it is, what to call it, how to read it (account number, IBAN or a public address), its colour */
function AddWallet({ onClose, onAdded }: { onClose: () => void; onAdded: (w: Wallet) => void }) {
  const { set } = useStore();
  const [type, setType] = useState<WalletType>("card");
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [net, setNet] = useState<(typeof NETWORKS)[number]>("Bitcoin");
  const [addr, setAddr] = useState("");
  const [bg, setBg] = useState(SWATCHES[0]);
  const crypto = type === "hot" || type === "cold";
  const meta = WALLET_TYPES.find((x) => x.id === type)!;
  const shown = name.trim() || meta.label;
  const digits = number.replace(/\s/g, "");
  const last4 = digits.slice(-4);
  const numberError = !crypto && number && (type === "bank" ? digits.length < 15 && "An IBAN has at least 15 characters" : last4.length < 4 && "Enter at least the last 4 digits");
  const addrError = crypto && addr && addr.replace(/\s/g, "").length < 8 && "This doesn’t look like a full address";
  const ok = name.trim() && (crypto ? addr && !addrError : digits && !numberError);
  const add = () => {
    const w: Wallet = { id: `w${Date.now()}`, name: name.trim(), kind: crypto ? `${meta.kind} · ${net}` : meta.kind, type, mark: name.trim()[0].toUpperCase(), bg, last4: crypto ? undefined : last4, assets: [] };
    set((p) => ({ wallets: [...p.wallets, w] }));
    onAdded(w);
  };
  return (
    <Sheet title="Add Wallet" onClose={onClose} trailing={<Pill size="s" disabled={!ok} onClick={add}>Add</Pill>}>
      <div className={s.walletPreview} style={{ background: bg }}>
        <span className={s.wCardTop}>
          <b>{shown}</b>
          <span className={s.walletPreviewArt}><WalletArt w={{ type, bg: "rgb(255 255 255 / 18%)", mark: shown[0].toUpperCase(), last4: last4 || "0000" }} /></span>
        </span>
        <span className={s.walletPreviewNo}>{crypto ? addr || `${net} address` : `···· ···· ···· ${last4 || "····"}`}</span>
        <span className={s.wCardSub}>{crypto ? `${meta.kind} · ${net}` : meta.kind}</span>
      </div>
      <div className={s.chipRow} role="radiogroup" aria-label="Wallet type">
        {WALLET_TYPES.map((x) => <Chip key={x.id} role="radio" selected={type === x.id} onClick={() => setType(x.id)}>{x.label}</Chip>)}
      </div>
      <div className={s.formStack}>
        <Field label="Name" value={name} onChange={setName} placeholder={type === "bank" ? "e.g. Salary account" : crypto ? "e.g. Savings BTC" : "e.g. My broker"} />
        {crypto ? (
          <>
            <div className={s.chipRow} style={{ padding: 0 }} role="radiogroup" aria-label="Network">
              {NETWORKS.map((n) => <Chip key={n} role="radio" selected={net === n} onClick={() => setNet(n)}>{n}</Chip>)}
            </div>
            <Field label={type === "cold" ? "Public key or address (never the seed phrase)" : "Public address"} value={addr} onChange={setAddr} placeholder="Paste an address" mono error={addrError || undefined} />
            <button type="button" className={s.pasteBtn} onClick={() => setAddr(SAMPLE_ADDRESS[net])}>Paste from Clipboard</button>
          </>
        ) : (
          <Field label={type === "bank" ? "IBAN" : "Account number"} value={number} onChange={setNumber} placeholder={type === "bank" ? "PL61 1090 1014 0000 0712 1981 2874" : "Last 4 digits"} mono error={numberError || undefined} />
        )}
        <span className={s.formHead}>Colour</span>
        <div className={s.swatches} role="radiogroup" aria-label="Colour">
          {SWATCHES.map((c, i) => <button key={c} type="button" role="radio" aria-checked={bg === c} aria-label={`Colour ${i + 1}`} style={{ background: c }} onClick={() => setBg(c)} />)}
        </div>
        <span className={s.formHint}>{crypto ? WATCH_ONLY : READ_ONLY}</span>
      </div>
    </Sheet>
  );
}

/** A wallet's card drawn large: its kind, its total and today's move */
function WalletPreview({ w }: { w: Wallet }) {
  return (
    <div className={s.walletPreview} style={{ background: w.bg }}>
      <span className={s.wCardTop}>
        <b>{w.kind}</b>
        <span className={s.walletPreviewArt}><WalletArt w={{ ...w, bg: "rgb(255 255 255 / 18%)" }} /></span>
      </span>
      <span className={s.wCardValue}>{money(walletValue(w))}</span>
      <span className={s.wCardSub}>{w.assets.length ? <Change value={walletDay(w)} text={`${money(Math.abs(walletDay(w)))} today`} /> : "No assets yet"}</span>
    </div>
  );
}

/** One wallet's stats: what it holds, what moved, how it's connected; rename or remove it. On a sheet, opening an asset closes the sheet;
 *  on a page it doesn't (`stay`), so Back returns to the wallet */
function WalletBody({ id, onClose, stay }: { id: string; onClose: () => void; stay?: boolean }) {
  const { s: st, set } = useStore();
  const w = st.wallets.find((x) => x.id === id);
  const [removing, setRemoving] = useState(false);
  const [toast, show] = useToast();
  if (!w) return null;
  const crypto = w.type === "hot" || w.type === "cold";
  const acts = st.activity.filter((a) => a.wallet === w.id);
  const rename = (name: string) => set((p) => ({ wallets: p.wallets.map((x) => (x.id === w.id ? { ...x, name, mark: (name.trim()[0] ?? x.mark).toUpperCase() } : x)) }));
  return (
    <>
      <Group header="Holdings" footer={w.assets.length ? undefined : crypto ? "Coins sent to this address show up here at the next sync." : "Positions bought in this account show up here at the next sync."}>
        {w.assets.length ? holdingsOf([w]).map((a) => <AssetRow key={a.id} a={a} held onOpen={() => (stay || onClose(), set({ asset: a.id }))} />) : <div className={s.empty}><p>Nothing here yet.</p></div>}
      </Group>
      {!!acts.length && (
        <Group header="Recent activity">
          {acts.map((a) => <Row key={a.id} lead={<ArrowLeftRight size={18} />} title={a.text} sub={a.when} />)}
        </Group>
      )}
      <Group header="Connection" footer={crypto ? WATCH_ONLY : READ_ONLY}>
        <Row lead={<RefreshCw size={18} />} title="Sync Now" sub="Last synced just now" onClick={() => show(`${w.name} is up to date`)} />
        <Row lead={<WalletIcon size={18} />} title={crypto ? "Address" : "Account"} trail={<span className={s.mono}>{crypto ? SAMPLE_ADDRESS.Bitcoin : `···· ${w.last4}`}</span>} />
      </Group>
      <div className={s.formStack}>
        <Field label="Name" value={w.name} onChange={rename} error={w.name.trim() ? undefined : "A wallet needs a name"} />
      </div>
      <Group>
        <Row title="Remove Wallet" destructive onClick={() => setRemoving(true)} />
      </Group>
      {removing && (
        <Confirm
          title={`Remove “${w.name}”?`}
          message="StockScoop stops reading it. Nothing changes at the broker or on the chain."
          action="Remove"
          onCancel={() => setRemoving(false)}
          onConfirm={() => (set((p) => ({ wallets: p.wallets.filter((x) => x.id !== w.id) })), onClose())}
        />
      )}
      {toast}
    </>
  );
}

/** One wallet on its own sheet: the card, then its stats */
function WalletSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { s: st } = useStore();
  const w = st.wallets.find((x) => x.id === id);
  if (!w) return null;
  return (
    <Sheet title={w.name || "Wallet"} onClose={onClose}>
      <WalletPreview w={w} />
      <WalletBody id={id} onClose={onClose} />
    </Sheet>
  );
}

/** The card opened: swipe sideways through the total and each wallet, or add one at the end. Under the card, that card's stats */
function CardDetail({ start, onClose, onAdded }: { start: string; onClose: () => void; onAdded: (w: Wallet) => void }) {
  const { s: st, set } = useStore();
  const ids = ["all", ...st.wallets.map((w) => w.id)];
  const [idx, setIdx] = useState(Math.max(0, ids.indexOf(start)));
  const [adding, setAdding] = useState(false);
  const cur = ids[idx];
  const w = st.wallets.find((x) => x.id === cur);
  return (
    <Sheet title={cur === "all" ? "All wallets" : cur ? w?.name || "Wallet" : "New wallet"} onClose={onClose}>
      <Rail index={idx} onIndex={setIdx} label="Wallet cards" labels={["All wallets", ...st.wallets.map((x) => x.name)]} className={s.cardRail}>
        <AllWallets />
        {st.wallets.map((x) => <WalletPreview key={x.id} w={x} />)}
        <button type="button" className={s.railAdd} onClick={() => setAdding(true)}>
          <Plus size={22} strokeWidth={2.4} />
          Add Wallet
        </button>
      </Rail>
      {cur === "all" && (
        <>
          <Group header="Holdings">
            {holdingsOf(st.wallets).length ? (
              holdingsOf(st.wallets).map((a) => <AssetRow key={a.id} a={a} held onOpen={() => (onClose(), set({ asset: a.id }))} />)
            ) : (
              <div className={s.empty}><p>Nothing here yet.</p></div>
            )}
          </Group>
          <Group header="Your wallets" footer={READ_ONLY}>
            {st.wallets.map((x) => (
              <Row key={x.id} lead={<WalletArt w={x} />} title={x.name} sub={x.kind} trail={money(walletValue(x), 0)} chevron onClick={() => setIdx(ids.indexOf(x.id))} />
            ))}
          </Group>
        </>
      )}
      {w && <WalletBody id={w.id} onClose={onClose} />}
      {adding && (
        <AddWallet
          onClose={() => setAdding(false)}
          onAdded={(nw) => {
            setAdding(false);
            onAdded(nw);
            setIdx(ids.length); // the new card takes the place of the Add card
          }}
        />
      )}
    </Sheet>
  );
}

/** Settings → Wallets: each with its total; tap one for its page. Adding one is a task of its own, so that is the sheet */
function WalletsPage({ onBack }: { onBack: () => void }) {
  const { s: st } = useStore();
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [toast, show] = useToast();
  const w = st.wallets.find((x) => x.id === open);
  return (
    <PushPage title="Wallets" onBack={onBack} trailing={<GlassIcon label="Add wallet" onClick={() => setAdding(true)}><Plus size={20} /></GlassIcon>}>
      <Total label="Total" value={money(totalOf(st.wallets))} />
      <Group header="Your wallets" footer={READ_ONLY}>
        {st.wallets.map((x) => (
          <Row
            key={x.id}
            lead={<WalletArt w={x} />}
            title={x.name}
            sub={x.assets.length ? `${x.kind} · ${x.assets.map((id) => assetById(id).ticker).join(", ")}` : `${x.kind} · no assets yet`}
            trail={money(walletValue(x), 0)}
            chevron
            onClick={() => setOpen(x.id)}
          />
        ))}
        {!st.wallets.length && <div className={s.empty}><p>No wallets yet. Add the first one.</p></div>}
      </Group>
      {w && (
        <PushPage title={w.name || "Wallet"} onBack={() => setOpen(null)}>
          <WalletPreview w={w} />
          <WalletBody id={w.id} onClose={() => setOpen(null)} stay />
        </PushPage>
      )}
      {adding && <AddWallet onClose={() => setAdding(false)} onAdded={(nw) => (setAdding(false), show(`${nw.name} added`))} />}
      {toast}
    </PushPage>
  );
}

/* ---------- money: only between linked brokers and the bank ---------- */

type MoveKind = "deposit" | "withdraw" | "transfer";
const MONEY: { id: MoveKind; label: string; icon: ReactNode }[] = [
  { id: "deposit", label: "Deposit", icon: <ArrowDownToLine size={22} /> },
  { id: "withdraw", label: "Withdraw", icon: <ArrowUpFromLine size={22} /> },
  { id: "transfer", label: "Transfer", icon: <ArrowLeftRight size={22} /> },
];

function AccountRow({ w, checked, onClick }: { w: Wallet; checked?: boolean; onClick?: () => void }) {
  return <Row lead={<WalletArt w={w} />} title={w.name} sub={`${money(walletCash(w), 0)} cash`} checked={checked} onClick={onClick} />;
}

/** Deposit, withdraw or move cash: the amount, where from and where to, and one button that says exactly what happens.
 *  Crypto wallets are watch-only, so they never appear here */
function MoneySheet({ kind, onClose, onDone }: { kind: MoveKind; onClose: () => void; onDone: (text: string, wallet: string) => void }) {
  const { s: st } = useStore();
  const label = MONEY.find((x) => x.id === kind)!.label;
  const brokers = st.wallets.filter((w) => w.type === "card");
  const bank = st.wallets.find((w) => w.type === "bank") ?? ({ id: "pko", name: "PKO Bank ··7305", kind: "Bank account", type: "bank", mark: "€", last4: "7305", bg: "linear-gradient(135deg, #b58a94, #8a6a85)", assets: [] } as Wallet);
  const sources = kind === "deposit" ? [bank] : brokers;
  const [fromId, setFrom] = useState(sources[0]?.id ?? "");
  const from = sources.find((w) => w.id === fromId) ?? sources[0];
  const targets = kind === "deposit" ? brokers : kind === "withdraw" ? [bank] : st.wallets.filter((w) => canMove(w) && w.id !== from?.id);
  const [toId, setTo] = useState(targets[0]?.id ?? "");
  const to = targets.find((w) => w.id === toId) ?? targets[0];
  const [raw, setRaw] = useState("500");
  const amount = Number(raw.replace(/[^\d.]/g, "")) || 0;
  if (!brokers.length)
    return (
      <Sheet title={label} detent="medium" onClose={onClose}>
        <div className={s.empty}>
          <p>Money moves between brokers and your bank. Add a broker first; crypto wallets are watch-only.</p>
        </div>
      </Sheet>
    );
  const short = from && amount > walletCash(from);
  const ok = from && to && amount > 0 && !short;
  return (
    <Sheet title={label} detent="large" onClose={onClose}>
      <div className={s.amount}>
        <label className={s.amountInput} style={{ "--len": Math.max(raw.length, 1) } as CSSProperties}>
          <span>$</span>
          <input value={raw} onChange={(e) => setRaw(e.target.value)} inputMode="decimal" aria-label="Amount" />
        </label>
        <div className={s.amountChips} role="radiogroup" aria-label="Quick amounts">
          {[100, 500, 1000].map((v) => <Chip key={v} role="radio" selected={amount === v} onClick={() => setRaw(String(v))}>{money(v, 0)}</Chip>)}
        </div>
        {short && <p className={s.amountError}>Not enough cash in {from.name}: {money(walletCash(from), 0)} available</p>}
      </div>
      <Group header="From">
        {sources.map((w) => <AccountRow key={w.id} w={w} checked={sources.length > 1 ? w.id === from?.id : undefined} onClick={sources.length > 1 ? () => setFrom(w.id) : undefined} />)}
      </Group>
      <Group header="To" footer={kind === "transfer" ? "Between your own accounts. Usually a few minutes." : "Bank transfers arrive in 1–2 business days. No fee."}>
        {targets.map((w) => <AccountRow key={w.id} w={w} checked={targets.length > 1 ? w.id === to?.id : undefined} onClick={targets.length > 1 ? () => setTo(w.id) : undefined} />)}
      </Group>
      <div className={s.padded} style={{ padding: "4px 16px 24px" }}>
        <Pill block disabled={!ok} onClick={() => onDone(`${label} ${money(amount, 0)} · ${from.name} → ${to.name}`, kind === "deposit" ? to.id : from.id)}>
          {label} {money(amount, 0)}
        </Pill>
      </div>
    </Sheet>
  );
}

/* ---------- Home: a wallet of accounts, then the overall picture, my assets or news ---------- */

/** The picture of your own money: the totals, where it lives, what moved today */
function OverallPicture({ onVerify, onWallet }: { onVerify: () => void; onWallet: (id: string) => void }) {
  const { s: st, set } = useStore();
  if (st.kyc !== "verified")
    return (
      <div className={s.empty}>
        <p>{st.kyc === "pending" ? "Your documents are in review. The overall picture shows up once you’re verified." : "Verify and connect a wallet to see the overall picture."}</p>
        {st.kyc === "none" && <Pill size="m" onClick={onVerify}>Verify Identity</Pill>}
      </div>
    );
  const held = holdingsOf(st.wallets);
  if (!held.length) return <div className={s.empty}><p>Your wallets are empty. Positions show up here after the next sync.</p></div>;
  const total = totalOf(st.wallets);
  const day = dayOf(st.wallets);
  const ret = held.reduce((n, a) => n + (a.price - a.avg) * a.qty, 0);
  const sorted = [...held].sort((a, b) => b.change - a.change);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  const pctOf = (v: number) => `${total ? ((v / total) * 100).toFixed(0) : 0}%`;
  return (
    <div className={s.overall}>
      <div className={s.overallStats}>
        <span><em>Today</em><Change value={day} text={money(Math.abs(day))} /></span>
        <span><em>Return</em><Change value={ret} text={money(Math.abs(ret), 0)} /></span>
        <span><em>Assets</em><b>{held.length}</b></span>
      </div>
      <Group header="By wallet">
        {st.wallets.map((w) => <Row key={w.id} lead={<WalletArt w={w} />} title={w.name} sub={w.kind} trail={<span className={s.allocTrail}><b>{pctOf(walletValue(w))}</b>{money(walletValue(w), 0)}</span>} onClick={() => onWallet(w.id)} />)}
      </Group>
      <Group header="Today">
        <Row lead={<Mark mark={best.mark} color={best.color} size={32} />} title={`Best: ${best.ticker}`} trail={<Change value={best.change} filled />} chevron onClick={() => set({ asset: best.id })} />
        {worst.id !== best.id && <Row lead={<Mark mark={worst.mark} color={worst.color} size={32} />} title={`Worst: ${worst.ticker}`} trail={<Change value={worst.change} filled />} chevron onClick={() => set({ asset: worst.id })} />}
      </Group>
    </div>
  );
}

type MarketSort = "cap" | "vol" | "change";
const MKT_SORTS: { value: MarketSort; label: string }[] = [
  { value: "cap", label: "Market cap" },
  { value: "vol", label: "Volume" },
  { value: "change", label: "24h" },
];
const billions = (b: number | null) => (b === null ? "—" : b >= 1000 ? `$${(b / 1000).toFixed(2)}T` : `$${b}B`);

/** The market as an exchange lists it: every asset with its price, today's move, market cap and volume. Sort by any of them */
function MarketTable({ onOpen }: { onOpen: (id: string) => void }) {
  const [sort, setSort] = useState<MarketSort>("cap");
  const key = (a: Asset) => (sort === "change" ? a.change : (MARKET[a.id][sort] ?? -1));
  const rows = [...ASSETS].sort((a, b) => key(b) - key(a));
  return (
    <Group header="Market">
      <div className={s.mktBox}>
        <div className={s.chipRow} role="radiogroup" aria-label="Sort market by">
          {MKT_SORTS.map((x) => <Chip key={x.value} role="radio" selected={sort === x.value} onClick={() => setSort(x.value)}>{x.label}</Chip>)}
        </div>
        <div className={s.mktCols} aria-hidden>
          <span>Name</span>
          <span>Price</span>
          <span>24h</span>
          <span>Mkt cap</span>
        </div>
        {rows.map((a) => (
          <button key={a.id} type="button" className={s.mktRow} onClick={() => onOpen(a.id)}>
            <span className={s.mktName}>
              <Mark mark={a.mark} color={a.color} size={28} />
              <span>
                <b>{a.ticker}</b>
                <em>{a.name}</em>
              </span>
            </span>
            <span className={s.mktNum}>{money(a.price)}</span>
            <span className={s.mktNum}><Change value={a.change} /></span>
            <span className={s.mktNum}>{billions(MARKET[a.id].cap)}</span>
          </button>
        ))}
      </div>
    </Group>
  );
}

/** The Overall tab: your picture first, then the market */
function Overall({ onVerify, onWallet }: { onVerify: () => void; onWallet: (id: string) => void }) {
  const { set } = useStore();
  return (
    <>
      <OverallPicture onVerify={onVerify} onWallet={onWallet} />
      <MarketTable onOpen={(id) => set({ asset: id })} />
    </>
  );
}

function HomeTab() {
  const { s: st, set } = useStore();
  const [move, setMove] = useState<MoveKind | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [front, setFront] = useState(0);
  const [dark, setDark] = useState(true);
  const hero = useRef<HTMLDivElement>(null);
  const [toast, show] = useToast();
  const verified = st.kyc === "verified";
  const pending = st.kyc === "pending";
  const view = st.homeView;
  const list = verified ? holdingsOf(st.wallets) : ASSETS.filter((a) => st.follows.includes(a.id));
  const news = NEWS.filter((n) => st.follows.includes(n.asset) || n.priority === "High");
  const added = (w: Wallet) => {
    setFront(st.wallets.length + 1);
    show(`${w.name} added`);
  };
  return (
    <div className={s.homeScroll} onScrollCapture={(e) => (e.target as HTMLElement).contains(hero.current) && setDark((e.target as HTMLElement).scrollTop < (hero.current?.offsetHeight ?? 0) - 36)} data-ink={dark && !st.asset ? "light-top" : undefined}>
      <Page className={s.homePage}>
        <div ref={hero} className={s.homeHero}>
        <header className={s.walletHead}>
          <button type="button" className={s.avatar} aria-label="Settings" onClick={() => set({ tab: "settings" })}>{st.profile.name.split(" ").map((x) => x[0]).join("").slice(0, 2)}</button>
          <span className={s.greeting}>
            <b>Morning, {st.profile.name.split(" ")[0]}</b>
            <span>{verified ? `Verified · ${st.wallets.length} wallets` : pending ? "Verification in review" : "Not verified yet"}</span>
          </span>
        </header>
        <HomeRail front={front} setFront={setFront} locked={verified ? null : pending ? "pending" : "none"} onVerify={() => set({ screen: "kyc" })} onOpen={setSheet} />
        <div className={s.quick}>
          {MONEY.map((m) => (
            <button key={m.id} type="button" onClick={() => (verified ? setMove(m.id) : pending ? show("Available once you’re verified") : set({ screen: "kyc" }))}>
              <i>{m.icon}</i>
              {m.label}
            </button>
          ))}
        </div>
        </div>
        {pending && (
          <div className={s.banner} data-pending>
            <ShieldCheck size={22} />
            <span>
              <b>Checking your documents</b>
              We’ll notify you in a minute.
            </span>
            <Pill kind="glass" size="s" onClick={() => set({ kyc: "verified" })}>Refresh</Pill>
          </div>
        )}
        <div className={s.chipRow} role="tablist" aria-label="Show">
          <Chip role="tab" selected={view === "overall"} onClick={() => set({ homeView: "overall" })}>Overall</Chip>
          <Chip role="tab" selected={view === "assets"} onClick={() => set({ homeView: "assets" })}>{verified ? "My Assets" : "Watchlist"}</Chip>
          <Chip role="tab" selected={view === "news"} onClick={() => set({ homeView: "news" })}>News</Chip>
        </div>
        {view === "overall" ? (
          <Overall onVerify={() => set({ screen: "kyc" })} onWallet={setSheet} />
        ) : view === "assets" ? (
          <div className={s.plainList}>
            {list.map((a) => <AssetRow key={a.id} a={a} held={verified} onOpen={() => set({ asset: a.id })} />)}
            {!list.length && (
              <div className={s.empty}>
                <p>{verified ? "Your wallets are empty for now." : "Follow a few assets to see them here."}</p>
                <Pill size="m" onClick={() => set({ tab: "markets" })}>Browse Markets</Pill>
              </div>
            )}
          </div>
        ) : (
          <div className={s.newsStack} style={{ padding: "0 20px" }}>
            {news.slice(0, 4).map((n) => <NewsCard key={n.id} n={n} onOpen={() => set({ news: n.id })} compact />)}
            {!news.length && <div className={s.empty}><p>No news about what you follow today.</p></div>}
            <button type="button" className={s.seeAll} onClick={() => set({ tab: "news" })}>See All in News <ChevronRight size={16} /></button>
          </div>
        )}
      </Page>
      {sheet && <CardDetail start={sheet} onClose={() => setSheet(null)} onAdded={added} />}
      {move && (
        <MoneySheet
          kind={move}
          onClose={() => setMove(null)}
          onDone={(text, wallet) => {
            setMove(null);
            set((p) => ({ activity: [{ id: `a${p.activity.length}${Date.now()}`, text, wallet, when: "Just now" }, ...p.activity] }));
            show(text);
          }}
        />
      )}
      {toast}
    </div>
  );
}

/* ---------- lists and groups: a name and a set of assets ---------- */

function SetSheet({ title, noun, initial, onClose, onSave }: { title: string; noun: string; initial?: NewsGroup; onClose: () => void; onSave: (g: NewsGroup) => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [picked, setPicked] = useState<string[]>(initial?.assets ?? []);
  const ok = name.trim() && picked.length;
  return (
    <Sheet title={title} onClose={onClose} trailing={<Pill size="s" disabled={!ok} onClick={() => onSave({ id: initial?.id ?? `g${Date.now()}`, name: name.trim(), assets: picked })}>{initial ? "Save" : "Add"}</Pill>}>
      <div className={s.formStack}>
        <Field label="Name" value={name} onChange={setName} placeholder="e.g. Dividends" />
        <span className={s.formHint}>{noun === "list" ? "A list is a folder of assets to watch together." : "A group narrows the feed to the news about its assets."}</span>
      </div>
      <Group header="Assets">
        {ASSETS.map((a) => (
          <Row key={a.id} lead={<Mark mark={a.mark} color={a.color} size={30} />} title={a.ticker} sub={a.name} checked={picked.includes(a.id)} onClick={() => setPicked(picked.includes(a.id) ? picked.filter((x) => x !== a.id) : [...picked, a.id])} />
        ))}
      </Group>
    </Sheet>
  );
}

/* ---------- Markets: movers, then the watchlists ---------- */

function AddAssets({ onClose }: { onClose: () => void }) {
  const { s: st, set } = useStore();
  const [q, setQ] = useState("");
  const hits = ASSETS.filter((a) => (a.ticker + a.name).toLowerCase().includes(q.toLowerCase()));
  return (
    <Sheet title="Follow Assets" onClose={onClose} trailing={<Pill size="s" onClick={onClose}>Done</Pill>}>
      <label className={s.searchField}>
        <Search size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ticker or company" aria-label="Search assets" />
      </label>
      <Group>
        {hits.map((a) => {
          const on = st.follows.includes(a.id);
          return (
            <Row
              key={a.id}
              lead={<Mark mark={a.mark} color={a.color} size={32} />}
              title={a.ticker}
              sub={a.name}
              trail={
                <button type="button" className={s.addBtn} data-on={on || undefined} aria-label={on ? `Unfollow ${a.ticker}` : `Follow ${a.ticker}`} onClick={() => set((p) => ({ follows: on ? p.follows.filter((x) => x !== a.id) : [...p.follows, a.id] }))}>
                  {on ? <X size={14} strokeWidth={2.8} /> : <Plus size={14} strokeWidth={2.8} />}
                </button>
              }
            />
          );
        })}
        {!hits.length && <div className={s.empty}><p>Nothing matches “{q}”.</p></div>}
      </Group>
    </Sheet>
  );
}

/** The coin you hold that moved most (or of all assets, before a wallet is connected). Gain or loss is set in Settings */
function useMover() {
  const { s: st } = useStore();
  const held = st.kyc === "verified" ? holdingsOf(st.wallets) : [];
  const gain = st.moverMode === "gain";
  return [...(held.length ? held : ASSETS)].sort((a, b) => (gain ? b.change - a.change : a.change - b.change))[0];
}

/** The Markets tab's icon is live: the asset that moved most, which way it went, and by how much */
function MarketsIcon() {
  const a = useMover();
  const up = a.change >= 0;
  return (
    <span className={s.tabLive}>
      <Mark mark={a.mark} color={a.color} size={18} />
      <span aria-hidden>
        <Sparkline data={moved(a.seed, 7, a.price, a.change)} up={up} w={18} h={10} />
        <b className={up ? s.up : s.down}>{Math.abs(a.change).toFixed(1)}%</b>
      </span>
    </span>
  );
}

function MarketsTab() {
  const { s: st, set } = useStore();
  const [list, setList] = useState("all");
  const [adding, setAdding] = useState(false);
  const [making, setMaking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const cur = st.lists.find((l) => l.id === list) ?? st.lists[0];
  const shown = list === "all" ? ASSETS.filter((a) => st.follows.includes(a.id) || a.qty > 0) : ASSETS.filter((a) => cur.assets.includes(a.id));
  return (
    <Page>
      <NavBar title="Markets" trailing={<GlassIcon label="Follow assets" onClick={() => setAdding(true)}><Plus size={20} /></GlassIcon>} />
      <Group header="Movers today">
        <div className={s.movers}>
          {[...ASSETS].sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 4).map((a) => (
            <button key={a.id} type="button" className={s.mover} onClick={() => set({ asset: a.id })}>
              <Mark mark={a.mark} color={a.color} size={28} />
              <b>{a.ticker}</b>
              <Change value={a.change} filled />
            </button>
          ))}
        </div>
      </Group>
      <div className={s.chipRow}>
        <span className={s.chipGroup} role="tablist" aria-label="Lists">
          {st.lists.map((l) => <Chip key={l.id} role="tab" selected={l.id === list} onClick={() => setList(l.id)}>{l.name}</Chip>)}
        </span>
        <Chip onClick={() => setMaking(true)}>+ New List</Chip>
      </div>
      {list !== "all" && (
        <div className={s.groupInfo}>
          <span>{cur.assets.length} assets</span>
          <button type="button" className={s.textBtn} onClick={() => setDeleting(true)}>Delete List</button>
        </div>
      )}
      <Group>
        {shown.length ? shown.map((a) => <AssetRow key={a.id} a={a} onOpen={() => set({ asset: a.id })} />) : (
          <div className={s.empty}>
            <p>This list is empty.</p>
            <Pill size="m" onClick={() => setAdding(true)}>Follow Assets</Pill>
          </div>
        )}
      </Group>
      {adding && <AddAssets onClose={() => setAdding(false)} />}
      {making && <SetSheet title="New List" noun="list" onClose={() => setMaking(false)} onSave={(l) => (set((p) => ({ lists: [...p.lists, l] })), setList(l.id), setMaking(false))} />}
      {deleting && (
        <Confirm title={`Delete “${cur.name}”?`} message="The assets stay followed; only the list goes." action="Delete" onCancel={() => setDeleting(false)} onConfirm={() => (set((p) => ({ lists: p.lists.filter((x) => x.id !== cur.id) })), setList("all"), setDeleting(false))} />
      )}
    </Page>
  );
}

/* ---------- News: groups to narrow it, filters to sharpen it ---------- */

const PRIORITIES = ["High", "Medium", "Low"] as const;
const CHANNELS = [...new Set(NEWS.map((n) => n.channel))];

function NewsFilters({ onClose }: { onClose: () => void }) {
  const { s: st, set } = useStore();
  const flip = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  return (
    <Sheet title="Filter" onClose={onClose} trailing={<Pill size="s" onClick={onClose}>Done</Pill>}>
      <Group header="Priority" footer="High priority news also arrives as a notification.">
        {PRIORITIES.map((p) => <Row key={p} title={<span className={s.prio} data-p={p}>{p}</span>} trail={<Toggle on={st.newsPrio.includes(p)} onChange={() => set({ newsPrio: flip(st.newsPrio, p) })} label={`${p} priority`} />} />)}
      </Group>
      <Group header="Sources">
        {CHANNELS.map((c) => <Row key={c} title={c} sub={NEWS.find((n) => n.channel === c)!.trust} trail={<Toggle on={!st.newsOff.includes(c)} onChange={() => set({ newsOff: flip(st.newsOff, c) })} label={c} />} />)}
      </Group>
      <Group>
        <Row title="Reset Filters" onClick={() => set({ newsPrio: [...PRIORITIES], newsOff: [] })} />
      </Group>
    </Sheet>
  );
}

function NewsTab() {
  const { s: st, set } = useStore();
  const [filters, setFilters] = useState(false);
  const [editing, setEditing] = useState<NewsGroup | "new" | null>(null);
  const [removing, setRemoving] = useState(false);
  const group = st.newsGroup;
  const g = st.groups.find((x) => x.id === group);
  const assets = group === "you" ? st.follows : group === "all" ? ASSETS.map((a) => a.id) : (g?.assets ?? []);
  // news with a hashtag the user added to an asset comes first; the rest keeps its order
  const mine = Object.entries(st.tags).flatMap(([id, ts]) => ts.filter((x) => !assetById(id).tags.includes(x))).map((x) => x.toLowerCase());
  const hit = (n: News) => Number(n.tags.some((x) => mine.includes(x.toLowerCase())));
  const items = NEWS.filter((n) => assets.includes(n.asset) && st.newsPrio.includes(n.priority) && !st.newsOff.includes(n.channel)).sort((a, b) => hit(b) - hit(a));
  const active = PRIORITIES.length - st.newsPrio.length + st.newsOff.length;
  return (
    <Page>
      <NavBar
        title="News"
        trailing={
          <GlassGroup>
            <GlassIcon label={active ? `Filter, ${active} on` : "Filter"} onClick={() => setFilters(true)} data-on={active || undefined}>
              <ListFilter size={19} />
              {!!active && <span className={s.countBadge} aria-hidden>{active}</span>}
            </GlassIcon>
            <GlassIcon label="New group" onClick={() => setEditing("new")}>
              <Plus size={20} />
            </GlassIcon>
          </GlassGroup>
        }
      />
      <div className={s.chipRow}>
        <span className={s.chipGroup} role="tablist" aria-label="Groups">
          <Chip role="tab" selected={group === "you"} onClick={() => set({ newsGroup: "you" })}>For You</Chip>
          {st.groups.map((x) => <Chip key={x.id} role="tab" selected={group === x.id} onClick={() => set({ newsGroup: x.id })}>{x.name}</Chip>)}
          <Chip role="tab" selected={group === "all"} onClick={() => set({ newsGroup: "all" })}>All</Chip>
        </span>
      </div>
      {g && (
        <div className={s.groupInfo}>
          <span>{g.assets.map((id) => assetById(id).ticker).join(" · ")}</span>
          <span>
            <button type="button" className={s.textBtn} onClick={() => setEditing(g)}>Edit</button>
            <button type="button" className={cx(s.textBtn, s.textDanger)} onClick={() => setRemoving(true)}>Remove</button>
          </span>
        </div>
      )}
      <div className={s.newsStack}>
        {items.map((n) => <NewsCard key={n.id} n={n} onOpen={() => set({ news: n.id })} />)}
        {!items.length && (
          <div className={s.empty}>
            <p>No news here with these filters.</p>
            {!!active && <Pill size="m" kind="glass" onClick={() => set({ newsPrio: [...PRIORITIES], newsOff: [] })}>Reset Filters</Pill>}
          </div>
        )}
      </div>
      {filters && <NewsFilters onClose={() => setFilters(false)} />}
      {editing && (
        <SetSheet
          title={editing === "new" ? "New Group" : "Edit Group"}
          noun="group"
          initial={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={(ng) => (set((p) => ({ groups: p.groups.some((x) => x.id === ng.id) ? p.groups.map((x) => (x.id === ng.id ? ng : x)) : [...p.groups, ng], newsGroup: ng.id })), setEditing(null))}
        />
      )}
      {removing && g && (
        <Confirm title={`Remove “${g.name}”?`} message="The news stays in For You and All." action="Remove" onCancel={() => setRemoving(false)} onConfirm={() => (set((p) => ({ groups: p.groups.filter((x) => x.id !== g.id), newsGroup: "you" })), setRemoving(false))} />
      )}
    </Page>
  );
}

/** The search tab: the field sits at the bottom, in reach of the thumb. Assets, wallets, news and hashtags */
function SearchTab() {
  const { s: st, set } = useStore();
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState(["NVDA", "Supply chain", "Bitcoin ETF"]);
  const [wallet, setWallet] = useState<string | null>(null);
  const k = q.trim().toLowerCase();
  const assets = ASSETS.filter((a) => k && (a.ticker + a.name).toLowerCase().includes(k));
  const wallets = st.wallets.filter((w) => k && (w.name + w.kind).toLowerCase().includes(k));
  const news = NEWS.filter((n) => k && (n.title + n.tags.join(" ")).toLowerCase().includes(k));
  const tags = [...new Set(ASSETS.flatMap((a) => a.tags).concat(NEWS.flatMap((n) => n.tags)))].filter((t) => k && t.toLowerCase().includes(k.replace("#", "")));
  const remember = () => k && setRecent((r) => [q.trim(), ...r.filter((x) => x !== q.trim())].slice(0, 5));
  return (
    <Page bottom={170}>
      <NavBar title="Search" />
      {!k && !!recent.length && (
        <Group header="Recent" action={<button type="button" className={s.textBtn} onClick={() => setRecent([])}>Clear</button>}>
          {recent.map((r) => <Row key={r} lead={<Search size={16} />} title={r} onClick={() => setQ(r)} />)}
        </Group>
      )}
      {!!tags.length && (
        <Group header="Hashtags">
          <div className={s.tagWrap}>{tags.map((t) => <Chip key={t} onClick={() => (remember(), setQ(t))}>#{t}</Chip>)}</div>
        </Group>
      )}
      {!!assets.length && <Group header="Assets">{assets.map((a) => <AssetRow key={a.id} a={a} onOpen={() => (remember(), set({ asset: a.id }))} />)}</Group>}
      {!!wallets.length && <Group header="Wallets">{wallets.map((w) => <Row key={w.id} lead={<WalletArt w={w} />} title={w.name} sub={w.kind} trail={money(walletValue(w), 0)} chevron onClick={() => (remember(), setWallet(w.id))} />)}</Group>}
      {!!news.length && <Group header="News"><div className={s.newsStack}>{news.map((n) => <NewsCard key={n.id} n={n} compact onOpen={() => (remember(), set({ news: n.id }))} />)}</div></Group>}
      {k && !assets.length && !news.length && !wallets.length && !tags.length && <p className={s.empty}>No results for “{q}”.</p>}
      <Glass className={s.bottomSearch}>
        <Search size={17} />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && remember()} placeholder="Assets, wallets, news, #hashtags" aria-label="Search" />
        {q && <button type="button" aria-label="Clear" onClick={() => setQ("")}><X size={15} /></button>}
      </Glass>
      {wallet && <WalletSheet id={wallet} onClose={() => setWallet(null)} />}
    </Page>
  );
}

/* ---------- a story: the source, the news, and how it went last time ---------- */

function StorySheet({ n, onClose }: { n: News; onClose: () => void }) {
  const { s: st, set } = useStore();
  const a = assetById(n.asset);
  const data = useMemo(() => reaction(n.similar.seed, n.similar.pct, n.similar.after), [n]);
  const [toast, show] = useToast();
  const muted = st.newsOff.includes(n.channel);
  return (
    <Sheet title={`${a.ticker} · Story`} onClose={onClose}>
      <div className={s.storyHead}>
        <span className={s.newsTop}>
          <span className={s.prio} data-p={n.priority}>{n.priority}</span>
          <span className={s.newsMeta}>{n.channel} · {n.ago} ago</span>
        </span>
        <h3>{n.title}</h3>
        <span className={s.trust} data-t={n.trust}>
          <BadgeCheck size={14} /> {n.channel} · {n.trust}
        </span>
        <p>{n.body}</p>
        <span className={s.newsTags}>{n.tags.map((t) => <span key={t} className={s.hash}>#{t}</span>)}</span>
      </div>
      <Group header="Similar period">
        <div className={s.similar}>
          <div className={s.similarHead}>
            <Sparkles size={16} />
            <span>
              <b>{n.similar.when}</b> — after similar news
            </span>
          </div>
          <LineChart data={data} up={n.similar.pct >= 0} h={140} highlight={[18, 40]} labels={["Before", "News", "After"]} />
          <div className={s.similarStats}>
            <span><em>Move</em><b>{n.similar.move}</b></span>
            <span><em>Recovery</em><b>{n.similar.recovery}</b></span>
          </div>
          <p className={s.similarNote}>History is a hint, not a forecast. Shown so you can compare, not as advice.</p>
        </div>
      </Group>
      <Group>
        <Row lead={<ArrowUpRight size={18} />} title={`Read at ${n.channel}`} onClick={() => show(`Opens ${n.channel} in Safari`)} />
        <Row lead={<Share size={18} />} title="Share" onClick={() => show("Link copied")} />
        <Row lead={<BellOff size={18} />} title={muted ? `Unmute ${n.channel}` : `Mute ${n.channel}`} onClick={() => (set((p) => ({ newsOff: muted ? p.newsOff.filter((c) => c !== n.channel) : [...p.newsOff, n.channel] })), show(muted ? `${n.channel} is back in your feed` : `${n.channel} muted. Undo in News → Filter`))} />
        <Row lead={<Mark mark={a.mark} color={a.color} size={26} />} title={`Open ${a.ticker}`} chevron onClick={() => (onClose(), set({ asset: a.id }))} />
      </Group>
      {toast}
    </Sheet>
  );
}

/* ---------- asset detail ---------- */

const TAG_IDEAS = ["Earnings", "Guidance", "Rates", "ETF", "Dividends", "AI", "Regulation"];

function TagSheet({ have, onClose, onAdd }: { have: string[]; onClose: () => void; onAdd: (t: string) => void }) {
  const [t, setT] = useState("");
  const clean = t.replace(/^#/, "").trim();
  const dup = have.some((x) => x.toLowerCase() === clean.toLowerCase());
  return (
    <Sheet title="Add Hashtag" detent="medium" onClose={onClose} trailing={<Pill size="s" disabled={!clean || dup} onClick={() => onAdd(clean)}>Add</Pill>}>
      <div className={s.formStack}>
        <Field label="Hashtag" value={t} onChange={setT} placeholder="#" error={dup ? "Already added" : undefined} />
      </div>
      <Group header="Ideas">
        <div className={s.tagWrap}>{TAG_IDEAS.filter((x) => !have.includes(x)).map((x) => <Chip key={x} onClick={() => onAdd(x)}>#{x}</Chip>)}</div>
      </Group>
    </Sheet>
  );
}

function AlertSheet({ a, onClose, onSaved }: { a: Asset; onClose: () => void; onSaved: (text: string) => void }) {
  const { s: st, set } = useStore();
  const mine = st.alerts.filter((x) => x.asset === a.id);
  const [dir, setDir] = useState<"above" | "below">("above");
  const [raw, setRaw] = useState((a.price * 1.05).toFixed(2));
  const price = Number(raw.replace(/[^\d.]/g, "")) || 0;
  const wrongSide = dir === "above" ? price <= a.price : price >= a.price;
  const pickPct = (p: number) => (setDir(p > 0 ? "above" : "below"), setRaw((a.price * (1 + p / 100)).toFixed(2)));
  return (
    <Sheet title={`Alert · ${a.ticker}`} onClose={onClose} trailing={<Pill size="s" disabled={!price || wrongSide} onClick={() => (set((p) => ({ alerts: [...p.alerts, { id: `al${Date.now()}`, asset: a.id, dir, price }] })), onSaved(`Alert when ${a.ticker} goes ${dir} ${money(price)}`))}>Create</Pill>}>
      <div className={s.formStack}>
        <span className={s.formHint}>Now {money(a.price)}. You get a notification the moment it crosses your price.</span>
        <Segmented options={[{ value: "above" as const, label: "Goes above" }, { value: "below" as const, label: "Goes below" }]} value={dir} onChange={setDir} label="Direction" />
        <Field label="Price" value={raw} onChange={setRaw} mono inputMode="decimal" error={price && wrongSide ? `That’s ${dir === "above" ? "below" : "above"} today’s price` : undefined} />
        <div className={s.chipRow} style={{ padding: 0 }} role="radiogroup" aria-label="Quick moves">
          {[-10, -5, 5, 10].map((p) => <Chip key={p} onClick={() => pickPct(p)}>{p > 0 ? `+${p}` : `−${-p}`}%</Chip>)}
        </div>
      </div>
      {!!mine.length && (
        <Group header="Active alerts">
          {mine.map((x) => <Row key={x.id} lead={<Bell size={18} />} title={`${x.dir === "above" ? "Above" : "Below"} ${money(x.price)}`} trail={<button type="button" className={cx(s.textBtn, s.textDanger)} onClick={() => set((p) => ({ alerts: p.alerts.filter((y) => y.id !== x.id) }))}>Delete</button>} />)}
        </Group>
      )}
    </Sheet>
  );
}

/** Chart time per point, so a scrubbed point can say when it was */
const STEP_MIN: Record<Range, number> = { "1D": 15, "1W": 120, "1M": 720, "3M": 2160, "1Y": 8640, All: 43200 };
const stampOf = (range: Range, i: number, n: number) => {
  const d = new Date(Date.now() - (n - 1 - i) * STEP_MIN[range] * 60000);
  return range === "1D" ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
};

/** One asset's page, as a stock page reads: the price and the chart first, then your position, the key stats, news and about.
 *  Scrolls in one piece; tap the price line's chart to read any point; the header says when that point was */
function AssetDetail({ a }: { a: Asset }) {
  const { s: st, set } = useStore();
  const [range, setRange] = useState<Range>("1D");
  const [type, setType] = useState<"line" | "candles">("line");
  const [at, setAt] = useState<number | null>(null);
  const [sheet, setSheet] = useState<"alert" | "tag" | null>(null);
  const [wallet, setWallet] = useState<string | null>(null);
  const [toast, show] = useToast();
  const data = useMemo(() => range === "1D" ? moved(a.seed + 1, 64, a.price, a.change) : series(a.seed + RANGE_SEED[range], 64, a.price, RANGE_TREND[range] * Math.sign(a.change || 1), 0.014), [a, range]);
  const cs = useMemo(() => candles(a.seed + RANGE_SEED[range], 34, a.price), [a, range]);
  const following = st.follows.includes(a.id);
  const news = NEWS.filter((n) => n.asset === a.id);
  const held = st.kyc === "verified" && a.qty > 0;
  const ret = (a.price - a.avg) * a.qty;
  const holders = held ? st.wallets.filter((w) => w.assets.includes(a.id)) : [];
  const tags = st.tags[a.id] ?? a.tags;
  const setTags = (next: string[]) => set((p) => ({ tags: { ...p.tags, [a.id]: next } }));
  const hasAlert = st.alerts.some((x) => x.asset === a.id);
  // The move the header shows: today's for 1D (as the lists show it), else across the range; while scrubbing, from the start of the range
  const endPct = ((data[data.length - 1] - data[0]) / data[0]) * 100;
  const shown = at === null ? a.price : data[at];
  const movePct = at !== null ? ((data[at] - data[0]) / data[0]) * 100 : range === "1D" ? a.change : endPct;
  const moveLabel = at !== null ? "since start" : range === "1D" ? "today" : `in ${range}`;
  return (
    <div className={cx(s.push, s.pushTop)}>
      <Page>
        <NavBar
          large={false}
          title={a.ticker}
          onBack={() => set({ asset: null })}
          backLabel="Back"
          trailing={
            <GlassGroup>
              <GlassIcon label={hasAlert ? "Price alerts, on" : "Set a price alert"} onClick={() => setSheet("alert")} data-on={hasAlert || undefined}>
                <Bell size={18} fill={hasAlert ? "currentColor" : "none"} />
              </GlassIcon>
              <GlassIcon label={following ? "Unfollow" : "Follow"} onClick={() => (set((p) => ({ follows: following ? p.follows.filter((x) => x !== a.id) : [...p.follows, a.id] })), show(following ? `Unfollowed ${a.ticker}` : `Following ${a.ticker}`))} data-on={following || undefined}>
                <Star size={19} fill={following ? "currentColor" : "none"} />
              </GlassIcon>
              <GlassIcon label="Share" onClick={() => show("Link copied")}>
                <Share size={18} />
              </GlassIcon>
            </GlassGroup>
          }
        />
        <section className={s.detailHead}>
          <Mark mark={a.mark} color={a.color} size={48} />
          <span>
            <span className={s.heroLabel}>{a.name} · {a.kind}</span>
            <span className={s.heroValue}>{money(shown)}</span>
            <span className={s.heroChange}>
              {at !== null && <span className={s.heroStamp}>{stampOf(range, at, data.length)}</span>}
              <Change value={movePct} text={`${Math.abs(movePct).toFixed(2)}% ${moveLabel}`} />
            </span>
          </span>
        </section>
        <div className={s.detailChart}>
          {type === "line" ? <LineChart data={data} up={endPct >= 0} onScrub={setAt} /> : <CandleChart data={cs} />}
          <div className={s.chartTools}>
            <Segmented
              options={[
                { value: "line" as const, label: <ChartLine size={17} aria-label="Line" /> },
                { value: "candles" as const, label: <ChartCandlestick size={17} aria-label="Candles" /> },
              ]}
              value={type}
              onChange={setType}
              label="Chart type"
              small
            />
          </div>
          <div className={s.chartTools}>
            <Segmented options={RANGES} value={range} onChange={setRange} label="Range" small />
          </div>
        </div>
        {held && (
          <Group header="Your position">
            <div className={s.statGrid2}>
              <span><em>Balance</em><b>{a.qty} {a.kind === "Crypto" ? a.ticker : "shares"}</b></span>
              <span><em>Value</em><b>{money(a.qty * a.price)}</b></span>
              <span><em>Avg cost</em><b>{money(a.avg)}</b></span>
              <span><em>Return</em><b className={ret >= 0 ? s.up : s.down}>{ret >= 0 ? "+" : "−"}{money(Math.abs(ret), 0)}</b></span>
            </div>
          </Group>
        )}
        <Group header="Key Stats">
          <div className={s.statGrid}>
            {a.stats.map(([k, v]) => (
              <span key={k}><em>{k}</em><b>{v}</b></span>
            ))}
          </div>
        </Group>
        {held && (
          <Group header="Wallets" footer={holders.length ? "Values update with every sync." : "Buy it in any wallet and it shows up here."}>
            {holders.length ? (
              holders.map((w) => <Row key={w.id} lead={<WalletArt w={w} />} title={w.name} sub={`${a.qty} ${a.kind === "Crypto" ? a.ticker : "shares"} · avg ${money(a.avg)}`} trail={money(a.qty * a.price)} chevron onClick={() => setWallet(w.id)} />)
            ) : (
              <div className={s.empty}><p>You don’t hold {a.ticker} in any wallet.</p></div>
            )}
          </Group>
        )}
        <Group header="News">
          {news.length ? <div className={s.newsStack}>{news.map((n) => <NewsCard key={n.id} n={n} onOpen={() => set({ news: n.id })} />)}</div> : <div className={s.empty}><p>No news about {a.ticker} today.</p></div>}
        </Group>
        <Group header="About">
          <p className={s.aboutText}>{ABOUT[a.id]}</p>
        </Group>
        <Group header="Hashtags" footer="News with hashtags you add comes first in your feed.">
          <div className={s.tagWrap}>
            {tags.map((t) => <Chip key={t} onRemove={() => setTags(tags.filter((x) => x !== t))}>#{t}</Chip>)}
            <Chip onClick={() => setSheet("tag")}>+ Add</Chip>
          </div>
        </Group>
      </Page>
      {sheet === "alert" && <AlertSheet a={a} onClose={() => setSheet(null)} onSaved={(t) => (setSheet(null), show(t))} />}
      {sheet === "tag" && <TagSheet have={tags} onClose={() => setSheet(null)} onAdd={(t) => (setTags([...tags, t]), setSheet(null))} />}
      {wallet && <WalletSheet id={wallet} onClose={() => setWallet(null)} />}
      {toast}
    </div>
  );
}

/* ---------- Settings ---------- */

function ProfilePage({ onBack }: { onBack: () => void }) {
  const { s: st, set } = useStore();
  const [name, setName] = useState(st.profile.name);
  const [email, setEmail] = useState(st.profile.email);
  const emailError = email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "Check the email address" : undefined;
  return (
    <PushPage title="Profile" onBack={onBack} trailing={<Pill size="s" disabled={!name.trim() || !!emailError} onClick={() => (set({ profile: { name: name.trim(), email } }), onBack())}>Save</Pill>}>
      <div className={s.formStack}>
        <Field label="Name" value={name} onChange={setName} />
        <Field label="Email" value={email} onChange={setEmail} error={emailError} />
        <span className={s.formHint}>Your legal name comes from your ID and changes only with a new verification.</span>
      </div>
    </PushPage>
  );
}

function AlertsPage({ onBack }: { onBack: () => void }) {
  const { s: st, set } = useStore();
  return (
    <PushPage title="Price Alerts" onBack={onBack}>
      <Group footer="Create an alert from any asset: the bell at the top of its page.">
        {st.alerts.map((x) => {
          const a = assetById(x.asset);
          return <Row key={x.id} lead={<Mark mark={a.mark} color={a.color} size={30} />} title={`${a.ticker} ${x.dir} ${money(x.price)}`} sub={`Now ${money(a.price)}`} trail={<button type="button" className={cx(s.textBtn, s.textDanger)} onClick={() => set((p) => ({ alerts: p.alerts.filter((y) => y.id !== x.id) }))}>Delete</button>} />;
        })}
        {!st.alerts.length && <div className={s.empty}><p>No alerts yet.</p></div>}
      </Group>
    </PushPage>
  );
}

function SettingsTab() {
  const { s: st, set } = useStore();
  const [page, setPage] = useState<"profile" | "wallets" | "alerts" | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const kycText = { none: "Not verified", pending: "In review", verified: "Verified" }[st.kyc];
  const note = (k: keyof typeof st.notes) => (v: boolean) => set((p) => ({ notes: { ...p.notes, [k]: v } }));
  return (
    <Page>
      <NavBar title="Settings" />
      <Group>
        <Row lead={<span className={cx(s.avatar, s.avatarM)}>{st.profile.name.split(" ").map((x) => x[0]).join("").slice(0, 2)}</span>} title={st.profile.name} sub={st.profile.email} chevron onClick={() => setPage("profile")} />
      </Group>
      <Group header="Account">
        <Row lead={<ShieldCheck size={20} />} title="Identity" trail={<span className={s.kycStatus} data-s={st.kyc}>{kycText}</span>} chevron={st.kyc === "none"} onClick={st.kyc === "none" ? () => set({ screen: "kyc" }) : undefined} />
        <Row lead={<WalletIcon size={20} />} title="Wallets" trail={String(st.wallets.length)} chevron onClick={() => setPage("wallets")} />
      </Group>
      <Group header="Notifications" footer="Quiet hours hold everything but High priority from 22:00 to 8:00.">
        <Row lead={<Newspaper size={20} />} title="High priority news" trail={<Toggle on={st.notes.high} onChange={note("high")} label="High priority news" />} />
        <Row lead={<Bell size={20} />} title="Price alerts" trail={<Toggle on={st.notes.alerts} onChange={note("alerts")} label="Price alerts" />} />
        <Row lead={<Sparkles size={20} />} title="Daily summary" trail={<Toggle on={st.notes.summary} onChange={note("summary")} label="Daily summary" />} />
        <Row lead={<Moon size={20} />} title="Quiet hours" trail={<Toggle on={st.notes.quiet} onChange={note("quiet")} label="Quiet hours" />} />
        <Row lead={<Bell size={20} />} title="Manage Price Alerts" trail={String(st.alerts.length)} chevron onClick={() => setPage("alerts")} />
      </Group>
      <Group header="News">
        <Row lead={<LayoutGrid size={20} />} title="Groups" trail={String(st.groups.length)} chevron onClick={() => set({ tab: "news" })} />
      </Group>
      <Group header="Display" footer="My Assets shows what each position is worth, or the price of one share. The Markets tab shows your biggest gain or loss.">
        <div className={s.padded}>
          <Segmented<AssetShow> options={[{ value: "value", label: "My money" }, { value: "price", label: "Price" }]} value={st.assetShow} onChange={(assetShow) => set({ assetShow })} label="My Assets shows" />
        </div>
        <div className={s.padded}>
          <Segmented<MoverMode> options={[{ value: "gain", label: "Biggest gain" }, { value: "loss", label: "Biggest loss" }]} value={st.moverMode} onChange={(moverMode) => set({ moverMode })} label="Markets tab shows" />
        </div>
      </Group>
      <Group header="Appearance">
        <div className={s.padded}>
          <Segmented<Theme> options={[{ value: "system", label: "System" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} value={st.theme} onChange={(theme) => set({ theme })} label="Appearance" />
        </div>
      </Group>
      <Group footer="Widgets live on the Home Screen: hold the wallpaper, or tap Edit there.">
        <Row lead={<LayoutGrid size={20} />} title="Widgets" chevron onClick={() => set({ inApp: false, page: 1, editing: true, gallery: true })} />
        <Row lead={<AppIcon size={22} />} title="Replay Onboarding" onClick={() => set({ screen: "onboarding", onboarded: false })} />
      </Group>
      <Group>
        <Row title="Sign Out" destructive onClick={() => setSigningOut(true)} />
      </Group>
      {page === "profile" && <ProfilePage onBack={() => setPage(null)} />}
      {page === "wallets" && <WalletsPage onBack={() => setPage(null)} />}
      {page === "alerts" && <AlertsPage onBack={() => setPage(null)} />}
      {signingOut && (
        <Confirm title="Sign out of StockScoop?" message="Your wallets stay connected; sign in to see them again." action="Sign Out" onCancel={() => setSigningOut(false)} onConfirm={() => set({ screen: "onboarding", onboarded: false, kyc: "none", tab: "home", homeView: "overall" })} />
      )}
    </Page>
  );
}

/* ---------- Tab bar ---------- */

const TABS: { id: Exclude<Tab, "search">; label: string; icon: ReactNode }[] = [
  { id: "home", label: "Home", icon: <House size={22} /> },
  { id: "markets", label: "Markets", icon: <MarketsIcon /> },
  { id: "news", label: "News", icon: <Newspaper size={22} /> },
  { id: "settings", label: "Settings", icon: <Settings size={22} /> },
];

/** iOS tab bar: a floating glass capsule; search is its own circle at the trailing end. One tablist for all five.
 *  Tapping the tab you are on goes back to its first page */
function TabBar({ onRoot }: { onRoot: () => void }) {
  const { s: st, set } = useStore();
  const i = TABS.findIndex((t) => t.id === st.tab);
  const unread = st.newsSeen ? 0 : NEWS.filter((n) => n.priority === "High").length;
  const go = (tab: Tab) => tab === st.tab ? onRoot() : set({ tab, asset: null, ...(tab === "news" ? { newsSeen: true } : null) });
  return (
    <div className={s.tabBarWrap} role="tablist" aria-label="Sections">
      <Glass className={s.tabBar} role="presentation" style={{ ["--i" as string]: Math.max(0, i), ["--n" as string]: TABS.length }}>
        {i >= 0 && <span className={s.tabThumb} aria-hidden />}
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={st.tab === t.id} className={s.tab} onClick={() => go(t.id)}>
            {t.icon}
            <span>{t.label}</span>
            {t.id === "news" && !!unread && (
              <>
                <span className={s.tabBadge} aria-hidden>{unread}</span>
                <span className={s.sr}>, {unread} new</span>
              </>
            )}
          </button>
        ))}
      </Glass>
      <Glass className={s.tabSearch} role="presentation" data-on={st.tab === "search" || undefined}>
        <button type="button" role="tab" aria-selected={st.tab === "search"} aria-label="Search" onClick={() => go("search")}>
          <Search size={22} />
        </button>
      </Glass>
    </div>
  );
}

export function MainApp() {
  const { s: st, set } = useStore();
  const asset = st.asset ? assetById(st.asset) : null;
  const news = st.news ? NEWS.find((n) => n.id === st.news) : null;
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [root, setRoot] = useState(0);
  return (
    <LayerHost.Provider value={host}>
    <div className={s.app} ref={setHost}>
      <div className={s.tabPage} key={`${st.tab}-${root}`}>
        {st.tab === "home" && <HomeTab />}
        {st.tab === "markets" && <MarketsTab />}
        {st.tab === "news" && <NewsTab />}
        {st.tab === "settings" && <SettingsTab />}
        {st.tab === "search" && <SearchTab />}
      </div>
      {asset && <AssetDetail key={asset.id} a={asset} />}
      {!asset && <TabBar onRoot={() => setRoot(root + 1)} />}
      {news && <StorySheet n={news} onClose={() => set({ news: null })} />}
    </div>
    </LayerHost.Provider>
  );
}
