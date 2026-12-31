"use client";

import { Bell, BellRing, Check, CircleDollarSign, Clock, KeyRound, Laptop, Mail, Moon, Newspaper, Phone as PhoneIcon, ScanFace, ShieldCheck, Smartphone, Sparkles, SunMedium, Tag, TrendingDown, TrendingUp, UserRound, Volume2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { signOut } from "./accounts";
import { assetById, money } from "./data";
import { Ask, CodeInput, NewPassword, StepForm, isEmail, strong } from "./Steps";
import { useStore, type Notes, type Profile, type Theme } from "./store";
import { Confirm, Field, Group, Pill, PushPage, Row, Segmented, TaskPage, Toggle, useToast } from "./ui";
import s from "./stockscoop.module.css";

/* ---------- who you are, and how you sign in ---------- */

type Open = "name" | "email" | "phone" | "password" | "devices" | null;

export function ProfilePage({ avatar, onBack }: { avatar: ReactNode; onBack: () => void }) {
  const { s: st, set } = useStore();
  const p = st.profile;
  const [open, setOpen] = useState<Open>(null);
  const [closing, setClosing] = useState(false);
  const [toast, show] = useToast();
  const save = (x: Partial<Profile>, text: string) => (set((y) => ({ profile: { ...y.profile, ...x } })), setOpen(null), show(text, true));
  const flip = (k: "passkey" | "twoStep") => (v: boolean) => set((y) => ({ profile: { ...y.profile, [k]: v } }));
  const others = p.devices?.length ?? 0;
  return (
    <PushPage title="Profile" onBack={onBack}>
      <div className={s.meHead}>
        {avatar}
        <b>{p.name}</b>
        <span>{p.by ? `Signed in with ${p.by}` : p.email}</span>
      </div>
      <Group header="Personal details">
        <Row lead={<UserRound size={20} />} title="Name" trail={p.name} chevron onClick={() => setOpen("name")} />
        <Row lead={<Mail size={20} />} title="Email" sub={p.email} chevron onClick={() => setOpen("email")} />
        <Row lead={<PhoneIcon size={20} />} title="Phone number" sub={p.phone ?? "Not added"} chevron onClick={() => setOpen("phone")} />
      </Group>
      <Group header="Sign-in and security" footer="Two-step verification asks for a code as well when someone signs in on a new device.">
        <Row lead={<KeyRound size={20} />} title="Password" sub={p.password ?? "Not set"} chevron onClick={() => setOpen("password")} />
        <Row lead={<ScanFace size={20} />} title="Sign in with Face ID" trail={<Toggle on={!!p.passkey} onChange={flip("passkey")} label="Sign in with Face ID" />} />
        <Row lead={<ShieldCheck size={20} />} title="Two-step verification" trail={<Toggle on={!!p.twoStep} onChange={flip("twoStep")} label="Two-step verification" />} />
        <Row lead={<Smartphone size={20} />} title="Devices" trail={String(others + 1)} chevron onClick={() => setOpen("devices")} />
      </Group>
      <Group>
        <Row title="Delete Account" destructive onClick={() => setClosing(true)} />
      </Group>
      {open === "name" && <NamePage onBack={() => setOpen(null)} onSave={(name) => save({ name }, "Name changed")} />}
      {open === "email" && <ContactFlow kind="email" onBack={() => setOpen(null)} onDone={(email) => save({ email }, "Email changed")} />}
      {open === "phone" && <ContactFlow kind="phone" onBack={() => setOpen(null)} onDone={(phone) => save({ phone }, p.phone ? "Phone number changed" : "Phone number added")} />}
      {open === "password" && <PasswordFlow onBack={() => setOpen(null)} onDone={() => save({ password: "Changed today", devices: [] }, p.password ? "Password changed" : "Password set")} />}
      {open === "devices" && <DevicesPage onBack={() => setOpen(null)} />}
      {closing && <Confirm title="Delete your account?" message="Your watchlists, alerts and sources are erased. Money and assets stay with your brokers and banks." action="Delete Account" onCancel={() => setClosing(false)} onConfirm={() => set(signOut)} />}
      {toast}
    </PushPage>
  );
}

function NamePage({ onBack, onSave }: { onBack: () => void; onSave: (name: string) => void }) {
  const { profile, kyc } = useStore().s;
  const [name, setName] = useState(profile.name);
  const ok = name.trim().length > 1 && name.trim() !== profile.name;
  const save = () => ok && onSave(name.trim());
  return (
    <TaskPage title="Name" onBack={onBack} foot={<Pill block disabled={!ok} onClick={save}>Save</Pill>}>
      <StepForm onSubmit={save}>
        <Field label="Name in the app" value={name} onChange={setName} autoComplete="name" />
        <span className={s.formHint}>{kyc === "verified" ? "Your legal name comes from your ID and changes only with a new verification." : "For verification, use the name on your ID."}</span>
      </StepForm>
    </TaskPage>
  );
}

/** A new email or phone number: the password shows it is you, the code shows the new one is yours */
function ContactFlow({ kind, onBack, onDone }: { kind: "email" | "phone"; onBack: () => void; onDone: (v: string) => void }) {
  const { profile } = useStore().s;
  const email = kind === "email";
  const old = profile[kind];
  const [step, setStep] = useState<"new" | "code">("new");
  const [value, setValue] = useState("");
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const v = value.trim();
  const valid = email ? isEmail(v) : /^\+\d[\d ]{7,17}$/.test(v);
  const same = !!old && v.replace(/ /g, "").toLowerCase() === old.replace(/ /g, "").toLowerCase();
  const error = same ? `This is already your ${email ? "email" : "number"}` : tried && !valid ? (email ? "Check the email address" : "Start with + and the country code") : undefined;
  const full = !!v && (!profile.password || !!password);
  const next = () => (setTried(true), valid && !same && full && setStep("code"));
  const title = email ? "Change Email" : old ? "Change Phone Number" : "Add Phone Number";
  if (step === "code") return <TaskPage key="code" title={title} onBack={() => setStep("new")}><CodeInput to={v} from={email ? "Mail" : "Messages"} onDone={() => onDone(v)} /></TaskPage>;
  return (
    <TaskPage key="new" title={title} onBack={onBack} foot={<Pill block disabled={!full} onClick={next}>Send Code</Pill>}>
      <StepForm onSubmit={next}>
        <Ask title={email ? "What’s the new email?" : "What’s the number?"}>{old ? <>It replaces <b>{old}</b></> : "For codes when you sign in, and if you lose access to your email."}</Ask>
        <Field label={email ? "New email" : "Phone number"} value={value} onChange={(x) => (setValue(x), setTried(false))} type={email ? "email" : "tel"} inputMode={email ? "email" : "tel"} autoComplete="off" placeholder={email ? "name@example.com" : "+48 000 000 000"} error={error} />
        {profile.password && <Field label="Your password" value={password} onChange={setPassword} type="password" autoComplete="off" />}
        {old && <span className={s.formHint}>We’ll also write to the old {email ? "address" : "number"}, in case this isn’t you.</span>}
      </StepForm>
    </TaskPage>
  );
}

/** The password: the current one first, or a code by mail when it is forgotten or was never set */
function PasswordFlow({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const { profile } = useStore().s;
  const [step, setStep] = useState<"change" | "code" | "reset">(profile.password ? "change" : "code");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const change = step === "change";
  const same = change && !!next && next === current;
  const ok = strong(next) && !same && (!change || !!current);
  const title = profile.password ? "Change Password" : "Set a Password";
  if (step === "code") return <TaskPage key="code" title={title} onBack={() => (profile.password ? setStep("change") : onBack())}><CodeInput to={profile.email} onDone={() => setStep("reset")} /></TaskPage>;
  return (
    <TaskPage key={step} title={title} onBack={onBack} foot={<Pill block disabled={!ok} onClick={onDone}>{title}</Pill>}>
      <StepForm onSubmit={() => ok && onDone()}>
        {change && (
          <>
            <Field label="Current password" value={current} onChange={setCurrent} type="password" autoComplete="off" />
            <button type="button" className={s.linkStart} onClick={() => setStep("code")}>Forgot it?</button>
          </>
        )}
        <NewPassword label="New password" value={next} onChange={setNext} />
        {same && <span className={s.formHint} role="alert">The new password has to differ from the current one.</span>}
        <span className={s.formHint}>Your other devices will be signed out.</span>
      </StepForm>
    </TaskPage>
  );
}

function DevicesPage({ onBack }: { onBack: () => void }) {
  const { s: st, set } = useStore();
  const list = st.profile.devices ?? [];
  const keep = (devices: Profile["devices"]) => set((p) => ({ profile: { ...p.profile, devices } }));
  return (
    <PushPage title="Devices" onBack={onBack}>
      <Group header="This device"><Row lead={<Smartphone size={20} />} title="iPhone" sub="Warsaw · Now" /></Group>
      {!!list.length && (
        <Group header="Also signed in" footer="Don’t recognise one? Sign it out, then change your password." action={list.length > 1 ? <button type="button" className={s.textBtn} onClick={() => keep([])}>Sign Out All</button> : undefined}>
          {list.map((d) => <Row key={d.name} lead={<Laptop size={20} />} title={d.name} sub={d.when} trail={<button type="button" className={`${s.textBtn} ${s.textDanger}`} aria-label={`Sign out ${d.name}`} onClick={() => keep(list.filter((x) => x !== d))}>Sign Out</button>} />)}
        </Group>
      )}
    </PushPage>
  );
}

/* ---------- notifications, laid out as iOS Settings does it ---------- */

const PLACES: { id: "lock" | "center" | "banner"; label: string; at: number[]; time?: boolean }[] = [
  { id: "lock", label: "Lock Screen", at: [62, 74], time: true },
  { id: "center", label: "Notification Centre", at: [30, 42, 54] },
  { id: "banner", label: "Banners", at: [9] },
];

export function NotificationsPage({ onAlerts, onBack }: { onAlerts: () => void; onBack: () => void }) {
  const { s: st, set } = useStore();
  const n = st.notes;
  const put = (x: Partial<Notes>) => set((p) => ({ notes: { ...p.notes, ...x } }));
  const sw = (k: "high" | "alerts" | "summary" | "sound" | "badge" | "quiet", label: string) => <Toggle on={n[k]} onChange={(v) => put({ [k]: v })} label={label} />;
  const time = (k: "from" | "to", label: string) => <input type="time" className={s.timePick} aria-label={label} value={n[k]} onChange={(e) => e.target.value && put({ [k]: e.target.value })} />;
  return (
    <PushPage title="Notifications" onBack={onBack}>
      <Group footer={n.on ? undefined : "While this is off, nothing comes to your phone. The stories still wait for you in News."}>
        <Row lead={<BellRing size={20} />} title="Allow Notifications" trail={<Toggle on={n.on} onChange={(on) => put({ on })} label="Allow notifications" />} />
      </Group>
      {n.on && (
        <>
          <Group header="Where they appear">
            <div className={s.places3}>
              {PLACES.map((x) => (
                <button key={x.id} type="button" aria-pressed={n[x.id]} onClick={() => put({ [x.id]: !n[x.id] })}>
                  <span className={s.miniPhone} aria-hidden>{x.time && <b>9:41</b>}{x.at.map((top) => <i key={top} style={{ top }} />)}</span>
                  {x.label}
                  <span className={s.rowPick} data-on={n[x.id] || undefined} aria-hidden>{n[x.id] && <Check size={14} strokeWidth={3} />}</span>
                </button>
              ))}
            </div>
            <Row lead={<Volume2 size={20} />} title="Sounds" trail={sw("sound", "Sounds")} />
            <Row lead={<Tag size={20} />} title="Badge on the icon" trail={sw("badge", "Badge on the icon")} />
          </Group>
          <Group header="What to tell you about">
            <Row lead={<Newspaper size={20} />} title="Important news" sub="High priority, about what you own or follow" trail={sw("high", "Important news")} />
            <Row lead={<Bell size={20} />} title="Price alerts" sub="When a price reaches the one you set" trail={sw("alerts", "Price alerts")} />
            {n.alerts && <Row lead={<CircleDollarSign size={20} />} title="My Price Alerts" trail={String(st.alerts.length)} chevron onClick={onAlerts} />}
            <Row lead={<Sparkles size={20} />} title="Daily summary" sub="What moved your money, every evening" trail={sw("summary", "Daily summary")} />
          </Group>
          <Group header="Quiet hours" footer={n.quiet ? `From ${n.from} to ${n.to} only important news comes through. The rest waits until the morning.` : undefined}>
            <Row lead={<Moon size={20} />} title="Quiet hours" trail={sw("quiet", "Quiet hours")} />
            {n.quiet && <Row lead={<Clock size={20} />} title="From" trail={time("from", "Quiet from")} />}
            {n.quiet && <Row lead={<SunMedium size={20} />} title="To" trail={time("to", "Quiet until")} />}
          </Group>
        </>
      )}
    </PushPage>
  );
}

/* ---------- how the app looks, and what its numbers mean ---------- */

export function AppearancePage({ onBack }: { onBack: () => void }) {
  const { s: st, set } = useStore();
  const a = assetById("aapl");
  return (
    <PushPage title="Appearance" onBack={onBack}>
      <Group header="Theme">
        <Segmented<Theme> options={[{ value: "system", label: "System" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} value={st.theme} onChange={(theme) => set({ theme })} label="Theme" />
      </Group>
      <Group header="Number beside each asset" footer="In My Assets, on Home.">
        <Row lead={<CircleDollarSign size={20} />} title="Value of what I own" sub={`${a.qty} ${a.ticker} · ${money(a.qty * a.price, 0)}`} checked={st.assetShow === "value"} onClick={() => set({ assetShow: "value" })} />
        <Row lead={<Tag size={20} />} title="Price of one share or coin" sub={`1 ${a.ticker} · ${money(a.price)}`} checked={st.assetShow === "price"} onClick={() => set({ assetShow: "price" })} />
      </Group>
      <Group header="Asset on the Markets icon" footer="The icon in the tab bar shows one of your assets and how it moved today.">
        <Row lead={<TrendingUp size={20} />} title="The one that rose most" checked={st.moverMode === "gain"} onClick={() => set({ moverMode: "gain" })} />
        <Row lead={<TrendingDown size={20} />} title="The one that fell most" checked={st.moverMode === "loss"} onClick={() => set({ moverMode: "loss" })} />
      </Group>
    </PushPage>
  );
}
