"use client";

import { Check, Link as LinkIcon, Play, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { ASSETS, NEWS, assetById, type News } from "./data";
import { NETWORKS, SAMPLE_LINK, guessAsset, parseLink, readAccount, readLink, type Source } from "./sources";
import { useStore, type State } from "./store";
import { Chip, Field, Group, Mark, Pill, Row, Segmented, Sheet } from "./ui";
import s from "./stockscoop.module.css";

/** Everything the feed can show: what the user's own sources brought, then the newsrooms */
export const feedOf = (st: State): News[] => [...st.sources.flatMap((x) => x.stories), ...NEWS];

const LOOK: Record<Source["kind"], { bg: string; icon: React.ReactNode }> = {
  x: { bg: "#0b0b0c", icon: "X" },
  reddit: { bg: "#d93a00", icon: "r/" },
  telegram: { bg: "#1f7fb8", icon: <Send size="50%" /> },
  youtube: { bg: "#d70015", icon: <Play size="50%" fill="currentColor" /> },
  link: { bg: "#5f6aa6", icon: <LinkIcon size="50%" /> },
};

export function SourceMark({ kind, size = 30 }: { kind: Source["kind"]; size?: number }) {
  return (
    <span className={s.mark} style={{ background: LOOK[kind].bg, width: size, height: size, fontSize: size * 0.44 }} aria-hidden>
      {LOOK[kind].icon}
    </span>
  );
}

type Draft = { kind: Source["kind"]; name: string; read: string; steps: string[]; stories: News[] };

/** Add a source: a social account, or one link. It is read in front of the user, so they see what it brings before it joins the feed */
export function AddSource({ onClose, onAdded }: { onClose: () => void; onAdded: (x: Source) => void }) {
  const { s: st, set } = useStore();
  const [mode, setMode] = useState<"social" | "link">("social");
  const [netId, setNet] = useState(NETWORKS[0].id);
  const [handle, setHandle] = useState("");
  const [link, setLink] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [step, setStep] = useState(0);

  const net = NETWORKS.find((x) => x.id === netId)!;
  const name = handle.trim() ? net.clean(handle) : "";
  const url = parseLink(link);
  const asset = url && (guessAsset(url) ?? picked);
  const have = mode === "social" ? st.sources.some((x) => x.kind === netId && x.name.toLowerCase() === name.toLowerCase()) : !!url && st.sources.some((x) => x.stories.some((n) => n.id === `link-${url.href}`));
  const ok = !have && (mode === "social" ? !!name : !!asset);
  const done = !!draft && step >= draft.steps.length;

  useEffect(() => {
    if (!draft || done) return;
    const t = setTimeout(() => setStep(step + 1), 750);
    return () => clearTimeout(t);
  }, [draft, done, step]);

  const read = () => {
    if (!ok) return;
    setStep(0);
    if (mode === "social") setDraft({ kind: netId, name, read: `${net.read} ${net.unit}`, steps: [`Reading ${net.read} ${net.unit} from this week`, "Matching them to assets", "Looking for similar periods"], stories: readAccount(net, name) });
    else if (url && asset) setDraft({ kind: "link", name: url.hostname.replace(/^www\./, ""), read: "1 page", steps: ["Reading the page", "Matching it to an asset", "Looking for similar periods"], stories: [readLink(url, asset)] });
  };
  const add = () => {
    if (!draft) return;
    const x: Source = { id: `s${Date.now()}`, kind: draft.kind, name: draft.name, stories: draft.stories };
    // a source muted earlier and added again is wanted again
    set((p) => ({ sources: [x, ...p.sources], newsOff: p.newsOff.filter((c) => c !== x.name) }));
    onAdded(x);
  };

  if (draft)
    return (
      <Sheet title={done ? "Here’s What We Found" : "Reading Your Source"} onClose={onClose}>
        <div className={s.srcHead}>
          <SourceMark kind={draft.kind} size={56} />
          <b>{draft.name}</b>
        </div>
        {!done ? (
          <ol className={s.srcSteps} aria-live="polite">
            {draft.steps.map((x, i) => (
              <li key={x} data-s={i < step ? "done" : i === step ? "now" : "next"}>
                <i aria-hidden>{i < step && <Check size={14} strokeWidth={3} />}</i>
                {x}
              </li>
            ))}
          </ol>
        ) : (
          <>
            <div className={s.formStack}>
              <div className={s.similarStats}>
                <span><em>Read</em><b>{draft.read}</b></span>
                <span><em>Worth reading</em><b>{draft.stories.length} {draft.stories.length === 1 ? "story" : "stories"}</b></span>
              </div>
            </div>
            <Group header="What we kept">
              {draft.stories.map((n) => {
                const a = assetById(n.asset);
                return <Row key={n.id} lead={<Mark mark={a.mark} color={a.color} size={30} />} title={n.title} sub={`${a.ticker} · ${n.tags.map((t) => `#${t}`).join(" ")}`} />;
              })}
            </Group>
            <Group header="Last time" footer="History is a hint, not a forecast. Open a story in News to see the chart.">
              {draft.stories.map((n) => <Row key={n.id} title={assetById(n.asset).ticker} sub={`${n.similar.when}, after similar news`} trail={<span className={s.srcMove} data-up={n.similar.pct >= 0 || undefined}>{n.similar.move}</span>} />)}
            </Group>
            <div className={s.sheetActions}>
              <Pill block data-tour="source-save" onClick={add}>Add to My News</Pill>
              <Pill kind="plain" block onClick={() => setDraft(null)}>Try Another</Pill>
            </div>
          </>
        )}
      </Sheet>
    );

  return (
    <Sheet title="Add a Source" onClose={onClose}>
      <div className={s.formStack}>
        <Segmented<"social" | "link"> options={[{ value: "social", label: "Social" }, { value: "link", label: "Link" }]} value={mode} onChange={setMode} label="Kind of source" />
      </div>
      {mode === "social" ? (
        <>
          <div className={s.srcNets} data-tour="source-net" role="radiogroup" aria-label="Network">
            {NETWORKS.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={x.id === netId} onClick={() => (setNet(x.id), setHandle(""))}>
                <SourceMark kind={x.id} size={44} />
                {x.label}
              </button>
            ))}
          </div>
          <form className={s.formStack} onSubmit={(e) => (e.preventDefault(), read())}>
            <div className={s.tourBox} data-tour="source-name" data-sample={net.ideas.find((x) => !st.sources.some((y) => y.name === x)) ?? net.ideas[0]}><Field label={net.field} value={handle} onChange={setHandle} placeholder={net.placeholder} error={have ? "You already added this one" : undefined} /></div>
            <div className={s.srcIdeas}>{net.ideas.map((x) => <Chip key={x} onClick={() => setHandle(x)}>{x}</Chip>)}</div>
            <span className={s.formHint}>Public posts only. No sign-in, and nothing is posted for you.</span>
          </form>
        </>
      ) : (
        <form className={s.formStack} onSubmit={(e) => (e.preventDefault(), read())}>
          <Field label="Link to a story" value={link} onChange={(v) => (setLink(v), setPicked(null))} placeholder="Paste an article or a post" error={have ? "You already added this one" : link && !url ? "This doesn’t look like a link" : undefined} />
          {!link && <button type="button" className={s.pasteBtn} onClick={() => setLink(SAMPLE_LINK)}>Paste from Clipboard</button>}
          {url && !guessAsset(url) && (
            <>
              <span className={s.formHead}>Which asset is it about?</span>
              <div className={s.srcIdeas} role="radiogroup" aria-label="Asset">{ASSETS.map((a) => <Chip key={a.id} role="radio" selected={picked === a.id} onClick={() => setPicked(a.id)}>{a.ticker}</Chip>)}</div>
            </>
          )}
          <span className={s.formHint}>We find the asset it’s about, how much it matters, and how the price moved after similar news.</span>
        </form>
      )}
      <div className={s.sheetActions}>
        <Pill block disabled={!ok} data-tour="source-read" onClick={read}>{mode === "social" ? "Read This Source" : "Analyse This Link"}</Pill>
      </div>
    </Sheet>
  );
}
