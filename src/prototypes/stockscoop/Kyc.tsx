"use client";

import { Camera, Check, Clock, IdCard, Lock, ScanFace, ShieldCheck, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { COUNTRIES, DOCUMENTS, type DocId } from "./data";
import { useStore } from "./store";
import { Field, Group, NavBar, Pill, Row, Sheet, Toggle, cx } from "./ui";
import s from "./stockscoop.module.css";

type Step = "intro" | "document" | "scan" | "selfie" | "details" | "checking" | "done";
const ORDER: Step[] = ["document", "scan", "selfie", "details"];

/** Step x of 4 at the top of the flow, so the length is never a surprise */
function Progress({ step }: { step: Step }) {
  const i = ORDER.indexOf(step);
  if (i < 0) return null;
  return (
    <div className={s.kycProgress} aria-label={`Step ${i + 1} of ${ORDER.length}`}>
      {ORDER.map((x, j) => <span key={x} data-on={j <= i || undefined} />)}
    </div>
  );
}

/** Document capture: the frame finds the card, asks to hold still, then takes it by itself */
function Scan({ sides, onDone, label }: { sides: number; onDone: () => void; label: string }) {
  const [side, setSide] = useState(0);
  const [phase, setPhase] = useState<"find" | "hold" | "taken">("find");
  useEffect(() => {
    const t1 = setTimeout(() => setPhase("hold"), 1300);
    const t2 = setTimeout(() => setPhase("taken"), 2400);
    return () => (clearTimeout(t1), clearTimeout(t2));
  }, [side]);
  useEffect(() => {
    if (phase !== "taken") return;
    const t = setTimeout(() => (side + 1 < sides ? (setSide(side + 1), setPhase("find")) : onDone()), 900);
    return () => clearTimeout(t);
  }, [phase, side, sides, onDone]);
  const text = phase === "find" ? `Place the ${sides > 1 ? (side ? "back" : "front") : "photo page"} of your ${label.toLowerCase()} in the frame` : phase === "hold" ? "Hold still…" : "Got it";
  return (
    <div className={s.camera} data-ink="light">
      <div className={s.cameraFeed} aria-hidden />
      <div className={s.cardFrame} data-phase={phase}>
        <span /><span /><span /><span />
        <div className={s.fakeCard} data-side={side}>
          <i /><b /><b /><b />
        </div>
        {phase === "taken" && <Check className={s.cardTick} size={44} strokeWidth={3} />}
      </div>
      <p className={s.cameraText} aria-live="polite">{text}</p>
      <p className={s.cameraSub}>
        <Sun size={14} /> Good light, no glare. It takes the photo itself.
      </p>
      <div className={s.cameraBar}>
        <span className={s.cameraSide}>{sides > 1 ? `Side ${side + 1} of ${sides}` : "1 photo"}</span>
        <button type="button" className={s.shutter} aria-label="Take photo" onClick={() => setPhase("taken")} />
        <span className={s.cameraSide} />
      </div>
    </div>
  );
}

/** Liveness: a ring fills as the head turns */
function Selfie({ onDone }: { onDone: () => void }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (p >= 100) {
      const t = setTimeout(onDone, 700);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setP((x) => Math.min(100, x + 4)), 70);
    return () => clearTimeout(t);
  }, [p, onDone]);
  return (
    <div className={s.camera} data-ink="light">
      <div className={s.cameraFeed} aria-hidden />
      <div className={s.faceRing} style={{ ["--p" as string]: p }}>
        <div className={s.face}>
          <ScanFace size={96} strokeWidth={1} />
        </div>
      </div>
      <p className={s.cameraText} aria-live="polite">{p < 100 ? (p < 50 ? "Slowly turn your head to the left" : "Now to the right") : "Done"}</p>
      <p className={s.cameraSub}>We check it’s you, not a photo. The video isn’t stored.</p>
    </div>
  );
}

export function Kyc() {
  const { s: st, set } = useStore();
  const [step, setStep] = useState<Step>("intro");
  const [country, setCountry] = useState("Poland");
  const [doc, setDoc] = useState<DocId>("id");
  const [picker, setPicker] = useState(false);
  const [form, setForm] = useState({ first: "Nikita", last: "Kowalski", dob: "14.03.1996", number: "AXY 482193", address: "ul. Złota 44, 00-120 Warszawa" });
  const [consent, setConsent] = useState(true);
  const document = DOCUMENTS.find((d) => d.id === doc)!;

  useEffect(() => {
    if (step !== "checking") return;
    const t = setTimeout(() => setStep("done"), 2200);
    return () => clearTimeout(t);
  }, [step]);

  const back = () => setStep(({ document: "intro", scan: "document", selfie: "scan", details: "selfie" } as Partial<Record<Step, Step>>)[step] ?? "intro");
  const later = () => set({ screen: "main", kyc: st.kyc === "verified" ? "verified" : "none" });

  if (step === "scan") return (
    <div className={s.kyc}>
      <NavBar large={false} onBack={back} title="Scan document" />
      <Progress step={step} />
      <Scan sides={document.sides} label={document.label} onDone={() => setStep("selfie")} />
    </div>
  );
  if (step === "selfie") return (
    <div className={s.kyc}>
      <NavBar large={false} onBack={back} title="Selfie check" />
      <Progress step={step} />
      <Selfie onDone={() => setStep("details")} />
    </div>
  );

  if (step === "checking" || step === "done") {
    const done = step === "done";
    return (
      <div className={cx(s.kyc, s.kycResult)}>
        <div className={s.resultIcon} data-done={done || undefined}>{done ? <Check size={44} strokeWidth={3} /> : <span className={s.spinner} />}</div>
        <h2>{done ? "You’re verified" : "Checking your documents"}</h2>
        <p>{done ? "Your identity is confirmed. Connect a broker to see your real holdings, or start with a watchlist." : "This usually takes under a minute. You can leave, we’ll send a notification."}</p>
        <div className={s.obActions}>
          {done ? (
            <Pill block onClick={() => set({ kyc: "verified", screen: "main", tab: "home" })}>Go to StockScoop</Pill>
          ) : (
            <Pill kind="plain" block onClick={() => set({ kyc: "pending", screen: "main", tab: "home" })}>Continue While We Check</Pill>
          )}
        </div>
      </div>
    );
  }

  if (step === "details") return (
    <div className={s.kyc}>
      <NavBar large={false} onBack={back} title="Your details" />
      <Progress step={step} />
      <div className={s.kycScroll}>
        <p className={s.kycLead}>Read from your {document.label.toLowerCase()}. Check them, fix anything that’s off.</p>
        <Group>
          <Field label="First name" value={form.first} onChange={(v) => setForm({ ...form, first: v })} />
          <Field label="Last name" value={form.last} onChange={(v) => setForm({ ...form, last: v })} />
          <Field label="Date of birth" value={form.dob} onChange={(v) => setForm({ ...form, dob: v })} mono />
          <Field label="Document no." value={form.number} onChange={(v) => setForm({ ...form, number: v })} mono />
        </Group>
        <Group header="Home address" footer="Must match a bill or bank statement if we ask for one.">
          <Field label="Address" value={form.address} onChange={(v) => setForm({ ...form, address: v })} />
        </Group>
        <Group footer="Required by EU anti-money-laundering rules (AMLD). We never sell your data.">
          <Row title="I confirm the details are correct" trail={<Toggle on={consent} onChange={setConsent} label="Confirm details" />} />
        </Group>
      </div>
      <div className={s.kycFoot}>
        <Pill block disabled={!consent || !form.first || !form.last} onClick={() => setStep("checking")}>Submit</Pill>
      </div>
    </div>
  );

  if (step === "document") return (
    <div className={s.kyc}>
      <NavBar large={false} onBack={back} title="Document" />
      <Progress step={step} />
      <div className={s.kycScroll}>
        <Group header="Issuing country">
          <Row title={country} chevron onClick={() => setPicker(true)} />
        </Group>
        <Group header="Document type">
          {DOCUMENTS.map((d) => (
            <Row key={d.id} lead={<IdCard size={20} />} title={d.label} sub={d.note} checked={d.id === doc} onClick={() => setDoc(d.id)} />
          ))}
        </Group>
      </div>
      <div className={s.kycFoot}>
        <Pill block icon={<Camera size={18} />} onClick={() => setStep("scan")}>Scan {document.label}</Pill>
      </div>
      {picker && (
        <Sheet title="Issuing country" detent="medium" onClose={() => setPicker(false)}>
          <Group>
            {COUNTRIES.map((c) => <Row key={c} title={c} checked={c === country} onClick={() => (setCountry(c), setPicker(false))} />)}
          </Group>
        </Sheet>
      )}
    </div>
  );

  return (
    <div className={s.kyc}>
      <NavBar large={false} trailing={<Pill kind="plain" size="s" onClick={later}>Later</Pill>} />
      <div className={s.kycScroll}>
        <div className={s.kycHero}>
          <span className={s.kycShield}><ShieldCheck size={40} strokeWidth={1.8} /></span>
          <h2>Verify your identity</h2>
          <p>To connect a broker and show your real holdings, we have to know it’s you. It’s a one-time check.</p>
        </div>
        <Group>
          <Row lead={<IdCard size={20} />} title="An ID document" sub="ID card, passport or driver’s licence" />
          <Row lead={<ScanFace size={20} />} title="A quick selfie" sub="To match your face to the photo" />
          <Row lead={<Clock size={20} />} title="About 2 minutes" sub="Most checks finish in under a minute" />
        </Group>
        <p className={s.kycNote}>
          <Lock size={13} /> Encrypted and stored in the EU. Watchlists and news work without it.
        </p>
      </div>
      <div className={s.kycFoot}>
        <Pill block onClick={() => setStep("document")}>Start Verification</Pill>
      </div>
    </div>
  );
}
