"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import gsap from "gsap";
import {
  Grid3X3,
  Moon,
  Orbit,
  RotateCcw,
  Sun,
  ArrowRight,
  MousePointerClick,
} from "lucide-react";
import { LIBRARY_ZONES, LibraryZone } from "@/data/library";
import { LibraryOverview3D } from "@/components/three/LibraryOverview3D";
import { useJoinModal } from "@/components/JoinContext";

function OverviewContent({
  initialZoneId,
}: {
  initialZoneId: LibraryZone["id"];
}) {
  const [activeZoneId, setActiveZoneId] =
    useState<LibraryZone["id"]>(initialZoneId);
  const [autoOrbit, setAutoOrbit] = useState(initialZoneId === "overview");
  const [nightFocus, setNightFocus] = useState(false);
  const [showGrid, setShowGrid] = useState(true);

  const inspectorRef = useRef<HTMLDivElement>(null);
  const { openJoinModal } = useJoinModal();

  const activeZone =
    LIBRARY_ZONES.find((z) => z.id === activeZoneId) ?? LIBRARY_ZONES[0];

  // GSAP transition for inspector card when switching zones
  useEffect(() => {
    if (!inspectorRef.current) return;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        "[data-inspector-animate]",
        { y: 12, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.35,
          stagger: 0.05,
          ease: "power2.out",
        }
      );
    }, inspectorRef);

    return () => ctx.revert();
  }, [activeZoneId]);

  const handleSelectZone = (zoneId: LibraryZone["id"]) => {
    setActiveZoneId(zoneId);
    if (zoneId !== "overview") {
      setAutoOrbit(false);
    }
  };

  const handleReset = () => {
    setActiveZoneId("overview");
    setAutoOrbit(true);
  };

  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12 lg:px-10">
      {/* Header & Controls */}
      <section className="mb-6 flex flex-col justify-between gap-5 lg:mb-8 lg:flex-row lg:items-end">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black px-3 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
              Interactive 3D Sanctuary
            </span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            3D Library Overview
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-300 sm:text-base">
            Orbit, zoom, and inspect every zone of Vidya Library in real-time 3D.
          </p>
        </div>

        {/* Scene Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoOrbit((v) => !v)}
            aria-pressed={autoOrbit}
            className={`font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] transition-all ${
              autoOrbit
                ? "border-white bg-white text-black"
                : "border-white/25 bg-black text-neutral-400 hover:border-white/50 hover:text-white"
            }`}
          >
            <Orbit className="h-3.5 w-3.5" />
            <span>Auto Orbit</span>
          </button>

          <button
            type="button"
            onClick={() => setNightFocus((v) => !v)}
            aria-pressed={nightFocus}
            className={`font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] transition-all ${
              nightFocus
                ? "border-white bg-white text-black"
                : "border-white/25 bg-black text-neutral-400 hover:border-white/50 hover:text-white"
            }`}
          >
            {nightFocus ? (
              <Moon className="h-3.5 w-3.5" />
            ) : (
              <Sun className="h-3.5 w-3.5" />
            )}
            <span>{nightFocus ? "Night Focus" : "Ambient Glow"}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            aria-pressed={showGrid}
            className={`font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] transition-all ${
              showGrid
                ? "border-white bg-white text-black"
                : "border-white/25 bg-black text-neutral-400 hover:border-white/50 hover:text-white"
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            <span>Floor Grid</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/25 bg-black px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-200 transition-colors hover:border-white hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </section>

      {/* Main 3D Viewport + Inspector */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 3D Canvas Container */}
        <div className="glass-pod relative flex h-[390px] flex-col overflow-hidden rounded-2xl sm:h-[470px] lg:col-span-8 lg:h-[560px]">
          <div className="pointer-events-none absolute left-4 right-4 top-4 z-10 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/80 px-3 py-1.5 backdrop-blur-md">
              <MousePointerClick className="h-3.5 w-3.5 text-white" />
              <span className="text-[11px] text-neutral-200">
                Drag to orbit • Scroll/pinch to zoom • Click glowing 3D beacons
              </span>
            </div>
          </div>

          <div className="relative flex-1 bg-black">
            <LibraryOverview3D
              activeZone={activeZone}
              onSelectZone={handleSelectZone}
              autoOrbit={autoOrbit}
              nightFocus={nightFocus}
              showGrid={showGrid}
            />
          </div>

          {/* Zone Selector Pills Dock */}
          <div className="z-10 flex items-center gap-2 overflow-x-auto border-t border-white/15 bg-black/90 px-3 py-3 backdrop-blur-md sm:px-4">
            {LIBRARY_ZONES.map((zone) => {
              const active = zone.id === activeZone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => handleSelectZone(zone.id)}
                  className={`font-display shrink-0 cursor-pointer rounded-xl px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] transition-all ${
                    active
                      ? "bg-white text-black"
                      : "border border-white/20 bg-neutral-950 text-neutral-400 hover:border-white/50 hover:text-white"
                  }`}
                >
                  {zone.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Zone Inspector Panel */}
        <aside
          ref={inspectorRef}
          className="glass-pod flex flex-col justify-between rounded-2xl p-6 lg:col-span-4"
        >
          <div>
            <div
              data-inspector-animate
              className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/30 bg-black px-3 py-1 text-white"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em]">
                {activeZone.badge}
              </span>
            </div>

            <h2
              data-inspector-animate
              className="font-display text-2xl font-semibold tracking-tight text-white"
            >
              {activeZone.title}
            </h2>

            <p
              data-inspector-animate
              className="mt-3 text-sm leading-relaxed text-neutral-300"
            >
              {activeZone.description}
            </p>

            {/* Architectural Specs Grid */}
            <div
              data-inspector-animate
              className="mt-6 grid grid-cols-2 gap-3"
            >
              {activeZone.specs.map((spec) => (
                <div
                  key={spec.label}
                  className="rounded-xl border border-white/15 bg-black p-3.5"
                >
                  <div className="font-display text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-400">
                    {spec.label}
                  </div>
                  <div className="font-display mt-1 text-sm font-semibold text-white">
                    {spec.value}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-white/15 pt-5">
            <button
              type="button"
              onClick={() => openJoinModal()}
              className="btn-neon-horizon font-display inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold uppercase tracking-[0.1em]"
            >
              <span>Reserve a Desk Here</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <Link
              href="/features"
              className="btn-glass-solarium font-display inline-flex w-full items-center justify-center rounded-xl px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.1em]"
            >
              View All 8 Amenities
            </Link>
          </div>
        </aside>
      </section>

      {/* Quick Zone Directory */}
      <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {LIBRARY_ZONES.filter((z) => z.id !== "overview").map((zone) => {
          const selected = zone.id === activeZone.id;
          return (
            <button
              key={zone.id}
              type="button"
              onClick={() => handleSelectZone(zone.id)}
              className={`cursor-pointer rounded-2xl border p-5 text-left transition-all duration-150 ${
                selected
                  ? "border-white bg-white text-black"
                  : "border-white/20 bg-neutral-950 text-white hover:border-white/45"
              }`}
            >
              <span
                className={`font-display inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${
                  selected
                    ? "border-black/30 bg-black text-white"
                    : "border-white/25 bg-black text-neutral-200"
                }`}
              >
                {zone.shortLabel}
              </span>
              <h3 className="font-display mt-3 text-base font-semibold">
                {zone.title}
              </h3>
              <p
                className={`mt-1 line-clamp-2 text-xs leading-relaxed ${
                  selected ? "text-neutral-700" : "text-neutral-400"
                }`}
              >
                {zone.description}
              </p>
            </button>
          );
        })}
      </section>
    </main>
  );
}

function OverviewWithParams() {
  const searchParams = useSearchParams();
  const paramZone = searchParams.get("zone") as LibraryZone["id"] | null;
  const initialZoneId =
    LIBRARY_ZONES.find((z) => z.id === paramZone)?.id ?? "overview";

  return <OverviewContent key={initialZoneId} initialZoneId={initialZoneId} />;
}

export default function OverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-[60vh] w-full max-w-[1280px] items-center justify-center px-4">
          <div className="glass-pod rounded-2xl px-6 py-4 text-sm text-white">
            Loading 3D Sanctuary Overview…
          </div>
        </div>
      }
    >
      <OverviewWithParams />
    </Suspense>
  );
}
