"use client";

import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Bell, Check, KeyRound, Star, ChartCandlestick, ChartLine, ChartNoAxesCombined, ChevronRight, House, LayoutGrid, Link2, ListFilter, Moon, Newspaper, Plus, Search, Settings, ShieldCheck, Sparkles, X } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { ASSETS, LISTS, NEWS, RANGES, reaction, RANGE_SEED, RANGE_TREND, assetById, candles, holdings, money, portfolioDay, portfolioValue, series, type Asset, type News, type Range } from "./data";
import { useStore, type NewsGroup, type Tab, type Theme, type Wallet, type WalletType } from "./store";
import { AppIcon, CandleChart, Change, Chip, Field, Glass, GlassIcon, Group, LineChart, Mark, NavBar, Page, Pill, Row, Segmented, Sheet, Sparkline, Toggle, cx } from "./ui";
import s from "./stockscoop.module.css";

/* ---------- shared rows ---------- */

function AssetRow({ a, onOpen, held }: { a: Asset; onOpen: () => void; held?: boolean }) {
  return (
    <button type="button" className={s.assetRow} onClick={onOpen}>
      <Mark mark={a.mark} color={a.color} />
      <span className={s.assetName}>
        <b>{a.ticker}</b>
        <span>{held ? `${a.qty} ${a.kind === "Crypto" ? a.ticker : "shares"}` : a.name}</span>
      </span>
      <Sparkline data={series(a.seed, 28, a.price, a.change / 100)} up={a.change >= 0} />
      <span className={s.assetPrice}>
        <b>{held ? money(a.qty * a.price) : money(a.price)}</b>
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

/* ---------- Home: a wallet of accounts, then my assets or news ---------- */

type Card = { id: string; name: string; sub: string; value: number; day: number; seed: number; mark: string; bg: string };

const walletValue = (w: Wallet) => w.assets.reduce((n, id) => { const a = assetById(id); return n + a.qty * a.price; }, 0);
const walletDay = (w: Wallet) => w.assets.reduce((n, id) => { const a = assetById(id); return n + (a.qty * a.price * a.change) / (100 + a.change); }, 0);

/** The wallets as cards in a stack: the total first, then each wallet. Swipe sideways to flip through, tap for all wallets */
function CardStack({ cards, onVerify, onOpen }: { cards: Card[] | null; onVerify: () => void; onOpen: () => void }) {
  const [front, setFront] = useState(0);
  const [dx, setDx] = useState(0);
  const drag = useRef<{ x: number; d: number; moved: boolean } | null>(null);
  if (!cards)
    return (
      <div className={s.stack}>
        <div className={cx(s.wCard, s.wCardLocked)} style={{ ["--k" as string]: 0 }}>
          <span className={s.wCardTop}>
            <b>Portfolio</b>
            <AppIcon size={26} />
          </span>
          <span className={s.wCardValue}>$ — —</span>
          <span className={s.wCardSub}>Verify once, then connect a wallet to see your total here.</span>
          <span className={s.wCardFoot}>
            <Pill size="s" kind="glass" onClick={onVerify}>Verify Identity</Pill>
          </span>
        </div>
      </div>
    );
  const n = cards.length;
  const go = (d: number) => setFront((f) => (f + d + n) % n);
  return (
    <>
      <div
        className={s.stack}
        onPointerDown={(e) => ((drag.current = { x: e.clientX, d: 0, moved: false }), (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId))}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const d = e.clientX - drag.current.x;
          drag.current.d = d;
          if (Math.abs(d) > 6) drag.current.moved = true;
          setDx(d);
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          setDx(0);
          if (!d) return;
          if (!d.moved) return onOpen();
          if (Math.abs(d.d) > 50) go(d.d < 0 ? 1 : -1);
        }}
        onPointerCancel={() => ((drag.current = null), setDx(0))}
        data-dragging={dx !== 0 || undefined}
      >
        {cards
          .map((c, i) => ({ c, k: (i - front + n) % n }))
          .sort((a, b) => b.k - a.k)
          .map(({ c, k }) => (
            <div
              key={c.id}
              className={s.wCard}
              style={{ ["--k" as string]: k, background: c.bg, ...(k === 0 && dx ? { transform: `translateX(${dx}px) rotate(${dx / 40}deg)` } : null) }}
              aria-hidden={k !== 0 || undefined}
            >
              <span className={s.wCardTop}>
                <b>{c.name}</b>
                <span className={s.wCardMark}>{c.mark}</span>
              </span>
              <span className={s.wCardValue}>{money(c.value)}</span>
              <span className={s.wCardSub}>
                <Change value={c.day} text={`${money(Math.abs(c.day))} today`} />
              </span>
              <span className={s.wCardFoot}>
                <span>{c.sub}</span>
                <Sparkline data={series(c.seed, 28, c.value || 1, 0.02)} up w={96} h={30} />
              </span>
            </div>
          ))}
      </div>
      <div className={s.cardDots} role="tablist" aria-label="Wallets">
        {cards.map((c, i) => <button key={c.id} type="button" role="tab" aria-selected={i === front} aria-label={c.name} onClick={() => setFront(i)} />)}
        <button type="button" className={s.cardAll} onClick={onOpen}>All wallets</button>
      </div>
    </>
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
  "linear-gradient(135deg, #f0c9cf, #b58a94 45%, #5f6aa6)",
  "linear-gradient(135deg, #5b7cff, #1c2fb0)",
  "linear-gradient(135deg, #2fc28a, #0f6b4a)",
  "linear-gradient(135deg, #f3c845, #b88a10)",
  "linear-gradient(135deg, #8b6cff, #4a2fb8)",
];
const NETWORKS = ["Bitcoin", "Ethereum", "Solana"] as const;
const SAMPLE_ADDRESS: Record<(typeof NETWORKS)[number], string> = { Bitcoin: "bc1q9h7…x4kz", Ethereum: "0x8f3a…c41e", Solana: "7xKX…9pQm" };

/** Add a wallet by hand: what it is, what to call it, how to read it (account number, IBAN or a public address), its colour */
function AddWallet({ onClose }: { onClose: () => void }) {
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
  const last4 = number.replace(/\s/g, "").slice(-4);
  const ok = name.trim() && (crypto ? addr : last4.length === 4);
  const add = () => {
    set((p) => ({ wallets: [...p.wallets, { id: `w${p.wallets.length}${name.length}`, name: name.trim(), kind: crypto ? `${meta.kind} · ${net}` : meta.kind, type, mark: name.trim()[0].toUpperCase(), bg, last4: crypto ? undefined : last4, assets: [] }] }));
    onClose();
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
      <div className={s.chipRow} role="tablist" aria-label="Wallet type">
        {WALLET_TYPES.map((x) => <Chip key={x.id} selected={type === x.id} onClick={() => setType(x.id)}>{x.label}</Chip>)}
      </div>
      <div className={s.formStack}>
        <Field label="Name" value={name} onChange={setName} placeholder={type === "bank" ? "e.g. Salary account" : crypto ? "e.g. Savings BTC" : "e.g. My broker"} />
        {crypto ? (
          <>
            <div className={s.chipRow} style={{ padding: 0 }} role="tablist" aria-label="Network">
              {NETWORKS.map((n) => <Chip key={n} selected={net === n} onClick={() => setNet(n)}>{n}</Chip>)}
            </div>
            <Field label={type === "cold" ? "Public key or address (never the seed phrase)" : "Public address"} value={addr} onChange={setAddr} placeholder="Paste an address" mono />
            <button type="button" className={s.pasteBtn} onClick={() => setAddr(SAMPLE_ADDRESS[net])}>Paste from Clipboard</button>
          </>
        ) : (
          <Field label={type === "bank" ? "IBAN" : "Account number"} value={number} onChange={setNumber} placeholder={type === "bank" ? "PL61 1090 …" : "Last digits are enough"} mono />
        )}
        <span className={s.formHead}>Colour</span>
        <div className={s.swatches} role="radiogroup" aria-label="Colour">
          {SWATCHES.map((c, i) => <button key={c} type="button" role="radio" aria-checked={bg === c} aria-label={`Colour ${i + 1}`} style={{ background: c }} onClick={() => setBg(c)} />)}
        </div>
        <span className={s.formHint}>{crypto ? "Watch-only: StockScoop reads the balance from the public address. It never asks for keys." : "Read-only: StockScoop sees balances and positions, it can’t move money."}</span>
      </div>
    </Sheet>
  );
}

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
    <span className={s.artCard} style={{ background: w.bg }} aria-hidden>
      <i />
      <b>{w.mark}</b>
      <em>··{w.last4}</em>
    </span>
  );
}

/** All wallets, as a bank lists its accounts: each with its total, then the ones you can add */
function WalletsSheet({ onClose }: { onClose: () => void }) {
  const { s: st } = useStore();
  const total = st.wallets.reduce((n, w) => n + walletValue(w), 0);
  const [adding, setAdding] = useState(false);
  return (
    <Sheet title="Wallets" onClose={onClose}>
      <div className={s.walletsTotal}>
        <span>Total</span>
        <b>{money(total)}</b>
      </div>
      <Group header="Your wallets">
        {st.wallets.map((w) => (
          <Row
            key={w.id}
            lead={<WalletArt w={w} />}
            title={w.name}
            sub={w.assets.length ? `${w.kind} · ${w.assets.map((id) => assetById(id).ticker).join(", ")}` : `${w.kind} · syncing…`}
            trail={money(walletValue(w), 0)}
          />
        ))}
      </Group>
      <Group footer="Read-only: StockScoop sees balances and positions, it can’t trade.">
        <Row lead={<span className={s.addBtn}><Plus size={14} strokeWidth={2.8} /></span>} title="Add Wallet" onClick={() => setAdding(true)} />
      </Group>
      {adding && <AddWallet onClose={() => setAdding(false)} />}
    </Sheet>
  );
}

type MoveKind = "deposit" | "withdraw" | "transfer";
const MONEY: { id: MoveKind; label: string; verb: string; icon: ReactNode }[] = [
  { id: "deposit", label: "Deposit", verb: "Deposit", icon: <ArrowDownToLine size={22} /> },
  { id: "withdraw", label: "Withdraw", verb: "Withdraw", icon: <ArrowUpFromLine size={22} /> },
  { id: "transfer", label: "Transfer", verb: "Transfer", icon: <ArrowLeftRight size={22} /> },
];
const BANK = { id: "bank", name: "PKO Bank ··4821", sub: "Linked bank account", mark: "B", color: "linear-gradient(135deg, #e6c3c9, #a5838b)" };

/** Deposit, withdraw or move cash: amount first, then where from and to, one button that says exactly what happens */
function MoneySheet({ kind, onClose, onDone }: { kind: MoveKind; onClose: () => void; onDone: (text: string) => void }) {
  const m = MONEY.find((x) => x.id === kind)!;
  const [amount, setAmount] = useState(500);
  const { s: st } = useStore();
  const ACCOUNTS = st.wallets.map((w) => ({ id: w.id, name: w.name, sub: `${w.kind} · ${money(walletValue(w) * 0.03, 0)} cash`, mark: w.mark, color: w.bg }));
  const [acc, setAcc] = useState(ACCOUNTS[0].id);
  const a = ACCOUNTS.find((x) => x.id === acc)!;
  const other = ACCOUNTS.find((x) => x.id !== acc) ?? BANK;
  const from = kind === "deposit" ? BANK : a;
  const to = kind === "deposit" ? a : kind === "withdraw" ? BANK : other;
  const pick = kind === "deposit" ? "To" : "From";
  return (
    <Sheet title={m.label} detent="large" onClose={onClose}>
      <div className={s.amount}>
        <span className={s.amountValue}>{money(amount, 0)}</span>
        <div className={s.amountChips}>
          {[100, 500, 1000].map((v) => <Chip key={v} selected={amount === v} onClick={() => setAmount(v)}>{money(v, 0)}</Chip>)}
        </div>
      </div>
      <Group header={pick}>
        {ACCOUNTS.map((x) => <Row key={x.id} lead={<span className={s.brokerMark} style={{ background: x.color }}>{x.mark}</span>} title={x.name} sub={x.sub} checked={acc === x.id} onClick={() => setAcc(x.id)} />)}
      </Group>
      <Group header={kind === "deposit" ? "From" : "To"} footer={kind === "transfer" ? "Between your brokers. Usually takes a few minutes." : "Bank transfers arrive in 1–2 business days. No fee."}>
        <Row lead={<span className={s.brokerMark} style={{ background: (kind === "deposit" ? from : to).color }}>{(kind === "deposit" ? from : to).mark}</span>} title={(kind === "deposit" ? from : to).name} sub={(kind === "deposit" ? from : to).sub} />
      </Group>
      <div className={s.padded} style={{ padding: "4px 16px 24px" }}>
        <Pill block onClick={() => onDone(`${m.verb} ${money(amount, 0)}: ${from.name} → ${to.name}`)}>{m.verb} {money(amount, 0)}</Pill>
      </div>
    </Sheet>
  );
}

const CLASS_COLOR: Record<string, string> = { Stock: "#0b0b0c", Index: "#8e8e93", Crypto: "#a5838b" };

/** The whole picture in one view: what it's made of, where it lives, and what moved today */
function Overall() {
  const { s: st, set } = useStore();
  const verified = st.kyc === "verified";
  if (!verified) return <div className={s.empty}><p>Verify and connect a wallet to see the overall picture.</p></div>;
  const held = holdings();
  const total = portfolioValue();
  const day = portfolioDay();
  const classes = Object.entries(held.reduce<Record<string, number>>((m, a) => ((m[a.kind] = (m[a.kind] ?? 0) + a.qty * a.price), m), {})).sort((a, b) => b[1] - a[1]);
  const sorted = [...held].sort((a, b) => b.change - a.change);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  const pctOf = (v: number) => `${((v / total) * 100).toFixed(0)}%`;
  return (
    <div className={s.overall}>
      <div className={s.overallStats}>
        <span><em>Today</em><Change value={day} text={money(Math.abs(day))} /></span>
        <span><em>Return</em><b className={s.up}>+{money(held.reduce((n, a) => n + (a.price - a.avg) * a.qty, 0), 0)}</b></span>
        <span><em>Assets</em><b>{held.length}</b></span>
      </div>
      <Group header="Allocation">
        <div className={s.allocBar} aria-hidden>
          {classes.map(([k, v]) => <i key={k} style={{ flex: v, background: CLASS_COLOR[k] }} />)}
        </div>
        {classes.map(([k, v]) => <Row key={k} lead={<span className={s.allocDot} style={{ background: CLASS_COLOR[k] }} />} title={k === "Index" ? "Indices" : k === "Stock" ? "Stocks" : k} trail={<span className={s.allocTrail}><b>{pctOf(v)}</b>{money(v, 0)}</span>} />)}
      </Group>
      <Group header="By wallet">
        {st.wallets.map((w) => <Row key={w.id} lead={<WalletArt w={w} />} title={w.name} sub={w.kind} trail={<span className={s.allocTrail}><b>{pctOf(walletValue(w))}</b>{money(walletValue(w), 0)}</span>} />)}
      </Group>
      <Group header="Today">
        <Row lead={<Mark mark={best.mark} color={best.color} size={32} />} title={`Best: ${best.ticker}`} trail={<Change value={best.change} filled />} chevron onClick={() => set({ asset: best.id })} />
        <Row lead={<Mark mark={worst.mark} color={worst.color} size={32} />} title={`Worst: ${worst.ticker}`} trail={<Change value={worst.change} filled />} chevron onClick={() => set({ asset: worst.id })} />
      </Group>
    </div>
  );
}

function HomeTab() {
  const { s: st, set } = useStore();
  const [view, setView] = useState<"overall" | "assets" | "news">("overall");
  const [move, setMove] = useState<MoveKind | null>(null);
  const [toast, setToast] = useState("");
  const [dark, setDark] = useState(true);
  const verified = st.kyc === "verified";
  const pending = st.kyc === "pending";
  const value = portfolioValue();
  const day = portfolioDay();
  const [wallets, setWallets] = useState(false);
  const cards: Card[] | null = verified
    ? [
        { id: "all", name: "All wallets", sub: `${st.wallets.length} wallets · synced now`, value, day, seed: 51, mark: "SS", bg: "linear-gradient(135deg, #f0c9cf 0%, #b58a94 42%, #5f6aa6 100%)" },
        ...st.wallets.map((w, i) => ({ id: w.id, name: w.name, sub: w.assets.length ? `${w.kind} · ${w.assets.length} assets` : `${w.kind} · syncing…`, value: walletValue(w), day: walletDay(w), seed: 53 + i * 4, mark: w.mark, bg: w.bg })),
      ]
    : null;
  const followed = ASSETS.filter((a) => st.follows.includes(a.id));
  const list = verified ? ASSETS.filter((a) => a.qty > 0) : followed;
  const news = NEWS.filter((n) => st.follows.includes(n.asset) || n.priority === "High");
  return (
    <div className={s.homeScroll} onScrollCapture={(e) => setDark((e.target as HTMLElement).scrollTop < 300)} data-ink={dark && !st.asset ? "light" : undefined}>
      <Page className={s.homePage}>
        <header className={s.walletHead}>
          <button type="button" className={s.avatar} aria-label="Settings" onClick={() => set({ tab: "settings" })}>NK</button>
          <span className={s.greeting}>
            <b>Morning, Nikita</b>
            <span>{verified ? `Verified · ${st.wallets.length} wallets` : pending ? "Verification in review" : "Not verified yet"}</span>
          </span>
        </header>
        <CardStack cards={cards} onVerify={() => set({ screen: "kyc" })} onOpen={() => setWallets(true)} />
        <div className={s.quick}>
          {MONEY.map((m) => (
            <button key={m.id} type="button" onClick={() => (verified ? setMove(m.id) : set({ screen: "kyc" }))}>
              <i>{m.icon}</i>
              {m.label}
            </button>
          ))}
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
          <Chip selected={view === "overall"} onClick={() => setView("overall")}>Overall</Chip>
          <Chip selected={view === "assets"} onClick={() => setView("assets")}>My Assets</Chip>
          <Chip selected={view === "news"} onClick={() => setView("news")}>News</Chip>
        </div>
        {view === "overall" ? (
          <Overall />
        ) : view === "assets" ? (
          <div className={s.plainList}>
            {list.map((a) => <AssetRow key={a.id} a={a} held={verified} onOpen={() => set({ asset: a.id })} />)}
          </div>
        ) : (
          <div className={s.newsStack} style={{ padding: "0 16px" }}>{news.map((n) => <NewsCard key={n.id} n={n} onOpen={() => set({ news: n.id })} compact />)}</div>
        )}
      </Page>
      {wallets && <WalletsSheet onClose={() => setWallets(false)} />}
      {move && <MoneySheet kind={move} onClose={() => setMove(null)} onDone={(text) => (setMove(null), setToast(text), setTimeout(() => setToast(""), 2600))} />}
      {toast && <div className={s.toast} role="status"><Check size={15} /> {toast}</div>}
    </div>
  );
}

/* ---------- Markets: the watchlists ("folders") ---------- */

function AddAssets({ onClose }: { onClose: () => void }) {
  const { s: st, set } = useStore();
  const [q, setQ] = useState("");
  const hits = ASSETS.filter((a) => (a.ticker + a.name).toLowerCase().includes(q.toLowerCase()));
  return (
    <Sheet title="Add Assets" onClose={onClose} trailing={<Pill size="s" onClick={onClose}>Done</Pill>}>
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
                <button type="button" className={s.addBtn} data-on={on || undefined} aria-label={on ? `Remove ${a.ticker}` : `Add ${a.ticker}`} onClick={() => set((p) => ({ follows: on ? p.follows.filter((x) => x !== a.id) : [...p.follows, a.id] }))}>
                  {on ? <X size={14} strokeWidth={2.8} /> : <Plus size={14} strokeWidth={2.8} />}
                </button>
              }
            />
          );
        })}
      </Group>
    </Sheet>
  );
}

function MarketsTab() {
  const { s: st, set } = useStore();
  const [list, setList] = useState("all");
  const [adding, setAdding] = useState(false);
  const ids = LISTS.find((l) => l.id === list)!.ids;
  const shown = ASSETS.filter((a) => ids.includes(a.id) && (list !== "all" || st.follows.includes(a.id) || a.qty > 0));
  return (
    <Page>
      <NavBar title="Markets" trailing={<GlassIcon label="Add assets" onClick={() => setAdding(true)}><Plus size={20} /></GlassIcon>} />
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
      <div className={s.chipRow} role="tablist" aria-label="Lists">
        {LISTS.map((l) => <Chip key={l.id} selected={l.id === list} onClick={() => setList(l.id)}>{l.name}</Chip>)}
        <Chip onClick={() => setAdding(true)}>+ New List</Chip>
      </div>
      <Group>
        {shown.length ? shown.map((a) => <AssetRow key={a.id} a={a} onOpen={() => set({ asset: a.id })} />) : (
          <div className={s.empty}>
            <p>This list is empty.</p>
            <Pill size="m" onClick={() => setAdding(true)}>Add Asset</Pill>
          </div>
        )}
      </Group>
      {adding && <AddAssets onClose={() => setAdding(false)} />}
    </Page>
  );
}

/* ---------- News: groups to narrow it, filters to sharpen it ---------- */

const PRIORITIES = ["High", "Medium", "Low"] as const;
const CHANNELS = [...new Set(NEWS.map((n) => n.channel))];

function NewsFilters({ prio, setPrio, off, setOff, onClose }: { prio: string[]; setPrio: (v: string[]) => void; off: string[]; setOff: (v: string[]) => void; onClose: () => void }) {
  const flip = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  return (
    <Sheet title="Filter" onClose={onClose} trailing={<Pill size="s" onClick={onClose}>Done</Pill>}>
      <Group header="Priority" footer="High priority news also arrives as a notification.">
        {PRIORITIES.map((p) => <Row key={p} title={<span className={s.prio} data-p={p}>{p}</span>} trail={<Toggle on={prio.includes(p)} onChange={() => setPrio(flip(prio, p))} label={`${p} priority`} />} />)}
      </Group>
      <Group header="Sources">
        {CHANNELS.map((c) => <Row key={c} title={c} trail={<Toggle on={!off.includes(c)} onChange={() => setOff(flip(off, c))} label={c} />} />)}
      </Group>
      <Group>
        <Row title="Reset Filters" onClick={() => (setPrio([...PRIORITIES]), setOff([]))} />
      </Group>
    </Sheet>
  );
}

function NewGroup({ onClose, onAdd }: { onClose: () => void; onAdd: (g: NewsGroup) => void }) {
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const ok = name.trim() && picked.length;
  return (
    <Sheet title="New Group" onClose={onClose} trailing={<Pill size="s" disabled={!ok} onClick={() => onAdd({ id: `g${Date.now()}`, name: name.trim(), assets: picked })}>Add</Pill>}>
      <Group footer="A group narrows the feed to the news about its assets.">
        <Field label="Name" value={name} onChange={setName} placeholder="e.g. Dividends" />
      </Group>
      <Group header="Assets">
        {ASSETS.map((a) => (
          <Row key={a.id} lead={<Mark mark={a.mark} color={a.color} size={30} />} title={a.ticker} sub={a.name} checked={picked.includes(a.id)} onClick={() => setPicked(picked.includes(a.id) ? picked.filter((x) => x !== a.id) : [...picked, a.id])} />
        ))}
      </Group>
    </Sheet>
  );
}

function NewsTab() {
  const { s: st, set } = useStore();
  const [group, setGroup] = useState("you");
  const [prio, setPrio] = useState<string[]>([...PRIORITIES]);
  const [off, setOff] = useState<string[]>([]);
  const [filters, setFilters] = useState(false);
  const [adding, setAdding] = useState(false);
  const g = st.groups.find((x) => x.id === group);
  const assets = group === "you" ? st.follows : group === "all" ? ASSETS.map((a) => a.id) : (g?.assets ?? []);
  const items = NEWS.filter((n) => assets.includes(n.asset) && prio.includes(n.priority) && !off.includes(n.channel));
  const active = PRIORITIES.length - prio.length + off.length;
  return (
    <Page>
      <NavBar
        title="News"
        trailing={
          <GlassIcon label={active ? `Filter, ${active} on` : "Filter"} onClick={() => setFilters(true)} data-on={active || undefined}>
            <ListFilter size={19} />
            {!!active && <span className={s.countBadge}>{active}</span>}
          </GlassIcon>
        }
      />
      <div className={s.chipRow} role="tablist" aria-label="Groups">
        <Chip selected={group === "you"} onClick={() => setGroup("you")}>For You</Chip>
        {st.groups.map((x) => <Chip key={x.id} selected={group === x.id} onClick={() => setGroup(x.id)}>{x.name}</Chip>)}
        <Chip selected={group === "all"} onClick={() => setGroup("all")}>All</Chip>
        <Chip onClick={() => setAdding(true)}>+ Group</Chip>
      </div>
      {g && (
        <div className={s.groupInfo}>
          <span>{g.assets.map((id) => assetById(id).ticker).join(" · ")}</span>
          <button type="button" className={s.textBtn} onClick={() => (set((p) => ({ groups: p.groups.filter((x) => x.id !== g.id) })), setGroup("you"))}>Remove Group</button>
        </div>
      )}
      <div className={s.newsStack}>
        {items.map((n) => <NewsCard key={n.id} n={n} onOpen={() => set({ news: n.id })} />)}
        {!items.length && (
          <div className={s.empty}>
            <p>No news here with these filters.</p>
            {!!active && <Pill size="m" kind="glass" onClick={() => (setPrio([...PRIORITIES]), setOff([]))}>Reset Filters</Pill>}
          </div>
        )}
      </div>
      {filters && <NewsFilters prio={prio} setPrio={setPrio} off={off} setOff={setOff} onClose={() => setFilters(false)} />}
      {adding && <NewGroup onClose={() => setAdding(false)} onAdd={(ng) => (set((p) => ({ groups: [...p.groups, ng] })), setGroup(ng.id), setAdding(false))} />}
    </Page>
  );
}

/** The search tab: the field sits at the bottom, in reach of the thumb */
function SearchTab() {
  const { set } = useStore();
  const [q, setQ] = useState("");
  const assets = ASSETS.filter((a) => q && (a.ticker + a.name).toLowerCase().includes(q.toLowerCase()));
  const news = NEWS.filter((n) => q && (n.title + n.tags.join(" ")).toLowerCase().includes(q.toLowerCase()));
  return (
    <Page bottom={170}>
      <NavBar title="Search" />
      {!q && (
        <Group header="Recent">
          {["NVDA", "#Supply chain", "Bitcoin ETF"].map((r) => <Row key={r} lead={<Search size={16} />} title={r} onClick={() => setQ(r.replace("#", ""))} />)}
        </Group>
      )}
      {!!assets.length && <Group header="Assets">{assets.map((a) => <AssetRow key={a.id} a={a} onOpen={() => set({ asset: a.id })} />)}</Group>}
      {!!news.length && <Group header="News"><div className={s.newsStack}>{news.map((n) => <NewsCard key={n.id} n={n} compact onOpen={() => set({ news: n.id })} />)}</div></Group>}
      {q && !assets.length && !news.length && <p className={s.empty}>No results for “{q}”.</p>}
      <Glass className={s.bottomSearch}>
        <Search size={17} />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Assets, news, #hashtags" aria-label="Search" />
        {q && <button type="button" aria-label="Clear" onClick={() => setQ("")}><X size={15} /></button>}
      </Glass>
    </Page>
  );
}

/* ---------- Asset detail and similar period ---------- */

function SimilarSheet({ n, onClose }: { n: News; onClose: () => void }) {
  const a = assetById(n.asset);
  const data = useMemo(() => reaction(n.similar.seed, n.similar.pct, n.similar.after), [n]);
  return (
    <Sheet title={a.ticker} onClose={onClose}>
      <div className={s.storyHead}>
        <span className={s.newsTop}>
          <span className={s.prio} data-p={n.priority}>{n.priority}</span>
          <span className={s.newsMeta}>{n.channel} · {n.ago} ago</span>
        </span>
        <h3>{n.title}</h3>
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
    </Sheet>
  );
}

function AssetDetail({ a }: { a: Asset }) {
  const { s: st, set } = useStore();
  const [range, setRange] = useState<Range>("3M");
  const [type, setType] = useState<"line" | "candles">("line");
  const [at, setAt] = useState<number | null>(null);
  const [tags, setTags] = useState(a.tags);
  const [alert, setAlert] = useState(false);
  const [sec, setSec] = useState<"overview" | "wallets" | "news" | "stats">("news");
  const data = useMemo(() => series(a.seed + RANGE_SEED[range], 64, a.price, RANGE_TREND[range] * Math.sign(a.change || 1), 0.014), [a, range]);
  const cs = useMemo(() => candles(a.seed + RANGE_SEED[range], 34, a.price), [a, range]);
  const following = st.follows.includes(a.id);
  const news = NEWS.filter((n) => n.asset === a.id);
  const verified = st.kyc === "verified";
  const ret = (a.price - a.avg) * a.qty;
  const holders = verified && a.qty > 0 ? st.wallets.filter((w) => w.assets.includes(a.id)) : [];
  return (
    <div className={s.push}>
      <Page>
        <NavBar
          large={false}
          title={a.ticker}
          onBack={() => set({ asset: null })}
          backLabel="Back"
          trailing={
            <>
              <GlassIcon label={type === "line" ? "Show candles" : "Show line"} onClick={() => setType(type === "line" ? "candles" : "line")}>
                {type === "line" ? <ChartCandlestick size={19} /> : <ChartLine size={19} />}
              </GlassIcon>
              <GlassIcon label={alert ? "Price alert on" : "Set price alert"} onClick={() => setAlert(!alert)} data-on={alert || undefined}>
                <Bell size={18} />
              </GlassIcon>
              <GlassIcon label={following ? "Unfollow" : "Follow"} onClick={() => set((p) => ({ follows: following ? p.follows.filter((x) => x !== a.id) : [...p.follows, a.id] }))} data-on={following || undefined}>
                <Star size={19} fill={following ? "currentColor" : "none"} />
              </GlassIcon>
            </>
          }
        />
        <section className={s.detailHead}>
          <Mark mark={a.mark} color={a.color} size={48} />
          <span>
            <span className={s.heroLabel}>{a.name} · {a.kind}</span>
            <span className={s.heroValue}>{money(at === null ? a.price : data[at])}</span>
            <Change value={a.change} text={`${Math.abs(a.change).toFixed(2)}% today`} />
          </span>
        </section>
        <div className={s.detailChart}>
          {type === "line" ? <LineChart data={data} up={data[data.length - 1] >= data[0]} onScrub={setAt} /> : <CandleChart data={cs} />}
          <div className={s.chartTools}>
            <Segmented options={RANGES} value={range} onChange={setRange} label="Range" small />
          </div>
        </div>
        <div className={s.chipRow} role="tablist" aria-label="Sections">
          {(["news", "overview", "wallets", "stats"] as const).map((x) => (
            <Chip key={x} selected={sec === x} onClick={() => setSec(x)}>
              {{ overview: "Overview", wallets: "Wallets", news: `News${news.length ? ` · ${news.length}` : ""}`, stats: "Key Stats" }[x]}
            </Chip>
          ))}
        </div>
        {sec === "overview" && (
          <>
            {verified && a.qty > 0 && (
              <Group header="Your position">
                <div className={s.stats}>
                  <span><em>Value</em><b>{money(a.qty * a.price)}</b></span>
                  <span><em>{a.kind === "Crypto" ? "Amount" : "Shares"}</em><b>{a.qty}</b></span>
                  <span><em>Avg cost</em><b>{money(a.avg)}</b></span>
                  <span><em>Return</em><b className={ret >= 0 ? s.up : s.down}>{ret >= 0 ? "+" : "−"}{money(Math.abs(ret), 0)}</b></span>
                </div>
              </Group>
            )}
            <Group header="Hashtags" footer="News with these hashtags comes first in your feed.">
              <div className={s.tagWrap}>
                {tags.map((t) => <Chip key={t} onRemove={() => setTags(tags.filter((x) => x !== t))}>#{t}</Chip>)}
                <Chip onClick={() => setTags([...tags, ["Earnings", "Guidance", "Rates", "ETF"].find((x) => !tags.includes(x)) ?? "Watch"])}>+ Add</Chip>
              </div>
            </Group>
          </>
        )}
        {sec === "wallets" && (
          <Group header={`Where you hold ${a.ticker}`} footer={holders.length ? "Values update with every sync." : "Buy it in any wallet and it shows up here."}>
            {holders.length ? (
              holders.map((w) => (
                <Row key={w.id} lead={<WalletArt w={w} />} title={w.name} sub={`${a.qty} ${a.kind === "Crypto" ? a.ticker : "shares"} · avg ${money(a.avg)}`} trail={money(a.qty * a.price)} />
              ))
            ) : (
              <div className={s.empty}><p>You don’t hold {a.ticker} in any wallet.</p></div>
            )}
          </Group>
        )}
        {sec === "news" && (
          <Group header="News">
            {news.length ? <div className={s.newsStack}>{news.map((n) => <NewsCard key={n.id} n={n} onOpen={() => set({ news: n.id })} />)}</div> : <div className={s.empty}><p>No news about {a.ticker} today.</p></div>}
          </Group>
        )}
        {sec === "stats" && (
          <Group header="Key stats">
            <div className={s.stats}>{a.stats.map(([k, v]) => <span key={k}><em>{k}</em><b>{v}</b></span>)}</div>
          </Group>
        )}
      </Page>
      {alert && <div className={s.toast} role="status"><Bell size={15} /> Alert at ±3% from {money(a.price)}</div>}
    </div>
  );
}

/* ---------- Settings ---------- */

function SettingsTab() {
  const { s: st, set } = useStore();
  const [notes, setNotes] = useState({ high: true, alerts: true, summary: false, quiet: true });
  const kycText = { none: "Not verified", pending: "In review", verified: "Verified" }[st.kyc];
  return (
    <Page>
      <NavBar title="Settings" />
      <Group>
        <Row lead={<span className={cx(s.avatar, s.avatarM)}>NK</span>} title="Nikita Kowalski" sub="nikita@example.com" chevron onClick={() => undefined} />
      </Group>
      <Group header="Account">
        <Row lead={<ShieldCheck size={20} />} title="Identity" trail={<span className={s.kycStatus} data-s={st.kyc}>{kycText}</span>} chevron={st.kyc !== "verified"} onClick={st.kyc === "verified" ? undefined : () => set({ screen: "kyc" })} />
        <Row lead={<Link2 size={20} />} title="Brokers" trail={st.kyc === "verified" ? "Revolut, Coinbase" : "—"} chevron onClick={() => undefined} />
      </Group>
      <Group header="Notifications" footer="Quiet hours hold everything but High priority from 22:00 to 8:00.">
        <Row lead={<Newspaper size={20} />} title="High priority news" trail={<Toggle on={notes.high} onChange={(v) => setNotes({ ...notes, high: v })} label="High priority news" />} />
        <Row lead={<Bell size={20} />} title="Price alerts" trail={<Toggle on={notes.alerts} onChange={(v) => setNotes({ ...notes, alerts: v })} label="Price alerts" />} />
        <Row lead={<Sparkles size={20} />} title="Daily summary" trail={<Toggle on={notes.summary} onChange={(v) => setNotes({ ...notes, summary: v })} label="Daily summary" />} />
        <Row lead={<Moon size={20} />} title="Quiet hours" trail={<Toggle on={notes.quiet} onChange={(v) => setNotes({ ...notes, quiet: v })} label="Quiet hours" />} />
      </Group>
      <Group header="News">
        <Row lead={<LayoutGrid size={20} />} title="Groups" trail={String(st.groups.length)} chevron onClick={() => set({ tab: "news" })} />
      </Group>
      <Group header="Appearance">
        <div className={s.padded}>
          <Segmented<Theme> options={[{ value: "system", label: "System" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} value={st.theme} onChange={(theme) => set({ theme })} label="Appearance" />
        </div>
      </Group>
      <Group footer="Widgets live on the Home Screen: hold the wallpaper, tap Edit.">
        <Row lead={<LayoutGrid size={20} />} title="Widgets" chevron onClick={() => set({ inApp: false, page: 1, editing: true, gallery: true })} />
        <Row lead={<AppIcon size={22} />} title="Replay Onboarding" onClick={() => set({ screen: "onboarding", onboarded: false })} />
      </Group>
      <Group>
        <Row title="Sign Out" destructive onClick={() => undefined} />
      </Group>
    </Page>
  );
}

/* ---------- Tab bar ---------- */

const TABS: { id: Exclude<Tab, "search">; label: string; icon: ReactNode }[] = [
  { id: "home", label: "Home", icon: <House size={22} /> },
  { id: "markets", label: "Markets", icon: <ChartNoAxesCombined size={22} /> },
  { id: "news", label: "News", icon: <Newspaper size={22} /> },
  { id: "settings", label: "Settings", icon: <Settings size={22} /> },
];

/** iOS tab bar: a floating glass capsule; search is its own circle at the trailing end */
function TabBar() {
  const { s: st, set } = useStore();
  const i = TABS.findIndex((t) => t.id === st.tab);
  return (
    <div className={s.tabBarWrap}>
      <Glass className={s.tabBar} role="tablist" aria-label="Sections" style={{ ["--i" as string]: Math.max(0, i), ["--n" as string]: TABS.length }}>
        {i >= 0 && <span className={s.tabThumb} aria-hidden />}
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={st.tab === t.id} className={s.tab} onClick={() => set({ tab: t.id, asset: null })}>
            {t.icon}
            <span>{t.label}</span>
            {t.id === "news" && <span className={s.tabBadge}>3</span>}
          </button>
        ))}
      </Glass>
      <Glass className={s.tabSearch} data-on={st.tab === "search" || undefined}>
        <button type="button" role="tab" aria-selected={st.tab === "search"} aria-label="Search" onClick={() => set({ tab: "search", asset: null })}>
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
  return (
    <div className={s.app}>
      <div className={s.tabPage} key={st.tab}>
        {st.tab === "home" && <HomeTab />}
        {st.tab === "markets" && <MarketsTab />}
        {st.tab === "news" && <NewsTab />}
        {st.tab === "settings" && <SettingsTab />}
        {st.tab === "search" && <SearchTab />}
      </div>
      {asset && <AssetDetail key={asset.id} a={asset} />}
      {!asset && <TabBar />}
      {news && <SimilarSheet n={news} onClose={() => set({ news: null })} />}
    </div>
  );
}
