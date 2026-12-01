"use client";

import { useLocale } from "next-intl";
import { useRef, useState } from "react";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { contact } from "@/content/contact";
import { team, tr } from "@/content/home";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap";

/*
 * Team (artifact "Las personas detrás"): a pack of cards, one per person, with a quote, name, role,
 * bio, three specialties and a WhatsApp link to talk to that person.
 * Avatars use initials until approved portraits exist (the artifact draws line-art stickers in JS;
 * to port later).
 * Tap the front card (or swipe it left) to see the next person (user, 2026-11-21: no visible arrows):
 * the front card slides out to the side and is tucked in at the back of the pack while the others
 * move up one place, slowly, like reordering a pack of cards (user, 2026-11-25). Swipe right = the
 * card at the back comes out and goes to the front. Keyboard users get previous / next buttons that
 * appear when focused. Only the front card is reachable; the ones behind are inert.
 */
const wa = (text: string) =>
  `https://wa.me/${contact.whatsappNumber}?text=${encodeURIComponent(text)}`;
const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .join("");

// where a card sits in the pack: 0 = front; from 2 on they all share the same place (hidden behind)
const pose = (slot: number) => {
  const s = Math.min(slot, 2);
  return {
    xPercent: 0,
    yPercent: 0,
    y: 18 * s,
    scale: 1 - 0.045 * s,
    rotation: [0, -2.2, 2][s],
  };
};
// the card pulled out to the side while it changes place
const OUT = { xPercent: 62, yPercent: -3, y: 0, scale: 1, rotation: 8 };

export function Team() {
  const locale = useLocale();
  const total = team.members.length;
  const [front, setFront] = useState(0);
  const order = useRef(team.members.map((_, i) => i)); // order.current[slot] = member index
  const cards = useRef<(HTMLElement | null)[]>([]);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const press = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  const place = () =>
    order.current.forEach((m, slot) =>
      gsap.set(cards.current[m], { ...pose(slot), zIndex: total - slot }),
    );

  // the move is built inside useGSAP (contextSafe, so its tweens are cleaned up on unmount)
  const move = useRef<(d: number) => void>(() => {});
  const go = (d: number) => move.current(d);
  useGSAP((_ctx, contextSafe) => {
    gsap.set(cards.current, { transformOrigin: "50% 100%" });
    place();
    move.current = contextSafe!((d: number) => {
      tl.current?.progress(1); // a new tap finishes the move in progress first
      const prev = order.current;
      const next =
        d > 0
          ? [...prev.slice(1), prev[0]]
          : [prev[total - 1], ...prev.slice(0, -1)];
      order.current = next;
      setFront(next[0]);
      if (prefersReducedMotion()) return place();

      const moving = cards.current[d > 0 ? prev[0] : prev[total - 1]];
      const t = gsap.timeline({ onComplete: () => void (tl.current = null) });
      tl.current = t;
      if (d > 0) {
        // front card: out to the side, tucked in behind, settles at the back
        t.set(moving, { zIndex: total + 1 })
          .to(moving, { ...OUT, duration: 0.7, ease: "power2.inOut" })
          .set(moving, { zIndex: 0 })
          .to(moving, {
            ...pose(total - 1),
            duration: 0.8,
            ease: "power3.out",
          });
      } else {
        // back card: out from behind to the side, then onto the front
        t.set(moving, { zIndex: 0 })
          .to(moving, { ...OUT, duration: 0.7, ease: "power2.inOut" })
          .set(moving, { zIndex: total + 1 })
          .to(moving, { ...pose(0), duration: 0.8, ease: "power3.out" });
      }
      // the rest of the pack moves one place, while the card is out
      next.forEach((m, slot) => {
        const el = cards.current[m];
        if (el === moving) return;
        t.set(el, { zIndex: total - slot }, 0.35).to(
          el,
          { ...pose(slot), duration: 0.9, ease: "power2.inOut" },
          0.35,
        );
      });
      t.set(moving, {
        zIndex: total - next.indexOf(d > 0 ? prev[0] : prev[total - 1]),
      });
    });
  });

  const counter = (i: number) =>
    `${String(i + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;

  return (
    <section
      id="equipo"
      className="mx-auto max-w-[90rem] overflow-x-clip px-[var(--gutter)] py-[var(--section-space)]"
    >
      <SectionLabel>{tr(team.label, locale)}</SectionLabel>
      <h2
        data-reveal="lines"
        className="mt-3 font-display text-[clamp(3rem,8vw,7.5rem)] leading-[0.9] text-hot uppercase"
      >
        {tr(team.title, locale)}
      </h2>
      <p
        data-reveal="fade"
        className="mt-4 max-w-xl text-lg text-burgundy-deep"
      >
        {tr(team.intro, locale)}
      </p>

      {/* the pack: every card in the same grid cell, so it is as tall as the longest card */}
      <div
        className="mt-10 grid touch-pan-y pb-10 select-none"
        onPointerDown={(e) => {
          press.current = { x: e.clientX, y: e.clientY };
          swiped.current = false;
        }}
        onPointerUp={(e) => {
          const start = press.current;
          press.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          // a horizontal swipe: left = next, right = previous
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
            swiped.current = true;
            go(dx < 0 ? 1 : -1);
          }
        }}
      >
        {team.members.map((m, i) => {
          const isFront = i === front;
          const p = pose(i); // first render only (React must not touch the transform afterwards)
          return (
            <article
              key={m.name}
              ref={(el) => {
                cards.current[i] = el;
              }}
              aria-roledescription="slide"
              aria-label={counter(i)}
              aria-hidden={!isFront}
              inert={!isFront}
              onClick={(e) => {
                // a tap anywhere on the front card shows the next person (links inside keep working)
                if (
                  !isFront ||
                  swiped.current ||
                  (e.target as Element).closest("a, button")
                )
                  return;
                go(1);
              }}
              // server render: already in its place in the pack (GSAP takes over on load)
              style={{
                zIndex: total - i,
                transform: `translateY(${p.y}px) scale(${p.scale}) rotate(${p.rotation}deg)`,
                transformOrigin: "50% 100%",
              }}
              className="theme-dark grid cursor-pointer gap-8 rounded-[var(--radius-card)] bg-surface p-6 text-fg shadow-[0_18px_40px_-22px_var(--burgundy-deep)] [grid-area:1/1] md:grid-cols-[auto_1fr] md:p-10"
            >
              <div className="flex flex-col items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid aspect-square w-[min(180px,40vw)] place-items-center rounded-full bg-ivory font-display text-6xl text-burgundy-deep"
                >
                  {initials(m.name)}
                </span>
                {m.badge ? (
                  <span className="rounded-full bg-accent-text px-3 py-1 font-label text-xs font-bold text-ivory uppercase">
                    {tr(m.badge, locale)}
                  </span>
                ) : null}
                <span className="font-label text-sm text-fg-soft">
                  {counter(i)}
                </span>
              </div>
              <div>
                <p className="font-display text-[clamp(1.75rem,3.2vw,2.75rem)] leading-[1.05] uppercase">
                  “{tr(m.quote, locale)}”
                </p>
                <h3 className="mt-6 text-2xl font-bold">{m.name}</h3>
                <p className="text-fg-soft">{tr(m.role, locale)}</p>
                <p className="mt-4 max-w-2xl">{tr(m.bio, locale)}</p>
                <p className="mt-6 font-label text-label tracking-[0.2em] text-fg-soft uppercase">
                  {tr(team.skillsLabel, locale)}
                </p>
                <ol className="mt-2 flex flex-wrap gap-2">
                  {m.skills.map((s, k) => (
                    <li
                      key={s.es}
                      className="rounded-full border border-line px-3.5 py-1.5 text-sm"
                    >
                      {String(k + 1).padStart(2, "0")} {tr(s, locale)}
                    </li>
                  ))}
                </ol>
                <div className="mt-6 flex flex-wrap gap-4">
                  <a
                    href={wa(`${tr(team.talkMessage, locale)} ${m.name}`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-ivory px-5 py-2 font-label font-bold text-burgundy-deep"
                  >
                    {tr(team.talkTo, locale)} {m.firstName} →
                  </a>
                  {m.portfolio ? (
                    <a
                      href={m.portfolio}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-line px-5 py-2 font-label font-bold"
                    >
                      {tr(team.portfolio, locale)}
                    </a>
                  ) : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-center gap-4">
        {/* keyboard only: hidden until focused */}
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label={tr(team.prev, locale)}
          className="sr-only text-burgundy-deep focus:not-sr-only focus:rounded-full focus:border-2 focus:border-burgundy-deep focus:px-3 focus:py-1"
        >
          ←
        </button>
        <span
          aria-live="polite"
          className="font-label text-sm text-burgundy-deep"
        >
          {front + 1} / {total}
        </span>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label={tr(team.next, locale)}
          className="sr-only text-burgundy-deep focus:not-sr-only focus:rounded-full focus:border-2 focus:border-burgundy-deep focus:px-3 focus:py-1"
        >
          →
        </button>
      </div>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-6">
        <p className="max-w-xl text-xl text-burgundy-deep">
          {tr(team.closing, locale)}
        </p>
        <a
          href={wa(tr(team.ctaMessage, locale))}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-hot px-6 py-3 font-label text-[19px] font-bold text-ivory"
        >
          {tr(team.cta, locale)}
        </a>
      </div>
    </section>
  );
}
