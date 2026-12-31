"use client";

import { ArrowLeftRight, ArrowUpRight, BadgeCheck, Bell, BellOff, ChartCandlestick, ChartLine, Check, ChevronRight, ClipboardClock, Folders, FolderPlus, House, LayoutGrid, Newspaper, Plus, RefreshCw, Rss, Search, Share, ShieldCheck, Sparkles, Star, SunMoon, Wallet as WalletIcon, CreditCard, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ASSETS, MARKET, NEWS, RANGES, SECTORS, reaction, RANGE_SEED, RANGE_TREND, assetById, calmOf, candles, money, moved, periodsOf, alikeOf, sectorOf, series, type Asset, type AssetKind, type News, type Period, type Range } from "./data";
import { AddSource, SourceMark, feedOf } from "./AddSource";
import { signOut, switchTo } from "./accounts";
import { dayOf, heldIn, holdingsOf, lotOf, totalOf, walletDay, walletValue } from "./positions";
import { NO_FILTER, useStore, type MarketFilter, type AssetGroup, type NewsGroup, type Tab, type TourId, type Wallet } from "./store";
import { ChainMark } from "./nets";
import { AddWallet, HeadGlow, Swatches, Total, moveGlow, useNewWallet } from "./NewWallet";
import { OpenOrders } from "./Trade";
import { BuySheet, MONEY, MoneySheet, type MoveKind } from "./Money";
import { READ_ONLY, WATCH_ONLY, WalletArt, glowBg, Address } from "./wallet";
import { shareText, AppIcon, AskNotifications, Avatar, BigName, CandleChart, Change, Chip, Confirm, Field, Flip, Glass, GlassGroup, FilterIcon, GlassIcon, Group, Keyboard, LayerHost, LineChart, Mark, MenuIcon, melt, NavBar, Page, Pill, PinnedChips, PushPage, Rail, Row, Segmented, Sheet, SortRows, Sparkline, Toggle, cx, useToast, type Tap, SearchField } from "./ui";
import { AppearancePage, NotificationsPage, ProfilePage } from "./Account";
import { NEXT, Tour, nextTask, startTour } from "./Tour";
import { PullRefresh } from "./Refresh";
import { MovesPage, RecentMoves } from "./History";
import s from "./stockscoop.module.css";

/* ---------- shared rows ---------- */

/** A row for an asset. Held ones show what the position is worth, or the price, as set in Settings; the line under says the other */
function AssetRow({ a, onOpen, held, by }: { a: Asset; onOpen: () => void; held?: boolean; /** The story that moved it, in place of the name */ by?: News }) {
  const { s: st } = useStore();
  const unit = a.kind === "Crypto" ? a.ticker : "shares";
  const byValue = !!held && st.assetShow === "value";
  return (
    <button type="button" className={s.assetRow} onClick={onOpen}>
      <Mark mark={a.mark} color={a.color} />
      <span className={s.assetName} data-story={by ? "" : undefined}>
        <b>{a.ticker}</b>
        <span>{by ? <><em className={by.impact! >= 0 ? s.up : s.down}>{by.impact! >= 0 ? "+" : "−"}{Math.abs(by.impact!).toFixed(1)}%</em> · {by.title}</> : held ? `${a.qty} ${unit} · ${byValue ? money(a.price, 0) : money(a.qty * a.price, 0)}` : a.name}</span>
      </span>
      {!by && <Sparkline data={moved(a.seed, 28, a.price, a.change)} up={a.change >= 0} />}
      <span className={s.assetPrice}>
        <b><Flip>{byValue ? money(a.qty * a.price) : money(a.price)}</Flip></b>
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
      </span>
    </button>
  );
}

/* ---------- wallets ---------- */

function AllWallets({ onClick, only }: { onClick?: () => void; /** The wallets left on by the filter */ only?: Wallet[] }) {
  const { s: st } = useStore();
  const shown = only ?? st.wallets;
  const day = dayOf(shown);
  return <Total label={shown.length < st.wallets.length ? `${shown.length} of ${st.wallets.length} wallets` : st.wallets.length ? `All wallets · ${st.wallets.length}` : "No cards yet"} value={money(totalOf(shown))} note={!st.wallets.length ? "Tap to add the first one" : <Change value={day} text={`${money(Math.abs(day))} today`} />} onClick={onClick} tour="total" />;
}

/** A wallet's page in a dark head, laid out like the total */
const WalletTotal = ({ w, named, onClick }: { w: Wallet; /** On its own page: the name is the title, and the line under it says what it is */ named?: boolean; onClick?: () => void }) => (
  <Total name={named && <BigName value={w.name} />} label={named ? w.kind : w.name} value={money(walletValue(w))} note={heldIn(w).length ? <Change value={walletDay(w)} text={`${money(Math.abs(walletDay(w)))} today`} /> : "No assets yet"} onClick={onClick} tour="wallet" />
);

/** The head of Home: the total first, then a page for each wallet, laid out the same way. No cards: the wallet's colour glows from the top of the head.
 *  Tap the total for all wallets, or a wallet for that one */
function HomeRail({ front, setFront, onAt, locked, onVerify, onOpen }: { /** Where the swipe is, in pages */ onAt: (at: number) => void; front: number; setFront: (i: number) => void; locked: "none" | "pending" | null; onVerify: () => void; onOpen: (id: string) => void }) {
  const { s: st } = useStore();
  if (locked)
    return (
      <Total label="Portfolio" value="$ — —" note={locked === "pending" ? "Your total shows up here once you’re verified." : "Verify once, then connect a wallet to see your total."}>
        {locked === "pending" ? <span className={s.reviewTag}>In review</span> : <Pill size="s" kind="tonal" onClick={onVerify}>Verify Identity</Pill>}
      </Total>
    );
  return (
    <Rail index={front} onIndex={setFront} onAt={onAt} label="Wallets" labels={["All wallets", ...st.wallets.map((w) => w.name)]} className={s.homeRail}>
      <AllWallets onClick={() => onOpen("all")} />
      {st.wallets.map((w) => <WalletTotal key={w.id} w={w} onClick={() => onOpen(w.id)} />)}
    </Rail>
  );
}

/** Changing a wallet, on a sheet of its own: its name and colour. Removing it is in here too, so it is never a stray tap away */
function EditWallet({ w, onClose, onRemoved }: { w: Wallet; onClose: () => void; onRemoved: () => void }) {
  const { set } = useStore();
  const [name, setName] = useState(w.name);
  const [bg, setBg] = useState(w.bg);
  const [removing, setRemoving] = useState(false);
  const save = () => {
    set((p) => ({ wallets: p.wallets.map((x) => (x.id === w.id ? { ...x, name: name.trim(), mark: name.trim()[0].toUpperCase(), bg } : x)) }));
    onClose();
  };
  return (
    <Sheet title="Edit Wallet" onClose={onClose} trailing={<Pill size="s" disabled={!name.trim()} onClick={save}>Save</Pill>}>
      <div className={s.editName}><BigName value={name} onChange={setName} placeholder="Wallet Name" /></div>
      <div className={s.formStack}><Swatches value={bg} onChange={setBg} /></div>
      <Group><Row title="Remove Wallet" destructive onClick={() => setRemoving(true)} /></Group>
      {removing && <Confirm title={`Remove “${w.name}”?`} message="StockScoop stops reading it. Nothing changes at the broker or on the chain." action="Remove" onCancel={() => setRemoving(false)} onConfirm={() => (set((p) => ({ wallets: p.wallets.filter((x) => x.id !== w.id) })), onRemoved())} />}
    </Sheet>
  );
}

/** One wallet's head on a page: the same glow and layout as on Home, in a box */
const WalletPreview = ({ w }: { w: Wallet }) => <div className={cx(s.homeHero, s.walletHero)} style={{ background: glowBg(w.bg) }}><WalletTotal w={w} named /></div>;

/** One wallet's stats: what it holds, what moved, how it's connected; a button at the end to edit it. On a sheet, opening an asset closes the sheet;
 *  on a page it doesn't (`stay`), so Back returns to the wallet */
function WalletBody({ id, onClose, stay }: { id: string; onClose: () => void; stay?: boolean }) {
  const { s: st, set } = useStore();
  const w = st.wallets.find((x) => x.id === id);
  const [editing, setEditing] = useState(false);
  const [toast, show] = useToast();
  if (!w) return null;
  const crypto = w.type === "hot" || w.type === "cold";
  const acts = st.activity.filter((a) => a.wallet === w.id && !a.move);
  const copy = (e: Tap) => {
    navigator.clipboard?.writeText(w.address!).catch(() => {});
    show("Copied", true, e);
  };
  return (
    <>
      {crypto && w.address && (
        <button type="button" className={s.addrCard} aria-label={`Copy the ${w.net} address`} onClick={copy}>
          <span className={s.addrNet}><ChainMark chain={w.net} size={22} />{w.net} network</span>
          <span className={s.addrFull}><Address v={w.address} /></span>
        </button>
      )}
      <Group header="Holdings" footer={heldIn(w).length ? undefined : crypto ? "Coins sent to this address show up here at the next sync." : "Positions bought in this account show up here at the next sync."}>
        {heldIn(w).length ? holdingsOf([w]).map((a) => <AssetRow key={a.id} a={a} held onOpen={() => (stay || onClose(), set({ asset: a.id }))} />) : <div className={s.empty}><p>Nothing here yet.</p></div>}
      </Group>
      <RecentMoves wallet={w.id} />
      {!!acts.length && (
        <Group header="Recent activity">
          {acts.map((a) => <Row key={a.id} lead={<ArrowLeftRight size={18} />} title={a.text} sub={a.when} />)}
        </Group>
      )}
      <Group header="Connection" footer={crypto ? WATCH_ONLY : READ_ONLY}>
        <Row lead={<RefreshCw size={18} />} title="Sync Now" sub="Last synced just now" onClick={() => show(`${w.name} is up to date`)} />
        {!crypto && <Row lead={<WalletIcon size={18} />} title="Account" trail={<span className={s.mono}>···· {w.last4}</span>} />}
      </Group>
      <div className={s.editDo}><Pill kind="tonal" block onClick={() => setEditing(true)}>Edit Wallet</Pill></div>
      {editing && <EditWallet w={w} onClose={() => setEditing(false)} onRemoved={onClose} />}
      {toast}
    </>
  );
}

/** One wallet on its own sheet: its head, then its stats */
function WalletSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { s: st } = useStore();
  const w = st.wallets.find((x) => x.id === id);
  if (!w) return null;
  return (
    <Sheet named title={w.name} onClose={onClose} glow={<HeadGlow wallets={[w]} at={1} />} head={<WalletTotal w={w} named />}>
      <WalletBody id={id} onClose={onClose} />
    </Sheet>
  );
}

/** Home's head opened: swipe sideways through the total and each wallet, with the same glow. Under it, that page's stats;
 *  under the total, a chip for each wallet turns it off and on, and the total and the holdings follow. Plus adds a wallet right here:
 *  one more page, with the form under it. Back leaves it, and what was typed goes with it */
function CardDetail({ start, onClose, onAdded }: { start: string; onClose: () => void; onAdded: (w: Wallet) => void }) {
  const { s: st, set } = useStore();
  const [adding, setAdding] = useState(false);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const from = useRef(0);
  const draft = useNewWallet((w) => (setAdding(false), onAdded(w))); // the wallet takes the place of its draft, so the page stays
  const wallets = adding ? [...st.wallets, draft.wallet] : st.wallets;
  const ids = ["all", ...wallets.map((w) => w.id)];
  const [idx, setIdx] = useState(Math.max(0, ids.indexOf(start)));
  const cur = ids[idx];
  const w = st.wallets.find((x) => x.id === cur);
  // which wallets the total counts; a way to look, so it starts over each time the sheet opens
  const [off, setOff] = useState<string[]>([]);
  const on = st.wallets.filter((x) => !off.includes(x.id));
  const flip = (id: string) => setOff(off.includes(id) ? off.filter((x) => x !== id) : [...off, id]);
  const held = holdingsOf(on);
  const head = useRef<HTMLDivElement>(null);
  const plus = () => {
    clearTimeout(leaving.current);
    from.current = idx;
    setAdding(true);
    setIdx(st.wallets.length + 1);
    head.current?.closest(`.${s.sheetBody}`)?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const back = () => {
    setIdx(from.current);
    leaving.current = setTimeout(() => (setAdding(false), draft.clear()), 600); // once it has slid away
  };
  return (
    <Sheet
      title={cur === "all" ? "All wallets" : cur === "new" ? draft.wallet.name : w?.name || "Wallet"}
      onClose={onClose}
      onBack={cur === "new" ? back : undefined}
      trailing={cur === "new" ? draft.button : <GlassIcon label="Add wallet" data-tour="wallet-add" onClick={plus}><Plus size={20} strokeWidth={2.4} /></GlassIcon>}
      steady
      named={cur !== "all"}
      glow={<HeadGlow wallets={wallets} at={idx} />}
      head={
        <div ref={head}>
          <Rail index={idx} onIndex={setIdx} onAt={(at) => moveGlow(head.current?.closest("[role=dialog]"), at)} label="Wallets" labels={["All wallets", ...wallets.map((x) => x.name)]} className={s.homeRail}>
            <AllWallets only={on} />
            {st.wallets.map((x) => <WalletTotal key={x.id} w={x} named />)}
            {adding && draft.head}
          </Rail>
        </div>
      }
    >
      {cur === "new" && draft.form}
      {cur === "all" && (
        <>
          {st.wallets.length > 1 && (
            <div className={s.chipRow} role="group" aria-label="Wallets in the total">
              {st.wallets.map((x) => (
                <Chip key={x.id} selected={!off.includes(x.id)} onClick={() => flip(x.id)}>
                  {!off.includes(x.id) && <Check size={14} strokeWidth={3} aria-hidden />}
                  {x.name}
                </Chip>
              ))}
            </div>
          )}
          <Group header="Holdings" footer={held.length ? READ_ONLY : undefined}>
            {held.length ? held.map((a) => <AssetRow key={a.id} a={a} held onOpen={() => (onClose(), set({ asset: a.id }))} />) : <div className={s.empty}><p>{on.length ? "Nothing here yet." : "Every wallet is off. Turn one on above."}</p></div>}
          </Group>
        </>
      )}
      {w && <WalletBody id={w.id} onClose={onClose} />}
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
            sub={heldIn(x).length ? `${x.kind} · ${heldIn(x).map((id) => assetById(id).ticker).join(", ")}` : `${x.kind} · no assets yet`}
            trail={money(walletValue(x), 0)}
            chevron
            onClick={() => setOpen(x.id)}
          />
        ))}
        {!st.wallets.length && <div className={s.empty}><p>No wallets yet. Add the first one.</p></div>}
      </Group>
      {w && (
        <PushPage title="Wallet" onBack={() => setOpen(null)}>
          <WalletPreview w={w} />
          <WalletBody id={w.id} onClose={() => setOpen(null)} stay />
        </PushPage>
      )}
      {adding && <AddWallet onClose={() => setAdding(false)} onAdded={(nw) => (setAdding(false), show(`${nw.name} added`))} />}
      {toast}
    </PushPage>
  );
}

/* ---------- the onboarding, inside the app ---------- */

const isOwn = (n: News) => n.trust === "Social post" || n.trust === "Your link";

/** The first task after registration: bring a source of news. It takes the place of the total until it is done or put off */
/** The next thing to learn, in the dark head. Its button starts the tour, which lights up what to press */
function FirstTask({ id }: { id: keyof typeof NEXT }) {
  const { s: st, set } = useStore();
  return (
    <div className={s.firstTask}>
      {id === "card" ? (
        <span className={s.cardStack} aria-hidden><i /><i /><i><b>{st.profile.name}</b><em>···· 4417</em></i></span>
      ) : (
        <span className={s.srcStack} aria-hidden>
          {(["x", "reddit", "telegram", "youtube", "link"] as const).map((k) => <SourceMark key={k} kind={k} size={48} />)}
        </span>
      )}
      <h2>{NEXT[id].title}</h2>
      <p>{NEXT[id].text}</p>
      <Pill block onClick={() => set((p) => startTour(p, id))}>Show Me How</Pill>
      <button type="button" className={s.textBtn} onClick={() => set((p) => ({ setup: { ...p.setup, skip: true } }))}>Not Now</button>
    </div>
  );
}

/** What else is worth doing first. Any order, each a tap away, and the list can be put away.
 *  While the first task fills the head, the list holds only what comes after it */
function Setup({ first }: { first: string | null }) {
  const { s: st, set } = useStore();
  const [following, setFollowing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [toast, show] = useToast();
  const names = st.follows.map((id) => assetById(id).ticker);
  const tour = (id: TourId) => () => set((p) => startTour(p, id));
  const verified = st.kyc === "verified";
  const all: { id: string; icon: ReactNode; title: string; sub: string; done: boolean; go?: () => void }[] = [
    { id: "kyc", icon: <ShieldCheck size={20} />, title: "Verify identity", sub: st.kyc === "pending" ? "In review" : "To add a card and see your total", done: verified, go: st.kyc === "none" ? () => set({ screen: "kyc" }) : undefined },
    { id: "card", icon: <CreditCard size={20} />, title: "Add a card", sub: st.wallets[0]?.name ?? "A broker, a bank or a crypto wallet", done: !!st.wallets.length, go: tour("card") },
    { id: "source", icon: <Rss size={20} />, title: "Add a source of news", sub: st.sources[0]?.name ?? "A social account or a link", done: !!st.sources.length, go: tour("source") },
    { id: "story", icon: <Newspaper size={20} />, title: "Read a story", sub: "And what the price did last time", done: !!st.setup.read, go: tour("story") },
    { id: "follow", icon: <Star size={20} />, title: "Pick what you follow", sub: names.length ? `${names.slice(0, 3).join(", ")}${names.length > 3 ? ` and ${names.length - 3} more` : ""}` : "Nothing yet", done: st.setup.follow && !!names.length, go: () => (setFollowing(true), tour("follow")()) },
    { id: "notes", icon: <Bell size={20} />, title: "Turn on notifications", sub: "Only important news and your price alerts", done: st.notes.on, go: st.notes.on ? undefined : () => setAsking(true) },
  ];
  // one of the two: the card can't be added before the check
  const tasks = all.filter((x) => x.id !== (verified ? "kyc" : "card"));
  const n = tasks.filter((t) => t.done).length;
  const hide = () => set((p) => ({ setup: { ...p.setup, on: false } }));
  return (
    <>
      <Group header={first ? "After that" : "Get started"} action={<span className={s.setupAction}>{!first && `${n} of ${tasks.length}`}<button type="button" className={s.textBtn} onClick={hide}>{n === tasks.length ? "Done" : "Hide"}</button></span>}>
        {tasks.filter((t) => t.id !== first).map((t) => <Row key={t.id} lead={t.icon} title={t.title} sub={t.sub} multi checked={t.done} onClick={t.go} />)}
      </Group>
      {following && <AddAssets onClose={() => (setFollowing(false), set((p) => ({ setup: { ...p.setup, follow: true } })))} />}
      {asking && <AskNotifications onAnswer={(on) => (setAsking(false), set((p) => ({ notes: { ...p.notes, on } })), show(on ? "Notifications are on" : "You can turn them on in Settings"))} />}
      {toast}
    </>
  );
}

/* ---------- Home: a wallet of accounts, then the overall picture, my assets or news ---------- */

/** The picture of your own money: the totals, where it lives, what moved today */
function OverallPicture({ onWallet }: { onWallet: (id: string) => void }) {
  const { s: st, set } = useStore();
  // before verification there is nothing to sum up; the head, the tasks and the banner already say why
  if (st.kyc !== "verified") return null;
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
        <span><em>You own</em><b>{held.length} asset{held.length === 1 ? "" : "s"}</b></span>
      </div>
      <Group header="By wallet" fold="by-wallet">
        {st.wallets.map((w) => <Row key={w.id} lead={<WalletArt w={w} />} title={w.name} sub={w.kind} trail={<span className={s.allocTrail}><b>{pctOf(walletValue(w))}</b><Flip>{money(walletValue(w), 0)}</Flip></span>} onClick={() => onWallet(w.id)} />)}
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
  const { set } = useStore();
  const rows = [...ASSETS].sort((a, b) => key(b) - key(a)).slice(0, 8);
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
            <span className={s.mktNum}><Flip>{money(a.price)}</Flip></span>
            <span className={s.mktNum}><Change value={a.change} /></span>
            <span className={s.mktNum}>{billions(MARKET[a.id].cap)}</span>
          </button>
        ))}
        <Pill kind="tonal" size="m" block onClick={() => set({ tab: "markets" })}>See All in Markets</Pill>
      </div>
    </Group>
  );
}

/** The Overall tab: your picture first, then the market */
function Overall({ onWallet }: { onWallet: (id: string) => void }) {
  const { set } = useStore();
  return (
    <>
      <OverallPicture onWallet={onWallet} />
      <MarketTable onOpen={(id) => set({ asset: id })} />
    </>
  );
}

function HomeTab() {
  const { s: st, set } = useStore();
  const [move, setMove] = useState<MoveKind | "history" | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [front, setFront] = useState(0);
  const [dark, setDark] = useState(true);
  const [under, setUnder] = useState(false); // something has scrolled under the status bar
  const home = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const [toast, show] = useToast();
  const verified = st.kyc === "verified";
  const pending = st.kyc === "pending";
  const view = st.homeView;
  const list = verified ? holdingsOf(st.wallets) : ASSETS.filter((a) => st.follows.includes(a.id));
  const news = feedOf(st).filter((n) => st.follows.includes(n.asset) || n.priority === "High" || isOwn(n));
  // a new account: the head holds the one task that matters, not an empty total
  const task = nextTask(st);
  const first = st.setup.on && !st.setup.skip && !st.tour && (task === "card" || (task === "source" && !verified)) ? task : null;
  const added = (w: Wallet) => {
    setFront(st.wallets.length + 1);
    show(`${w.name} added`);
  };
  return (
    <div ref={home} className={s.homeScroll} onScrollCapture={(e) => {
      const el = e.target as HTMLElement;
      if (!el.contains(hero.current)) return;
      setDark(el.scrollTop < (hero.current?.offsetHeight ?? 0) - 36);
      setUnder(el.scrollTop > 2);
    }} data-under={under || undefined} data-ink={dark && !st.asset ? "light-top" : undefined}>
      <Page className={s.homePage}>
        <div ref={hero} className={s.homeHero} data-lit={verified || undefined}>
        {verified && <HeadGlow wallets={st.wallets} at={front} />}
        <PullRefresh onDark />
        <h1 className={s.sr}>Home</h1>
        {first ? <FirstTask id={first} /> : <>
        <HomeRail onAt={(at) => moveGlow(home.current, at)} front={front} setFront={setFront} locked={verified ? null : pending ? "pending" : "none"} onVerify={() => set({ screen: "kyc" })} onOpen={setSheet} />
        <div className={s.quick}>
          {[...MONEY, { id: "history" as const, label: "History", icon: <ClipboardClock size={20} /> }].map((m) => (
            <button key={m.id} type="button" onClick={() => (verified ? setMove(m.id) : pending ? show("Available once you’re verified") : set({ screen: "kyc" }))}>
              <i>{m.icon}</i>
              {m.label}
            </button>
          ))}
        </div>
        </>}
        </div>
        {st.setup.on && <Setup first={first} />}
        {pending && (
          <div className={s.banner} data-pending>
            <ShieldCheck size={22} />
            <span>
              <b>Checking your documents</b>
              We’ll notify you in a minute.
            </span>
            <Pill kind="tonal" size="s" onClick={() => set({ kyc: "verified" })}>Refresh</Pill>
          </div>
        )}
        <PinnedChips bar={false}>
          <span className={s.chipGroup} role="tablist" aria-label="Show">
            <Chip role="tab" selected={view === "overall"} onClick={() => set({ homeView: "overall" })}>Overall</Chip>
            <Chip role="tab" selected={view === "assets"} onClick={() => set({ homeView: "assets" })}>{verified ? "My Assets" : "Watchlist"}</Chip>
            <Chip role="tab" selected={view === "news"} onClick={() => set({ homeView: "news" })}>News</Chip>
          </span>
        </PinnedChips>
        {view === "overall" ? (
          <Overall onWallet={setSheet} />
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
      {move === "history" && <MovesPage onBack={() => setMove(null)} />}
      {move && move !== "history" && (
        <MoneySheet
          kind={move}
          onClose={() => setMove(null)}
        />
      )}
      {toast}
    </div>
  );
}

/* ---------- groups: investments in Markets, stories in News. Two kinds, two forms ---------- */

function AssetGroupSheet({ initial, onClose, onSave }: { initial?: AssetGroup; onClose: () => void; onSave: (g: AssetGroup) => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [picked, setPicked] = useState<string[]>(initial?.assets ?? []);
  const [q, setQ] = useState("");
  const ok = name.trim() && picked.length;
  return (
    <Sheet title="Investment Group" steady onClose={onClose} trailing={<Pill size="s" disabled={!ok} onClick={() => onSave({ id: initial?.id ?? `g${Date.now()}`, name: name.trim(), assets: picked })}>{initial ? "Save" : "Add"}</Pill>}>
      <div className={s.formStack}>
        <Field label="Name" value={name} onChange={setName} placeholder="e.g. Dividends" />
        <span className={s.formHint}>Assets to watch together in Markets. It doesn’t change your news.</span>
      </div>
      <SearchField value={q} onChange={setQ} placeholder="Ticker or company" label="Search assets" />
      <Group header={picked.length ? `Assets · ${picked.length} picked` : "Assets"}>
        {ASSETS.filter((a) => (a.ticker + a.name).toLowerCase().includes(q.trim().toLowerCase())).map((a) => (
          <Row key={a.id} lead={<Mark mark={a.mark} color={a.color} size={30} />} title={a.ticker} sub={a.name} multi checked={picked.includes(a.id)} onClick={() => setPicked(flip(picked, a.id))} />
        ))}
      </Group>
    </Sheet>
  );
}

function NewsGroupSheet({ initial, onClose, onSave }: { initial?: NewsGroup; onClose: () => void; onSave: (g: NewsGroup) => void }) {
  const { s: st } = useStore();
  const [name, setName] = useState(initial?.name ?? "");
  const [topics, setTopics] = useState<string[]>(initial?.topics ?? []);
  const [from, setFrom] = useState<string[]>(initial?.from ?? []);
  const feed = feedOf(st);
  // what is already in the group stays on the list, even when no story has it today
  const allTopics = [...new Set([...(initial?.topics ?? []), ...feed.flatMap((n) => n.tags)])];
  const channels = [...new Set([...(initial?.from ?? []), ...feed.map((n) => n.channel)])];
  const count = feed.filter((n) => inNewsGroup(n, { topics, from })).length;
  const ok = name.trim() && topics.length + from.length;
  return (
    <Sheet title="News Group" steady onClose={onClose} trailing={<Pill size="s" disabled={!ok} onClick={() => onSave({ id: initial?.id ?? `g${Date.now()}`, name: name.trim(), topics, from })}>{initial ? "Save" : "Add"}</Pill>}>
      <div className={s.formStack}>
        <Field label="Name" value={name} onChange={setName} placeholder="e.g. Earnings season" />
        <span className={s.formHint}>{ok ? `${count} ${count === 1 ? "story" : "stories"} in the feed now` : "Pick topics, sources, or both. It doesn’t change your investments."}</span>
      </div>
      <Group header="Topics" footer="Nothing picked means any topic.">
        <div className={s.tagWrap}>{allTopics.map((x) => <Chip key={x} selected={topics.includes(x)} onClick={() => setTopics(flip(topics, x))}>{x}</Chip>)}</div>
      </Group>
      <Group header="Sources" footer="Nothing picked means any source.">
        {channels.map((c) => <Row key={c} title={c} sub={feed.find((n) => n.channel === c)?.trust} multi checked={from.includes(c)} onClick={() => setFrom(flip(from, c))} />)}
      </Group>
    </Sheet>
  );
}
const flip = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
const inNewsGroup = (n: News, g: Pick<NewsGroup, "topics" | "from">) => (!g.topics.length || n.tags.some((x) => g.topics.includes(x))) && (!g.from.length || g.from.includes(n.channel));

/* ---------- Markets: movers, then the watchlists ---------- */

function AddAssets({ onClose }: { onClose: () => void }) {
  const { s: st, set } = useStore();
  const [q, setQ] = useState("");
  const hits = ASSETS.filter((a) => (a.ticker + a.name).toLowerCase().includes(q.toLowerCase()));
  return (
    <Sheet title="Follow Assets" steady onClose={onClose} trailing={<Pill size="s" data-tour="follow-done" onClick={onClose}>Done</Pill>}>
      <SearchField value={q} onChange={setQ} placeholder="Ticker or company" label="Search assets" />
      <Group>
        {hits.map((a, i) => {
          const on = st.follows.includes(a.id);
          return (
            <Row
              key={a.id}
              lead={<Mark mark={a.mark} color={a.color} size={32} />}
              title={a.ticker}
              sub={a.name}
              trail={
                <button type="button" className={s.addBtn} data-tour={i === 1 ? "follow-list" : undefined} data-on={on || undefined} aria-label={on ? `Unfollow ${a.ticker}` : `Follow ${a.ticker}`} onClick={() => set((p) => ({ follows: on ? p.follows.filter((x) => x !== a.id) : [...p.follows, a.id] }))}>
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
        <b className={up ? s.up : s.down}>{Math.abs(a.change).toFixed(Math.abs(a.change) < 10 ? 1 : 0)}%</b>
      </span>
    </span>
  );
}

/** The latest story that moved an asset in the last day */
const moverStory = (id: string) => NEWS.find((n) => n.asset === id && n.impact && !n.ago.endsWith("d"));
const KINDS: { value: AssetKind; label: string }[] = [{ value: "Stock", label: "Stocks" }, { value: "ETF", label: "ETFs" }, { value: "Index", label: "Indices" }, { value: "Crypto", label: "Crypto" }];
const MOVES: { value: MarketFilter["move"]; label: string }[] = [{ value: "any", label: "Any" }, { value: "up", label: "Rising" }, { value: "down", label: "Falling" }];
const ORDERS: { value: MarketFilter["sort"]; label: string }[] = [{ value: "cap", label: "Market cap" }, { value: "up", label: "Top gainers" }, { value: "down", label: "Top losers" }, { value: "name", label: "A to Z" }];
const byFilter = (list: Asset[], f: MarketFilter) =>
  list
    .filter((a) => (!f.kinds.length || f.kinds.includes(a.kind)) && (!f.sectors.length || f.sectors.includes(sectorOf(a.id)!)) && (f.move === "any" || (f.move === "up" ? a.change > 0 : a.change < 0)) && (!f.news || !!moverStory(a.id)))
    .sort((a, b) => (f.sort === "name" ? a.ticker.localeCompare(b.ticker) : f.sort === "up" ? b.change - a.change : f.sort === "down" ? a.change - b.change : (MARKET[b.id].cap ?? -1) - (MARKET[a.id].cap ?? -1)));

/** Narrows whichever list is open. The button counts what is left, so nobody closes it onto an empty page by surprise */
function MarketFilters({ list, onClose }: { list: Asset[]; onClose: () => void }) {
  const { s: st, set } = useStore();
  const f = st.market;
  const put = (x: Partial<MarketFilter>) => set({ market: { ...f, ...x } });
  const flip = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  const n = byFilter(list, f).length;
  return (
    <Sheet title="Filter" onClose={onClose} trailing={<Pill size="s" kind="tonal" onClick={() => set({ market: NO_FILTER })}>Reset</Pill>}>
      <Group footer="Only assets a story moved in the last day. Each one says which story and by how much.">
        <Row lead={<Newspaper size={20} />} title="Moved by News" trail={<Toggle on={f.news} onChange={(news) => put({ news })} label="Moved by news" />} />
      </Group>
      <Group header="Type" fold="market-type"><div className={s.tagWrap}>{KINDS.map((k) => <Chip key={k.value} selected={f.kinds.includes(k.value)} onClick={() => put({ kinds: flip(f.kinds, k.value) })}>{k.label}</Chip>)}</div></Group>
      <Group header="Sector" fold="market-sector"><div className={s.tagWrap}>{SECTORS.map((x) => <Chip key={x} selected={f.sectors.includes(x)} onClick={() => put({ sectors: flip(f.sectors, x) })}>{x}</Chip>)}</div></Group>
      <Group header="Today"><Segmented options={MOVES} value={f.move} onChange={(move) => put({ move })} label="Move today" /></Group>
      <Group header="Sort by"><div className={s.tagWrap} role="radiogroup" aria-label="Sort by">{ORDERS.map((x) => <Chip key={x.value} role="radio" selected={f.sort === x.value} onClick={() => put({ sort: x.value })}>{x.label}</Chip>)}</div></Group>
      <div className={cx(s.sheetActions, s.sheetStick)}><Pill block disabled={!n} onClick={onClose}>{n ? `Show ${n} Asset${n > 1 ? "s" : ""}` : "Nothing Matches"}</Pill></div>
    </Sheet>
  );
}

function MarketsTab() {
  const { s: st, set } = useStore();
  const [list, setList] = useState("all");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<AssetGroup | "new" | null>(null);
  const [sorting, setSorting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const f = st.market;
  const cur = st.lists.find((l) => l.id === list) ?? st.lists[0];
  // the group was removed on its page
  if (list !== "mine" && cur.id !== list) setList("all");
  const held = st.kyc === "verified" ? holdingsOf(st.wallets).map((a) => a.id) : [];
  const inList = list === "all" ? ASSETS : ASSETS.filter((a) => (list === "mine" ? st.follows.includes(a.id) || held.includes(a.id) : cur.assets.includes(a.id)));
  const shown = byFilter(inList, f);
  const active = f.kinds.length + f.sectors.length + Number(f.move !== "any") + Number(f.news);
  return (
    <Page>
      <PullRefresh />
      <NavBar
        title="Markets"
        trailing={
          <GlassGroup>
            <FilterIcon on={active} onClick={() => setFiltering(true)} />
            <MenuIcon label="Add to Markets" items={[
              { label: "Follow Assets", icon: <Star size={20} />, onClick: () => setAdding(true) },
              { label: "New Investment Group", icon: <FolderPlus size={20} />, onClick: () => setEditing("new") },
              { label: "Manage Groups", icon: <Folders size={20} />, onClick: () => setSorting(true) },
            ]}>
              <Plus size={20} />
            </MenuIcon>
          </GlassGroup>
        }
      />
      <section className={s.moversBand} aria-label="Movers today">
        <h2>Movers Today</h2>
        <div className={s.movers}>
          {[...ASSETS].sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 8).map((a) => (
            <button key={a.id} type="button" className={s.mover} onClick={() => set({ asset: a.id })}>
              <span><Mark mark={a.mark} color={a.color} size={28} /><b>{a.ticker}</b></span>
              <Sparkline data={moved(a.seed, 20, a.price, a.change)} up={a.change >= 0} w={104} h={32} />
              <span><em><Flip>{money(a.price)}</Flip></em><Change value={a.change} /></span>
            </button>
          ))}
        </div>
      </section>
      <div className={s.listHead}>
        <h2>All Markets</h2>
      </div>
      <PinnedChips>
        <span className={s.chipGroup} role="tablist" aria-label="Investment groups">
          <Chip role="tab" selected={list === "all"} onClick={() => setList("all")}>All</Chip>
          <Chip role="tab" selected={list === "mine"} onClick={() => setList("mine")}>Following</Chip>
          {st.lists.filter((l) => l.id !== "all").map((l) => <Chip key={l.id} role="tab" selected={l.id === list} onClick={() => setList(l.id)}>{l.name}</Chip>)}
        </span>
      </PinnedChips>
      {list !== "all" && list !== "mine" && (
        <div className={s.groupInfo}>
          <span>{cur.assets.length} {cur.assets.length === 1 ? "asset" : "assets"}</span>
          <span>
            <button type="button" className={s.textBtn} onClick={() => setEditing(cur)}>Edit</button>
            <button type="button" className={cx(s.textBtn, s.textDanger)} onClick={() => setDeleting(true)}>Remove</button>
          </span>
        </div>
      )}
      <Group>
        {shown.map((a) => <AssetRow key={a.id} a={a} by={f.news ? moverStory(a.id) : undefined} onOpen={() => set({ asset: a.id })} />)}
        {!shown.length && (inList.length ? (
          <div className={s.empty}>
            <p>Nothing here matches the filters.</p>
            <Pill size="m" kind="tonal" onClick={() => set({ market: NO_FILTER })}>Reset Filters</Pill>
          </div>
        ) : (
          <div className={s.empty}>
            <p>Nothing here yet.</p>
            <Pill size="m" onClick={() => setAdding(true)}>Follow Assets</Pill>
          </div>
        ))}
      </Group>
      {filtering && <MarketFilters list={inList} onClose={() => setFiltering(false)} />}
      {adding && <AddAssets onClose={() => setAdding(false)} />}
      {sorting && <AssetGroupsPage onBack={() => setSorting(false)} />}
      {editing && <AssetGroupSheet initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSave={(l) => (set((p) => ({ lists: keep(p.lists, l) })), setList(l.id), setEditing(null))} />}
      {deleting && (
        <Confirm title={`Remove “${cur.name}”?`} message={ASSETS_STAY} action="Remove" onCancel={() => setDeleting(false)} onConfirm={() => (set((p) => ({ lists: p.lists.filter((x) => x.id !== cur.id) })), setList("all"), setDeleting(false))} />
      )}
    </Page>
  );
}

/* ---------- News: groups to narrow it, filters to sharpen it ---------- */

const PRIORITIES = ["High", "Medium", "Low"] as const;

function NewsFilters({ onClose }: { onClose: () => void }) {
  const { s: st, set } = useStore();
  const feed = feedOf(st);
  const channels = [...new Set(feed.map((n) => n.channel))];
  return (
    <Sheet title="Filter" onClose={onClose} trailing={<Pill size="s" onClick={onClose}>Done</Pill>}>
      <Group header="Priority" footer="High priority news also arrives as a notification.">
        {PRIORITIES.map((p) => <Row key={p} title={<span className={s.prio} data-p={p}>{p}</span>} trail={<Toggle on={st.newsPrio.includes(p)} onChange={() => set({ newsPrio: flip(st.newsPrio, p) })} label={`${p} priority`} />} />)}
      </Group>
      <Group header="Sources">
        {channels.map((c) => <Row key={c} title={c} sub={feed.find((n) => n.channel === c)!.trust} trail={<Toggle on={!st.newsOff.includes(c)} onChange={() => set({ newsOff: flip(st.newsOff, c) })} label={c} />} />)}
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
  const [managing, setManaging] = useState(false);
  const [sorting, setSorting] = useState(false);
  const group = st.newsGroup;
  const g = st.groups.find((x) => x.id === group);
  // news with a hashtag the user added to an asset comes first; the rest keeps its order
  const mine = Object.entries(st.tags).flatMap(([id, ts]) => ts.filter((x) => !assetById(id).tags.includes(x))).map((x) => x.toLowerCase());
  const hit = (n: News) => Number(n.tags.some((x) => mine.includes(x.toLowerCase())));
  const inGroup = (n: News) => (g ? inNewsGroup(n, g) : group === "mine" ? isOwn(n) : group === "all" || st.follows.includes(n.asset) || isOwn(n));
  const items = feedOf(st).filter((n) => inGroup(n) && st.newsPrio.includes(n.priority) && !st.newsOff.includes(n.channel)).sort((a, b) => hit(b) - hit(a));
  const active = PRIORITIES.length - st.newsPrio.length + st.newsOff.length;
  return (
    <Page>
      <PullRefresh />
      <NavBar
        title="News"
        trailing={
          <GlassGroup>
            <FilterIcon on={active} onClick={() => setFilters(true)} />
            <MenuIcon label="Add to News" data-tour="news-add" items={[
              { label: "News Source", icon: <Rss size={20} />, tour: "news-add-source", onClick: () => set({ addingSource: true }) },
              { label: "New News Group", icon: <FolderPlus size={20} />, onClick: () => setEditing("new") },
              { label: "Manage Groups", icon: <Folders size={20} />, onClick: () => setSorting(true) },
            ]}>
              <Plus size={20} />
            </MenuIcon>
          </GlassGroup>
        }
      />
      <PinnedChips>
        <span className={s.chipGroup} role="tablist" aria-label="Groups">
          <Chip role="tab" selected={group === "you"} onClick={() => set({ newsGroup: "you" })}>For You</Chip>
          <Chip role="tab" selected={group === "mine"} onClick={() => set({ newsGroup: "mine" })}>My Sources</Chip>
          {st.groups.map((x) => <Chip key={x.id} role="tab" selected={group === x.id} onClick={() => set({ newsGroup: x.id })}>{x.name}</Chip>)}
          <Chip role="tab" selected={group === "all"} onClick={() => set({ newsGroup: "all" })}>All</Chip>
        </span>
      </PinnedChips>
      {group === "mine" && !!st.sources.length && (
        <div className={s.groupInfo}>
          <span>{st.sources.length} {st.sources.length === 1 ? "source" : "sources"}</span>
          <span>
            <button type="button" className={s.textBtn} onClick={() => set({ addingSource: true })}>Add</button>
            <button type="button" className={s.textBtn} onClick={() => setManaging(true)}>Manage</button>
          </span>
        </div>
      )}
      {g && (
        <div className={s.groupInfo}>
          <span>{newsGroupSays(g)}</span>
          <span>
            <button type="button" className={s.textBtn} onClick={() => setEditing(g)}>Edit</button>
            <button type="button" className={cx(s.textBtn, s.textDanger)} onClick={() => setRemoving(true)}>Remove</button>
          </span>
        </div>
      )}
      <div className={s.newsStack}>
        {items.map((n, i) => <div key={n.id} className={s.tourBox} data-tour={i ? undefined : "story"}><NewsCard n={n} onOpen={() => set({ news: n.id })} /></div>)}
        {!items.length && group === "mine" && !st.sources.length ? (
          <div className={s.empty}>
            <p>Add a social account or a link, and its stories show up here with the asset they’re about.</p>
            <Pill size="m" onClick={() => set({ addingSource: true })}>Add a Source</Pill>
          </div>
        ) : !items.length && (
          <div className={s.empty}>
            <p>No news here with these filters.</p>
            {!!active && <Pill size="m" kind="tonal" onClick={() => set({ newsPrio: [...PRIORITIES], newsOff: [] })}>Reset Filters</Pill>}
          </div>
        )}
      </div>
      {sorting && <NewsGroupsPage onBack={() => setSorting(false)} />}
      {managing && <SourcesPage onBack={() => setManaging(false)} />}
      {filters && <NewsFilters onClose={() => setFilters(false)} />}
      {editing && (
        <NewsGroupSheet
          initial={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={(ng) => (set((p) => ({ groups: keep(p.groups, ng), newsGroup: ng.id })), setEditing(null))}
        />
      )}
      {removing && g && (
        <Confirm title={`Remove “${g.name}”?`} message={NEWS_STAYS} action="Remove" onCancel={() => setRemoving(false)} onConfirm={() => (set((p) => ({ groups: p.groups.filter((x) => x.id !== g.id), newsGroup: "you" })), setRemoving(false))} />
      )}
    </Page>
  );
}

/** A group saved: in its place if it was there, at the end if it is new */
const keep = <G extends { id: string }>(all: G[], g: G) => (all.some((x) => x.id === g.id) ? all.map((x) => (x.id === g.id ? g : x)) : [...all, g]);

/** All the groups of one kind in one place: rename, change what is in one, put them in another order, remove, or add */
function GroupsPage<G extends { id: string; name: string }>({ title, items, sub, foot, empty, gone, form, onChange, onBack }: {
  title: string; items: G[]; sub: (g: G) => string; foot: string; empty: string;
  /** What stays once a group is removed */ gone: string;
  form: (p: { initial?: G; onClose: () => void; onSave: (g: G) => void }) => ReactNode; onChange: (items: G[]) => void; onBack: () => void;
}) {
  const [editing, setEditing] = useState<G | "new" | null>(null);
  const [removing, setRemoving] = useState<G | null>(null);
  const [toast, show] = useToast();
  const old = editing === "new" ? undefined : (editing ?? undefined);
  return (
    <PushPage title={title} onBack={onBack} trailing={<GlassIcon label="New group" onClick={() => setEditing("new")}><Plus size={20} /></GlassIcon>}>
      <Group footer={items.length ? foot : undefined}>
        <SortRows
          items={items.map((g) => ({ id: g.id, name: g.name, sub: sub(g) }))}
          onOrder={(ids) => onChange(ids.map((id) => items.find((g) => g.id === id)!))}
          onOpen={({ id }) => setEditing(items.find((g) => g.id === id)!)}
          onRemove={({ id }) => setRemoving(items.find((g) => g.id === id)!)}
        />
        {!items.length && <div className={s.empty}><p>{empty}</p><Pill size="m" onClick={() => setEditing("new")}>New Group</Pill></div>}
      </Group>
      {editing && form({ initial: old, onClose: () => setEditing(null), onSave: (g) => (onChange(keep(items, g)), setEditing(null), show(old ? "Saved" : `${g.name} added`, true)) })}
      {removing && <Confirm title={`Remove “${removing.name}”?`} message={gone} action="Remove" onCancel={() => setRemoving(null)} onConfirm={() => (onChange(items.filter((g) => g.id !== removing.id)), setRemoving(null))} />}
      {toast}
    </PushPage>
  );
}
const NEWS_STAYS = "The stories stay in For You and All.";
const ASSETS_STAY = "The assets stay in All, and what you follow stays followed.";
const newsGroupSays = (g: NewsGroup) => [...g.topics, ...g.from].join(", ");

function NewsGroupsPage({ onBack }: { onBack: () => void }) {
  const { s: st, set } = useStore();
  return (
    <GroupsPage
      title="News Groups" items={st.groups} sub={newsGroupSays} gone={NEWS_STAYS} onBack={onBack}
      foot="Tap a group to rename it or change its topics and sources. Drag the handle to move it. For You, My Sources and All always stay."
      empty="No groups yet. A news group narrows the feed to the topics and sources you pick."
      onChange={(groups) => set((p) => ({ groups, newsGroup: p.groups.some((g) => g.id === p.newsGroup) && !groups.some((g) => g.id === p.newsGroup) ? "you" : p.newsGroup }))}
      form={(p) => <NewsGroupSheet {...p} />}
    />
  );
}

function AssetGroupsPage({ onBack }: { onBack: () => void }) {
  const { s: st, set } = useStore();
  return (
    <GroupsPage
      title="Investment Groups" items={st.lists.filter((l) => l.id !== "all")} sub={(g) => g.assets.map((id) => assetById(id).ticker).join(", ")} gone={ASSETS_STAY} onBack={onBack}
      foot="Tap a group to rename it or change its assets. Drag the handle to move it. All and Following always stay."
      empty="No groups yet. An investment group keeps the assets you pick together in Markets."
      onChange={(lists) => set((p) => ({ lists: [...p.lists.filter((l) => l.id === "all"), ...lists] }))}
      form={(p) => <AssetGroupSheet {...p} />}
    />
  );
}

/** The user's own sources: what each one brought, add another, or remove one with its stories */
function SourcesPage({ onBack }: { onBack: () => void }) {
  const { s: st, set } = useStore();
  const [removing, setRemoving] = useState<string | null>(null);
  const x = st.sources.find((y) => y.id === removing);
  return (
    <PushPage title="My Sources" onBack={onBack} trailing={<GlassIcon label="Add a source" onClick={() => set({ addingSource: true })}><Plus size={20} /></GlassIcon>}>
      <Group footer="Public posts and pages only. Nothing is posted for you.">
        {st.sources.map((y) => <Row key={y.id} lead={<SourceMark kind={y.kind} />} title={y.name} sub={`${y.stories.length} ${y.stories.length === 1 ? "story" : "stories"} in your feed`} trail={<button type="button" className={cx(s.textBtn, s.textDanger)} onClick={() => setRemoving(y.id)}>Remove</button>} />)}
        {!st.sources.length && <div className={s.empty}><p>No sources yet. Add a social account or a link.</p></div>}
      </Group>
      {x && <Confirm title={`Remove “${x.name}”?`} message="Its stories leave your feed." action="Remove" onCancel={() => setRemoving(null)} onConfirm={() => (set((p) => ({ sources: p.sources.filter((y) => y.id !== x.id) })), setRemoving(null))} />}
    </PushPage>
  );
}

type SearchState = { q: string; setQ: (q: string) => void; recent: string[]; setRecent: (r: string[]) => void; /** The field has focus and the keyboard is up */ typing: boolean; setTyping: (v: boolean) => void; remember: () => void };
function useSearch(): SearchState {
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState(["NVDA", "Supply chain", "Bitcoin ETF"]);
  const [typing, setTyping] = useState(false);
  const v = q.trim();
  return { q, setQ, recent, setRecent, typing, setTyping, remember: () => v && setRecent([v, ...recent.filter((x) => x !== v)].slice(0, 5)) };
}

/** What the search in the tab bar finds: assets, wallets, news and hashtags, as you type */
function SearchTab({ q, setQ, recent, setRecent, typing, setTyping, remember: keep }: SearchState) {
  const { s: st, set } = useStore();
  const [wallet, setWallet] = useState<string | null>(null);
  // opening a result puts the keyboard away
  const remember = () => (keep(), setTyping(false));
  const [scope, setScope] = useState<"all" | "assets" | "news">("all");
  const k = q.trim().toLowerCase();
  const words = k.replace(/#/g, "").split(/\s+/).filter(Boolean);
  const has = (text: string) => !!words.length && words.every((x) => text.toLowerCase().includes(x));
  const assets = ASSETS.filter((a) => has(`${a.ticker} ${a.name} ${a.kind} ${a.tags.join(" ")}`));
  const wallets = st.wallets.filter((w) => k && (w.name + w.kind).toLowerCase().includes(k));
  const feed = feedOf(st);
  // a story is found by its words, its hashtags, where it came out, or the asset it is about
  const news = feed.filter((n) => has(`${n.title} ${n.body} ${n.tags.join(" ")} ${n.channel} ${assetById(n.asset).ticker} ${assetById(n.asset).name}`));
  const top = feed.filter((n) => n.priority === "High").slice(0, 4);
  const card = (n: News) => <NewsCard key={n.id} n={n} compact onOpen={() => (remember(), set({ news: n.id }))} />;
  const more = (to: "assets" | "news", n: number, max: number) => (scope === "all" && n > max ? <button type="button" className={s.textBtn} onClick={() => setScope(to)}>See All {n}</button> : undefined);
  const cut = <T,>(xs: T[], max: number) => (scope === "all" ? xs.slice(0, max) : xs);
  const tags = [...new Set(ASSETS.flatMap((a) => a.tags).concat(feed.flatMap((n) => n.tags)))].filter((t) => k && t.toLowerCase().includes(k.replace("#", "")));
  return (
    <Page bottom={typing ? 400 : 120}>
      <NavBar title="Search" />
      {!k && !!recent.length && (
        <Group header="Recent" action={<button type="button" className={s.textBtn} onClick={() => setRecent([])}>Clear</button>}>
          {recent.map((r) => <Row key={r} lead={<Search size={16} />} title={r} onClick={() => setQ(r)} />)}
        </Group>
      )}
      {!k && <Group header="Top News"><div className={s.newsStack}>{top.map(card)}</div></Group>}
      {!!k && <div className={s.chipRow} role="tablist" aria-label="Show">{([["all", "All"], ["assets", `Assets ${assets.length}`], ["news", `News ${news.length}`]] as const).map(([id, label]) => <Chip key={id} role="tab" selected={scope === id} onClick={() => setScope(id)}>{label}</Chip>)}</div>}
      {scope === "all" && !!tags.length && (
        <Group header="Hashtags">
          <div className={s.tagWrap}>{tags.map((t) => <Chip key={t} onClick={() => setQ(t)}>#{t}</Chip>)}</div>
        </Group>
      )}
      {scope !== "news" && !!assets.length && <Group header="Assets" action={more("assets", assets.length, 4)}>{cut(assets, 4).map((a) => <AssetRow key={a.id} a={a} onOpen={() => (remember(), set({ asset: a.id }))} />)}</Group>}
      {scope === "all" && !!wallets.length && <Group header="Wallets">{wallets.map((w) => <Row key={w.id} lead={<WalletArt w={w} />} title={w.name} sub={w.kind} trail={money(walletValue(w), 0)} chevron onClick={() => (remember(), setWallet(w.id))} />)}</Group>}
      {scope !== "assets" && !!news.length && <Group header="News" action={more("news", news.length, 4)}><div className={s.newsStack}>{cut(news, 4).map(card)}</div></Group>}
      {k && (scope === "assets" ? !assets.length : scope === "news" ? !news.length : !assets.length && !news.length && !wallets.length && !tags.length) && <p className={s.empty}>No results for “{q}”.</p>}
      {wallet && <WalletSheet id={wallet} onClose={() => setWallet(null)} />}
    </Page>
  );
}

/* ---------- a story: the source, the news, and how it went last time ---------- */

/** One time it happened before: when, how alike the news was, and what the price did */
function PastPeriod({ p, onNews }: { p: Period; onNews: () => void }) {
  const data = useMemo(() => reaction(p.seed, p.pct, p.after), [p]);
  return (
    <div className={s.period} data-tour="story-past">
      <div className={s.similarHead}><b>{p.when}</b><span>{p.match}% alike</span></div>
      <LineChart data={data} up={p.pct >= 0} h={140} highlight={[18, 40]} labels={["Before", "News", "After"]} />
      <div className={s.periodNews}><Pill kind="tonal" block icon={<Newspaper size={18} />} data-tour="story-news" aria-label={`News of ${p.when}`} onClick={onNews}>News</Pill></div>
      <div className={s.similarStats}>
        <span><em>Move</em><b>{p.move}</b></span>
        <span><em>After that</em><b>{p.recovery}</b></span>
      </div>
    </div>
  );
}

/** The news behind the past moves, one page for each: swipe, and the chart, the text and the comparison change together */
function PastNewsSheet({ n, periods, at, onAt, a, onClose }: { n: News; periods: Period[]; at: number; onAt: (i: number) => void; a: Asset; onClose: () => void }) {
  const p = periods[at];
  const [toast, show] = useToast();
  return (
    <Sheet title={`${a.ticker} · ${p.when}`} onClose={onClose} trailing={<GlassIcon label="Share this news" onClick={() => shareText(`${p.news.title}\n${p.news.channel}, ${p.when}`, () => show("Copied", true))}><Share size={18} /></GlassIcon>}>
      <Rail index={at} onIndex={onAt} label="News like this one" labels={periods.map((x) => x.when)} className={s.pastRail}>
        {periods.map((x, i) => <PastNewsPage key={x.when} n={n} p={x} at={`${i + 1} of ${periods.length}`} />)}
      </Rail>
      <div className={cx(s.sheetActions, s.sheetStick)}><Pill block icon={<ArrowUpRight size={18} />} onClick={() => show(`Opens ${p.news.channel} in Safari`)}>Read at {p.news.channel}</Pill></div>
      {toast}
    </Sheet>
  );
}

function PastNewsPage({ n, p, at }: { n: News; p: Period; /** Which of them it is */ at: string }) {
  const data = useMemo(() => reaction(p.seed, p.pct, p.after), [p]);
  return (
    <article className={s.pastNews}>
      <LineChart data={data} up={p.pct >= 0} h={140} highlight={[18, 40]} labels={["Before", "News", "After"]} />
      <div className={s.similarHead}><span>{at} · {p.news.channel} · {p.when}</span><b>{p.match}% alike</b></div>
      <h3>{p.news.title}</h3>
      {p.news.body.map((x) => <p key={x}>{x}</p>)}
      <section className={s.alike} data-tour="alike">
        <header><h2>How alike</h2><b>{p.match}%</b></header>
        <span className={s.alikeBar} aria-hidden><i style={{ width: `${p.match}%` }} /></span>
        <div className={s.statGrid2}>
          {alikeOf(n, p).map((x) => (
            <span key={x.label}>
              <em>{x.label}{x.same ? <Check size={13} strokeWidth={3} aria-label="alike" data-same /> : <X size={13} strokeWidth={3} aria-label="different" />}</em>
              <b>{x.now}</b>
              <small>{x.then} in {p.when}</small>
            </span>
          ))}
        </div>
      </section>
    </article>
  );
}

function StorySheet({ n, onClose }: { n: News; onClose: () => void }) {
  const { s: st, set } = useStore();
  const a = assetById(n.asset);
  const periods = useMemo(() => periodsOf(n), [n]);
  const [at, setAt] = useState(0);
  const [past, setPast] = useState(false);
  const fell = periods.filter((p) => p.pct < 0).length;
  const down = fell * 2 >= periods.length;
  const [toast, show] = useToast();
  const muted = st.newsOff.includes(n.channel);
  return (
    <Sheet title={`${a.ticker} · Story`} onClose={onClose} trailing={<GlassIcon label="Share this story" onClick={() => shareText(`${n.title}\n${n.channel}`, () => show("Copied", true))}><Share size={18} /></GlassIcon>}>
      <div className={s.storyHead}>
        <span className={s.newsTop}>
          <span className={s.prio} data-p={n.priority}>{n.priority}</span>
          <span className={s.newsMeta}>{n.channel} · {n.ago} ago</span>
        </span>
        <h3>{n.title}</h3>
        <span className={s.trust} data-t={n.trust}>
          {isOwn(n) ? <Rss size={14} /> : <BadgeCheck size={14} />} {n.channel} · {n.trust}
        </span>
        <p>{n.body}</p>
        <span className={s.newsTags}>{n.tags.map((t) => <span key={t} className={s.hash}>#{t}</span>)}</span>
        <Pill kind="tonal" block icon={<ArrowUpRight size={18} />} onClick={() => show(`Opens ${n.channel} in Safari`)}>Read This Story at {n.channel}</Pill>
      </div>
      <Group header="Similar periods" action={<span className={s.similarAt}>{at + 1} of {periods.length}</span>}>
        <div className={s.similar}>
          <p className={s.similarSum}><Sparkles size={16} aria-hidden /><span>After news like this, {a.ticker} <b>{down ? "fell" : "rose"} {down ? fell : periods.length - fell} times out of {periods.length}</b></span></p>
          <Rail index={at} onIndex={setAt} label="Similar periods" labels={periods.map((p) => p.when)} className={s.similarRail}>
            {periods.map((p) => <PastPeriod key={p.when} p={p} onNews={() => (setPast(true), set((x) => ({ setup: { ...x.setup, read: true } })))} />)}
          </Rail>
          <p className={s.similarNote}>History is a hint, not a forecast. Shown so you can compare, not as advice.</p>
        </div>
      </Group>
      <Group>
        <Row lead={<BellOff size={18} />} title={muted ? `Unmute ${n.channel}` : `Mute ${n.channel}`} onClick={() => (set((p) => ({ newsOff: muted ? p.newsOff.filter((c) => c !== n.channel) : [...p.newsOff, n.channel] })), show(muted ? `${n.channel} is back in your feed` : `${n.channel} muted. Undo in News → Filter`))} />
        <Row lead={<Mark mark={a.mark} color={a.color} size={26} />} title={`Open ${a.ticker}`} chevron onClick={() => (onClose(), set({ asset: a.id }))} />
      </Group>
      {past && <PastNewsSheet n={n} periods={periods} at={at} onAt={setAt} a={a} onClose={() => setPast(false)} />}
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
  const [sheet, setSheet] = useState<"alert" | "tag" | "buy" | null>(null);
  const [view, setView] = useState<"overview" | "position" | "news">("overview");
  const [wallet, setWallet] = useState<string | null>(null);
  const [toast, show] = useToast();
  const data = useMemo(() => range === "1D" ? moved(a.seed + 1, 64, a.price, a.change) : series(a.seed + RANGE_SEED[range], 64, a.price, RANGE_TREND[range] * Math.sign(a.change || 1) * calmOf(a), 0.014 * calmOf(a)), [a, range]);
  const cs = useMemo(() => candles(a.seed + RANGE_SEED[range], 34, a.price, calmOf(a)), [a, range]);
  const following = st.follows.includes(a.id);
  const news = feedOf(st).filter((n) => n.asset === a.id);
  const verified = st.kyc === "verified";
  const pos = verified ? holdingsOf(st.wallets).find((x) => x.id === a.id) : undefined;
  const ret = pos ? (a.price - pos.avg) * pos.qty : 0;
  const holders = pos ? st.wallets.filter((w) => heldIn(w).includes(a.id)) : [];
  const unit = a.kind === "Crypto" ? a.ticker : "shares";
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
          title={a.ticker}
          sub={`${a.name} · ${a.kind}`}
          lead={<Mark mark={a.mark} color={a.color} size={48} />}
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
          <span className={s.heroValue}>{money(shown)}</span>
          <span className={s.heroChange}>
            {at !== null && <span className={s.heroStamp}>{stampOf(range, at, data.length)}</span>}
            <Change value={movePct} text={`${Math.abs(movePct).toFixed(2)}% ${moveLabel}`} />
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
        <PinnedChips>
          <span className={s.chipGroup} role="tablist" aria-label={`About ${a.ticker}`}>
            <Chip role="tab" selected={view === "overview"} onClick={() => setView("overview")}>Overview</Chip>
            <Chip role="tab" selected={view === "position"} onClick={() => setView("position")}>My Position</Chip>
            <Chip role="tab" selected={view === "news"} onClick={() => setView("news")}>News{news.length ? ` · ${news.length}` : ""}</Chip>
          </span>
        </PinnedChips>
        {view === "overview" && (
          <>
            <Group header="Key Stats">
              <div className={s.statGrid}>
                {a.stats.map(([k, v]) => (
                  <span key={k}><em>{k}</em><b>{v}</b></span>
                ))}
              </div>
            </Group>
            <Group header="Hashtags" footer="News with hashtags you add comes first in your feed.">
              <div className={s.tagWrap}>
                {tags.map((t) => <Chip key={t} onRemove={() => setTags(tags.filter((x) => x !== t))}>#{t}</Chip>)}
                <Chip onClick={() => setSheet("tag")}>+ Add</Chip>
              </div>
            </Group>
          </>
        )}
        {view === "position" && (
          <>
            {pos ? (
              <Group>
                <div className={s.statGrid2}>
                  <span><em>Balance</em><b>{pos.qty} {unit}</b></span>
                  <span><em>Value</em><b>{money(pos.qty * a.price)}</b></span>
                  <span><em>Avg cost</em><b>{money(pos.avg)}</b></span>
                  <span><em>Return</em><b className={ret >= 0 ? s.up : s.down}>{ret >= 0 ? "+" : "−"}{money(Math.abs(ret), 0)}</b></span>
                </div>
              </Group>
            ) : (
              <div className={s.empty}><p>{verified ? `You don’t own ${a.ticker} yet.` : st.kyc === "pending" ? "Your position shows up here, and buying opens, once you’re verified." : "Verify once to see your position here and to buy."}</p></div>
            )}
            <OpenOrders a={a} />
            {pos && (
              <Group header="Wallets" footer="Values update with every sync.">
                {holders.map((w) => {
                  const l = lotOf(w, a.id);
                  return <Row key={w.id} lead={<WalletArt w={w} />} title={w.name} sub={`${l.qty} ${unit} · avg ${money(l.avg)}`} trail={money(l.qty * a.price)} chevron onClick={() => setWallet(w.id)} />;
                })}
              </Group>
            )}
          </>
        )}
        {view === "news" && (
          <Group>
            {news.length ? <div className={s.newsStack}>{news.map((n) => <NewsCard key={n.id} n={n} onOpen={() => set({ news: n.id })} />)}</div> : <div className={s.empty}><p>No news about {a.ticker} today.</p></div>}
          </Group>
        )}
      </Page>
      {/* where to get it: in reach on every tab, not only in My Position */}
      <div className={s.detailBuy}>
        {verified ? <Pill block onClick={() => setSheet("buy")}>Buy {a.ticker}</Pill> : <Pill block disabled={st.kyc === "pending"} onClick={() => set({ asset: null, screen: "kyc" })}>{st.kyc === "pending" ? "In Review" : "Verify Identity"}</Pill>}
      </div>
      {sheet === "alert" && <AlertSheet a={a} onClose={() => setSheet(null)} onSaved={(t) => (setSheet(null), show(t))} />}
      {sheet === "buy" && <BuySheet a={a} onClose={() => setSheet(null)} onDone={(text) => (setSheet(null), show(text))} />}
      {sheet === "tag" && <TagSheet have={tags} onClose={() => setSheet(null)} onAdd={(t) => (setTags([...tags, t]), setSheet(null))} />}
      {wallet && <WalletSheet id={wallet} onClose={() => setWallet(null)} />}
      {toast}
    </div>
  );
}

/* ---------- Settings ---------- */

/** Accounts keep their colour wherever they sit in the list */
const toneOf = (id: string) => (id === "nikita" ? 0 : id === "anna" ? 1 : 2 + (Number(id.slice(1)) % 2));
function MyAvatar({ size }: { size: number }) {
  const { profile, account } = useStore().s;
  return <Avatar name={profile.name} size={size} tone={toneOf(account)} />;
}

/** The other accounts on this phone: tap one to switch, Edit to sign one out, or add another */
function OtherAccounts({ onSwitched }: { onSwitched: (name: string) => void }) {
  const { s: st, set } = useStore();
  const [editing, setEditing] = useState(false);
  const [leaving, setLeaving] = useState<string | null>(null);
  const x = st.parked.find((y) => y.account === leaving);
  return (
    <Group header="Accounts" action={st.parked.length ? <button type="button" className={s.textBtn} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit"}</button> : undefined}>
      {st.parked.map((y) => (
        <Row
          key={y.account}
          lead={<Avatar name={y.profile.name} size={36} tone={toneOf(y.account)} />}
          title={y.profile.name}
          sub={y.profile.email}
          trail={editing ? <button type="button" className={cx(s.textBtn, s.textDanger)} aria-label={`Sign out ${y.profile.name}`} onClick={() => setLeaving(y.account)}>Sign Out</button> : undefined}
          onClick={editing ? undefined : () => (set((p) => switchTo(p, y.account)), onSwitched(y.profile.name))}
        />
      ))}
      <Row lead={<span className={s.rowLeadBox}><Plus size={20} /></span>} title="Add Account" onClick={() => set({ screen: "onboarding", joining: true })} />
      {x && <Confirm title={`Sign out ${x.profile.name}?`} message="The wallets stay connected; sign in to see them again." action="Sign Out" onCancel={() => setLeaving(null)} onConfirm={() => (set((p) => ({ parked: p.parked.filter((y) => y.account !== x.account) })), setLeaving(null))} />}
    </Group>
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
  const [page, setPage] = useState<"profile" | "wallets" | "moves" | "notes" | "look" | "alerts" | "sources" | "groups" | "folders" | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [toast, show] = useToast();
  const kycText = { none: "Not verified", pending: "In review", verified: "Verified" }[st.kyc];
  return (
    <Page>
      <NavBar title="Settings" />
      <Group>
        <Row lead={<MyAvatar size={52} />} title={st.profile.name} sub={st.profile.email} chevron onClick={() => setPage("profile")} />
      </Group>
      <OtherAccounts onSwitched={(name) => show(`Switched to ${name}`)} />
      <Group header="Money and identity">
        <Row lead={<ShieldCheck size={20} />} title="Identity" trail={<span className={s.kycStatus} data-s={st.kyc}>{kycText}</span>} chevron={st.kyc === "none"} onClick={st.kyc === "none" ? () => set({ screen: "kyc" }) : undefined} />
        <Row lead={<WalletIcon size={20} />} title="Wallets" trail={String(st.wallets.length)} chevron onClick={() => setPage("wallets")} />
        <Row lead={<ClipboardClock size={20} />} title="History" chevron onClick={() => setPage("moves")} />
        <Row lead={<Folders size={20} />} title="Investment Groups" trail={String(st.lists.length - 1)} chevron onClick={() => setPage("folders")} />
      </Group>
      <Group header="App" footer="Widgets live on the Home Screen: hold the wallpaper, or tap Edit there.">
        <Row lead={<Bell size={20} />} title="Notifications" trail={st.notes.on ? "On" : "Off"} chevron onClick={() => setPage("notes")} />
        <Row lead={<SunMoon size={20} />} title="Appearance" trail={{ system: "System", light: "Light", dark: "Dark" }[st.theme]} chevron onClick={() => setPage("look")} />
        <Row lead={<LayoutGrid size={20} />} title="Widgets" chevron onClick={() => set({ inApp: false, page: 1, editing: true, gallery: true })} />
      </Group>
      <Group header="News">
        <Row lead={<Rss size={20} />} title="My Sources" trail={String(st.sources.length)} chevron onClick={() => setPage("sources")} />
        <Row lead={<Newspaper size={20} />} title="News Groups" trail={String(st.groups.length)} chevron onClick={() => setPage("groups")} />
      </Group>
      <Group>
        <Row lead={<AppIcon size={22} />} title="Replay Onboarding" onClick={() => set((p) => ({ tab: "home", homeView: "overall", sources: [], wallets: [], setup: { on: true, follow: false }, tour: null, notes: { ...p.notes, on: false } }))} />
      </Group>
      <Group>
        <Row title={`Sign Out ${st.profile.name.split(" ")[0]}`} destructive onClick={() => setSigningOut(true)} />
      </Group>
      {page === "profile" && <ProfilePage avatar={<MyAvatar size={84} />} onBack={() => setPage(null)} />}
      {page === "wallets" && <WalletsPage onBack={() => setPage(null)} />}
      {page === "moves" && <MovesPage onBack={() => setPage(null)} />}
      {page === "groups" && <NewsGroupsPage onBack={() => setPage(null)} />}
      {page === "folders" && <AssetGroupsPage onBack={() => setPage(null)} />}
      {page === "sources" && <SourcesPage onBack={() => setPage(null)} />}
      {(page === "notes" || page === "alerts") && <NotificationsPage onAlerts={() => setPage("alerts")} onBack={() => setPage(null)} />}
      {page === "alerts" && <AlertsPage onBack={() => setPage("notes")} />}
      {page === "look" && <AppearancePage onBack={() => setPage(null)} />}
      {signingOut && (
        <Confirm title={`Sign out ${st.profile.name}?`} message={st.parked.length ? `${st.parked[0].profile.name} opens next. Wallets stay connected; sign in to see them again.` : "Your wallets stay connected; sign in to see them again."} action="Sign Out" onCancel={() => setSigningOut(false)} onConfirm={() => {
          const next = st.parked[0]?.profile.name;
          set(signOut);
          setSigningOut(false);
          if (next) show(`Switched to ${next}`);
        }} />
      )}
      {toast}
    </Page>
  );
}

/* ---------- Tab bar ---------- */

const TABS: { id: Exclude<Tab, "search">; label: string; icon: ReactNode }[] = [
  { id: "home", label: "Home", icon: <House size={22} /> },
  { id: "markets", label: "Markets", icon: <MarketsIcon /> },
  { id: "news", label: "News", icon: <Newspaper size={22} /> },
  { id: "settings", label: "Settings", icon: <MyAvatar size={24} /> },
];

/** iOS tab bar: a floating glass capsule, and search as its own button at the trailing end. Tapping the tab you are on goes back to
 *  its first page. Search is the button style of a search tab: a tap turns the button into the field and brings the keyboard, with the
 *  field right above it. Close goes back to the tab you came from. Once the keyboard is put away, that tab waits as a circle beside the field */
function TabBar({ onRoot, from, search }: { onRoot: () => void; from: Tab; search: SearchState }) {
  const { s: st, set } = useStore();
  const { q, setQ, typing, setTyping, remember } = search;
  const field = useRef<HTMLInputElement>(null);
  const on = st.tab === "search";
  const back = TABS.find((t) => t.id === from) ?? TABS[0];
  const i = TABS.findIndex((t) => t.id === (on ? back.id : st.tab));
  const unread = st.newsSeen ? 0 : feedOf(st).filter((n) => n.priority === "High").length;
  const go = (tab: Tab) => tab === st.tab ? onRoot() : set({ tab, asset: null, ...(tab === "news" ? { newsSeen: true } : null) });
  const thumb = useRef<HTMLSpanElement>(null);
  const leave = () => (setQ(""), setTyping(false), go(back.id));
  useEffect(() => {
    if (on && typing) field.current?.focus({ preventScroll: true });
    else field.current?.blur();
  }, [on, typing]);
  return (
    <>
      <div className={s.tabBarWrap} data-search={on ? (typing ? "typing" : "rest") : undefined}>
        <Glass className={s.tabBar} role={on ? undefined : "tablist"} aria-label={on ? undefined : "Sections"} style={{ ["--i" as string]: i, ["--n" as string]: TABS.length }}>
          {on ? (
            <button type="button" className={s.tabBack} aria-label={`Back to ${back.label}`} tabIndex={typing ? -1 : undefined} onClick={leave}>{back.icon}</button>
          ) : (
            <>
              <span ref={thumb} className={s.tabThumb} aria-hidden />
              {TABS.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={st.tab === t.id} data-tour={`tab-${t.id}`} className={s.tab} onClick={() => (t.id !== st.tab && melt(thumb.current, { x: 1.06, y: 1.06 }), go(t.id))}>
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
            </>
          )}
        </Glass>
        <Glass className={s.tabSearch} role={on ? "search" : undefined}>
          {on ? (
            <label>
              <Search size={18} aria-hidden />
              {/* the phone draws its own keyboard, so a touch screen should not bring up a second one */}
              <input ref={field} inputMode="none" enterKeyHint="search" value={q} onFocus={() => setTyping(true)} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => (e.key === "Enter" ? (remember(), setTyping(false)) : e.key === "Escape" && (e.stopPropagation(), leave()))} placeholder="Assets, wallets, news" aria-label="Search" />
              {q && <button type="button" aria-label="Clear" onMouseDown={(e) => e.preventDefault()} onClick={() => setQ("")}><X size={13} strokeWidth={3} /></button>}
            </label>
          ) : (
            <button type="button" aria-label="Search" onClick={() => (setTyping(true), go("search"))}><Search size={22} /></button>
          )}
        </Glass>
        {on && typing && <GlassIcon label="Close Search" className={s.tabClose} onClick={leave}><X size={20} strokeWidth={2.2} /></GlassIcon>}
      </div>
      {on && typing && <Keyboard action="search" onKey={(k) => setQ(q + k)} onDelete={() => setQ(q.slice(0, -1))} onReturn={() => (remember(), setTyping(false))} />}
    </>
  );
}

export function MainApp() {
  const { s: st, set } = useStore();
  const asset = st.asset ? assetById(st.asset) : null;
  const news = st.news ? feedOf(st).find((n) => n.id === st.news) : null;
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [root, setRoot] = useState(0);
  const search = useSearch();
  const [from, setFrom] = useState<Tab>("home"); // the tab search goes back to
  if (st.tab !== "search" && st.tab !== from) setFrom(st.tab);
  const hush = () => search.typing && search.setTyping(false);
  const [toast, show] = useToast();
  return (
    <LayerHost.Provider value={host}>
    <div className={s.app} ref={setHost}>
      <div className={s.tabPage} key={`${st.tab}-${root}`} onWheel={hush} onTouchMove={hush}>
        {st.tab === "home" && <HomeTab />}
        {st.tab === "markets" && <MarketsTab />}
        {st.tab === "news" && <NewsTab />}
        {st.tab === "settings" && <SettingsTab />}
        {st.tab === "search" && <SearchTab {...search} />}
      </div>
      {asset && <AssetDetail key={asset.id} a={asset} />}
      {!asset && <TabBar onRoot={() => setRoot(root + 1)} from={from} search={search} />}
      {st.addingSource && (
        <AddSource
          onClose={() => set({ addingSource: false })}
          onAdded={(x) => {
            // land where the new stories are
            set({ addingSource: false, tab: "news", newsGroup: "mine", newsSeen: true, asset: null });
            show(`${x.name} added`);
          }}
        />
      )}
      {toast}
      {news && <StorySheet n={news} onClose={() => set({ news: null })} />}
      <Tour />
    </div>
    </LayerHost.Provider>
  );
}
