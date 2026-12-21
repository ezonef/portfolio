"use client";

import { BookUser, Camera, Check, ChevronLeft, ChevronRight, CircleUserRound, IdCard, Sun, X, Zap } from "lucide-react";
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

/** A face drawn for the prototype (no photo of a real person): head and shoulders in warm light */
function FaceArt() {
  return (
    <svg viewBox="0 0 280 380" className={s.faceArt} aria-hidden>
      <defs>
        <radialGradient id="ss-face-bg" cx="0.5" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#7a4a3c" />
          <stop offset="1" stopColor="#2a1a16" />
        </radialGradient>
        <linearGradient id="ss-face-skin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e2b096" />
          <stop offset="1" stopColor="#b97a60" />
        </linearGradient>
      </defs>
      <rect width="280" height="380" fill="url(#ss-face-bg)" />
      <path d="M20 380 C 30 300, 90 282, 140 282 C 190 282, 250 300, 260 380 Z" fill="#2b2522" />
      <path d="M114 238 L 114 292 C 126 304, 154 304, 166 292 L 166 238 Z" fill="#b97a60" />
      <ellipse cx="140" cy="170" rx="66" ry="84" fill="url(#ss-face-skin)" />
      <path d="M74 158 C 70 98, 108 78, 142 80 C 180 82, 212 104, 206 160 C 196 122, 176 112, 142 112 C 108 112, 86 124, 74 158 Z" fill="#5a3a2a" />
      <ellipse cx="116" cy="170" rx="6" ry="5" fill="#3b2a22" />
      <ellipse cx="164" cy="170" rx="6" ry="5" fill="#3b2a22" />
      <path d="M112 212 C 126 228, 154 228, 168 212" fill="none" stroke="#7a3e30" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** Liveness: the dashed oval turns green as the head turns */
function Face({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (p >= 100) {
      const t = setTimeout(onDone, 700);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setP((x) => Math.min(100, x + 3)), 80);
    return () => clearTimeout(t);
  }, [p, onDone]);
  return (
    <div className={cx(s.camera, s.faceCam)} data-ink="light">
      <CameraBar title="Face Recognition" onClose={onClose} />
      <div className={s.oval}>
        <FaceArt />
        <svg viewBox="0 0 280 380" className={s.ovalRing} aria-hidden>
          <ellipse cx="140" cy="190" rx="136" ry="186" pathLength={100} className={s.ovalDash} />
          <ellipse cx="140" cy="190" rx="136" ry="186" pathLength={100} className={s.ovalDone} style={{ strokeDasharray: `${p} 100` }} />
        </svg>
      </div>
      <p className={s.faceText} aria-live="polite">
        {p < 100 ? "Place your face in the oval, then move your face left, right and smile" : "Done, that’s you"}
      </p>
      <div className={s.faceBar}>
        <span />
        <button type="button" className={s.shutter} aria-label="Take selfie" onClick={() => setP(100)} />
        <button type="button" className={s.flash} aria-label="Flash">
          <Zap size={24} />
        </button>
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
  const [form, setForm] = useState({ first: "Nikita", last: "Kowalski", dob: "14.03.1996", number: "AXY 482193", address: "ul. Złota 44, 00-120 Warszawa" });
  const [consent, setConsent] = useState(true);
  const document = DOCUMENTS.find((d) => d.id === doc)!;

  useEffect(() => {
    if (step !== "checking") return;
    const t = setTimeout(() => setStep("done"), 2200);
    return () => clearTimeout(t);
  }, [step]);

  const later = () => set({ screen: "main", kyc: st.kyc === "verified" ? "verified" : "none" });

  if (step === "scan")
    return (
      <div className={s.kyc}>
        <Scan sides={document.sides} label={document.label} onClose={() => setStep("document")} onDone={() => (setIdDone(true), setStep("hub"))} />
      </div>
    );
  if (step === "face")
    return (
      <div className={s.kyc}>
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
            <div><em>Name</em><b>{form.first} {form.last}</b></div>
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
            <div className={s.formRow}>
              <Field label="First name" value={form.first} onChange={(v) => setForm({ ...form, first: v })} />
              <Field label="Last name" value={form.last} onChange={(v) => setForm({ ...form, last: v })} />
            </div>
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
          <Pill block disabled={!consent || !form.first || !form.last} onClick={() => setStep("checking")}>Submit</Pill>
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
