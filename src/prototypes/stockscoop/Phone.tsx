"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AppIcon } from "./ui";
import { useStore } from "./store";
import s from "./stockscoop.module.css";

export const SCREEN_W = 402;
export const SCREEN_H = 874;
const BEZEL = 12;
/** The site header floats over the top of the case stage */
const HEADER = 84;

function StatusBar() {
  return (
    <div className={s.status} aria-hidden>
      <span className={s.statusTime}>9:41</span>
      <span className={s.island} />
      <span className={s.statusIcons}>
        <svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5.5" width="3" height="6.5" rx="1" /><rect x="10" y="3" width="3" height="9" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>
        <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 2.4c2.3 0 4.4.9 6 2.4l1.2-1.3A10.3 10.3 0 0 0 8 .6 10.3 10.3 0 0 0 .8 3.5L2 4.8a8.6 8.6 0 0 1 6-2.4Zm0 3.4c1.4 0 2.6.5 3.6 1.4l1.2-1.3A7 7 0 0 0 8 4a7 7 0 0 0-4.8 1.9l1.2 1.3c1-.9 2.2-1.4 3.6-1.4Zm0 3.4c-.6 0-1.2.2-1.6.6L8 11.6l1.6-1.8c-.4-.4-1-.6-1.6-.6Z" /></svg>
        <svg width="27" height="13" viewBox="0 0 27 13"><rect x="0.5" y="0.5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" strokeOpacity="0.4" /><rect x="2" y="2" width="20" height="9" rx="2.5" /><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" fillOpacity="0.45" /></svg>
      </span>
    </div>
  );
}

/** First launch: the icon grows into a splash, then registration (or the app, once registered) */
function Splash() {
  const { s: st, set } = useStore();
  useEffect(() => {
    const t = setTimeout(() => set({ screen: st.onboarded ? "main" : "onboarding" }), 1100);
    return () => clearTimeout(t);
    // once, when the splash shows
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={s.splash}>
      <AppIcon size={112} glow />
      <span className={s.splashName}>StockScoop</span>
    </div>
  );
}

/**
 * The iPhone: frame, status bar, Dynamic Island and home indicator around two layers,
 * the Home Screen and the app above it. The app opens out of its icon and closes back into it.
 * The whole phone scales to fit the box it is given, keeping its 402×874 point layout.
 */
export function Phone({ home, app }: { home: ReactNode; app: ReactNode }) {
  const { s: st, set } = useStore();
  const wrap = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0);
  const [top, setTop] = useState(HEADER);
  const [closing, setClosing] = useState(false);
  const [sysDark, setSysDark] = useState(false);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    // As big as the stage allows, up to real size. Clear of the site header that floats over the case (not in fullscreen)
    const fit = () => {
      const t = el.closest("[data-full]") ? 24 : HEADER;
      setTop(t);
      setZoom(Math.min(1, (el.clientHeight - t - 24) / (SCREEN_H + BEZEL * 2), (el.clientWidth - 48) / (SCREEN_W + BEZEL * 2)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => setSysDark(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const dark = st.theme === "dark" || (st.theme === "system" && sysDark);

  const goHome = () => {
    if (!st.inApp || closing) return;
    setClosing(true);
    setTimeout(() => {
      set({ inApp: false, asset: null, news: null });
      setClosing(false);
    }, 340);
  };

  return (
    <div ref={wrap} className={s.phoneWrap} style={{ paddingTop: top }}>
      {/* zoom, not a transform: the phone is laid out at its size, so text and lines stay sharp */}
      <div className={s.frame} style={{ zoom: zoom || 1, opacity: zoom ? 1 : 0 }} data-theme={dark ? "dark" : "light"}>
        <div className={s.screen} data-home={!st.inApp || closing || undefined}>
          <div className={s.homeLayer} data-dim={(st.inApp && !closing) || undefined}>
            {home}
          </div>
          {st.inApp && (
            <div
              key={`app-${st.epoch}`}
              className={s.appLayer}
              data-closing={closing || undefined}
              style={{ transformOrigin: `${st.origin.x * 100}% ${st.origin.y * 100}%` }}
            >
              {st.screen === "splash" ? <Splash /> : app}
            </div>
          )}
          <StatusBar />
          <button type="button" className={s.homeIndicator} aria-label="Go to Home Screen" onClick={goHome} disabled={!st.inApp} />
        </div>
      </div>
    </div>
  );
}
