"use client";

import { Check, ChevronLeft, KeyRound, ScanFace } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { APPLE_RELAY, register, signedIn, switchTo } from "./accounts";
import { AppleLogo, GoogleLogo } from "./logos";
import { Ask, CodeInput, NewPassword, Progress, Shell, StepForm, isEmail, strong } from "./Steps";
import { useStore, type Profile } from "./store";
import { AppIcon, Field, GlassIcon, Pill, TaskPage } from "./ui";
import s from "./stockscoop.module.css";

type Step = "start" | "code" | "password" | "name" | "face";
const STEPS: Step[] = ["code", "password", "name", "face"];
/** What the keychain knows, and the usual ends of an address */
const SAVED = "nikita.kowalski@example.com";
const DOMAINS = ["gmail.com", "icloud.com", "outlook.com", "proton.me"];

/** The email right on the first screen, with a list that finishes it: the saved address at once, then the usual domains as it is typed.
 *  The button appears only when there is an address to send the code to */
function EmailStart({ value, onChange, error, ready, saved, onSubmit }: { value: string; onChange: (v: string) => void; error?: string; ready: boolean; /** An address to offer before anything is typed */ saved?: string; onSubmit: () => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const [who, end] = value.trim().split("@");
  const options = !value.trim() ? (saved ? [saved] : []) : [
    ...(saved?.startsWith(value.trim().toLowerCase()) ? [saved] : []),
    ...(who && !/\s/.test(who) ? DOMAINS.filter((d) => d.startsWith((end ?? "").toLowerCase())).map((d) => `${who}@${d}`) : []),
  ].filter((x) => x !== value.trim()).slice(0, 4);
  const shown = open && options.length > 0;
  const pick = (v: string) => (onChange(v), setOpen(false), setAt(-1));
  return (
    <form className={s.obMail} noValidate onSubmit={(e) => (e.preventDefault(), shown && at >= 0 ? pick(options[at]) : (setOpen(false), onSubmit()))}>
      <div className={s.obMailBox}>
        <label className={s.field} data-error={error ? "" : undefined}>
        <span>Email</span>
        <input
          value={value} type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="name@example.com"
          role="combobox" aria-expanded={shown} aria-controls={`${id}list`} aria-autocomplete="list" aria-activedescendant={shown && at >= 0 ? `${id}${at}` : undefined}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}error` : undefined}
          onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
          onChange={(e) => (onChange(e.target.value), setOpen(true), setAt(-1))}
          onKeyDown={(e) => {
            if (e.key === "Escape" && shown) return e.stopPropagation(), setOpen(false);
            if (!shown || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
            e.preventDefault();
            setAt(e.key === "ArrowDown" ? (at + 1) % options.length : (at <= 0 ? options.length : at) - 1);
          }}
        />
        </label>
        {shown && (
          // the field keeps the focus, so a tap on a line is not a blur first
          <ul id={`${id}list`} role="listbox" aria-label="Email suggestions" className={s.obMailList} onMouseDown={(e) => e.preventDefault()}>
            {options.map((x, i) => (
              <li key={x} id={`${id}${i}`} role="option" aria-selected={i === at} onClick={() => pick(x)}>
                {x === saved ? <><KeyRound size={18} aria-hidden /><span>{x}<small>Saved on this iPhone</small></span></> : <span>{x.split("@")[0]}<b>@{x.split("@")[1]}</b></span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && <em id={`${id}error`} role="alert">{error}</em>}
      <div className={s.obMailGo} data-on={ready || undefined} inert={!ready}><button type="submit" className={`${s.pill} ${s.pill_l} ${s.pillBlock}`}><span>Continue with Email</span></button></div>
    </form>
  );
}
const GOOGLE: Profile = { name: "Nikita Kowalski", email: "nikita.k@mail.example", by: "Google" };

/** Registration, then the identity check, then the app: the onboarding is the first task inside it.
 *  One tap with Apple or Google, or by email: the address goes in on the first screen, then one question to a page: the code from the mail, a password, the name.
 *  Face ID can sign in from then on. Opened from Settings it adds one more account */
export function Onboarding() {
  const { s: st, set } = useStore();
  const [step, setStep] = useState<Step>("start");
  const [email, setEmail] = useState("");
  const [tried, setTried] = useState(false);
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [scan, setScan] = useState<"idle" | "scan" | "ok">("idle");
  const enter = (profile: Profile) =>
    set((p) => {
      // a provider gives the same account every time: open it if it is already here
      const same = p.joining && [p, ...p.parked].find((x) => x.profile.email === profile.email);
      if (same) return same.account === p.account ? { screen: "main", joining: false } : { ...switchTo(p, same.account), tab: "home" };
      return register(p, profile);
    });
  const finish = (passkey: boolean) => enter({ name: name.trim(), email: email.trim(), password: "Set today", passkey });
  const end = useRef(finish);
  end.current = finish;
  useEffect(() => {
    if (scan === "idle") return;
    const t = setTimeout(() => (scan === "scan" ? setScan("ok") : end.current(true)), scan === "scan" ? 1300 : 700);
    return () => clearTimeout(t);
  }, [scan]);

  const at = STEPS.indexOf(step);
  const nav = { title: "Create Account", onBack: () => (setScan("idle"), setStep(at > 0 ? STEPS[at - 1] : "start")), trailing: <Progress at={at + 1} of={STEPS.length} /> };
  const taken = !!signedIn(st, email);
  // the address is checked when the user is done with it, not while it is being typed
  const emailError = tried && !isEmail(email) ? "Check the email address" : isEmail(email) && taken ? "This account is already signed in here" : undefined;
  const sendCode = () => (setTried(true), isEmail(email) && !taken && setStep("code"));
  const named = name.trim().length > 1;

  return (
    <Shell>
      <div className={s.ob}>
        <div className={s.obWelcome} data-ink="light">
          {st.joining && <GlassIcon label="Back" onClick={() => set({ screen: "main", joining: false })}><ChevronLeft size={22} strokeWidth={2.2} /></GlassIcon>}
          <AppIcon size={96} bare />
          <h2>News that moves your money</h2>
          <p>Your portfolio, and the stories behind every change in it.</p>
          <EmailStart value={email} onChange={(v) => (setEmail(v), setTried(false))} error={emailError} ready={isEmail(email) && !taken} saved={st.joining ? undefined : SAVED} onSubmit={sendCode} />
        </div>
        <div className={s.obActions}>
          <Pill kind={isEmail(email) && !taken ? "tonal" : "prominent"} block icon={<AppleLogo />} onClick={() => enter({ name: "Nikita Kowalski", email: APPLE_RELAY, by: "Apple" })}>Continue with Apple</Pill>
          <Pill kind="tonal" block icon={<GoogleLogo />} onClick={() => enter(GOOGLE)}>Continue with Google</Pill>
          <p className={s.formHint}>By continuing you agree to the terms. We never sell your data.</p>
        </div>
      </div>
      {step === "code" && <TaskPage key="code" {...nav}><CodeInput to={email.trim()} onDone={() => setStep("password")} /></TaskPage>}
      {step === "password" && (
        <TaskPage key="password" {...nav} foot={<Pill block disabled={!strong(password)} onClick={() => setStep("name")}>Continue</Pill>}>
          <StepForm onSubmit={() => strong(password) && setStep("name")}>
            <Ask title="Create a password">For signing in on another device. You can change it later in Settings.</Ask>
            <NewPassword value={password} onChange={setPassword} />
          </StepForm>
        </TaskPage>
      )}
      {step === "name" && (
        <TaskPage key="name" {...nav} foot={<Pill block disabled={!named} onClick={() => setStep("face")}>Continue</Pill>}>
          <StepForm onSubmit={() => named && setStep("face")}>
            <Ask title="What’s your name?">As it’s written on your ID, so verification goes through the first time.</Ask>
            <Field label="Full name" value={name} onChange={setName} autoComplete="name" />
          </StepForm>
        </TaskPage>
      )}
      {step === "face" && (
        <TaskPage
          key="face" {...nav}
          foot={<>
            <Pill block disabled={scan !== "idle"} onClick={() => setScan("scan")}>Use Face ID</Pill>
            <Pill kind="tonal" block disabled={scan !== "idle"} onClick={() => finish(false)}>Not Now</Pill>
          </>}
        >
          <div className={s.stepForm}>
            <Ask title="Sign in with Face ID">Next time a look is enough. The passkey stays in your keychain, and the password still works.</Ask>
            <div className={s.faceArt} role="status">
              <span data-s={scan}>{scan === "ok" ? <Check size={64} /> : <ScanFace size={68} />}</span>
              <span className={s.sr}>{scan === "scan" ? "Checking Face ID" : scan === "ok" ? "Passkey saved" : ""}</span>
            </div>
          </div>
        </TaskPage>
      )}
    </Shell>
  );
}
