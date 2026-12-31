"use client";

import { useEffect, useRef, useState } from "react";
import { useOpenCase } from "@/components/site/CaseTransition/CaseTransition";
import { Button } from "@/components/ui/Button/Button";
import { Chip } from "@/components/ui/Chip/Chip";
import { ProjectCard } from "@/components/ui/ProjectCard/ProjectCard";
import { filterProjects, leadTag, homeFilters, projects, type ProjectFilter } from "@/data/projects";
import styles from "./SelectedWork.module.css";

/** One full row; the rest is a tap away on All projects */
const SHOWN = 3;

/**
 * "Selected work": title · filter chips · the first three projects in a row · "View all" under them.
 */
export function SelectedWork() {
  const [filter, setFilter] = useState<ProjectFilter>("all");
  const gridRef = useRef<HTMLDivElement>(null);
  const openCase = useOpenCase();
  const list = filterProjects(filter).slice(0, SHOWN);

  /** Entrance: each card fades in once, when it scrolls into view. After the first filter tap nothing waits */
  const [reveal, setReveal] = useState(true);
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || !reveal) return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          e.target.setAttribute("data-in", "");
        }),
      { threshold: 0.15 },
    );
    Array.from(grid.children).forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, [reveal]);

  const choose = (f: ProjectFilter) => {
    setFilter(f);
    setReveal(false);
  };

  return (
    <section id="work" className={`container ${styles.section}`} aria-labelledby="work-title">
      <h2 id="work-title" className="heading-h2">
        Selected work
      </h2>

      <div className={styles.chips} role="group" aria-label="Filter projects">
        {homeFilters.map((f) => (
          <Chip
            key={f.id}
            appearance="soft"
            selected={filter === f.id}
            count={filterProjects(f.id).length}
            onClick={() => choose(f.id)}
          >
            {f.label}
          </Chip>
        ))}
      </div>

      <div ref={gridRef} className={styles.grid} onClickCapture={openCase} data-reveal={reveal || undefined}>
        {list.map((p) => (
          <div key={p.slug} className={styles.item}>
            <ProjectCard
              href={`/projects/${p.slug}`}
              cover={p.cover}
              tag={leadTag(p)}
              title={p.title}
              description={p.description}
              more={Math.max(0, p.tags.length - 1)}
              isNew={p.isNew}
            />
          </div>
        ))}
      </div>
      <Button href="/projects" variant="secondary" className={styles.all}>
        View all {projects.length}
      </Button>
    </section>
  );
}
