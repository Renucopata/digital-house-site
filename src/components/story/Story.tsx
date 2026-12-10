"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useRef, type ReactNode } from "react";
import { DhLogo } from "@/components/brand/DhLogo";
import { serviceIcons } from "@/components/home/Services";
import { walkersSvg } from "@/components/home/walkers.svg";
import { useContact } from "@/components/layout/ContactProvider";
import { contact } from "@/content/contact";
import { about, clientRows, clientsLabel, hero, process, services, team, tr, works } from "@/content/home";
import { workHref } from "@/content/launch";
import { chapters, chapterStart, GATE_AT, story, STORY_TOTAL, type ChapterId } from "@/content/story";
import { workImages } from "@/content/work-images";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { gsap, prefersReducedMotion, ScrollTrigger, SplitText, useGSAP } from "@/lib/gsap";
import { getLenis, lockScroll, unlockScroll } from "@/lib/lenis";
import { onLoaderDone } from "@/lib/loaderStore";

/*
 * V2 home: the story, told with the scroll (reference: why.zero.university).
 * One tall track; its stage stays on screen while eight chapters cross-fade on it, each with its own
 * color world. Words arrive blurred and large and settle, then leave (the reference's kinetic serif),
 * the brand line is the twist ("No vendemos estética" breaks apart → "Vendemos crecimiento"), a
 * "press and hold" gate opens the second half with a flash of light, projects fly toward the camera,
 * logos assemble, and the team speaks one quote at a time.
 * HUD: chapter counter + progress at the top, a floating pill bar (dH + Hablemos) at the bottom.
 * One master timeline, scrubbed by the scroll; chapter timing lives in src/content/story.ts.
 * Without JS or with reduced motion the chapters are ordinary stacked sections with all the text
 * visible (no gate, no HUD).
 */

const wa = (text: string) => `https://wa.me/${contact.whatsappNumber}?text=${encodeURIComponent(text)}`;

/** A word (or group) the timeline moves. */
function W({ children, className, ...rest }: { children: ReactNode; className?: string } & Record<`data-${string}`, string | boolean>) {
  return (
    <span className={cn("story-w", className)} {...rest}>
      {children}
    </span>
  );
}

function Chapter({ id, className, children }: { id: ChapterId; className?: string; children: ReactNode }) {
  return (
    <div data-ch={id} className={cn("story-ch overflow-hidden", className)}>
      {children}
    </div>
  );
}

/** about.parts → words for the read-along; punctuation sticks to the word before it. */
function readWords(locale: string) {
  const out: { t: string; em?: boolean }[] = [];
  for (const part of about.parts) {
    for (const token of tr(part.text, locale).split(/\s+/).filter(Boolean)) {
      if (/^[.,;:!?]+$/.test(token) && out.length) out[out.length - 1].t += token;
      else out.push({ t: token, em: part.em });
    }
  }
  return out;
}

// where each project card flies (offset from the stage center) and how it is tilted
const CARD_SPOTS = [
  { cx: "30%", cy: "42%", r: -5 },
  { cx: "70%", cy: "56%", r: 4 },
  { cx: "38%", cy: "64%", r: 3 },
  { cx: "66%", cy: "36%", r: -4 },
  { cx: "26%", cy: "58%", r: 5 },
  { cx: "72%", cy: "62%", r: -3 },
  { cx: "34%", cy: "38%", r: 4 },
  { cx: "64%", cy: "48%", r: -5 },
];

function TalkButton({ label }: { label: string }) {
  const { open } = useContact();
  return (
    <button type="button" onClick={open} className="h-11 rounded-full bg-charcoal px-8 font-label text-[17px] font-bold text-ivory transition-colors hover:bg-hot">
      {label}
    </button>
  );
}

export function Story() {
  const locale = useLocale();
  const t = useTranslations("nav");
  const root = useRef<HTMLElement>(null);
  const L = (text: { es: string; en: string }) => tr(text, locale);
  const words = readWords(locale);
  const [und1, und2] = (() => {
    const w = L(process.title).split(" ");
    return [w.slice(0, 2).join(" "), w.slice(2).join(" ")];
  })();

  useGSAP(
    (_ctx, contextSafe) => {
      const el = root.current!;
      const track = el.querySelector<HTMLElement>(".story-track")!;
      const markers = Array.from(el.querySelectorAll<HTMLElement>(".story-marker"));

      if (prefersReducedMotion()) {
        // static story: each anchor goes to the top of its chapter
        markers.forEach((m) => {
          const c = el.querySelector<HTMLElement>(`[data-ch="${m.dataset.for}"]`);
          if (c) m.style.top = `${c.offsetTop}px`;
        });
        return;
      }

      el.setAttribute("data-live", "");
      const q = <T extends Element = HTMLElement>(sel: string, scope: Element = el) => scope.querySelector<T>(sel)!;
      const qa = <T extends Element = HTMLElement>(sel: string, scope: Element = el) => Array.from(scope.querySelectorAll<T>(sel));
      const ch = Object.fromEntries(chapters.map((c) => [c.id, q(`[data-ch="${c.id}"]`)])) as Record<ChapterId, HTMLElement>;
      const hudTop = q("[data-hud-top]");
      const hudBottom = q("[data-hud-bottom]");
      const hudCount = q("[data-hud-count]");
      const hudLabel = q("[data-hud-label]");
      const hudBar = q("[data-hud-bar]");

      /* ---------- chapter state: only the visible chapter is reachable (others inert) ---------- */
      let current = -1;
      const setChapter = (i: number) => {
        if (i === current) return;
        current = i;
        chapters.forEach((c, k) => ch[c.id].toggleAttribute("inert", k !== i));
        hudCount.textContent = `${String(i + 1).padStart(2, "0")} / ${String(chapters.length).padStart(2, "0")}`;
        hudLabel.textContent = tr(chapters[i].label, locale);
      };
      setChapter(0);
      let hudShown = false;
      const showHud = (show: boolean) => {
        if (show === hudShown) return;
        hudShown = show;
        gsap.to([hudTop, hudBottom], { autoAlpha: show ? 1 : 0, duration: 0.4, overwrite: true });
      };

      /* ---------- the master timeline ---------- */
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: track,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.8,
          onUpdate: (self) => {
            const time = self.progress * STORY_TOTAL;
            let i = 0;
            chapters.forEach((c, k) => {
              if (time >= c.start - 0.15) i = k;
            });
            setChapter(i);
            gsap.set(hudBar, { scaleX: self.progress });
            showHud(time > 0.25 && self.progress < 0.995);
          },
        },
      });
      tl.set({}, {}, STORY_TOTAL); // the timeline is exactly as long as the story

      chapters.forEach((c, i) => i > 0 && gsap.set(ch[c.id], { opacity: 0 }));
      // cross-fade at the boundary between two chapters
      const swap = (from: ChapterId, to: ChapterId, d = 0.35) => {
        const at = chapterStart(to);
        tl.to(ch[from], { opacity: 0, duration: d }, at - d / 2);
        tl.to(ch[to], { opacity: 1, duration: d }, at - d / 2);
      };
      const IN_FROM = { opacity: 0, scale: 1.45, filter: "blur(16px)", y: 50 };
      const wIn = (els: gsap.TweenTarget, at: number, stagger = 0.12, duration = 0.35) =>
        tl.fromTo(els, IN_FROM, { opacity: 1, scale: 1, filter: "blur(0px)", y: 0, duration, stagger, ease: "power2.out" }, at);
      const wOut = (els: gsap.TweenTarget, at: number, stagger = 0.05, duration = 0.3) =>
        tl.to(els, { opacity: 0, scale: 0.82, filter: "blur(12px)", y: -40, duration, stagger, ease: "power2.in" }, at);

      /* 1 · Prologue: the hero title leaves, the walkers step back, the statement arrives */
      {
        const P = ch.prologo;
        const s = chapterStart("prologo");
        const walkers = q("[data-walkers]", P);
        tl.to(q("[data-hint]", P), { opacity: 0, duration: 0.2 }, s + 0.05);
        tl.fromTo(walkers, { scale: 0.92, yPercent: 0 }, { scale: 1.12, yPercent: -6, duration: 0.9 }, s);
        wOut(qa("[data-p-title] .story-w", P), s + 0.5, 0.08);
        tl.to(walkers, { opacity: 0.16, scale: 1.25, duration: 0.5 }, s + 0.85);
        wIn(qa("[data-p-st] .story-w", P), s + 1.05, 0.12, 0.3);
        wOut(qa("[data-p-st] .story-w", P), s + 2.4, 0.05);
        tl.to(walkers, { opacity: 0, scale: 1.45, filter: "blur(10px)", duration: 0.4 }, s + 2.45);
        swap("prologo", "giro");
      }

      /* 2 · The twist: "No vendemos estética." breaks apart → "Vendemos crecimiento." */
      {
        const G = ch.giro;
        const s = chapterStart("giro");
        const first = qa("[data-g1] > .story-w", G);
        const aes = q("[data-aes]", G);
        const strike = q("[data-strike]", G);
        const second = qa("[data-g2] .story-w", G);
        wIn(first, s + 0.3, 0.3);
        tl.fromTo(strike, { scaleX: 0 }, { scaleX: 1, duration: 0.35, ease: "power2.inOut" }, s + 1.15);
        const chars = SplitText.create(aes, { type: "chars" }).chars;
        tl.to(
          chars,
          {
            x: () => gsap.utils.random(-420, 420),
            y: () => gsap.utils.random(-320, 320),
            rotation: () => gsap.utils.random(-100, 100),
            opacity: 0,
            filter: "blur(6px)",
            duration: 0.6,
            stagger: 0.025,
            ease: "power2.in",
          },
          s + 1.65,
        );
        tl.to(strike, { opacity: 0, duration: 0.2 }, s + 1.7);
        wOut(first[0], s + 1.7);
        wIn(second, s + 2.2, 0.35, 0.4);
        tl.to(q("[data-flood]", G), { opacity: 1, duration: 0.6 }, s + 3.05);
        tl.to(second[1], { scale: 1.1, duration: 0.6 }, s + 3.05);
        wOut(second, s + 3.55, 0.08);
        swap("giro", "creemos");
      }

      /* 3 · What we believe: the sentence lights up word by word, the four keywords land */
      {
        const C = ch.creemos;
        const s = chapterStart("creemos");
        const label = q("[data-c-label]", C);
        const reads = qa("[data-read]", C);
        const kws = qa("[data-kw]", C);
        tl.fromTo(label, { opacity: 0 }, { opacity: 1, duration: 0.3 }, s + 0.2);
        tl.fromTo(reads, { opacity: 0.12 }, { opacity: 1, duration: 0.15, stagger: 2.2 / reads.length }, s + 0.4);
        tl.fromTo(kws, { opacity: 0, scale: 0.3, y: 140 }, { opacity: 1, scale: 1, y: 0, duration: 0.35, stagger: 0.15, ease: "back.out(1.7)" }, s + 2.6);
        tl.to([label, ...reads, ...kws], { opacity: 0, y: -30, filter: "blur(8px)", duration: 0.35, stagger: 0.004 }, s + 3.45);
        swap("creemos", "entender", 0.3);
      }

      /* 4 · The gate (press and hold), a flash, then "Entender primero lo cambia todo" */
      {
        const E = ch.entender;
        const s = chapterStart("entender");
        const gate = q("[data-gate]", E);
        tl.fromTo(q("[data-gate-inner]", E), { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(1.6)" }, s + 0.05);
        tl.to(gate, { opacity: 0, duration: 0.25 }, GATE_AT + 0.1);
        tl.set(gate, { pointerEvents: "none" }, GATE_AT + 0.15);
        wIn(qa("[data-und] .story-w", E), s + 0.8, 0.18);
        tl.fromTo(q("[data-und-intro]", E), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.3 }, s + 1.4);
        wOut([...qa("[data-und] .story-w", E), q("[data-und-intro]", E)], s + 2.45, 0.06);
        swap("entender", "servicios");
      }

      /* 5 · Services, one at a time: arrive (≈ .35), hold (≈ .4), leave */
      {
        const S = ch.servicios;
        const s = chapterStart("servicios");
        wIn(qa("[data-s-title] .story-w", S), s + 0.25, 0.2);
        wOut(qa("[data-s-title] .story-w", S), s + 1.0);
        const bg = q("[data-s-bg]", S);
        qa("[data-svc]", S).forEach((item, i, all) => {
          const at = s + 1.4 + i * 1.0;
          const icon = q("svg", item);
          const parts = qa(".story-w", item);
          tl.fromTo(icon, { scale: 0, rotation: -40, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.2, ease: "back.out(3)" }, at);
          wIn(parts, at + 0.05, 0.04, 0.22);
          tl.to(bg, { opacity: i % 2 ? 1 : 0, duration: 0.3 }, at);
          if (i < all.length - 1) wOut([icon, ...parts], at + 0.75, 0.02, 0.18);
        });
        swap("servicios", "trabajos");
      }

      /* 6 · Projects fly toward the camera, then "Y la lista sigue." */
      {
        const K = ch.trabajos;
        const s = chapterStart("trabajos");
        wIn(qa("[data-k-title] .story-w", K), s + 0.15, 0.15);
        wOut(qa("[data-k-title] .story-w", K), s + 0.7);
        qa("[data-card]", K).forEach((card, i) => {
          const at = s + 0.75 + i * 0.32;
          const spot = CARD_SPOTS[i % CARD_SPOTS.length];
          tl.fromTo(card, { xPercent: -50, yPercent: -50, z: -2800, rotation: spot.r * 2, opacity: 0 }, { z: 650, rotation: spot.r, duration: 1.4 }, at);
          tl.to(card, { opacity: 1, duration: 0.22 }, at);
          tl.to(card, { opacity: 0, duration: 0.22 }, at + 1.15);
        });
        wIn(qa("[data-k-more] .story-w", K), s + 4.25, 0.15, 0.3);
        swap("trabajos", "marcas");
      }

      /* 7 · Client logos assemble from everywhere */
      {
        const M = ch.marcas;
        const s = chapterStart("marcas");
        const label = q("[data-m-label]", M);
        const logos = qa("[data-logo]", M);
        tl.fromTo(label, { opacity: 0 }, { opacity: 1, duration: 0.2 }, s + 0.2);
        tl.fromTo(
          logos,
          {
            x: () => gsap.utils.random(-0.55, 0.55) * window.innerWidth,
            y: () => gsap.utils.random(-0.55, 0.55) * window.innerHeight,
            rotation: () => gsap.utils.random(-70, 70),
            scale: 0.4,
            opacity: 0,
          },
          { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, duration: 0.7, stagger: 0.04, ease: "power3.out" },
          s + 0.25,
        );
        tl.to([label, ...logos], { opacity: 0, scale: 0.9, filter: "blur(6px)", duration: 0.3, stagger: 0.01 }, s + 2.0);
        swap("marcas", "equipo");
      }

      /* 8 · The team, one quote at a time: arrive (≈ .35), hold (≈ .4), leave */
      {
        const T = ch.equipo;
        const s = chapterStart("equipo");
        wIn(qa("[data-t-title] .story-w", T), s + 0.15, 0.12);
        wOut(qa("[data-t-title] .story-w", T), s + 0.9);
        qa("[data-member]", T).forEach((m, i) => {
          const at = s + 1.3 + i * 0.95;
          const parts = qa(".story-w", m);
          wIn(parts, at, 0.05, 0.25);
          wOut(parts, at + 0.72, 0.02, 0.18);
        });
        wIn(qa("[data-t-end] .story-w", T), s + 6.0, 0.12, 0.3);
      }

      /* ---------- the gate: the scroll stops until the visitor presses and holds ---------- */
      const st = tl.scrollTrigger!;
      const posAt = (time: number) => st.start + (time / STORY_TOTAL) * (st.end - st.start);
      const ring = q<SVGCircleElement>("[data-hold-ring]");
      const holdBtn = q<HTMLButtonElement>("[data-hold]");
      const flash = q("[data-flash]");
      let passed = window.scrollY > posAt(GATE_AT) + 5; // reloaded further down: no gate
      let locked = false;
      let hold: gsap.core.Tween | null = null;

      const complete = contextSafe!(() => {
        if (passed) return;
        passed = true;
        hold?.kill();
        gsap
          .timeline()
          .fromTo(flash, { opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1.6, duration: 0.5, ease: "power2.in" })
          .to(flash, { opacity: 0, duration: 1.1, ease: "power2.out" }, "+=0.15");
        if (locked) {
          locked = false;
          unlockScroll();
        }
        const target = posAt(chapterStart("entender") + 1.3);
        const lenis = getLenis();
        if (lenis) lenis.scrollTo(target, { duration: 1.8 });
        else window.scrollTo({ top: target, behavior: "smooth" });
      });
      const startHold = contextSafe!(() => {
        if (passed) return;
        hold?.kill();
        const left = Number(gsap.getProperty(ring, "strokeDashoffset")) || 1;
        hold = gsap.to(ring, { strokeDashoffset: 0, duration: 1.5 * left, ease: "none", onComplete: complete });
      });
      const endHold = contextSafe!(() => {
        if (passed) return;
        hold?.kill();
        hold = gsap.to(ring, { strokeDashoffset: 1, duration: 0.4, ease: "power2.out" });
      });
      const lockAtGate = contextSafe!(() => {
        const lenis = getLenis();
        // a jump far past the gate (a menu link) is not stopped
        if (passed || (lenis && lenis.targetScroll > posAt(GATE_AT + 1.5))) return;
        if (lenis) lenis.scrollTo(posAt(GATE_AT), { immediate: true, force: true });
        lockScroll();
        locked = true;
        holdBtn.focus({ preventScroll: true });
      });
      ScrollTrigger.create({ start: () => posAt(GATE_AT), end: () => posAt(GATE_AT) + 1, onEnter: lockAtGate });

      const gateEl = q("[data-gate]");
      const onKey = (e: KeyboardEvent) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          if (e.type === "keydown") startHold();
          else endHold();
        }
      };
      gateEl.addEventListener("pointerdown", startHold);
      window.addEventListener("pointerup", endHold);
      window.addEventListener("pointercancel", endHold);
      holdBtn.addEventListener("keydown", onKey);
      holdBtn.addEventListener("keyup", onKey);
      const skip = q("[data-skip]");
      skip.addEventListener("click", complete);

      /* first words come into focus when the loader leaves */
      const off = onLoaderDone(() =>
        gsap.from(q("[data-p-intro]"), { opacity: 0, scale: 1.12, filter: "blur(14px)", duration: 1.4, ease: "power3.out" }),
      );

      return () => {
        off();
        if (locked) unlockScroll();
        gateEl.removeEventListener("pointerdown", startHold);
        window.removeEventListener("pointerup", endHold);
        window.removeEventListener("pointercancel", endHold);
        holdBtn.removeEventListener("keydown", onKey);
        holdBtn.removeEventListener("keyup", onKey);
        skip.removeEventListener("click", complete);
        el.removeAttribute("data-live");
      };
    },
    { scope: root },
  );

  const label = "font-mono text-[11px] font-medium tracking-[0.3em] uppercase";

  return (
    <section ref={root} aria-label={L(story.label)} className="story relative" style={{ "--story-total": STORY_TOTAL } as React.CSSProperties}>
      <div className="story-track relative">
        {chapters
          .filter((c) => c.anchor)
          .map((c) => (
            <span key={c.id} id={c.anchor} data-for={c.id} aria-hidden="true" className="story-marker" style={{ "--at": c.start } as React.CSSProperties} />
          ))}

        <div className="story-stage">
          {/* 1 · Prologue */}
          <Chapter id="prologo" className="grid place-items-center bg-salt text-burgundy-deep">
            <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,var(--ivory),transparent_68%)]" />
            <div
              data-walkers
              aria-hidden="true"
              className="live-only absolute top-[60%] left-1/2 w-[min(500px,76vw)] -translate-x-1/2 -translate-y-1/2 opacity-90 [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: walkersSvg }}
            />
            <div data-p-intro className="story-stack relative z-10 w-full px-[var(--gutter)] text-center">
              <h1 data-p-title className="flex flex-col items-center leading-[0.86]">
                <W className="-translate-x-[14%] font-serif text-[clamp(84px,15vw,240px)] italic">{L(hero.titleLines[0])}</W>
                <W className="my-[0.12em] translate-x-[26%] font-serif text-[clamp(34px,5vw,80px)]">{L(hero.titleLines[1])}</W>
                <W className="translate-x-[6%] font-display text-[clamp(64px,11vw,180px)] text-hot uppercase">{L(hero.titleLines[2])}</W>
              </h1>
              <p data-p-st className="mx-auto flex max-w-3xl flex-col items-center">
                <W className="font-serif text-[clamp(30px,4vw,60px)] leading-none">{L(hero.statement.before).trim()}</W>
                <W className="font-serif text-[clamp(64px,10vw,160px)] leading-[0.95] text-hot italic">{L(hero.statement.strong)}</W>
                <W className="mt-6 max-w-xl rounded-[var(--radius-card)] bg-salt/80 px-4 py-2 text-lg leading-relaxed">{L(hero.statement.after).replace(/^\.\s*/, "")}</W>
              </p>
            </div>
            <div data-hint aria-hidden="true" className={cn("live-only absolute bottom-24 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2", label)}>
              {L(story.scrollHint)}
              <span className="h-10 w-px origin-top animate-pulse bg-burgundy-deep/60" />
            </div>
          </Chapter>

          {/* 2 · The twist */}
          <Chapter id="giro" className="grid place-items-center bg-burgundy-deep text-ivory">
            <div aria-hidden="true" className="story-curtain live-only absolute -inset-[10%]" />
            <div data-flood aria-hidden="true" className="absolute inset-0 bg-hot opacity-0" />
            <div className="story-stack relative z-10 w-full px-[var(--gutter)] text-center">
              <p data-g1 className="flex flex-col items-center">
                <W className="font-serif text-[clamp(32px,4.5vw,68px)]">{L(story.twist.no)}</W>
                <W data-aes className="relative font-serif text-[clamp(84px,16vw,250px)] leading-[0.95] italic [text-shadow:0_0_40px_rgb(253_241_224/0.3)]">
                  {L(story.twist.aesthetics)}
                  <span data-strike aria-hidden="true" className="live-only absolute top-[56%] right-[-3%] left-[-3%] h-[clamp(6px,1vw,15px)] origin-left rounded-full bg-hot" />
                </W>
              </p>
              <p data-g2 className="flex flex-col items-center">
                <W className="font-serif text-[clamp(32px,4.5vw,68px)] italic">{L(story.twist.yes)}</W>
                <W className="font-display text-[clamp(64px,13vw,220px)] leading-[0.9] uppercase">{L(story.twist.growth)}</W>
              </p>
            </div>
          </Chapter>

          {/* 3 · What we believe */}
          <Chapter id="creemos" className="grid place-items-center bg-charcoal text-ivory">
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(ellipse_at_50%_100%,color-mix(in_srgb,var(--hot)_32%,transparent),transparent_70%)]" />
            <div className="relative z-10 mx-auto w-full max-w-[min(1100px,92vw)] text-center">
              <h2 data-c-label className={cn(label, "text-ivory/75")}>
                {L(about.label)}
              </h2>
              <p className="mt-6 font-serif text-[clamp(28px,4.2vw,62px)] leading-[1.15] text-balance">
                {words.map((w, i) => (
                  <span key={i} data-read className={cn("story-w mr-[0.25em]", w.em && "text-hot italic")}>
                    {w.t}
                  </span>
                ))}
              </p>
              <ul className="mt-10 flex flex-wrap justify-center gap-4">
                {about.keywords.map((k, i) => (
                  <li key={k.es} data-kw className="rounded-full bg-ivory px-6 py-3 font-display text-[clamp(22px,2.6vw,36px)] text-burgundy-deep uppercase" style={{ rotate: `${[-6, 4, -3, 7][i % 4]}deg` }}>
                    {L(k)}
                  </li>
                ))}
              </ul>
            </div>
          </Chapter>

          {/* 4 · Gate + understand first */}
          <Chapter id="entender" className="grid place-items-center bg-salt text-burgundy-deep">
            <div data-gate className="live-only absolute inset-0 z-20 grid touch-none place-items-center bg-charcoal text-ivory select-none">
              <div data-gate-inner className="relative grid place-items-center">
                <span aria-hidden="true" className="absolute size-[min(74vw,420px)] animate-[story-orbit_22s_linear_infinite] rounded-full border-2 border-dashed border-hot/60" />
                <span aria-hidden="true" className="absolute size-[min(56vw,300px)] animate-[story-orbit_14s_linear_infinite_reverse] rounded-full border border-dotted border-ivory/40" />
                <button data-hold type="button" aria-label={L(story.holdA11y)} className="relative grid size-28 cursor-pointer place-items-center rounded-full">
                  <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 -rotate-90">
                    <circle cx="50" cy="50" r="46" fill="none" stroke="var(--ivory)" strokeOpacity="0.2" strokeWidth="3" />
                    <circle data-hold-ring cx="50" cy="50" r="46" fill="none" stroke="var(--ivory)" strokeWidth="3" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset="1" />
                  </svg>
                  <span className="size-4 rounded-full bg-ivory shadow-[0_0_28px_6px_rgb(253_241_224/0.55)]" />
                </button>
                <p aria-hidden="true" className={cn(label, "absolute top-[calc(100%+3.5rem)] whitespace-nowrap")}>
                  {L(story.hold)}
                </p>
              </div>
              <button data-skip type="button" className={cn(label, "absolute bottom-28 text-ivory/70 underline underline-offset-4 hover:text-ivory")}>
                {L(story.skip)}
              </button>
            </div>
            <div className="relative z-10 flex flex-col items-center px-[var(--gutter)] text-center">
              <h2 data-und className="flex flex-col items-center">
                <W className="font-serif text-[clamp(64px,11vw,180px)] leading-[0.9] italic">{und1}</W>
                <W className="font-display text-[clamp(48px,8vw,130px)] leading-[0.95] text-hot uppercase">{und2}</W>
              </h2>
              <p data-und-intro className="mt-8 max-w-2xl text-lg leading-relaxed">
                {L(process.intro)}
              </p>
            </div>
          </Chapter>

          {/* 5 · Services */}
          <Chapter id="servicios" className="grid place-items-center bg-salt text-burgundy-deep">
            <div data-s-bg aria-hidden="true" className="absolute inset-0 bg-beige opacity-0" />
            <div className="story-stack relative z-10 w-full px-[var(--gutter)] text-center">
              <h2 data-s-title className="flex flex-col items-center">
                <W className="font-display text-[clamp(56px,10vw,160px)] leading-[0.9] uppercase">{L(services.titleLines[0])}</W>
                <W className="font-serif text-[clamp(32px,5vw,80px)] text-hot italic">{L(services.titleLines[1])}</W>
              </h2>
              {services.items.map((s, i) => (
                <article key={s.after.es} data-svc className="flex flex-col items-center">
                  <W className={cn(label, "mb-5")}>{`${String(i + 1).padStart(2, "0")} / ${String(services.items.length).padStart(2, "0")}`}</W>
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[clamp(52px,6vw,84px)] text-hot" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    {serviceIcons[s.icon]}
                  </svg>
                  {s.before ? <W className="mt-4 font-serif text-[clamp(30px,4vw,60px)] leading-none italic">{L(s.before)}</W> : null}
                  <h3>
                    <W className="font-display text-[clamp(52px,9vw,150px)] leading-[0.92] uppercase">{L(s.after)}</W>
                  </h3>
                  <W className="mt-5 max-w-md text-lg leading-relaxed">{L(s.desc)}</W>
                </article>
              ))}
            </div>
          </Chapter>

          {/* 6 · Projects */}
          <Chapter id="trabajos" className="grid place-items-center bg-burgundy-deep text-ivory">
            <div className="story-stack relative z-10 w-full px-[var(--gutter)] text-center">
              <h2 data-k-title className="flex flex-col items-center">
                <W className={cn(label, "mb-4 text-ivory/75")}>{L(works.label)}</W>
                <W className="font-serif text-[clamp(64px,11vw,180px)] leading-[0.9] italic">{L(works.title)}</W>
              </h2>
              <div data-k-more className="flex flex-col items-center gap-8">
                <W className="font-serif text-[clamp(44px,7vw,110px)] leading-none italic">{L(works.more)}</W>
                <W>
                  <Link href={workHref} className="inline-block rounded-full bg-ivory px-8 py-4 font-label text-lg font-bold text-burgundy-deep transition-colors hover:bg-hot hover:text-ivory">
                    {L(works.moreCta)}
                  </Link>
                </W>
              </div>
            </div>
            <div className="story-cards z-20">
              {works.items.map((w, i) => {
                const img = workImages[w.slug]?.[0];
                const spot = CARD_SPOTS[i % CARD_SPOTS.length];
                return (
                  <Link
                    key={w.slug}
                    data-card
                    href={{ pathname: "/proyectos/[slug]", params: { slug: w.slug } }}
                    className="story-card group block w-[min(400px,62vw)] text-left"
                    style={{ "--cx": spot.cx, "--cy": spot.cy } as React.CSSProperties}
                  >
                    <span className="block overflow-hidden rounded-[18px] bg-beige shadow-[0_30px_60px_-25px_rgb(0_0_0/0.6)]">
                      {img ? <Image src={img.src} alt={L(w.imageAlt)} width={img.width} height={img.height} sizes="400px" className="aspect-[4/3] w-full object-cover" /> : <span className="block aspect-[4/3]" />}
                    </span>
                    <span className="mt-3 block font-display text-[clamp(22px,2.4vw,34px)] leading-none uppercase">{w.client}</span>
                    <span className="mt-1 block font-mono text-[11px] tracking-[0.2em] text-ivory/75 uppercase">{L(w.category)}</span>
                  </Link>
                );
              })}
            </div>
          </Chapter>

          {/* 7 · Client logos */}
          <Chapter id="marcas" className="grid place-items-center bg-salt text-burgundy-deep">
            <div className="relative z-10 flex flex-col items-center px-[var(--gutter)]">
              <h2 data-m-label className={label}>
                {L(clientsLabel)}
              </h2>
              <ul className="mt-12 flex max-w-5xl flex-wrap items-center justify-center gap-x-12 gap-y-9">
                {clientRows.flat().map((c) => (
                  <li key={c.name} data-logo className="flex items-center">
                    {c.logo ? (
                      <Image src={c.logo.src} alt={c.name} width={c.logo.width} height={c.logo.height} sizes="200px" style={{ height: Math.round(c.logo.h * 0.85) }} className="w-auto" />
                    ) : (
                      <span className="font-display text-3xl uppercase">{c.name}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </Chapter>

          {/* 8 · Team */}
          <Chapter id="equipo" className="grid place-items-center bg-charcoal text-ivory">
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1/2 bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_srgb,var(--burgundy-deep)_70%,transparent),transparent_70%)]" />
            <div className="story-stack relative z-10 w-full px-[var(--gutter)] text-center">
              <div data-t-title className="flex flex-col items-center">
                <W className={cn(label, "mb-4 text-ivory/75")}>{L(team.label)}</W>
                <h2>
                  <W className="font-display text-[clamp(56px,10vw,160px)] leading-[0.9] uppercase">{L(team.title)}</W>
                </h2>
                <W className="mt-6 max-w-xl text-lg">{L(team.intro)}</W>
              </div>
              {team.members.map((m) => (
                <figure key={m.name} data-member className="flex flex-col items-center">
                  <blockquote>
                    <W className="max-w-[20ch] font-serif text-[clamp(32px,4.8vw,76px)] leading-[1.08] italic">“{L(m.quote)}”</W>
                  </blockquote>
                  <figcaption className="mt-8 flex flex-col items-center">
                    <W className="font-display text-[clamp(28px,3vw,46px)] text-hot uppercase">{m.name}</W>
                    <W className={cn(label, "mt-2 text-ivory/75")}>{L(m.role)}</W>
                  </figcaption>
                </figure>
              ))}
              <div data-t-end className="flex flex-col items-center gap-8">
                <W className="max-w-[24ch] font-serif text-[clamp(30px,4vw,60px)] leading-[1.1] italic">{L(team.closing)}</W>
                <W>
                  <a href={wa(L(team.ctaMessage))} target="_blank" rel="noopener noreferrer" className="inline-block rounded-full bg-hot px-8 py-4 font-label text-lg font-bold text-ivory transition-colors hover:bg-ivory hover:text-burgundy-deep">
                    {L(team.cta)}
                  </a>
                </W>
              </div>
            </div>
          </Chapter>

          <div data-flash aria-hidden="true" className="live-only pointer-events-none absolute inset-0 z-40 bg-[radial-gradient(circle,var(--ivory)_0%,var(--ivory)_45%,transparent_72%)] opacity-0" />
          <div aria-hidden="true" className="story-grain live-only" />
        </div>
      </div>

      {/* HUD */}
      <div data-hud-top aria-hidden="true" className="live-only invisible fixed inset-x-0 top-4 z-40 flex justify-center opacity-0">
        <div className={cn(label, "flex items-center gap-3 rounded-full bg-charcoal px-4 py-2 text-[10px] text-ivory")}>
          <span data-hud-count>01 / 08</span>
          <span className="relative h-px w-16 bg-ivory/30 md:w-28">
            <span data-hud-bar className="absolute inset-0 origin-left scale-x-0 bg-ivory" />
          </span>
          <span data-hud-label />
        </div>
      </div>
      <div data-hud-bottom className="live-only invisible fixed inset-x-0 bottom-5 z-40 flex justify-center opacity-0 [padding-bottom:env(safe-area-inset-bottom)]">
        <div className="flex items-center gap-1.5 rounded-full bg-ivory p-1.5 shadow-[0_14px_34px_-14px_var(--burgundy-deep)]">
          <span className="grid size-11 place-items-center rounded-full bg-burgundy-deep text-ivory">
            <DhLogo mode="static" className="size-7" />
          </span>
          <TalkButton label={t("cta")} />
        </div>
      </div>
    </section>
  );
}
