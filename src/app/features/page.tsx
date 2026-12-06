"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { Box, ArrowRight } from "lucide-react";
import { FeatureItem, LIBRARY_FEATURES } from "@/data/library";
import { LibraryIcon } from "@/components/LibraryIcon";
import { useJoinModal } from "@/components/JoinContext";

type FilterCategory = "All" | FeatureItem["category"];

const CATEGORIES: FilterCategory[] = [
  "All",
  "Workspace",
  "Environment",
  "Infrastructure",
];

export default function FeaturesPage() {
  const [category, setCategory] = useState<FilterCategory>("All");
  const containerRef = useRef<HTMLDivElement>(null);
  const { openJoinModal } = useJoinModal();

  const filteredFeatures =
    category === "All"
      ? LIBRARY_FEATURES
      : LIBRARY_FEATURES.filter((f) => f.category === category);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        "[data-feature-card]",
        { y: 20, opacity: 0, scale: 0.98 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.45,
          stagger: 0.06,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, [category]);

  return (
    <main
      ref={containerRef}
      className="mx-auto w-full max-w-[1280px] px-4 py-10 sm:px-6 md:py-14 lg:px-10"
    >
      {/* Page Header */}
      <section className="mb-8 flex flex-col justify-between gap-6 md:mb-12 md:flex-row md:items-end">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black px-3 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-200">
              Amenities & Infrastructure
            </span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl md:text-[44px]">
            Library Features
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-neutral-300 sm:text-base">
            Everything you need for focused, comfortable self-study.
          </p>
        </div>

        {/* Category Filter Chips */}
        <div
          role="tablist"
          aria-label="Filter library features"
          className="flex flex-wrap gap-2"
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setCategory(cat)}
                className={`font-display cursor-pointer rounded-xl px-3.5 py-2 text-xs font-medium uppercase tracking-[0.08em] transition-all duration-150 ${
                  active
                    ? "border border-white bg-white text-black"
                    : "border border-white/20 bg-black text-neutral-400 hover:border-white/50 hover:text-white"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* 8 Feature Cards Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {filteredFeatures.map((feature) => (
          <article
            key={feature.id}
            data-feature-card
            className="glass-pod group flex flex-col justify-between gap-5 rounded-2xl p-6 transition-all duration-200"
          >
            <div>
              <div className="mb-5 flex items-center justify-between gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-black text-neutral-200 transition-colors group-hover:border-white/50 group-hover:text-white">
                  <LibraryIcon name={feature.icon} className="h-5 w-5" />
                </div>
                <span className="font-display rounded-full border border-white/20 bg-black px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-200">
                  {feature.metric}
                </span>
              </div>

              <h2 className="font-display mb-1.5 text-lg font-semibold text-white">
                {feature.title}
              </h2>
              <p className="text-sm leading-relaxed text-neutral-300">
                {feature.description}
              </p>
            </div>

            <div className="border-t border-white/10 pt-3">
              <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                {feature.category}
              </span>
            </div>
          </article>
        ))}
      </section>

      {/* Bottom Action Banner */}
      <section className="mt-12">
        <div className="glass-recessed flex flex-col items-start justify-between gap-6 rounded-2xl p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
              Want to see how every amenity fits together?
            </h2>
            <p className="mt-1 text-sm text-neutral-400">
              Explore the spatial arrangement in our interactive 3D Overview or
              reserve your seat directly.
            </p>
          </div>
          <div className="flex w-full flex-wrap gap-3 sm:w-auto">
            <Link
              href="/overview"
              className="btn-glass-solarium font-display inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold uppercase tracking-[0.08em] sm:flex-initial"
            >
              <Box className="h-4 w-4 text-white" aria-hidden="true" />
              <span>3D Overview</span>
            </Link>
            <button
              type="button"
              onClick={() => openJoinModal()}
              className="btn-neon-horizon font-display inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold uppercase tracking-[0.08em] sm:flex-initial"
            >
              <span>Join Now</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
