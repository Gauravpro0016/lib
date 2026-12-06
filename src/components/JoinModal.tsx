"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Check, CheckCircle2, X } from "lucide-react";
import { MEMBERSHIP_PLANS } from "@/data/library";
import { useJoinModal } from "./JoinContext";

function JoinModalDialog({
  planId,
  onSelectPlan,
  onClose,
}: {
  planId: string;
  onSelectPlan: (id: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        backdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.24, ease: "power2.out" }
      );
      gsap.fromTo(
        panelRef.current,
        { opacity: 0, y: 24, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: "power3.out" }
      );
    });

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);

    return () => {
      ctx.revert();
      window.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  const activePlan =
    MEMBERSHIP_PLANS.find((p) => p.id === planId) ?? MEMBERSHIP_PLANS[1];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div
      ref={backdropRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-modal-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === backdropRef.current) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="glass-modal relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6 sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close membership dialog"
          className="absolute right-4 top-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/25 bg-black text-neutral-300 transition-colors hover:border-white hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {submitted ? (
          <div className="py-6 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/35 bg-white/10 text-white">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <p className="font-display mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-300">
              Seat Reservation Received
            </p>
            <h2
              id="join-modal-title"
              className="font-display mb-3 text-2xl font-semibold text-white sm:text-3xl"
            >
              Welcome to Vidya Library
            </h2>
            <p className="mx-auto mb-6 max-w-md text-sm leading-relaxed text-neutral-300">
              Thank you, <span className="font-semibold text-white">{name}</span>. Your{" "}
              <span className="font-semibold text-white">{activePlan.name}</span>{" "}
              request ({activePlan.hours}) has been logged. Our desk coordinator will reach out at{" "}
              <span className="text-white">{email}</span> to finalize your desk allocation.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="btn-neon-horizon font-display cursor-pointer rounded-xl px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.1em]"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="mb-6 pr-8">
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black px-3 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                <span className="font-display text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-200">
                  Membership Pass
                </span>
              </div>
              <h2
                id="join-modal-title"
                className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl"
              >
                Reserve Your Study Desk
              </h2>
              <p className="mt-1.5 text-sm text-neutral-400">
                Choose a shift at Vidya Library and claim your quiet workspace.
              </p>
            </div>

            {/* Plan Selector */}
            <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {MEMBERSHIP_PLANS.map((plan) => {
                const selected = plan.id === planId;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => onSelectPlan(plan.id)}
                    className={`cursor-pointer rounded-xl border p-4 text-left transition-all duration-150 ${
                      selected
                        ? "border-white bg-white text-black"
                        : "border-white/20 bg-neutral-950 text-white hover:border-white/45"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span
                        className={`font-display text-[10px] font-semibold uppercase tracking-[0.12em] ${
                          selected ? "text-neutral-700" : "text-neutral-400"
                        }`}
                      >
                        {plan.tag}
                      </span>
                      {selected && <Check className="h-3.5 w-3.5 text-black" />}
                    </div>
                    <div className="font-display text-base font-semibold">
                      {plan.name}
                    </div>
                    <div
                      className={`mt-0.5 text-xs ${
                        selected ? "text-neutral-700" : "text-neutral-400"
                      }`}
                    >
                      {plan.hours}
                    </div>
                    <div className="font-display mt-3 text-lg font-bold">
                      {plan.price}
                    </div>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="join-name"
                  className="font-display mb-1.5 block text-xs font-medium uppercase tracking-[0.1em] text-neutral-300"
                >
                  Full Name
                </label>
                <input
                  id="join-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="join-email"
                    className="font-display mb-1.5 block text-xs font-medium uppercase tracking-[0.1em] text-neutral-300"
                  >
                    Email Address
                  </label>
                  <input
                    id="join-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="join-phone"
                    className="font-display mb-1.5 block text-xs font-medium uppercase tracking-[0.1em] text-neutral-300"
                  >
                    Phone Number
                  </label>
                  <input
                    id="join-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse items-center justify-between gap-3 pt-2 sm:flex-row">
                <p className="text-xs text-neutral-400">
                  Selected: <span className="text-white">{activePlan.name}</span> ({activePlan.price})
                </p>
                <button
                  type="submit"
                  className="btn-neon-horizon font-display w-full cursor-pointer rounded-xl px-6 py-3 text-xs font-semibold uppercase tracking-[0.1em] sm:w-auto"
                >
                  Request Seat Pass
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export function JoinModal() {
  const { isOpen, selectedPlanId, setSelectedPlanId, closeJoinModal } =
    useJoinModal();

  if (!isOpen) return null;

  return (
    <JoinModalDialog
      planId={selectedPlanId}
      onSelectPlan={setSelectedPlanId}
      onClose={closeJoinModal}
    />
  );
}
