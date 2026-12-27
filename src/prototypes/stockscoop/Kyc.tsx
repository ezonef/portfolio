"use client";

import { BookUser, Camera, Check, ChevronLeft, ChevronRight, CircleUserRound, IdCard, Sun, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { COUNTRIES, DOCUMENTS, type DocId } from "./data";
import { useStore } from "./store";
import { Field, GlassIcon, Group, Pill, Row, Sheet, cx } from "./ui";
import s from "./stockscoop.module.css";

type Step = "hub" | "document" | "scan" | "face" | "details" | "checking" | "done";

const DOC_ICON: Record<DocId, ReactNode> = {
  id: <IdCard size={22} />,
  passport: <BookUser size={22} />,
  license: <IdCard size={22} />,
};

/** A task on the KYC start screen: icon, what to do and why, then a chevron, or a tick once done */
function Task({ icon, title, sub, done, disabled, onClick }: { icon: ReactNode; title: string; sub: string; done?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={s.kycTask} onClick={onClick} disabled={disabled} data-done={done || undefined}>
      <span className={s.kycTaskIcon}>{done ? <Check size={20} strokeWidth={3} /> : icon}</span>
      <span className={s.kycTaskText}>
        <b>{title}</b>
        <span>{done ? "Done" : sub}</span>
      </span>
      <ChevronRight size={18} className={s.kycChevron} aria-hidden />
    </button>
  );
}

/** The document drawn small: a card held in corner guides. Tilted on the start screen, flat when choosing */
function DocIllo({ tilted }: { tilted?: boolean }) {
  return (
    <div className={cx(s.docIllo, tilted && s.docIlloTilted)} aria-hidden>
      <div className={s.docIlloCard}>
        <span className={s.guides}>
          <i /><i /><i /><i />
        </span>
        <span className={s.docIlloFace}>
          <CircleUserRound size={tilted ? 76 : 44} strokeWidth={1.4} />
        </span>
        {!tilted && (
          <span className={s.docIlloLines}>
            <b /><b /><b />
          </span>
        )}
      </div>
    </div>
  );
}

/** Document capture: the frame finds the card, asks to hold still, then takes it by itself */
function Scan({ sides, label, onClose, onDone }: { sides: number; label: string; onClose: () => void; onDone: () => void }) {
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
  const text = phase === "find" ? `Place the ${sides > 1 ? (side ? "back" : "front") : "photo page"} of your ${label} in the frame` : phase === "hold" ? "Hold still…" : "Got it";
  return (
    <div className={s.camera} data-ink="light">
      <div className={s.cameraFeed} aria-hidden />
      <CameraBar title={`Scan ${label}`} onClose={onClose} />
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

function CameraBar({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className={s.cameraHead}>
      <GlassIcon label="Close" onClick={onClose}>
        <X size={20} strokeWidth={2.4} />
      </GlassIcon>
      <h2>{title}</h2>
      <span />
    </div>
  );
}

/** The Face ID face: a circle outline (intro only), eyes, nose, smile. The features slide with the head, so it reads as turning */
function FaceGlyph({ yaw, pitch }: { yaw: number; pitch: number }) {
  const shift = (k: number) => ({ transform: `translate(${yaw * k}px, ${pitch * k}px)` });
  return (
    <g className={s.faceLines}>
      <g style={shift(13)}>
        <path d="M81 88v11M119 88v11" />
        <path d="M94 124c4 3.4 8 3.4 12 0" transform="translate(-6 0) scale(1.06 1)" />
      </g>
      <g style={shift(18)}>
        <path d="M101 88v20c0 3-2 4-5 4" />
      </g>
    </g>
  );
}

const TICKS = 72;
type FaceStep = "intro" | "frame" | "scan" | "first" | "again" | "done";
const FACE_TEXT: Record<FaceStep, { title: string; text?: string }> = {
  intro: { title: "How to Scan Your Face", text: "First, fit your face in the camera frame. Then move your head in a circle to show every angle." },
  frame: { title: "Position your face within the frame." },
  scan: { title: "Move your head slowly to complete the circle." },
  first: { title: "First scan complete.", text: "One more turn of the head and you’re done." },
  again: { title: "Move your head slowly to complete the circle." },
  done: { title: "Your face is scanned.", text: "We’ll match it to the photo on your ID." },
};

/** The selfie check, step for step as Face ID is set up on an iPhone: how it works, a square frame that finds the face,
 *  then a ring of ticks that turn green where the head has turned; twice, with a pause between.
 *  Accessibility Options finishes a scan without moving the head */
function Face({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [step, setStep] = useState<FaceStep>("intro");
  const [n, setN] = useState(0);
  const scanning = step === "scan" || step === "again";
  const complete = step === "first" || step === "done";

  useEffect(() => {
    if (step !== "frame") return;
    const t = setTimeout(() => (setN(0), setStep("scan")), 1900);
    return () => clearTimeout(t);
  }, [step]);
  useEffect(() => {
    if (!scanning) return;
    const t = n >= TICKS ? setTimeout(() => setStep(step === "scan" ? "first" : "done"), 350) : setTimeout(() => setN(n + 1), step === "scan" ? 62 : 44);
    return () => clearTimeout(t);
  }, [scanning, step, n]);

  // the head looks where the ring is being filled; on the intro it looks around by itself
  const angle = (n / TICKS) * Math.PI * 2 - Math.PI / 2;
  const turning = scanning && n > 0 && n < TICKS;
  const yaw = turning ? Math.cos(angle) : 0;
  const pitch = turning ? Math.sin(angle) : 0;
  const filled = complete ? TICKS : scanning ? n : 0;
  const { title, text } = FACE_TEXT[step];
  const next = step === "intro" ? { label: "Get Started", go: () => setStep("frame") } : step === "first" ? { label: "Continue", go: () => (setN(0), setStep("again")) } : step === "done" ? { label: "Done", go: onDone } : null;

  return (
    <div className={s.faceId} data-step={step}>
      <div className={s.kycTop}>
        <GlassIcon label="Close" onClick={onClose}>
          <X size={20} strokeWidth={2.4} />
        </GlassIcon>
      </div>
      <div className={s.faceStage} aria-hidden>
        <svg viewBox="0 0 300 300" className={s.faceRing} data-complete={complete || undefined}>
          {Array.from({ length: TICKS }, (_, i) => (
            <line key={i} x1="150" x2="150" y1="6" y2="22" transform={`rotate(${(i / TICKS) * 360} 150 150)`} data-on={i < filled || undefined} data-near={(turning && Math.abs(i - n) < 3) || undefined} />
          ))}
        </svg>
        <div className={s.faceFeed}>
          <svg viewBox="0 0 200 200">
            {step === "intro" ? (
              <g className={s.faceIntro}>
                <circle cx="100" cy="100" r="47" className={s.faceLines} />
                <FaceGlyph yaw={0} pitch={0} />
              </g>
            ) : (
              <g className={s.faceHead} style={{ transform: `translate(${yaw * 5}px, ${pitch * 4}px) rotate(${yaw * 3}deg)` }}>
                <path d="M28 214c3-38 32-50 72-50s69 12 72 50Z" className={s.faceBody} />
                <path d="M82 138h36v28c-8 12-28 12-36 0Z" className={s.faceNeck} />
                <path d="M100 42c28 0 44 20 44 52 0 34-20 60-44 60s-44-26-44-60c0-32 16-52 44-52Z" className={s.faceSkin} />
                <path d="M54 98C46 54 70 32 102 32s54 22 44 66c-4-14-8-24-18-32-18 4-44 4-56 0-10 8-14 18-18 32Z" className={s.faceHair} style={{ transform: `translate(${yaw * -4}px, ${pitch * -3}px)` }} />
                <FaceGlyph yaw={yaw} pitch={pitch} />
              </g>
            )}
          </svg>
        </div>
        <span className={s.faceCorners}><i /><i /><i /><i /></span>
        {complete && (
          <span className={s.faceTick}>
            <Check size={64} strokeWidth={3} />
          </span>
        )}
      </div>
      <div className={s.faceCopy} aria-live="polite">
        <h2>{title}</h2>
        {text && <p>{text}</p>}
      </div>
      <div className={s.kycFootPlain}>
        {next ? (
          <Pill block onClick={next.go}>{next.label}</Pill>
        ) : (
          <Pill block kind="plain" onClick={() => (setN(TICKS), setStep(step === "again" ? "done" : "first"))}>Accessibility Options</Pill>
        )}
      </div>
    </div>
  );
}

export function Kyc() {
  const { s: st, set } = useStore();
  const [step, setStep] = useState<Step>("hub");
  const [country, setCountry] = useState("Poland");
  const [doc, setDoc] = useState<DocId>("id");
  const [picker, setPicker] = useState(false);
  const [why, setWhy] = useState(false);
  const [idDone, setIdDone] = useState(false);
  const [faceDone, setFaceDone] = useState(false);
  const [form, setForm] = useState({ name: st.profile.name, dob: "14.03.1996", number: "AXY 482193", address: "ul. Złota 44, 00-120 Warszawa" });
  const [consent, setConsent] = useState(true);
  const document = DOCUMENTS.find((d) => d.id === doc)!;

  useEffect(() => {
    if (step !== "checking") return;
    const t = setTimeout(() => setStep("done"), 2200);
    return () => clearTimeout(t);
  }, [step]);

  const later = () => set({ screen: "main", kyc: st.kyc === "none" ? "none" : st.kyc });

  if (step === "scan")
    return (
      <div className={s.kyc}>
        <Scan sides={document.sides} label={document.label} onClose={() => setStep("document")} onDone={() => (setIdDone(true), setStep("hub"))} />
      </div>
    );
  if (step === "face")
    return (
      <div className={cx(s.kyc, s.kycPlain)}>
        <Face onClose={() => setStep("hub")} onDone={() => (setFaceDone(true), setStep("hub"))} />
      </div>
    );

  if (step === "checking" || step === "done") {
    const done = step === "done";
    return (
      <div className={cx(s.kyc, s.kycPlain)}>
        <div className={s.kycScroll} style={{ paddingTop: 120 }}>
          <div className={s.resultArt} data-done={done || undefined} aria-hidden>
            <span>{done ? <Check size={40} strokeWidth={3} /> : <i className={s.spinner} />}</span>
          </div>
          <div className={cx(s.kycTitle, s.kycTitleCenter)} aria-live="polite">
            <h2>{done ? "You’re verified" : "Checking your documents"}</h2>
            <p>{done ? "Connect a broker to see your real holdings, or start with a watchlist." : "Usually under a minute. You can leave, we’ll send a notification."}</p>
          </div>
          <div className={s.summary}>
            <div><em>Name</em><b>{form.name}</b></div>
            <div><em>Document</em><b>{document.label} ···{form.number.slice(-3)}</b></div>
            <div><em>Selfie</em><b data-ok>Matched</b></div>
            <div><em>Status</em>{done ? <b data-ok>Verified</b> : <b data-wait>In review</b>}</div>
          </div>
        </div>
        <div className={s.kycFootPlain}>
          {done ? (
            <Pill block onClick={() => set({ kyc: "verified", screen: "main", tab: "home" })}>Go to StockScoop</Pill>
          ) : (
            <Pill kind="glass" block onClick={() => set({ kyc: "pending", screen: "main", tab: "home" })}>Continue While We Check</Pill>
          )}
        </div>
      </div>
    );
  }

  if (step === "details")
    return (
      <div className={cx(s.kyc, s.kycPlain)}>
        <div className={s.kycTop}>
          <GlassIcon label="Back" onClick={() => setStep("hub")}>
            <ChevronLeft size={22} strokeWidth={2.2} />
          </GlassIcon>
        </div>
        <div className={s.kycScroll}>
          <div className={s.kycTitle}>
            <h2>Check your details</h2>
            <p>We read them from your {document.label}. Fix anything that’s off.</p>
          </div>
          <div className={s.formStack}>
            <Field label="Full name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
            <div className={s.formRow}>
              <Field label="Date of birth" value={form.dob} onChange={(v) => setForm({ ...form, dob: v })} mono />
              <Field label="Document no." value={form.number} onChange={(v) => setForm({ ...form, number: v })} mono />
            </div>
            <span className={s.formHead}>Home address</span>
            <Field label="Street, city, postcode" value={form.address} onChange={(v) => setForm({ ...form, address: v })} />
            <span className={s.formHint}>Must match a bill or bank statement if we ask for one.</span>
            <button type="button" role="checkbox" aria-checked={consent} className={s.consent} onClick={() => setConsent(!consent)}>
              <span className={s.box}>{consent && <Check size={16} strokeWidth={3} />}</span>
              <span>
                <b>The details are correct</b>
                Required by EU anti-money-laundering rules. We never sell your data.
              </span>
            </button>
          </div>
        </div>
        <div className={s.kycFootPlain}>
          <Pill block disabled={!consent || !form.name.trim()} onClick={() => setStep("checking")}>Submit</Pill>
        </div>
      </div>
    );

  if (step === "document")
    return (
      <div className={cx(s.kyc, s.kycPlain)}>
        <div className={s.kycTop}>
          <GlassIcon label="Close" onClick={() => setStep("hub")}>
            <X size={20} strokeWidth={2.4} />
          </GlassIcon>
        </div>
        <div className={s.kycScroll}>
          <DocIllo />
          <div className={s.kycTitle}>
            <h2>Upload proof of your identity</h2>
            <p>
              Please submit a document below. Issued in{" "}
              <button type="button" className={s.inlineLink} onClick={() => setPicker(true)}>{country}</button>
            </p>
          </div>
          <div className={s.kycList}>
            {DOCUMENTS.map((d) => (
              <button key={d.id} type="button" className={s.kycDoc} onClick={() => (setDoc(d.id), setStep("scan"))}>
                <span className={s.kycDocIcon}>{DOC_ICON[d.id]}</span>
                <b>{d.id === "license" ? "Driving Licence" : d.id === "id" ? "ID Card" : d.label}</b>
                <ChevronRight size={18} className={s.kycChevron} aria-hidden />
              </button>
            ))}
          </div>
        </div>
        <div className={s.kycLinkFoot}>
          <button type="button" className={s.underline} onClick={() => setWhy(true)}>Need Help?</button>
        </div>
        {picker && (
          <Sheet title="Issuing country" detent="medium" onClose={() => setPicker(false)}>
            <Group>
              {COUNTRIES.map((c) => <Row key={c} title={c} checked={c === country} onClick={() => (setCountry(c), setPicker(false))} />)}
            </Group>
          </Sheet>
        )}
        {why && <WhySheet onClose={() => setWhy(false)} />}
      </div>
    );

  const both = idDone && faceDone;
  return (
    <div className={cx(s.kyc, s.kycPlain)}>
      <div className={s.kycTop}>
        <GlassIcon label="Later" onClick={later}>
          <ChevronLeft size={22} strokeWidth={2.2} />
        </GlassIcon>
      </div>
      <div className={s.kycScroll}>
        <DocIllo tilted />
        <div className={cx(s.kycTitle, s.kycTitleCenter)}>
          <h2>Let’s verify KYC</h2>
          <p>Two quick steps to connect a broker and see your real holdings.</p>
        </div>
        <div className={s.kycList}>
          <Task icon={<IdCard size={22} />} title="Take a picture of your valid ID" sub="To check your personal information is correct" done={idDone} onClick={() => setStep("document")} />
          <Task icon={<Camera size={22} />} title="Take a selfie of yourself" sub="To match your face to your ID photo" done={faceDone} onClick={() => setStep("face")} />
        </div>
      </div>
      <div className={s.kycLinkFoot}>
        {both ? (
          <Pill block onClick={() => setStep("details")}>Continue</Pill>
        ) : (
          <button type="button" className={s.underline} onClick={() => setWhy(true)}>Why is this needed?</button>
        )}
      </div>
      {why && <WhySheet onClose={() => setWhy(false)} />}
    </div>
  );
}

function WhySheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Why we ask" detent="medium" onClose={onClose}>
      <div className={s.whyBody}>
        <p>Brokers may only share your holdings with an app that knows who you are. EU anti-money-laundering rules (AMLD) require the check once.</p>
        <p>Your document and selfie are encrypted and stored in the EU. Watchlists and news work without it, so you can verify later.</p>
      </div>
    </Sheet>
  );
}
