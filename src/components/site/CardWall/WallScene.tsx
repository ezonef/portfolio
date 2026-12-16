import styles from "./CardWall.module.css";

export type WallSceneName = "workflow" | "addons" | "setup" | "week" | "validation";

/** A solid bubble: what I bring. An optional small line above it. */
function Bubble({ meta, children, end }: { meta?: string; children: React.ReactNode; end?: boolean }) {
  return (
    <div className={`body-s ${styles.bubble}`} data-end={end || undefined}>
      {meta && <span className={`mono-xs ${styles.meta}`}>{meta}</span>}
      {children}
    </div>
  );
}
/** An outlined pill: what is already there, or what the team says. */
function Ghost({ children, end, style }: { children: React.ReactNode; end?: boolean; style?: React.CSSProperties }) {
  return (
    <div className={`body-s ${styles.ghost}`} data-end={end || undefined} style={style}>
      {children}
    </div>
  );
}
/** A small piece of interface that shows what a card means, in place of a diagram. */
export function WallScene({ name }: { name: WallSceneName }) {
  switch (name) {
    case "workflow":
      return (
        <div className={styles.scene}>
          <div className={styles.pills}>
            {["Your team", "Your sprints", "Your rules"].map((t) => (
              <Ghost key={t}>{t}</Ghost>
            ))}
          </div>
          <Bubble meta="+ In your next sprint">A new feature, on top of what you have.</Bubble>
        </div>
      );
    case "addons":
      return (
        <div className={styles.scene}>
          <Ghost>Balance</Ghost>
          <Ghost>Cards</Ghost>
          <Bubble>
            <span className={styles.rowLine}>
              <span>Split a payment</span>
              <span className={`mono-xs ${styles.badge}`}>New</span>
            </span>
          </Bubble>
          <Ghost>Transfers</Ghost>
        </div>
      );
    case "setup":
      return (
        <div className={styles.scene}>
          <Ghost>Your process</Ghost>
          <Ghost>Your team</Ghost>
          <Ghost>Your product</Ghost>
          <Bubble meta="+ Added">One improvement at a time. Nothing replaced.</Bubble>
        </div>
      );
    case "week":
      return (
        <div className={styles.scene}>
          <Ghost>Mon · Brief agreed</Ghost>
          <Ghost>Wed · First draft</Ghost>
          <Bubble meta="Fri · Demo">Ready for dev, decisions written down</Bubble>
        </div>
      );
    case "validation":
      return (
        <div className={styles.scene}>
          <Bubble meta="Usability test · 5 people">5 of 5 finished checkout</Bubble>
          <Ghost end>One missed the promo field</Ghost>
          <Ghost end>Moved it above the total</Ghost>
        </div>
      );
  }
}
