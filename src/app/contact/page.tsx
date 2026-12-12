"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { Clock, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import { CONTACT_INFO } from "@/data/library";

export default function ContactPage() {
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.from("[data-contact-reveal]", {
        y: 22,
        opacity: 0,
        duration: 0.6,
        stagger: 0.1,
        ease: "power3.out",
      });
    }, pageRef);

    return () => ctx.revert();
  }, []);

  return (
    <main
      ref={pageRef}
      className="mx-auto w-full max-w-[1280px] px-4 py-10 sm:px-6 md:py-14 lg:px-10"
    >
      {/* Page Header */}
      <section data-contact-reveal className="mb-8 md:mb-10">
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#0e7a51]/25 bg-[#e9f0e6] px-3 py-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[#0e7a51]" />
          <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0e7a51]">
            Visit & Direct Contact
          </span>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#15130e] sm:text-4xl md:text-[44px]">
          Contact Us
        </h1>
        <p className="mt-2 text-sm text-[#6d6554] sm:text-base">
          Visit Vidya Library or reach out directly.
        </p>
      </section>

      <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
        {/* Direct Contact */}
        <section
          data-contact-reveal
          className="glass-pod flex flex-col justify-between rounded-[20px] p-6 md:p-8"
        >
          <div>
            <h2 className="font-display mb-6 text-xl font-semibold text-[#15130e]">
              Direct Contact
            </h2>

            <div className="space-y-5">
              <div className="flex items-start gap-3.5 border-b border-[#e5dec8] pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e5dec8] bg-[#f6f1e7] text-[#15130e]">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono-code text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8a8170]">
                    Phone
                  </p>
                  <a
                    href={CONTACT_INFO.phoneHref}
                    className="mt-0.5 block text-sm font-medium text-[#15130e] transition-colors hover:underline"
                  >
                    {CONTACT_INFO.phoneDisplay}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5 border-b border-[#e5dec8] pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e5dec8] bg-[#f6f1e7] text-[#15130e]">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono-code text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8a8170]">
                    Email
                  </p>
                  <a
                    href={`mailto:${CONTACT_INFO.email}`}
                    className="mt-0.5 block text-sm font-medium text-[#15130e] transition-colors hover:underline"
                  >
                    {CONTACT_INFO.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5 border-b border-[#e5dec8] pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e5dec8] bg-[#f6f1e7] text-[#0e7a51]">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono-code text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8a8170]">
                    Hours
                  </p>
                  <p className="mt-0.5 text-sm text-[#15130e]">
                    Open Daily: 8:00 AM – 10:00 PM
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e5dec8] bg-[#f6f1e7] text-[#15130e]">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono-code text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8a8170]">
                    Library Address
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-[#15130e]">
                    {CONTACT_INFO.addressLine1}
                    {CONTACT_INFO.addressLine2 && (
                      <>
                        <br />
                        {CONTACT_INFO.addressLine2}
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Location on Map */}
        <section
          data-contact-reveal
          className="glass-pod flex flex-col justify-between overflow-hidden rounded-[20px]"
        >
          <div className="p-6 pb-4">
            <h2 className="font-display text-xl font-semibold text-[#15130e]">
              Location on Map
            </h2>
          </div>

          {/* Warm Paper Cartography Map */}
          <div className="relative min-h-[220px] flex-1 w-full overflow-hidden border-y border-[#e5dec8] bg-[#ece6da]">
            <svg
              viewBox="0 0 600 260"
              className="h-full w-full"
              aria-label="Warm paper architectural map of Vidya Library"
            >
              <defs>
                <radialGradient id="pinGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#0e7a51" stopOpacity="0.22" />
                  <stop offset="65%" stopColor="#0e7a51" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="#ece6da" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width="600" height="260" fill="#ece6da" />
              {/* City Blocks */}
              <g fill="#fffdf7" stroke="#d9d4c8" strokeWidth="1.2">
                <rect x="24" y="20" width="90" height="52" rx="6" />
                <rect x="132" y="20" width="110" height="52" rx="6" />
                <rect x="260" y="20" width="120" height="52" rx="6" />
                <rect x="398" y="20" width="92" height="52" rx="6" />
                <rect x="508" y="20" width="68" height="52" rx="6" />

                <rect x="24" y="92" width="90" height="72" rx="6" />
                <rect x="132" y="92" width="110" height="72" rx="6" />
                <rect x="260" y="92" width="120" height="72" rx="6" />
                <rect x="398" y="92" width="92" height="72" rx="6" />
                <rect x="508" y="92" width="68" height="72" rx="6" />

                <rect x="24" y="184" width="90" height="54" rx="6" />
                <rect x="132" y="184" width="110" height="54" rx="6" />
                <rect x="260" y="184" width="120" height="54" rx="6" />
                <rect x="398" y="184" width="92" height="54" rx="6" />
                <rect x="508" y="184" width="68" height="54" rx="6" />
              </g>

              {/* Primary Corridors */}
              <g stroke="#15130e" strokeOpacity="0.22" strokeWidth="2">
                <line x1="0" y1="82" x2="600" y2="82" />
                <line x1="0" y1="174" x2="600" y2="174" />
                <line x1="251" y1="0" x2="251" y2="260" />
                <line x1="389" y1="0" x2="389" y2="260" />
              </g>
              <line
                x1="0"
                y1="230"
                x2="600"
                y2="45"
                stroke="#0e7a51"
                strokeOpacity="0.35"
                strokeWidth="2"
                strokeDasharray="6 6"
              />

              {/* Glow Halo around Main Branch */}
              <circle cx="320" cy="128" r="68" fill="url(#pinGlow)" />
            </svg>

            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#fffdf7] bg-[#15130e] text-[#f6f1e7] shadow-[0_8px_20px_rgba(21,19,14,0.28)]">
                <MapPin className="h-5 w-5" />
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="font-display text-sm font-semibold text-[#15130e]">
                {CONTACT_INFO.branchName}
              </p>
              <p className="mt-0.5 text-xs text-[#6d6554]">
                {CONTACT_INFO.shortAddress}
              </p>
            </div>
            <a
              href={CONTACT_INFO.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-glass-solarium font-display inline-flex items-center justify-center gap-2 whitespace-nowrap px-4 py-2.5 text-xs font-semibold"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
