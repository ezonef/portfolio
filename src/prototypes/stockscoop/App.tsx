"use client";

import { Bell, ChartCandlestick, ChartLine, ChartNoAxesCombined, ChevronRight, House, LayoutGrid, Link2, ListFilter, Moon, Newspaper, Plus, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { ASSETS, LISTS, NEWS, RANGES, reaction, RANGE_SEED, RANGE_TREND, assetById, candles, money, pct, portfolioDay, portfolioValue, series, type Asset, type News, type Range } from "./data";
import { useStore, type Tab, type Theme } from "./store";
import { AppIcon, CandleChart, Change, Chip, Glass, GlassIcon, Group, LineChart, Mark, NavBar, Page, Pill, Row, Segmented, Sheet, Sparkline, cx } from "./ui";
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

/* ---------- Home ---------- */

function KycBanner() {
  const { s: st, set } = useStore();
  if (st.kyc === "verified") return null;
  const pending = st.kyc === "pending";
  return (
    <div className={s.banner} data-pending={pending || undefined}>
      <ShieldCheck size={22} />
      <span>
        <b>{pending ? "Checking your documents" : "Verify to see your holdings"}</b>
        {pending ? "We’ll notify you in a minute. Watchlists work meanwhile." : "A 2-minute check, then connect your broker."}
      </span>
      {pending ? (
        <Pill kind="glass" size="s" onClick={() => set({ kyc: "verified" })}>Refresh</Pill>
      ) : (
        <Pill size="s" onClick={() => set({ screen: "kyc" })}>Verify</Pill>
      )}
    </div>
  );
}

function HomeTab({ onProfile }: { onProfile: () => void }) {
  const { s: st, set } = useStore();
  const [range, setRange] = useState<Range>("1M");
  const [at, setAt] = useState<number | null>(null);
  const verified = st.kyc === "verified";
  const value = portfolioValue();
  const day = portfolioDay();
  const data = useMemo(() => series(RANGE_SEED[range] + 50, 64, value, RANGE_TREND[range], 0.012), [range, value]);
  const shown = at === null ? value : data[at];
  const diff = shown - data[0];
  const followed = ASSETS.filter((a) => st.follows.includes(a.id));
  const list = verified ? ASSETS.filter((a) => a.qty > 0) : followed;
  return (
    <Page>
      <NavBar
        title="Home"
        sub="Monday, 21 December"
        trailing={
          <>
            <GlassIcon label="Notifications" onClick={() => set({ tab: "news" })}>
              <Bell size={19} />
              <span className={s.badgeDot} aria-hidden />
            </GlassIcon>
            <button type="button" className={s.avatar} aria-label="Account" onClick={onProfile}>NK</button>
          </>
        }
      />
      <KycBanner />
      {verified ? (
        <section className={s.hero}>
          <span className={s.heroLabel}>{at === null ? "Portfolio · 2 brokers" : `${range} · point ${at + 1}`}</span>
          <span className={s.heroValue}>{money(shown)}</span>
          <span className={s.heroChange}>
            <Change value={at === null ? day : diff} text={`${money(Math.abs(at === null ? day : diff))} (${pct(((at === null ? day : diff) / value) * 100).replace(/^[+−]/, "")})`} />
            <span>{at === null ? "today" : `since start of ${range}`}</span>
          </span>
          <LineChart data={data} up={data[data.length - 1] >= data[0]} onScrub={setAt} />
          <Segmented options={RANGES} value={range} onChange={setRange} label="Range" small />
        </section>
      ) : (
        <section className={cx(s.hero, s.heroLocked)}>
          <span className={s.heroLabel}>Portfolio</span>
          <span className={s.heroValue}>$ — —</span>
          <span className={s.heroChange}>Verify and connect a broker to see your total</span>
        </section>
      )}
      <Group header={verified ? "Holdings" : "Following"} action={<button type="button" className={s.textBtn} onClick={() => set({ tab: "markets" })}>See All</button>}>
        {list.map((a) => <AssetRow key={a.id} a={a} held={verified} onOpen={() => set({ asset: a.id })} />)}
      </Group>
      <Group header="For you" action={<button type="button" className={s.textBtn} onClick={() => set({ tab: "news" })}>All News</button>}>
        <div className={s.newsStack}>
          {NEWS.filter((n) => st.follows.includes(n.asset) || n.priority === "High").slice(0, 2).map((n) => <NewsCard key={n.id} n={n} onOpen={() => set({ news: n.id })} compact />)}
        </div>
      </Group>
      {verified && (
        <Group header="Brokers">
          <Row lead={<span className={s.brokerMark} style={{ background: "#191c1f" }}>R</span>} title="Revolut" sub="Stocks · synced 2 min ago" trail={money(value * 0.64, 0)} chevron onClick={() => undefined} />
          <Row lead={<span className={s.brokerMark} style={{ background: "#0a3cff" }}>C</span>} title="Coinbase" sub="Crypto · synced now" trail={money(value * 0.36, 0)} chevron onClick={() => undefined} />
          <Row lead={<Plus size={20} />} title="Connect a Broker" onClick={() => undefined} />
        </Group>
      )}
    </Page>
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
      {adding && <AddAssets onClose={() => setAdding(false)} />}
    </Page>
  );
}

/* ---------- News ---------- */

function NewsTab() {
  const { s: st, set } = useStore();
  const [filter, setFilter] = useState<"all" | "mine" | "High">("mine");
  const items = NEWS.filter((n) => (filter === "all" ? true : filter === "High" ? n.priority === "High" : st.follows.includes(n.asset)));
  return (
    <Page>
      <NavBar title="News" trailing={<GlassIcon label="Channels and priority"><ListFilter size={19} /></GlassIcon>} />
      <div className={s.chipRow}>
        <Chip selected={filter === "mine"} onClick={() => setFilter("mine")}>Following</Chip>
        <Chip selected={filter === "High"} onClick={() => setFilter("High")}>High priority</Chip>
        <Chip selected={filter === "all"} onClick={() => setFilter("all")}>All</Chip>
      </div>
      <div className={s.newsStack}>
        {items.map((n) => <NewsCard key={n.id} n={n} onOpen={() => set({ news: n.id })} />)}
        {!items.length && <p className={s.empty}>Nothing new about the assets you follow.</p>}
      </div>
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
  const data = useMemo(() => series(a.seed + RANGE_SEED[range], 64, a.price, RANGE_TREND[range] * Math.sign(a.change || 1), 0.014), [a, range]);
  const cs = useMemo(() => candles(a.seed + RANGE_SEED[range], 34, a.price), [a, range]);
  const following = st.follows.includes(a.id);
  const news = NEWS.filter((n) => n.asset === a.id);
  const verified = st.kyc === "verified";
  const ret = (a.price - a.avg) * a.qty;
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
              <GlassIcon label={alert ? "Price alert on" : "Set price alert"} onClick={() => setAlert(!alert)} data-on={alert || undefined}>
                <Bell size={18} />
              </GlassIcon>
              <Pill kind={following ? "glass" : "prominent"} size="s" onClick={() => set((p) => ({ follows: following ? p.follows.filter((x) => x !== a.id) : [...p.follows, a.id] }))}>
                {following ? "Following" : "Follow"}
              </Pill>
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
            <Segmented
              options={[
                { value: "line" as const, label: <ChartLine size={15} aria-label="Line" /> },
                { value: "candles" as const, label: <ChartCandlestick size={15} aria-label="Candles" /> },
              ]}
              value={type}
              onChange={setType}
              label="Chart type"
              small
            />
          </div>
        </div>
        <Group header="Hashtags" footer="News with these hashtags comes first in your feed.">
          <div className={s.tagWrap}>
            {tags.map((t) => <Chip key={t} onRemove={() => setTags(tags.filter((x) => x !== t))}>#{t}</Chip>)}
            <Chip onClick={() => setTags([...tags, ["Earnings", "Guidance", "Rates", "ETF"].find((x) => !tags.includes(x)) ?? "Watch"])}>+ Add</Chip>
          </div>
        </Group>
        {verified && a.qty > 0 && (
          <Group header="Your position">
            <div className={s.stats}>
              <span><em>Value</em><b>{money(a.qty * a.price)}</b></span>
              <span><em>Shares</em><b>{a.qty}</b></span>
              <span><em>Avg cost</em><b>{money(a.avg)}</b></span>
              <span><em>Return</em><b className={ret >= 0 ? s.up : s.down}>{ret >= 0 ? "+" : "−"}{money(Math.abs(ret), 0)}</b></span>
            </div>
          </Group>
        )}
        {!!news.length && (
          <Group header="News">
            <div className={s.newsStack}>{news.map((n) => <NewsCard key={n.id} n={n} onOpen={() => set({ news: n.id })} />)}</div>
          </Group>
        )}
        <Group header="Key stats">
          <div className={s.stats}>{a.stats.map(([k, v]) => <span key={k}><em>{k}</em><b>{v}</b></span>)}</div>
        </Group>
      </Page>
      {alert && <div className={s.toast} role="status"><Bell size={15} /> Alert at ±3% from {money(a.price)}</div>}
    </div>
  );
}

/* ---------- Account ---------- */

function Profile({ onClose }: { onClose: () => void }) {
  const { s: st, set } = useStore();
  const kycText = { none: "Not verified", pending: "In review", verified: "Verified" }[st.kyc];
  return (
    <Sheet title="Account" onClose={onClose}>
      <div className={s.profileHead}>
        <span className={cx(s.avatar, s.avatarL)}>NK</span>
        <b>Nikita Kowalski</b>
        <span>nikita@example.com</span>
      </div>
      <Group>
        <Row lead={<ShieldCheck size={20} />} title="Identity" trail={<span className={s.kycStatus} data-s={st.kyc}>{kycText}</span>} chevron={st.kyc !== "verified"} onClick={st.kyc === "verified" ? undefined : () => set({ screen: "kyc" })} />
        <Row lead={<Link2 size={20} />} title="Brokers" trail={st.kyc === "verified" ? "2" : "—"} chevron onClick={() => undefined} />
        <Row lead={<Bell size={20} />} title="Notifications" trail="High priority" chevron onClick={() => undefined} />
      </Group>
      <Group header="Appearance">
        <div className={s.padded}>
          <Segmented<Theme> options={[{ value: "system", label: "System" }, { value: "light", label: "Light" }, { value: "dark", label: <><Moon size={13} /> Dark</> }]} value={st.theme} onChange={(theme) => set({ theme })} label="Appearance" />
        </div>
      </Group>
      <Group footer="Add StockScoop widgets from the Home Screen: hold the wallpaper, tap Edit.">
        <Row lead={<LayoutGrid size={20} />} title="Widgets" chevron onClick={() => set({ inApp: false, page: 1, editing: true, gallery: true })} />
        <Row lead={<AppIcon size={22} />} title="Replay Onboarding" onClick={() => set({ screen: "onboarding", onboarded: false })} />
      </Group>
    </Sheet>
  );
}

/* ---------- Tab bar ---------- */

const TABS: { id: Exclude<Tab, "search">; label: string; icon: ReactNode }[] = [
  { id: "home", label: "Home", icon: <House size={22} /> },
  { id: "markets", label: "Markets", icon: <ChartNoAxesCombined size={22} /> },
  { id: "news", label: "News", icon: <Newspaper size={22} /> },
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
          <button key={t.id} type="button" role="tab" aria-selected={st.tab === t.id} className={s.tab} onClick={() => set({ tab: t.id, asset: null })} data-hint="each">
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
  const [profile, setProfile] = useState(false);
  const asset = st.asset ? assetById(st.asset) : null;
  const news = st.news ? NEWS.find((n) => n.id === st.news) : null;
  return (
    <div className={s.app}>
      <div className={s.tabPage} key={st.tab}>
        {st.tab === "home" && <HomeTab onProfile={() => setProfile(true)} />}
        {st.tab === "markets" && <MarketsTab />}
        {st.tab === "news" && <NewsTab />}
        {st.tab === "search" && <SearchTab />}
      </div>
      {asset && <AssetDetail key={asset.id} a={asset} />}
      {!asset && <TabBar />}
      {news && <SimilarSheet n={news} onClose={() => set({ news: null })} />}
      {profile && <Profile onClose={() => setProfile(false)} />}
    </div>
  );
}
