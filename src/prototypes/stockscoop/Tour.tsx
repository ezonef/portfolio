"use client";

import { X } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";
import { feedOf } from "./AddSource";
import { useStore, type State, type TourId } from "./store";
import { LayerHost, Pill } from "./ui";
import s from "./stockscoop.module.css";

/** `tap`: the user presses the real thing and the tour follows. `fill`: a field to type in. `look`: something to see, then Next */
type Step = { /** The `data-tour` name of what is lit */ at: string; how: "tap" | "fill" | "look"; title: string; text: string; /** Can be used while it is lit */ free?: boolean };
// a field brings its own example and the least it needs: `data-sample`, `data-min`

const NEWS_TAB: Step = { at: "tab-news", how: "tap", title: "Open News", text: "Stories about your assets are in this tab." };
const CHAPTERS: Record<TourId, Step[]> = {
  card: [
    { at: "total", how: "tap", title: "Your money is here", text: "This is the total of all your cards and wallets. Tap it to open them." },
    { at: "wallet-add", how: "tap", title: "Add a card", text: "Tap the plus. You can add as many as you like." },
    { at: "wallet-type", how: "look", free: true, title: "Pick what it is", text: "A broker, a bank, or a crypto wallet. Broker is fine to start." },
    { at: "wallet-name", how: "fill", title: "Give it a name", text: "It’s only for you, so any name works." },
    { at: "wallet-number", how: "fill", title: "Add its number", text: "This connects the account. StockScoop can only read the account. It can’t move money." },
    { at: "wallet-save", how: "tap", title: "Save it", text: "Tap Add, and your positions load from the broker." },
    { at: "wallet", how: "look", title: "Your card is in", text: "Its value and today’s change. On Home, swipe the total to see each card." },
    { at: "sheet-close", how: "tap", title: "Back to Home", text: "Close the card. Your total now counts it." },
  ],
  source: [
    NEWS_TAB,
    { at: "news-add", how: "tap", title: "Add to your news", text: "The plus adds sources and groups." },
    { at: "news-add-source", how: "tap", title: "Choose News Source", text: "An account you already read, or a link to one story." },
    { at: "source-net", how: "look", free: true, title: "Where do you read?", text: "Pick a network. X is already chosen." },
    { at: "source-name", how: "fill", title: "Which account?", text: "Type its name or paste a link. Public posts only." },
    { at: "source-read", how: "tap", title: "Let us read it", text: "We match its posts to assets. It takes a few seconds." },
    { at: "source-save", how: "tap", title: "Keep it", text: "These are the stories we found. Add them to your news." },
    { at: "story", how: "look", title: "Here’s the first one", text: "The tag on top says how important it is, and for which asset." },
  ],
  story: [
    NEWS_TAB,
    { at: "story", how: "tap", title: "Open a story", text: "Tap the card to see what it may mean for the price." },
    { at: "story-past", how: "look", free: true, title: "What happened last time", text: "The price after similar news. The marked part is when the news came out. Swipe for other dates." },
    { at: "story-news", how: "tap", title: "Read the old news", text: "Tap News to see what was written back then." },
    { at: "alike", how: "look", title: "How alike they are", text: "Today in bold, back then under it. A tick means it matches. Swipe to the next one." },
  ],
  follow: [
    { at: "follow-list", how: "look", free: true, title: "Follow with a plus", text: "News about what you follow shows up in For You." },
    { at: "follow-done", how: "tap", title: "That’s all", text: "Tap Done when you’ve picked enough." },
  ],
};
export const NEXT: Record<"card" | "source" | "story", { title: string; text: string }> = {
  card: { title: "Add your first card", text: "We’ll show you where to tap. It takes a minute, and your total appears right here." },
  source: { title: "Bring the news you already read", text: "Add a social account or a link. We find the asset it’s about and what the price did last time." },
  story: { title: "Read your first story", text: "See how the price moved after similar news, and how alike the two are." },
};

/** What is still to be shown, in order. A card needs the identity check first */
export const nextTask = (st: State) =>
  st.kyc === "verified" && !st.wallets.length ? "card" : !st.sources.length ? "source" : !st.setup.read ? "story" : null;

/** Starts a part of the tour from the page it begins on */
export const startTour = (p: State, id: TourId): Partial<State> => {
  if (id === "follow") return { tour: { id, step: 0 } };
  // already in News: no need to send the user there again
  const there = id === "story" && p.tab === "news" && !p.news && !!feedOf(p).length;
  return { tour: { id, step: there ? 1 : 0 }, asset: null, news: null, ...(!there && { tab: "home" as const, homeView: "overall" as const }) };
};

type Box = { x: number; y: number; w: number; h: number; r: number };
const same = (a: Box | null, b: Box | null) => a === b || (!!a && !!b && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h) < 1);

/** The onboarding: the screen dims, the one thing to press stays lit, and a note says what it does. The user works with the real app, not with pictures of it */
export function Tour() {
  const { s: st, set } = useStore();
  const host = useContext(LayerHost);
  const [box, setBox] = useState<Box | null>(null);
  const [ready, setReady] = useState(false); // the field holds enough to go on
  const t = st.tour;
  const steps = t ? CHAPTERS[t.id] : [];
  const step = t && !t.end ? steps[t.step] : undefined;
  const target = useRef<HTMLElement | null>(null);

  const go = (to: number) =>
    set((p) => {
      if (!p.tour) return {};
      if (to < CHAPTERS[p.tour.id].length) return { tour: { ...p.tour, step: to } };
      return { tour: p.tour.id === "follow" ? null : { ...p.tour, end: true } };
    });
  const stop = () => set({ tour: null });
  const act = useRef({ go, stop });
  act.current = { go, stop };

  // follow the lit thing: it slides in with its sheet, scrolls, and changes size
  useEffect(() => {
    if (!host || !step || !t) return;
    let last: Box | null = null;
    let missing = 0;
    let scrolled = false;
    setBox(null);
    setReady(false);
    const find = (name: string) => {
      const all = [...host.querySelectorAll<HTMLElement>(`[data-tour~="${name}"]`)];
      const h = host.getBoundingClientRect();
      // the topmost one that is on the screen: a swipe keeps its other pages to the side
      return all.reverse().find((el) => {
        const r = el.getBoundingClientRect();
        const mid = r.left + r.width / 2;
        return r.width > 0 && mid > h.left && mid < h.right;
      });
    };
    const look = () => {
      const el = find(step.at) ?? null;
      target.current = el;
      if (!el) {
        last = null;
        setBox(null);
        // the user left the way (Escape, the Home Screen): go back to the last step that is on the screen
        if (++missing < 50) return;
        missing = 0;
        for (let i = t.step - 1; i >= 0; i--) if (find(CHAPTERS[t.id][i].at)) return act.current.go(i);
        return act.current.stop();
      }
      missing = 0;
      const h = host.getBoundingClientRect();
      const k = h.width / host.offsetWidth || 1;
      const r = el.getBoundingClientRect();
      const pad = step.at === "sheet-close" || el.tagName === "BUTTON" ? 4 : 8;
      const x = Math.max(4, (r.left - h.left) / k - pad); // a row that runs off the side is lit up to the edge
      const now: Box = { x, y: (r.top - h.top) / k - pad, w: Math.min(host.offsetWidth - 4, (r.right - h.left) / k + pad) - x, h: r.height / k + pad * 2, r: Math.min(parseFloat(getComputedStyle(el).borderRadius) || 16, r.height / k / 2) + pad };
      if (same(last, now)) {
        if (!scrolled) {
          scrolled = true;
          const up = scroller(el, host);
          if (up && (now.y < 110 || now.y + now.h > host.offsetHeight - 210)) return void up.scrollBy({ top: now.y - 130, behavior: "smooth" });
        }
        setBox((b) => (same(b, now) ? b : now));
      }
      last = now;
      const input = el.matches("input") ? (el as HTMLInputElement) : el.querySelector("input");
      setReady((input?.value.trim().length ?? 0) >= Number(el.dataset.min ?? 1) && input?.getAttribute("aria-invalid") !== "true");
    };
    look();
    const timer = setInterval(look, 80);
    const tap = (e: Event) => {
      const hit = (el?: HTMLElement | null) => !!el?.contains(e.target as Node);
      const next = CHAPTERS[t.id][t.step + 1];
      if (step.how === "tap" && hit(target.current)) setTimeout(() => act.current.go(t.step + 1));
      // the next thing is already within reach, and the user was quicker
      else if (step.free && next?.how === "tap" && hit(find(next.at))) setTimeout(() => act.current.go(t.step + 2));
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), act.current.stop());
    host.addEventListener("click", tap, true);
    window.addEventListener("keydown", key, true);
    return () => {
      clearInterval(timer);
      host.removeEventListener("click", tap, true);
      window.removeEventListener("keydown", key, true);
    };
  }, [host, step, t]);

  if (!t) return null;
  if (t.end) {
    const next = nextTask(st);
    return (
      <div className={s.tour} data-block>
        <div className={s.tourNote} data-middle role="dialog" aria-label="Onboarding">
          <b>{next ? "Done. One more thing?" : "You’re all set"}</b>
          <p>{next ? `Next: ${NEXT[next].title.toLowerCase()}.` : "You can replay this any time in Settings."}</p>
          <span className={s.tourFoot}>
            {next && <Pill size="m" kind="tonal" onClick={stop}>Later</Pill>}
            <Pill size="m" onClick={() => (next ? set((p) => startTour(p, next)) : stop())}>{next ? "Continue" : "Done"}</Pill>
          </span>
        </div>
      </div>
    );
  }
  if (!step) return null;

  const H = host?.offsetHeight ?? 874;
  const fillIn = () => {
    const el = target.current;
    const input = el?.matches("input") ? (el as HTMLInputElement) : el?.querySelector("input");
    const sample = el?.dataset.sample;
    if (!input || !sample) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, sample);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const below = box && box.y + box.h + 200 < H;
  const place = !box ? undefined : below ? { top: box.y + box.h + 14 } : box.y > 230 ? { bottom: H - box.y + 14 } : { bottom: 44 };
  const open = step.how !== "look" || step.free;
  return (
    <div className={s.tour} data-block={!box || undefined} data-wait={!box || undefined}>
      {box && (
        <>
          <span className={s.tourHole} data-tap={step.how === "tap" || undefined} style={{ left: box.x, top: box.y, width: box.w, height: box.h, borderRadius: box.r }} aria-hidden />
          {/* everything but the lit part is out of reach */}
          {open ? (
            <>
              <i style={{ inset: "0 0 auto", height: Math.max(0, box.y) }} />
              <i style={{ inset: `${box.y + box.h}px 0 0` }} />
              <i style={{ left: 0, top: box.y, width: Math.max(0, box.x), height: box.h }} />
              <i style={{ right: 0, top: box.y, left: box.x + box.w, height: box.h }} />
            </>
          ) : <i style={{ inset: 0 }} />}
          <div key={`${t.id}${t.step}`} className={s.tourNote} style={{ ...place, ["--at" as string]: `${Math.min(340, Math.max(28, box.x + box.w / 2 - 16))}px` }} data-side={below ? "below" : box.y > 230 ? "above" : undefined} role="dialog" aria-label="Onboarding" aria-live="polite">
            <button type="button" className={s.tourClose} aria-label="End the tour" onClick={stop}><X size={16} strokeWidth={2.4} /></button>
            <b>{step.title}</b>
            <p>{step.text}</p>
            <span className={s.tourFoot}>
              <em>{t.step + 1} of {steps.length}</em>
              {step.how === "fill" && !ready && <Pill size="s" kind="tonal" onClick={fillIn}>Fill In for Me</Pill>}
              {(step.how === "look" || (step.how === "fill" && ready)) && <Pill size="s" onClick={() => go(t.step + 1)}>{t.step + 1 === steps.length ? "Done" : "Next"}</Pill>}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function scroller(el: HTMLElement, host: HTMLElement) {
  for (let p = el.parentElement; p && p !== host; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 4) return p;
  return null;
}
