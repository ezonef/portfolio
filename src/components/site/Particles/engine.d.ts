export type HostRefs = {
  /** The box the particles live in; coordinates are relative to it */
  host: HTMLElement;
  /** An empty element inside host that receives the canvas */
  slot: HTMLElement;
  /** Where the scene is fitted */
  stage: HTMLElement;
  /** The text block; loose particles fade around it */
  copy: HTMLElement;
  /** The scenes to cycle through, by index (default: the home hero's five) */
  only?: number[];
  /** The noise's shape: braided ribbons (default, the home hero) or a turning vortex */
  noise?: "ribbons" | "vortex";
};

export type EngineState = { scene: number; paused: boolean; reduced: boolean };

export function subscribe(fn: (s: EngineState) => void): () => void;
export function setScene(scene: number): void;
export function togglePause(): void;
export function mountHero(refs: HostRefs): () => void;
export function setLayer(refs: { host: HTMLElement; slot: HTMLElement; backdrop: HTMLElement }): () => void;
/** Start the card → case transition from a card cover (viewport rect and its image, for the colours) */
export function flyFrom(rect: DOMRect, img: HTMLImageElement | null, target: DOMRect | { left: number; top: number; width: number; height: number }): void;
/** The case is on screen under the glyphs: they melt into it */
export function release(): void;
/** The case's frame is ready (viewport rect): the glyphs fly into it; `landed` runs when most are in place */
export function land(rect: DOMRect | { left: number; top: number; width: number; height: number }, after?: number, landed?: (() => void) | null): void;
/** Closing a case: the frame (from) turns into glyphs that fly into the card cover (to); `landed` runs when they're in */
export function flyBack(from: DOMRect, to: DOMRect, img: HTMLImageElement | null, landed: () => void): void;
/** A card → case transition is waiting for its frame */
export function flying(): boolean;
