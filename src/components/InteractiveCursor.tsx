"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

export type CursorMode = "default" | "cta" | "card" | "stage3d";

interface InteractiveCursorProps {
  mode: CursorMode;
}

export function InteractiveCursor({ mode }: InteractiveCursorProps) {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (!finePointer || reducedMotion) return;

    const ring = ringRef.current;
    const dot = dotRef.current;
    if (!ring || !dot) return;

    const xRing = gsap.quickTo(ring, "x", { duration: 0.28, ease: "power3.out" });
    const yRing = gsap.quickTo(ring, "y", { duration: 0.28, ease: "power3.out" });
    const xDot = gsap.quickTo(dot, "x", { duration: 0.08, ease: "power2.out" });
    const yDot = gsap.quickTo(dot, "y", { duration: 0.08, ease: "power2.out" });

    let shown = false;

    const onMove = (e: MouseEvent) => {
      if (!shown) {
        shown = true;
        setVisible(true);
      }
      xRing(e.clientX);
      yRing(e.clientY);
      xDot(e.clientX);
      yDot(e.clientY);
    };

    const onLeave = () => {
      shown = false;
      setVisible(false);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  useEffect(() => {
    const ring = ringRef.current;
    const label = labelRef.current;
    if (!ring || !label) return;

    if (mode === "stage3d") {
      gsap.to(ring, {
        width: 108,
        height: 32,
        borderRadius: 999,
        duration: 0.22,
        ease: "power2.out",
      });
      gsap.to(label, { opacity: 1, scale: 1, duration: 0.18 });
    } else if (mode === "cta") {
      gsap.to(ring, {
        width: 44,
        height: 44,
        borderRadius: 999,
        duration: 0.2,
        ease: "power2.out",
      });
      gsap.to(label, { opacity: 0, scale: 0.85, duration: 0.12 });
    } else if (mode === "card") {
      gsap.to(ring, {
        width: 36,
        height: 36,
        borderRadius: 999,
        duration: 0.2,
        ease: "power2.out",
      });
      gsap.to(label, { opacity: 0, scale: 0.85, duration: 0.12 });
    } else {
      gsap.to(ring, {
        width: 28,
        height: 28,
        borderRadius: 999,
        duration: 0.2,
        ease: "power2.out",
      });
      gsap.to(label, { opacity: 0, scale: 0.85, duration: 0.12 });
    }
  }, [mode]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[80] hidden transition-opacity duration-200 md:block ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Outer Interactive Cursor Ring / Pill */}
      <div
        ref={ringRef}
        className={`fixed left-0 top-0 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center border transition-colors duration-200 ${
          mode === "stage3d"
            ? "border-[#8fd3b0]/70 bg-[#15130e]/90 text-[#efe9dc] shadow-[0_10px_28px_rgba(21,19,14,0.35)]"
            : mode === "cta"
              ? "border-[#0e7a51] bg-[#0e7a51]/10"
              : "border-[#15130e]/35 bg-[#fffdf7]/20 backdrop-blur-[1px]"
        }`}
        style={{ width: 28, height: 28 }}
      >
        <span
          ref={labelRef}
          className="font-mono-code whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8fd3b0] opacity-0"
        >
          Orbit 3D
        </span>
      </div>

      {/* Inner Precision Dot */}
      <div
        ref={dotRef}
        className={`fixed left-0 top-0 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-150 ${
          mode === "stage3d" ? "opacity-0" : "bg-[#0e7a51] opacity-100"
        }`}
      />
    </div>
  );
}
