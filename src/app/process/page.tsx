import type { Metadata } from "next";
import { CardWall } from "@/components/site/CardWall/CardWall";
import { ContactDialog } from "@/components/site/ContactDialog/ContactDialog";
import { ProcessFigure } from "@/components/site/ProcessFigure/ProcessFigure";
import { DotTimeline } from "@/components/site/DotTimeline/DotTimeline";
import { Hairline } from "@/components/site/Hairline/Hairline";
import { ScrollStatements } from "@/components/site/ScrollStatements/ScrollStatements";
import { SectionNav } from "@/components/site/SectionNav/SectionNav";
import { SiteFooter } from "@/components/site/SiteFooter/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader/SiteHeader";
import { Button } from "@/components/ui/Button/Button";
import {
  ai,
  collaboration,
  collaborationIntro,
  drawingTime,
  processFacts,
  processHero,
  skills,
  steps,
  timeStatements,
} from "@/data/process";
import styles from "./page.module.css";

/** The bottom bar: the page's sections, named after the stages of the process */
const NAV = [
  { id: "introduction", label: "Introduction" },
  { id: "skills", label: "What you get" },
  { id: "discover", label: "Discover" },
  { id: "architecture", label: "Define" },
  { id: "pains", label: "Ideate" },
  { id: "system", label: "Prototype" },
  { id: "ai", label: "AI", badge: true },
  { id: "together", label: "Deliver" },
];

export const metadata: Metadata = { title: "My design process — Mykyta Sharapaniuk" };

/** A section tag: ■ LABEL in a hairline box */
const Tag = ({ children }: { children: string }) => (
  <p className={`mono-xs ${styles.tag}`}>
    <span className={styles.tagMark} aria-hidden />
    {children}
  </p>
);

/** Two-tone heading: the first part in ink, the second muted */
const Title = ({ parts, as: As = "h2", id, className }: { parts: string[]; as?: "h1" | "h2"; id?: string; className?: string }) => (
  <As id={id} className={className}>
    {parts[0]} <span className={styles.dim}>{parts[1]}</span>
  </As>
);

/**
 * My design process. A framed column; sections are cells divided by hairlines.
 * Order follows what a client asks, in turn: what do I get → how do you think → how do you work → how are you fast → how do we start.
 * hero → what you get → where my time goes → three steps → AI and drawing time before/after → working together.
 * Words: src/data/process.ts. Figures: Hairline (src/components/site/Hairline).
 */
export default function ProcessPage() {
  return (
    <>
      <SiteHeader current="process" />
      <main className={styles.page}>
        <div className={styles.frame}>
          {/* Hero */}
          <section id="introduction" className={styles.hero}>
            <div className={styles.heroCopy}>
              <Title as="h1" parts={processHero.title} className={`display-l ${styles.heroTitle}`} />
              <p className={`body-l ${styles.heroLead}`}>{processHero.lead}</p>
              <div className={styles.heroActions}>
                <ContactDialog />
                <Button variant="secondary" href="/projects">
                  See works
                </Button>
              </div>
            </div>
            <ProcessFigure className={styles.heroFigure} copy={`.${styles.heroCopy}`} />
          </section>

          <dl className={styles.facts}>
            {processFacts.map((f) => (
              <div key={f.label} className={styles.fact}>
                <dt className="mono-label">{f.label}</dt>
                <dd className="body-m">{f.value}</dd>
              </div>
            ))}
          </dl>

          {/* What you get: a staggered wall of cards */}
          <section id="skills" className={`${styles.cell} ${styles.wallHead}`} aria-labelledby="skills-title">
            <Tag>{skills.tag}</Tag>
            <Title id="skills-title" parts={skills.title} className={`heading-h1 ${styles.sectionTitle}`} />
            <p className={`body-m ${styles.skillsText}`}>{skills.text}</p>
            <CardWall items={skills.items} />
          </section>

          {/* Where my time goes */}
          <section id="discover" className={`${styles.cell} ${styles.time}`} aria-labelledby="time-title">
            <Tag>Where my time goes</Tag>
            <h2 id="time-title" className="visually-hidden">
              Where my time goes
            </h2>
            <ScrollStatements lines={timeStatements} size={`display-l ${styles.statement}`} />
          </section>

          {/* Steps: text and figure swap sides each time */}
          {steps.map((s, i) => (
            <section
              key={s.id}
              id={s.id}
              className={`${styles.cell} ${styles.step}`}
              data-flip={i % 2 === 1 || undefined}
              data-step={s.id}
              aria-labelledby={`${s.id}-title`}
            >
              <div className={styles.stepBody}>
                <Tag>{s.tag}</Tag>
                <h2 id={`${s.id}-title`} className={`heading-h1 ${styles.stepTitle}`}>
                  {s.title}
                </h2>
                {s.text.map((t) => (
                  <p key={t} className={`body-m ${styles.stepText}`}>
                    {t}
                  </p>
                ))}
              </div>
              <div className={styles.stepFigure}>
                <Hairline name={s.figure} />
              </div>
            </section>
          ))}

          {/* AI */}
          <section id="ai" className={styles.processHead} aria-labelledby="ai-title">
            <Tag>{ai.tag}</Tag>
            <Title id="ai-title" parts={ai.title} className={`heading-h1 ${styles.sectionTitle}`} />
          </section>
          <section className={styles.toolkit} aria-label="Toolkit">
            <p className={`body-m ${styles.noTrust}`}>{ai.noTrust}</p>
            <dl className={styles.tools}>
              {ai.toolkit.map((t) => (
                <div key={t.name} className={styles.tool}>
                  <dt className="mono-s">{t.name}</dt>
                  <dd className="body-s">{t.use}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Where the hours go: the dots assemble into a chart as you scroll */}
          <section id="economy" className={styles.chartCell} aria-labelledby="drawing-title">
            <DotTimeline columns={drawingTime.columns} aiFrom={drawingTime.aiFrom}>
              <div className={styles.chartHead}>
                <Title id="drawing-title" parts={drawingTime.title} className={`heading-h1 ${styles.sectionTitle}`} />
                <p className={`body-m ${styles.chartText}`}>{drawingTime.text}</p>
              </div>
            </DotTimeline>
            <p className={`mono-xs ${styles.chartNote}`}>{drawingTime.note}</p>
          </section>

          {/* Working together */}
          <section id="together" className={`${styles.cell} ${styles.collab}`} aria-labelledby="collab-title">
            <div>
              <Tag>Working together</Tag>
              <h2 id="collab-title" className={`heading-h2 ${styles.sectionTitle}`}>
                Working together
              </h2>
              <p className={`body-m ${styles.collabText}`}>{collaborationIntro}</p>
              <ContactDialog className={styles.collabCta} />
            </div>
            <dl className={styles.rows}>
              {collaboration.map((r) => (
                <div key={r.when} className={styles.row}>
                  <dt className="mono-s">{r.when}</dt>
                  <dd className="body-m">{r.what}</dd>
                </div>
              ))}
            </dl>
          </section>

          <p className={`mono-xs ${styles.credit}`}>
            Illustrations: <a href="https://github.com/lucasmarkes/hairline">Hairline</a> by Lucas Marques, MIT.
          </p>
        </div>
      </main>
      <SectionNav label="Process stages" items={NAV} />
      <SiteFooter />
    </>
  );
}
