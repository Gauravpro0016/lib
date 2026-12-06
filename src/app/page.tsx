"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, Box, Sparkles } from "lucide-react";
import { DEEP_WORK_PILLARS, HIGHLIGHTS, LIBRARY_ZONES } from "@/data/library";
import { LibraryIcon } from "@/components/LibraryIcon";
import { useJoinModal } from "@/components/JoinContext";
import { HeroSanctuaryCanvas } from "@/components/three/HeroSanctuaryCanvas";

gsap.registerPlugin(ScrollTrigger);

export default function HomePage() {
  const pageRef = useRef<HTMLDivElement>(null);
  const { openJoinModal } = useJoinModal();

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.from("[data-hero-item]", {
        y: 26,
        opacity: 0,
        duration: 0.75,
        stagger: 0.1,
        ease: "power3.out",
      });

      gsap.from("[data-hero-canvas]", {
        scale: 0.94,
        opacity: 0,
        duration: 1.0,
        delay: 0.15,
        ease: "power3.out",
      });

      gsap.from("[data-highlight-item]", {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.1,
        ease: "power2.out",
        scrollTrigger: {
          trigger: "[data-highlights-strip]",
          start: "top 88%",
          once: true,
        },
      });

      gsap.from("[data-pillar-card]", {
        y: 28,
        opacity: 0,
        duration: 0.65,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-pillars-grid]",
          start: "top 85%",
          once: true,
        },
      });

      gsap.from("[data-overview-teaser]", {
        y: 28,
        opacity: 0,
        duration: 0.7,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "[data-overview-teaser]",
          start: "top 86%",
          once: true,
        },
      });
    }, pageRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={pageRef} className="w-full">
      <main className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-10">
        {/* Hero Section */}
        <section className="relative grid grid-cols-1 items-center gap-10 border-b border-white/15 py-12 md:py-16 lg:grid-cols-12 lg:gap-8 lg:py-20">
          <div className="relative z-10 lg:col-span-7">
            <div
              data-hero-item
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-neutral-950/90 px-3.5 py-1.5 backdrop-blur-md"
            >
              <span className="h-2 w-2 rounded-full bg-white" />
              <span className="font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-200">
                Silent Study Sanctuary • Open Daily
              </span>
            </div>

            <h1
              data-hero-item
              className="font-display text-4xl font-bold leading-[1.1] tracking-[-0.03em] text-white sm:text-5xl lg:text-[56px]"
            >
              Your Space. Your Focus. Your Future.
            </h1>

            <p
              data-hero-item
              className="mt-5 max-w-2xl text-base leading-relaxed text-neutral-300 sm:text-lg"
            >
              A peaceful, distraction-free self-study environment designed to
              help you focus and achieve more.
            </p>

            <div
              data-hero-item
              className="mt-8 flex flex-wrap items-center gap-3.5"
            >
              <Link
                href="/features"
                className="btn-neon-horizon font-display inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold uppercase tracking-[0.08em] sm:text-sm"
              >
                <span>Explore Features</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <Link
                href="/overview"
                className="btn-glass-solarium font-display inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold uppercase tracking-[0.08em] sm:text-sm"
              >
                <Box className="h-4 w-4 text-white" aria-hidden="true" />
                <span>3D Overview</span>
              </Link>

              <button
                type="button"
                onClick={() => openJoinModal()}
                className="font-display cursor-pointer rounded-xl border border-white/25 bg-black px-5 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-neutral-300 transition-colors hover:border-white hover:text-white sm:text-sm"
              >
                Join Now
              </button>
            </div>
          </div>

          {/* 3D Sanctuary Hero Viewport */}
          <div
            data-hero-canvas
            className="glass-pod relative h-[320px] w-full overflow-hidden rounded-2xl sm:h-[380px] lg:col-span-5 lg:h-[440px]"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between border-b border-white/15 bg-black/70 px-4 py-2.5 backdrop-blur-md">
              <div className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-200">
                  3D Knowledge Core
                </span>
              </div>
              <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
                Interactive WebGL
              </span>
            </div>

            <HeroSanctuaryCanvas />

            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-center justify-between border-t border-white/15 bg-black/75 px-4 py-2.5 backdrop-blur-md">
              <span className="text-xs text-neutral-400">
                Move cursor to orbit sanctuary
              </span>
              <Link
                href="/overview"
                className="font-display pointer-events-auto text-[11px] font-semibold uppercase tracking-[0.1em] text-white hover:underline"
              >
                Enter Full 3D →
              </Link>
            </div>
          </div>
        </section>

        {/* Key Highlights Strip */}
        <section
          data-highlights-strip
          className="border-b border-white/15 py-8"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.id}
                data-highlight-item
                className="glass-recessed flex items-center gap-3.5 rounded-xl px-4 py-3.5"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-black text-white">
                  <LibraryIcon name={item.icon} className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-display text-sm font-semibold text-white">
                    {item.label}
                  </div>
                  <div className="text-xs text-neutral-400">{item.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* About Section: Built for Deep Work */}
        <section id="about" className="py-16 md:py-20">
          <div className="mb-10 max-w-2xl">
            <p className="font-display mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-400">
              Focus Architecture
            </p>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl md:text-4xl">
              Built for Deep Work
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-300 sm:text-base">
              Vidya Library provides a calm, structured self-study environment
              where researchers, students, and lifelong learners can work
              without interruption.
            </p>
          </div>

          <div
            data-pillars-grid
            className="grid grid-cols-1 gap-5 md:grid-cols-3"
          >
            {DEEP_WORK_PILLARS.map((pillar) => (
              <article
                key={pillar.id}
                data-pillar-card
                className="glass-pod group relative flex flex-col rounded-2xl p-6 transition-all duration-200"
              >
                <div className="mb-5 flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-black text-neutral-200 transition-colors group-hover:border-white/50 group-hover:text-white">
                    <LibraryIcon name={pillar.icon} className="h-5 w-5" />
                  </div>
                  <span className="font-display rounded-full border border-white/15 bg-black px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-300">
                    {pillar.badge}
                  </span>
                </div>

                <h3 className="font-display mb-2 text-lg font-semibold text-white">
                  {pillar.title}
                </h3>
                <p className="text-sm leading-relaxed text-neutral-300">
                  {pillar.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Interactive 3D Overview Teaser */}
        <section className="pb-20">
          <div
            data-overview-teaser
            className="glass-pod relative overflow-hidden rounded-2xl p-6 sm:p-8 lg:p-10"
          >
            <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black px-3 py-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
                    Interactive Floor Explorer
                  </span>
                </div>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  Inspect Every Study Zone in 3D
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-neutral-300 sm:text-base">
                  Orbit our interactive 3D architectural model to preview the
                  Silent Study Hall, individual desk workstations, fiber power
                  grid, and climate-controlled reading bays before you visit.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {LIBRARY_ZONES.filter((z) => z.id !== "overview").map(
                    (zone) => (
                      <Link
                        key={zone.id}
                        href={`/overview?zone=${zone.id}`}
                        className="font-display rounded-lg border border-white/20 bg-black px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-neutral-200 transition-colors hover:border-white hover:bg-white hover:text-black"
                      >
                        {zone.shortLabel}
                      </Link>
                    )
                  )}
                </div>
              </div>

              <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col">
                <Link
                  href="/overview"
                  className="btn-neon-horizon font-display inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.1em]"
                >
                  <Box className="h-4 w-4" aria-hidden="true" />
                  <span>Launch 3D Overview</span>
                </Link>
                <button
                  type="button"
                  onClick={() => openJoinModal()}
                  className="btn-glass-solarium font-display cursor-pointer rounded-xl px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.1em]"
                >
                  Book a Study Pass
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
