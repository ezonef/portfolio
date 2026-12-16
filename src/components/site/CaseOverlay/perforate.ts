/**
 * The card a case flies out of crumbles: dots in the page's colour open up over its cover, cell by cell,
 * as its glyphs leave (the same order the engine sends them: top-left first). Closing runs it back —
 * the dots close as the glyphs land — and the canvas goes. One canvas per cover, reused if it's still there.
 */
const live = new Map<HTMLElement, { cv: HTMLCanvasElement; raf: number; k: number }>();

/** dir 1: the dots open over `ms`, after `delay`; dir -1: they close (from wherever they are), then the canvas is removed */
export function perforate(cover: HTMLElement, dir: 1 | -1, delay = 0, ms = 650) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return clear(cover);
  let st = live.get(cover);
  if (!st) {
    if (dir < 0) return;
    const cv = document.createElement("canvas");
    cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2";
    if (getComputedStyle(cover).position === "static") cover.style.position = "relative";
    cover.append(cv);
    st = { cv, raf: 0, k: 0 };
    live.set(cover, st);
  }
  cancelAnimationFrame(st.raf);
  const s = st, cv = s.cv, w = cover.clientWidth, h = cover.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = w * dpr;
  cv.height = h * dpr;
  const ctx = cv.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = getComputedStyle(document.body).backgroundColor;
  // a cell per glyph of the engine's mosaic (about 3600 over the cover)
  const cell = Math.max(5, Math.sqrt((w * h) / 3600));
  const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
  const at: number[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) at.push((j / rows) * 0.22 + (i / cols) * 0.14 + Math.random() * 0.12);
  const span = (ms / 1000) * 0.5, from = s.k, t0 = performance.now() + delay;
  const frame = (now: number) => {
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, w, h);
    let busy = false;
    for (let j = 0, n = 0; j < rows; j++)
      for (let i = 0; i < cols; i++, n++) {
        // each dot's own progress: 0 closed, 1 fully open
        const p = Math.min(1, Math.max(0, (t - at[n] * (ms / 1000) / 0.48) / span));
        const r = dir > 0 ? Math.max(from, p) : from * (1 - p);
        if (p < 1) busy = true;
        if (r <= 0.01) continue;
        ctx.beginPath();
        ctx.arc((i + 0.5) * cell, (j + 0.5) * cell, r * cell * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
    if (busy) s.raf = requestAnimationFrame(frame);
    else if (dir > 0) s.k = 1;
    else clear(cover);
  };
  s.raf = requestAnimationFrame(frame);
}

export function clear(cover: HTMLElement) {
  const st = live.get(cover);
  if (!st) return;
  cancelAnimationFrame(st.raf);
  st.cv.remove();
  live.delete(cover);
}

/** Every crumbled cover but `keep` closes up straight away (a case reached by "Next" doesn't fly back into it) */
export function mendOthers(keep: HTMLElement | null) {
  for (const c of [...live.keys()]) if (c !== keep) perforate(c, -1, 0, 400);
}
