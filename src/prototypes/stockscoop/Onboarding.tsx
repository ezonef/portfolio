"use client";

import { Bell, ChevronLeft, Hash, History, LayoutGrid } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ASSETS, money, moved } from "./data";
import { useStore } from "./store";
import { AppIcon, Change, Chip, Field, GlassIcon, Mark, Pill, Sparkline, cx } from "./ui";
import s from "./stockscoop.module.css";

/** The three ideas from the first version, one page each. Illustrations are built from real app parts */
const PAGES: { icon: ReactNode; title: string; text: string; art: ReactNode }[] = [
  {
    icon: <LayoutGrid size={18} />,
    title: "All your assets on one screen",
    text: "Stocks, indices and crypto from every broker you use, with today’s change at a glance.",
    art: (
      <div className={s.artStack}>
        {ASSETS.slice(0, 4).map((a, i) => (
          <div key={a.id} className={s.artCard} style={{ ["--k" as string]: i }}>
            <Mark mark={a.mark} color={a.color} size={30} />
            <b>{a.ticker}</b>
            <Sparkline data={moved(a.seed, 24, a.price, a.change)} up={a.change >= 0} w={60} h={22} />
            <span>{money(a.price)}</span>
            <Change value={a.change} filled />
          </div>
        ))}
      </div>
    ),
  },
  {
    icon: <Hash size={18} />,
    title: "Only the news that moves them",
    text: "Pick the channels you trust and the hashtags you care about. Important stories come first.",
    art: (
      <div className={s.artNews}>
        <div className={s.artNewsCard}>
          <span className={s.prio} data-p="High">High</span>
          <b>Apple shares dip on supply chain report</b>
          <span className={s.artTags}>
            <Chip>#Apple</Chip>
            <Chip>#Supply chain</Chip>
          </span>
        </div>
        <div className={cx(s.artNewsCard, s.artNewsBack)}>
          <span className={s.prio} data-p="Medium">Medium</span>
          <b>S&P 500 eases as yields tick up</b>
        </div>
      </div>
    ),
  },
  {
    icon: <History size={18} />,
    title: "History as a hint",
    text: "See how the price reacted the last time similar news came out, before you decide anything.",
    art: (
      <div className={s.artHistory}>
        <svg viewBox="0 0 240 110" aria-hidden>
          <rect x="70" y="0" width="70" height="110" className={s.chartBand} />
          <polyline className={s.up} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points="0,60 20,52 40,58 60,44 80,62 100,80 120,86 140,70 160,56 180,50 200,38 220,30 240,24" />
        </svg>
        <span>May 2022 · −9% in 3 weeks · back in 6 weeks</span>
      </div>
    ),
  },
];

/** Notification primer, then the system alert. Asked after the value is shown, never on first screen */
function NotifyStep({ onDone }: { onDone: () => void }) {
  const [alert, setAlert] = useState(false);
  return (
    <div className={s.obBody}>
      <div className={s.obArt}>
        <div className={s.notifPreview}>
          <AppIcon size={38} />
          <span>
            <b>AAPL · High priority</b>
            Apple shares dip on supply chain report
          </span>
          <em>now</em>
        </div>
      </div>
      <div className={s.obText}>
        <span className={s.obIcon}><Bell size={18} /></span>
        <h2>Hear about it first</h2>
        <p>Only high-priority news about the assets you follow. You can change this in Settings.</p>
      </div>
      <div className={s.obActions}>
        <Pill block onClick={() => setAlert(true)}>Turn On Notifications</Pill>
        <Pill kind="plain" block onClick={onDone}>Not Now</Pill>
      </div>
      {alert && (
        <div className={s.alertLayer}>
          <div className={s.alert} role="alertdialog" aria-label="Notifications permission">
            <b>“StockScoop” Would Like to Send You Notifications</b>
            <p>Notifications may include alerts, sounds and icon badges.</p>
            <div className={s.alertButtons}>
              <button type="button" onClick={onDone}>Don’t Allow</button>
              <button type="button" onClick={onDone}><b>Allow</b></button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Registration: the account the app belongs to. The password is checked here and never kept */
function RegisterStep({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const { set } = useStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const emailError = email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "Check the email address" : undefined;
  const passError = password && password.length < 8 ? "At least 8 characters" : undefined;
  const ok = name.trim().length > 1 && !emailError && !!email && password.length >= 8;
  const create = () => {
    set({ profile: { name: name.trim(), email: email.trim() } });
    onDone();
  };
  return (
    <div className={s.ob}>
      <div className={s.obTop} data-back>
        <GlassIcon label="Back" onClick={onBack}>
          <ChevronLeft size={22} strokeWidth={2.2} />
        </GlassIcon>
      </div>
      <div className={s.obBody}>
        <div className={s.obHead}>
          <h2>Create your account</h2>
          <p>Use the name on your ID. We check it when you verify.</p>
        </div>
        <form className={s.formStack} onSubmit={(e) => (e.preventDefault(), ok && create())} noValidate>
          <Field label="Full name" value={name} onChange={setName} autoComplete="name" />
          <Field label="Email" value={email} onChange={setEmail} type="email" inputMode="email" autoComplete="email" error={emailError} />
          <Field label="Password" value={password} onChange={setPassword} type="password" autoComplete="new-password" placeholder="At least 8 characters" error={passError} />
        </form>
        <div className={s.obActions}>
          <Pill block disabled={!ok} onClick={create}>Create Account</Pill>
        </div>
        <p className={s.formHint}>By creating an account you agree to the terms. We never sell your data.</p>
      </div>
    </div>
  );
}

export function Onboarding() {
  const { s: st, set } = useStore();
  const [page, setPage] = useState(0);
  const REGISTER = PAGES.length; // then: register, follow, notifications
  const FOLLOW = REGISTER + 1;
  const NOTIFY = REGISTER + 2;
  const toKyc = () => set({ onboarded: true, screen: "kyc" });

  if (page === NOTIFY) return <div className={s.ob}><NotifyStep onDone={toKyc} /></div>;

  if (page === REGISTER) return <RegisterStep onBack={() => setPage(PAGES.length - 1)} onDone={() => setPage(FOLLOW)} />;

  if (page === FOLLOW) {
    const toggle = (id: string) => set((p) => ({ follows: p.follows.includes(id) ? p.follows.filter((x) => x !== id) : [...p.follows, id] }));
    return (
      <div className={s.ob}>
        <div className={s.obBody}>
          <div className={s.obHead}>
            <h2>What do you follow?</h2>
            <p>Pick a few to start. Your news feed and widgets are built from these.</p>
          </div>
          <div className={s.followGrid}>
            {ASSETS.map((a) => {
              const on = st.follows.includes(a.id);
              return (
                <button key={a.id} type="button" className={s.followCard} aria-pressed={on} onClick={() => toggle(a.id)}>
                  <Mark mark={a.mark} color={a.color} size={34} />
                  <b>{a.ticker}</b>
                  <span>{a.name}</span>
                  <span className={s.followCheck} aria-hidden>{on ? "✓" : "+"}</span>
                </button>
              );
            })}
          </div>
          <div className={s.obActions}>
            <Pill block disabled={!st.follows.length} onClick={() => setPage(NOTIFY)}>
              {st.follows.length ? `Follow ${st.follows.length}` : "Pick at least one"}
            </Pill>
          </div>
        </div>
      </div>
    );
  }

  const p = PAGES[page];
  return (
    <div className={s.ob}>
      <div className={s.obTop}>
        <Pill kind="plain" size="s" onClick={() => setPage(REGISTER)}>Skip</Pill>
      </div>
      <div className={s.obBody} key={page}>
        <div className={s.obArt}>{p.art}</div>
        <div className={s.obText}>
          <span className={s.obIcon}>{p.icon}</span>
          <h2>{p.title}</h2>
          <p>{p.text}</p>
        </div>
        <div className={s.dots} role="tablist" aria-label="Page">
          {PAGES.map((x, i) => (
            <button key={x.title} type="button" role="tab" aria-selected={i === page} aria-label={x.title} onClick={() => setPage(i)} />
          ))}
        </div>
        <div className={s.obActions}>
          <Pill block onClick={() => setPage(page + 1)}>{page === PAGES.length - 1 ? "Start" : "Continue"}</Pill>
        </div>
      </div>
    </div>
  );
}
