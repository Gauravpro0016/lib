"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, Box } from "lucide-react";
import { DEEP_WORK_PILLARS, HIGHLIGHTS, LIBRARY_ZONES } from "@/data/library";
import { LibraryIcon } from "@/components/LibraryIcon";
import { HeroSanctuaryCanvas } from "@/components/three/HeroSanctuaryCanvas";
import { CursorMode, InteractiveCursor } from "@/components/InteractiveCursor";

gsap.registerPlugin(ScrollTrigger);

export default function HomePage() {
  const pageRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);
  const [cursorMode, setCursorMode] = useState<CursorMode>("default");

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

  // Hero ambient cursor spotlight
  useEffect(() => {
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (!finePointer || reduced || !spotlightRef.current) return;

    const spot = spotlightRef.current;
    const xTo = gsap.quickTo(spot, "x", { duration: 0.45, ease: "power3.out" });
    const yTo = gsap.quickTo(spot, "y", { duration: 0.45, ease: "power3.out" });

    const onMove = (e: MouseEvent) => {
      xTo(e.clientX);
      yTo(e.clientY);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  const handleMagneticMove = (e: React.MouseEvent<HTMLElement>) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 10;
    gsap.to(el, { x: dx, y: dy, duration: 0.25, ease: "power2.out" });
  };

  const handleMagneticLeave = (e: React.MouseEvent<HTMLElement>) => {
    gsap.to(e.currentTarget, {
      x: 0,
      y: 0,
      duration: 0.35,
      ease: "elastic.out(1, 0.5)",
    });
    setCursorMode("default");
  };

  const handleCardMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rotY = (px - 0.5) * 7;
    const rotX = -(py - 0.5) * 7;
    gsap.to(el, {
      rotateX: rotX,
      rotateY: rotY,
      transformPerspective: 900,
      duration: 0.3,
      ease: "power2.out",
    });
  };

  const handleCardLeave = (e: React.MouseEvent<HTMLElement>) => {
    gsap.to(e.currentTarget, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.4,
      ease: "power3.out",
    });
    setCursorMode("default");
  };

  return (
    <div ref={pageRef} className="relative w-full">
      <InteractiveCursor mode={cursorMode} />

      {/* Subtle Ambient Warm Paper & Emerald Cursor Spotlight */}
      <div
        ref={spotlightRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 -z-10 hidden h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-75 blur-[90px] md:block"
        style={{
          background:
            "radial-gradient(circle, rgba(14,122,81,0.11) 0%, rgba(255,253,247,0.65) 48%, rgba(246,241,231,0) 75%)",
        }}
      />

      <main className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-10">
        {/* Hero Section */}
        <section className="relative grid grid-cols-1 items-center gap-10 border-b border-[#e5dec8] py-12 md:py-16 lg:grid-cols-12 lg:gap-10 lg:py-20">
          <div className="relative z-10 lg:col-span-7">
            <div
              data-hero-item
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#d9d4c8] bg-[#e9f0e6] px-3.5 py-1.5"
            >
              <span className="h-2 w-2 rounded-full bg-[#0e7a51]" />
              <span className="font-mono-code text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0e7a51]">
                Silent Study Sanctuary • Open Daily
              </span>
            </div>

            <h1
              data-hero-item
              className="font-display text-4xl font-bold leading-[1.06] tracking-[-0.03em] text-[#15130e] sm:text-5xl lg:text-[58px]"
            >
              Your Space. Your Focus. Your Future.
            </h1>

            <p
              data-hero-item
              className="mt-5 max-w-2xl text-base leading-relaxed text-[#6d6554] sm:text-lg"
            >
              A peaceful, distraction-free self-study environment designed to
              help you focus and achieve more.
            </p>

            <div
              data-hero-item
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              <Link
                href="/features"
                onMouseEnter={() => setCursorMode("cta")}
                onMouseMove={handleMagneticMove}
                onMouseLeave={handleMagneticLeave}
                className="btn-neon-horizon font-display inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold"
              >
                <span>Explore Features</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <Link
                href="/overview"
                onMouseEnter={() => setCursorMode("cta")}
                onMouseMove={handleMagneticMove}
                onMouseLeave={handleMagneticLeave}
                className="btn-glass-solarium font-display inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold"
              >
                <Box className="h-4 w-4 text-[#0e7a51]" aria-hidden="true" />
                <span>3D Overview</span>
              </Link>

              <Link
                href="/seats"
                onMouseEnter={() => setCursorMode("cta")}
                onMouseMove={handleMagneticMove}
                onMouseLeave={handleMagneticLeave}
                className="font-display rounded-full border border-[#d9d4c8] bg-[#fffdf7] px-6 py-3.5 text-sm font-semibold text-[#15130e] transition-colors hover:border-[#15130e]"
              >
                Check & Book Seats
              </Link>
            </div>
          </div>

          {/* 3D Sanctuary Showcase Stage */}
          <div
            data-hero-canvas
            onMouseEnter={() => setCursorMode("stage3d")}
            onMouseLeave={() => setCursorMode("default")}
            className="stage-dark relative h-[320px] w-full overflow-hidden rounded-[20px] sm:h-[380px] lg:col-span-5 lg:h-[440px]"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between border-b border-[#2c2921] bg-[#15130e]/90 px-4 py-3 backdrop-blur-md">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex gap-1.5">
                  <i className="h-2 w-2 rounded-full bg-[#2c2921]" />
                  <i className="h-2 w-2 rounded-full bg-[#2c2921]" />
                  <i className="h-2 w-2 rounded-full bg-[#2c2921]" />
                </span>
                <span className="font-mono-code text-[11px] text-[#9a9283]">
                  vidya-sanctuary.3d
                </span>
              </div>
              <span className="font-mono-code text-[11px] font-medium text-[#8fd3b0]">
                ● interactive
              </span>
            </div>

            <HeroSanctuaryCanvas />

            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-center justify-between border-t border-[#2c2921] bg-[#15130e]/90 px-4 py-3 backdrop-blur-md">
              <span className="font-mono-code text-[11px] text-[#9a9283]">
                Move cursor to orbit • Click to pulse
              </span>
              <Link
                href="/overview"
                onMouseEnter={() => setCursorMode("cta")}
                onMouseLeave={() => setCursorMode("stage3d")}
                className="font-mono-code pointer-events-auto text-[11px] font-medium text-[#8fd3b0] hover:underline"
              >
                Enter Full 3D →
              </Link>
            </div>
          </div>
        </section>

        {/* Key Highlights Strip */}
        <section
          data-highlights-strip
          className="border-b border-[#e5dec8] py-8"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.id}
                data-highlight-item
                onMouseEnter={() => setCursorMode("card")}
                onMouseMove={handleCardMove}
                onMouseLeave={handleCardLeave}
                style={{
                  backgroundImage:
                    "radial-gradient(240px circle at var(--mx, 50%) var(--my, 50%), rgba(14, 122, 81, 0.08), transparent 70%)",
                }}
                className="glass-pod flex items-center gap-3.5 rounded-[14px] px-4 py-4 will-change-transform"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e5dec8] bg-[#f6f1e7] text-[#0e7a51]">
                  <LibraryIcon name={item.icon} className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-display text-sm font-semibold text-[#15130e]">
                    {item.label}
                  </div>
                  <div className="text-xs text-[#6d6554]">{item.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* About Section: Built for Deep Work */}
        <section id="about" className="py-16 md:py-20">
          <div className="mb-10 max-w-2xl">
            <p className="font-mono-code mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#0e7a51]">
              Focus Architecture
            </p>
            <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#15130e] sm:text-3xl md:text-4xl">
              Built for Deep Work
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6d6554] sm:text-base">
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
                onMouseEnter={() => setCursorMode("card")}
                onMouseMove={handleCardMove}
                onMouseLeave={handleCardLeave}
                style={{
                  backgroundImage:
                    "radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgba(14, 122, 81, 0.09), transparent 72%)",
                }}
                className="glass-pod group relative flex flex-col rounded-[20px] p-6 will-change-transform"
              >
                <div className="mb-5 flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#e5dec8] bg-[#f6f1e7] text-[#15130e] transition-colors group-hover:border-[#0e7a51]/40 group-hover:text-[#0e7a51]">
                    <LibraryIcon name={pillar.icon} className="h-5 w-5" />
                  </div>
                  <span className="font-mono-code rounded-full border border-[#e5dec8] bg-[#eae5dd] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#6d6554]">
                    {pillar.badge}
                  </span>
                </div>

                <h3 className="font-display mb-2 text-lg font-semibold text-[#15130e]">
                  {pillar.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#6d6554]">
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
            onMouseEnter={() => setCursorMode("card")}
            onMouseMove={(e) => {
              const el = e.currentTarget;
              const rect = el.getBoundingClientRect();
              const px = ((e.clientX - rect.left) / rect.width) * 100;
              const py = ((e.clientY - rect.top) / rect.height) * 100;
              el.style.setProperty("--mx", `${px.toFixed(1)}%`);
              el.style.setProperty("--my", `${py.toFixed(1)}%`);
            }}
            onMouseLeave={() => setCursorMode("default")}
            style={{
              backgroundImage:
                "radial-gradient(520px circle at var(--mx, 50%) var(--my, 50%), rgba(14, 122, 81, 0.07), transparent 70%)",
            }}
            className="glass-pod relative overflow-hidden rounded-[24px] p-6 sm:p-8 lg:p-10"
          >
            <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#0e7a51]/25 bg-[#e9f0e6] px-3 py-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0e7a51]" />
                  <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0e7a51]">
                    Interactive Floor Explorer
                  </span>
                </div>
                <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#15130e] sm:text-3xl">
                  Inspect Every Study Zone in 3D
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#6d6554] sm:text-base">
                  Orbit our interactive 3D architectural model to preview the
                  billing counter, right-side rows (Seats 1–34), left-side wall
                  seating (Seats 35–45), and end bathroom before you visit.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {LIBRARY_ZONES.filter((z) => z.id !== "overview").map(
                    (zone) => (
                      <Link
                        key={zone.id}
                        href={`/overview?zone=${zone.id}`}
                        onMouseEnter={() => setCursorMode("cta")}
                        onMouseLeave={() => setCursorMode("card")}
                        className="font-mono-code rounded-full border border-[#d9d4c8] bg-[#f6f1e7] px-3.5 py-1.5 text-[11px] font-medium text-[#15130e] transition-colors hover:border-[#15130e] hover:bg-[#15130e] hover:text-[#f6f1e7]"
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
                  onMouseEnter={() => setCursorMode("cta")}
                  onMouseMove={handleMagneticMove}
                  onMouseLeave={handleMagneticLeave}
                  className="btn-neon-horizon font-display inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold"
                >
                  <Box className="h-4 w-4" aria-hidden="true" />
                  <span>Launch 3D Overview</span>
                </Link>
                <Link
                  href="/seats"
                  onMouseEnter={() => setCursorMode("cta")}
                  onMouseMove={handleMagneticMove}
                  onMouseLeave={handleMagneticLeave}
                  className="btn-glass-solarium font-display inline-flex items-center justify-center px-6 py-3.5 text-sm font-semibold"
                >
                  Book & Check Seats
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
