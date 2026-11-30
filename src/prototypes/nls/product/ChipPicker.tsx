"use client";

import { Minus, Search, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar, CountryFlag, MenuRow } from "./ui";
import styles from "./product.module.css";

const initials = (v: string) => v.split(" ").map((w) => w[0]).join("");

/** How a field's values are drawn in the picker */
export const lookOf = (field: string | null | undefined) => (field === "buyer" ? "person" : field === "geo" ? "flag" : "plain") as "person" | "flag" | "plain";

/**
 * Picking several values, the same everywhere (selection bar, row menu, filters): what is picked sits
 * on top as chips with ×, the search types right after them, and the list below holds only what can
 * still be added. The search keeps focus and the arrows light things instead: ↑ ↓ walk the chips and the rows
 * as one list (chips first, while nothing is typed). Enter adds a lit row (the first match when none is lit)
 * or takes off a lit chip; Backspace takes off the lit chip, or the last one when none is lit.
 * ← and → in an empty search go back to the menu that opened the picker. Actions under the list (Select all)
 * are in the same walk.
 */
export function ChipPicker({
  options,
  chosen,
  onAdd,
  onRemove,
  look = "plain",
  tone,
  partial,
  chip,
  icon,
  placeholder = "Search...",
  autoFocus = true,
  onBack,
  actions = [],
}: {
  options: string[];
  chosen: string[];
  onAdd: (v: string) => void;
  onRemove: (v: string) => void;
  /** People get an avatar, countries their flag; tags and other coloured values a pill in their tone */
  look?: "person" | "flag" | "plain";
  tone?: (v: string) => string | undefined;
  /** Values only some of the items have: they stay in the list with a dash */
  partial?: (v: string) => boolean;
  /** Draws a picked value its own way (the AI's context badges); the default is the plain chip */
  chip?: (v: string, remove: () => void) => ReactNode;
  /** An icon for a value in the list, when the look gives none */
  icon?: (v: string) => ReactNode;
  placeholder?: string;
  /** Off inside a hover submenu, where focus stays with the menu that opened it */
  autoFocus?: boolean;
  /** Inside a submenu: ← or → in an empty search goes back to its row */
  onBack?: () => void;
  /** Rows under a line after the list (Select all): the arrows reach them too, Enter runs them */
  actions?: { id: string; icon?: ReactNode; label: string; selected?: boolean; run: () => void }[];
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const rest = options.filter((v) => !chosen.includes(v) && v.toLowerCase().includes(q));
  // One cursor over the chips (only while nothing is typed: typing is about the rows) and the rows
  const chips = q ? [] : chosen;
  const total = chips.length + rest.length + actions.length;
  const [active, setActive] = useState(-1);
  const at = total ? Math.min(active, total - 1) : -1;
  const litChip = at >= 0 && at < chips.length ? chips[at] : null;
  const litRow = at >= chips.length && at < chips.length + rest.length ? at - chips.length : -1;
  const litAction = at >= chips.length + rest.length ? actions[at - chips.length - rest.length] : null;
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  // A popover is hidden for its first frame while it measures, and a hidden input takes no focus: focus after it
  useEffect(() => {
    if (!autoFocus) return;
    const f = requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(f);
  }, [autoFocus]);
  useEffect(() => {
    if (litRow >= 0) list.current?.children[litRow]?.scrollIntoView({ block: "nearest" });
  }, [litRow]);
  // After a chip comes or goes the list shifts under the cursor, so nothing stays lit
  const add = (v: string) => (onAdd(v), setQuery(""), setActive(-1));
  const remove = (v: string) => (onRemove(v), setActive(-1));
  const label = (v: string) => {
    const t = tone?.(v);
    return t ? <span className={styles.status} data-tone={t}>{v}</span> : v;
  };
  return (
    <>
      <div className={styles.chipField} onClick={(e) => e.currentTarget.querySelector("input")?.focus()}>
        {!chosen.length && <Search size={14} className={styles.chipFieldIcon} />}
        {chosen.map((v) => chip ? <span key={v} className={styles.chipSlot} data-active={v === litChip || undefined}>{chip(v, () => onRemove(v))}</span> : (
          <span key={v} className={styles.chip} data-tone={tone?.(v)} data-active={v === litChip || undefined}>
            {look === "person" && <Avatar text={initials(v)} size={16} />}
            {look === "flag" && <CountryFlag country={v} />}
            {v}
            <button type="button" aria-label={`Remove ${v}`} onClick={() => onRemove(v)}>
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          ref={field}
          value={query}
          onChange={(e) => (setQuery(e.target.value), setActive(-1))}
          placeholder={chosen.length ? "" : placeholder}
          aria-label={placeholder.replace(/\.+$/, "")}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              // The menu around would move focus out of the search; here the arrows light a chip or a row instead
              e.preventDefault();
              e.stopPropagation();
              if (!total) return;
              const down = e.key === "ArrowDown";
              // From nothing lit, ↓ starts on the rows (below the search) and ↑ on the last chip (above it)
              if (at < 0) setActive(down ? (rest.length ? chips.length : 0) : chips.length ? chips.length - 1 : total - 1);
              else setActive(down ? (at + 1) % total : (at - 1 + total) % total);
            }
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              // While typing they move the caret; in an empty search they lead back to the menu
              e.stopPropagation();
              if (!query && onBack) {
                e.preventDefault();
                onBack();
              }
            }
            if (e.key === "Backspace" && !query) {
              if (litChip) remove(litChip);
              else if (chosen.length) remove(chosen[chosen.length - 1]);
            }
            if (e.key === "Enter") {
              e.preventDefault();
              if (litChip) remove(litChip);
              else if (litAction) litAction.run();
              else if (rest.length) add(rest[Math.max(litRow, 0)]);
            }
          }}
        />
      </div>
      <div ref={list} className={styles.chipList}>
      {rest.map((v, i) => (
        <MenuRow
          key={v}
          active={i === litRow}
          icon={look === "person" ? <Avatar text={initials(v)} size={20} /> : look === "flag" ? <CountryFlag country={v} /> : icon?.(v)}
          trailing={partial?.(v) ? <Minus size={14} aria-label="On some of the selected" /> : undefined}
          onClick={() => add(v)}
        >
          {label(v)}
        </MenuRow>
      ))}
      </div>
      {!rest.length && <p className={styles.popEmpty}>{q ? "Nothing found" : "All added"}</p>}
      {!!actions.length && (
        <>
          <hr className={styles.menuLine} />
          {actions.map((a) => (
            <MenuRow key={a.id} icon={a.icon} selected={a.selected} active={a === litAction} onClick={a.run}>{a.label}</MenuRow>
          ))}
        </>
      )}
    </>
  );
}
