"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import {
  CheckCircle2,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Send,
} from "lucide-react";
import { CONTACT_INFO } from "@/data/library";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setName("");
    setEmail("");
    setPhone("");
    setMessage("");
  };

  return (
    <main
      ref={pageRef}
      className="mx-auto w-full max-w-[1280px] px-4 py-10 sm:px-6 md:py-14 lg:px-10"
    >
      {/* Page Header */}
      <section data-contact-reveal className="mb-8 md:mb-10">
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black px-3 py-1">
          <span className="h-1.5 w-1.5 rounded-full bg-white" />
          <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-200">
            Visit & Inquiries
          </span>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl md:text-[44px]">
          Contact Us
        </h1>
        <p className="mt-2 text-sm text-neutral-300 sm:text-base">
          Visit Vidya Library or send us a message.
        </p>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Send a Message Form */}
        <section
          data-contact-reveal
          className="glass-pod rounded-2xl p-6 md:p-8 lg:col-span-7"
        >
          <div className="mb-6">
            <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
              Send a Message
            </h2>
            <p className="mt-1 text-sm text-neutral-400">
              Our librarians and support team typically respond within one
              business day.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="contact-name"
                className="font-display mb-2 block text-xs font-medium uppercase tracking-[0.1em] text-neutral-300"
              >
                Name
              </label>
              <input
                id="contact-name"
                name="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-xl border border-white/20 bg-black px-4 py-3 text-sm text-white placeholder:text-neutral-500 transition-all focus:border-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-email"
                  className="font-display mb-2 block text-xs font-medium uppercase tracking-[0.1em] text-neutral-300"
                >
                  Email
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-white/20 bg-black px-4 py-3 text-sm text-white placeholder:text-neutral-500 transition-all focus:border-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="contact-phone"
                  className="font-display mb-2 block text-xs font-medium uppercase tracking-[0.1em] text-neutral-300"
                >
                  Phone Number
                </label>
                <input
                  id="contact-phone"
                  name="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className="w-full rounded-xl border border-white/20 bg-black px-4 py-3 text-sm text-white placeholder:text-neutral-500 transition-all focus:border-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="font-display mb-2 block text-xs font-medium uppercase tracking-[0.1em] text-neutral-300"
              >
                Message
              </label>
              <textarea
                id="contact-message"
                name="message"
                rows={5}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="How can we assist you with memberships, archives, or study rooms?"
                className="w-full resize-none rounded-xl border border-white/20 bg-black px-4 py-3 text-sm text-white placeholder:text-neutral-500 transition-all focus:border-white focus:outline-none"
              />
            </div>

            <div className="flex flex-col justify-between gap-4 pt-2 sm:flex-row sm:items-center">
              <button
                type="submit"
                className="btn-neon-horizon font-display inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-3 text-xs font-semibold uppercase tracking-[0.1em] sm:w-auto"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Send Message</span>
              </button>

              {submitted && (
                <div
                  role="status"
                  className="inline-flex items-center gap-2 text-sm font-medium text-white"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Message received. We will reply shortly.</span>
                </div>
              )}
            </div>
          </form>
        </section>

        {/* Direct Contact + Location Card */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          <section
            data-contact-reveal
            className="glass-pod rounded-2xl p-6"
          >
            <h2 className="font-display mb-5 text-lg font-semibold text-white">
              Direct Contact
            </h2>

            <div className="space-y-4">
              <div className="flex items-start gap-3.5 border-b border-white/15 pb-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-black text-white">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-400">
                    Phone
                  </p>
                  <a
                    href={CONTACT_INFO.phoneHref}
                    className="mt-0.5 block text-sm font-medium text-white transition-colors hover:underline"
                  >
                    {CONTACT_INFO.phoneDisplay}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5 border-b border-white/15 pb-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-black text-white">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-400">
                    Email
                  </p>
                  <a
                    href={CONTACT_INFO.emailHref}
                    className="mt-0.5 block text-sm font-medium text-white transition-colors hover:underline"
                  >
                    {CONTACT_INFO.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-black text-white">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-400">
                    Library Address
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-white">
                    {CONTACT_INFO.addressLine1}
                    <br />
                    {CONTACT_INFO.addressLine2}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Location on Map */}
          <section
            data-contact-reveal
            className="glass-pod overflow-hidden rounded-2xl"
          >
            <div className="p-6 pb-4">
              <h2 className="font-display text-lg font-semibold text-white">
                Location on Map
              </h2>
            </div>

            {/* Minimalist Monochrome Architectural Map */}
            <div className="relative h-52 w-full overflow-hidden border-y border-white/20 bg-black">
              <svg
                viewBox="0 0 600 260"
                className="h-full w-full opacity-95"
                aria-label="Minimalist black and white street map of Vidya Library in San Francisco"
              >
                <defs>
                  <radialGradient id="pinGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
                    <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.08" />
                    <stop offset="100%" stopColor="#000000" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect width="600" height="260" fill="#000000" />
                {/* City Blocks */}
                <g fill="#0F0F0F" stroke="#262626" strokeWidth="1">
                  <rect x="24" y="20" width="90" height="52" rx="4" />
                  <rect x="132" y="20" width="110" height="52" rx="4" />
                  <rect x="260" y="20" width="120" height="52" rx="4" />
                  <rect x="398" y="20" width="92" height="52" rx="4" />
                  <rect x="508" y="20" width="68" height="52" rx="4" />

                  <rect x="24" y="92" width="90" height="72" rx="4" />
                  <rect x="132" y="92" width="110" height="72" rx="4" />
                  <rect x="260" y="92" width="120" height="72" rx="4" />
                  <rect x="398" y="92" width="92" height="72" rx="4" />
                  <rect x="508" y="92" width="68" height="72" rx="4" />

                  <rect x="24" y="184" width="90" height="54" rx="4" />
                  <rect x="132" y="184" width="110" height="54" rx="4" />
                  <rect x="260" y="184" width="120" height="54" rx="4" />
                  <rect x="398" y="184" width="92" height="54" rx="4" />
                  <rect x="508" y="184" width="68" height="54" rx="4" />
                </g>

                {/* Primary Corridors */}
                <g stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="2">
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
                  stroke="#FFFFFF"
                  strokeOpacity="0.22"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                />

                {/* Glow Halo around Main Branch */}
                <circle cx="320" cy="128" r="68" fill="url(#pinGlow)" />
              </svg>

              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white bg-black text-white shadow-[0_0_24px_rgba(255,255,255,0.35)]">
                  <MapPin className="h-5 w-5" />
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
              <div>
                <p className="font-display text-xs font-semibold uppercase tracking-[0.08em] text-neutral-200">
                  {CONTACT_INFO.branchName}
                </p>
                <p className="mt-0.5 text-xs text-neutral-400">
                  {CONTACT_INFO.shortAddress}
                </p>
              </div>
              <a
                href={CONTACT_INFO.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-glass-solarium font-display inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.08em]"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
