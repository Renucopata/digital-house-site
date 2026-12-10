/**
 * V2 home = a scroll-told story (reference: why.zero.university, explored 2026-12-10).
 * The story reuses the approved copy from home.ts and site.ts; only the small UI labels below are new
 * and are DRAFTS pending the user's approval (chapter names, "Desliza", "Mantén presionado", "Saltar").
 *
 * Timing: every chapter has a start and a length in "screens" (1 = one viewport of scrolling).
 * The story section is (TOTAL + 1) screens tall; its stage stays on screen while the chapters play.
 */
import type { L } from "./home";

export type ChapterId = "prologo" | "giro" | "creemos" | "entender" | "servicios" | "trabajos" | "marcas" | "equipo";

export const chapters: { id: ChapterId; start: number; length: number; label: L; anchor?: string }[] = [];

/** Chapter lengths in screens, in story order; starts are added up from these. */
const plan: { id: ChapterId; length: number; label: L; anchor?: string }[] = [
  { id: "prologo", length: 3, label: { es: "Prólogo", en: "Prologue" }, anchor: "inicio" },
  { id: "giro", length: 4, label: { es: "El giro", en: "The twist" } },
  { id: "creemos", length: 4, label: { es: "Lo que creemos", en: "What we believe" }, anchor: "nosotros" },
  { id: "entender", length: 3, label: { es: "Entender primero", en: "Understand first" } },
  { id: "servicios", length: 8.5, label: { es: "Lo que hacemos", en: "What we do" }, anchor: "servicios" },
  { id: "trabajos", length: 5, label: { es: "Proyectos", en: "Projects" }, anchor: "trabajos" },
  { id: "marcas", length: 2.5, label: { es: "Marcas", en: "Brands" } },
  { id: "equipo", length: 6.5, label: { es: "Equipo", en: "Team" }, anchor: "equipo" },
];
let at = 0;
for (const c of plan) {
  chapters.push({ ...c, start: at });
  at += c.length;
}

export const STORY_TOTAL = at;
export const chapterStart = (id: ChapterId) => chapters.find((c) => c.id === id)!.start;

/** Where the "press and hold" gate stops the scroll (in screens). */
export const GATE_AT = chapterStart("entender") + 0.45;

export const story = {
  /** Accessible name of the whole story section. */
  label: { es: "Nuestra historia", en: "Our story" },
  scrollHint: { es: "Desliza", en: "Scroll" },
  hold: { es: "Mantén presionado", en: "Press and hold" },
  holdA11y: { es: "Mantén presionado para continuar la historia", en: "Press and hold to continue the story" },
  skip: { es: "Saltar", en: "Skip" },
  /** site.tagline, split for the twist chapter. */
  twist: {
    no: { es: "No vendemos", en: "We don't sell" },
    aesthetics: { es: "estética.", en: "aesthetics." },
    yes: { es: "Vendemos", en: "We sell" },
    growth: { es: "crecimiento.", en: "growth." },
  },
};
