"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import {
  AlertCircle,
  Box,
  Clock,
  LayoutGrid,
  RefreshCw,
  Search,
} from "lucide-react";
import { LIBRARY_ZONES, LibraryZone } from "@/data/library";
import {
  ALL_SEATS,
  BOOKING_PLANS,
  BookingPlan,
  CLOSE_HOUR,
  doTimingsOverlap,
  formatTimingRange,
  getTodayDateString,
  OPEN_HOUR,
  PlanId,
  SEAT_MAP,
  SeatBookingRecord,
  SeatOverrideRecord,
  SIX_HOUR_START_HOURS,
} from "@/lib/seats";
import { LibraryOverview3D } from "@/components/three/LibraryOverview3D";
import { SeatBookingPanel } from "@/components/SeatBookingPanel";

export default function SeatsPage() {
  const [date, setDate] = useState<string>("");
  const [planId, setPlanId] = useState<PlanId>("6-hour");
  const [startHour, setStartHour] = useState<number>(8);
  const [selectedSeatId, setSelectedSeatId] = useState<string>("1");
  const [hoveredSeatId, setHoveredSeatId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const [activeZoneId, setActiveZoneId] =
    useState<LibraryZone["id"]>("overview");
  const [checkQuery, setCheckQuery] = useState<string>("");

  const [plans, setPlans] = useState<Record<PlanId, BookingPlan>>(BOOKING_PLANS);
  const [maintenanceSeats, setMaintenanceSeats] = useState<SeatOverrideRecord[]>([]);
  const [bookings, setBookings] = useState<SeatBookingRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const pageRef = useRef<HTMLDivElement>(null);

  const activeStartHour = planId === "full-day" ? OPEN_HOUR : startHour;
  const activeEndHour = planId === "full-day" ? CLOSE_HOUR : startHour + 6;
  const activeTimingLabel = formatTimingRange(activeStartHour, activeEndHour);

  const activeZone =
    LIBRARY_ZONES.find((z) => z.id === activeZoneId) ?? LIBRARY_ZONES[0];

  const fetchBookings = useCallback(async (targetDate: string) => {
    setLoading(true);
    setDbError(null);
    try {
      const res = await fetch(
        `/api/bookings?date=${encodeURIComponent(targetDate)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        setDbError(
          data.error ||
            "Could not connect to MongoDB. Check MONGODB_URI in .env.local."
        );
        setBookings([]);
      } else {
        if (data.plans) setPlans(data.plans);
        setMaintenanceSeats(
          Array.isArray(data.maintenanceSeats) ? data.maintenanceSeats : []
        );
        setBookings(Array.isArray(data.bookings) ? data.bookings : []);
      }
    } catch {
      setDbError("Network error while reaching MongoDB booking service.");
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const targetDate = date || getTodayDateString();

    fetch(`/api/bookings?date=${encodeURIComponent(targetDate)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const data = await res.json();
        if (cancelled) return;
        if (!date) setDate(targetDate);
        if (!res.ok) {
          setDbError(
            data.error ||
              "Could not connect to MongoDB. Check MONGODB_URI in .env.local."
          );
          setBookings([]);
        } else {
          setDbError(null);
          if (data.plans) setPlans(data.plans);
          setMaintenanceSeats(
            Array.isArray(data.maintenanceSeats) ? data.maintenanceSeats : []
          );
          setBookings(Array.isArray(data.bookings) ? data.bookings : []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          if (!date) setDate(targetDate);
          setDbError("Network error while reaching MongoDB booking service.");
          setBookings([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [date]);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.from("[data-seats-reveal]", {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: "power3.out",
      });
    }, pageRef);

    return () => ctx.revert();
  }, []);

  const activeBookingBySeat = useMemo(() => {
    const map = new Map<string, SeatBookingRecord>();
    for (const b of bookings) {
      if (
        doTimingsOverlap(
          activeStartHour,
          activeEndHour,
          b.startHour,
          b.endHour
        )
      ) {
        map.set(b.seatId, b);
      }
    }
    return map;
  }, [bookings, activeStartHour, activeEndHour]);

  const bookedSeatIds = useMemo(
    () => new Set(activeBookingBySeat.keys()),
    [activeBookingBySeat]
  );

  const maintenanceBySeat = useMemo(() => {
    const map = new Map<string, SeatOverrideRecord>();
    for (const m of maintenanceSeats) {
      map.set(m.seatId, m);
    }
    return map;
  }, [maintenanceSeats]);

  const maintenanceSeatIds = useMemo(
    () => new Set(maintenanceBySeat.keys()),
    [maintenanceBySeat]
  );

  const hoveredBooking = hoveredSeatId
    ? activeBookingBySeat.get(hoveredSeatId) ?? null
    : null;
  const hoveredMaintenance = hoveredSeatId
    ? maintenanceBySeat.get(hoveredSeatId) ?? null
    : null;
  const hoveredMeta = hoveredSeatId ? SEAT_MAP.get(hoveredSeatId) : null;

  const checkMatches = useMemo(() => {
    const raw = checkQuery.trim().toLowerCase();
    if (!raw) return null;
    const normalizedSeatQuery = raw.replace(/^(seat\s*|#)/i, "").trim();

    const exactSeat = ALL_SEATS.find(
      (s) => s.id.toLowerCase() === normalizedSeatQuery
    );
    if (exactSeat) {
      return {
        kind: "seat" as const,
        seat: exactSeat,
        booking: activeBookingBySeat.get(exactSeat.id) ?? null,
      };
    }

    const matchingBookings = bookings.filter(
      (b) =>
        b.studentName.toLowerCase().includes(raw) ||
        b.registrationNumber?.toLowerCase().includes(raw) ||
        b.seatId.toLowerCase().includes(normalizedSeatQuery)
    );
    return {
      kind: "search" as const,
      bookings: matchingBookings,
    };
  }, [checkQuery, activeBookingBySeat, bookings]);

  const leftSeats = useMemo(
    () => ALL_SEATS.filter((s) => s.wing === "left"),
    []
  );

  const rightRows = useMemo(() => {
    return [1, 2, 3, 4, 5, 6].map((row) => ({
      row,
      front: ALL_SEATS.filter(
        (s) => s.wing === "right" && s.rowNumber === row && s.side === "front"
      ),
      back: ALL_SEATS.filter(
        (s) => s.wing === "right" && s.rowNumber === row && s.side === "back"
      ),
    }));
  }, []);

  const bookedCountForSlot = activeBookingBySeat.size;
  const availableCountForSlot = Math.max(
    ALL_SEATS.length - bookedCountForSlot - maintenanceSeatIds.size,
    0
  );

  const bookedListForSlot = useMemo(() => {
    return ALL_SEATS.map((seat) => ({
      seat,
      booking: activeBookingBySeat.get(seat.id) ?? null,
    })).filter((entry) => entry.booking !== null);
  }, [activeBookingBySeat]);

  const firstAvailableSeat = useMemo(() => {
    return (
      ALL_SEATS.find(
        (s) => !activeBookingBySeat.has(s.id) && !maintenanceBySeat.has(s.id)
      ) ?? null
    );
  }, [activeBookingBySeat, maintenanceBySeat]);

  const renderSeatButton = (seatId: string, compactLabel: string) => {
    const maint = maintenanceBySeat.get(seatId);
    const booking = activeBookingBySeat.get(seatId);
    const isBooked = Boolean(booking);
    const isSelected = selectedSeatId === seatId;

    return (
      <button
        key={seatId}
        type="button"
        onClick={() => setSelectedSeatId(seatId)}
        title={
          maint
            ? `Seat ${seatId} — Maintenance (${maint.note})`
            : booking
              ? `Seat ${seatId} — Booked by ${booking.studentName} (${booking.timingLabel})`
              : `Seat ${seatId} — Available`
        }
        className={`flex min-h-[58px] cursor-pointer flex-col items-start justify-between rounded-[14px] border p-2.5 text-left transition-all duration-150 ${
          isSelected
            ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7] shadow-[0_8px_20px_-8px_rgba(21,19,14,0.45)]"
            : maint
              ? "border-[#b7791f]/40 bg-[#fef3c7] text-[#78350f]"
              : isBooked
                ? "border-[#c4b5fd] bg-[#ede9fe] text-[#15130e] hover:border-[#a78bfa]"
                : "border-[#e5dec8] bg-[#fffdf7] text-[#15130e] hover:border-[#15130e]"
        }`}
      >
        <div className="flex w-full items-center justify-between gap-1">
          <span className="font-mono-code text-[11px] font-bold tracking-tight">
            Seat {compactLabel}
          </span>
          <span
            className={`font-mono-code rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
              isSelected
                ? maint
                  ? "bg-[#fde68a] text-[#78350f]"
                  : isBooked
                    ? "bg-[#d8b4fe] text-[#15130e]"
                    : "bg-[#3ecf8e] text-[#15130e]"
                : maint
                  ? "bg-[#fde68a] text-[#78350f]"
                  : isBooked
                    ? "bg-[#ddd6fe] text-[#15130e]"
                    : "bg-[#e9f0e6] text-[#0e7a51]"
            }`}
          >
            {maint ? "Maint" : isBooked ? "Booked" : "Free"}
          </span>
        </div>

        <div
          className={`mt-1.5 w-full truncate text-[11px] font-medium ${
            isSelected
              ? "text-[#efe9dc]"
              : maint
                ? "text-[#92400e]"
                : isBooked
                  ? "text-[#15130e]"
                  : "text-[#8a8170]"
          }`}
        >
          {maint ? maint.note || "Maintenance" : booking ? booking.studentName : "Available"}
        </div>
      </button>
    );
  };

  return (
    <main
      ref={pageRef}
      className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12 lg:px-10"
    >
      {/* Page Header */}
      <section
        data-seats-reveal
        className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end"
      >
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#0e7a51]/25 bg-[#e9f0e6] px-3 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0e7a51]" />
            <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0e7a51]">
              45 Seats • Interactive 3D & MongoDB • 8:00 AM – 10:00 PM
            </span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#15130e] sm:text-4xl">
            3D Seat Booking & Availability
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#6d6554] sm:text-base">
            Click any of the 45 seats directly in 3D (or 2D map) to check if it
            is booked, view the student name, choose 8 AM – 10 PM timing (₹
            {plans["6-hour"].price} for 6h or ₹{plans["full-day"].price} for full
            day), and book in MongoDB.
          </p>
        </div>

        {/* Summary Metrics */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="glass-pod rounded-[14px] px-4 py-2.5">
            <div className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8a8170]">
              Available Now
            </div>
            <div className="font-display text-lg font-bold text-[#0e7a51]">
              {availableCountForSlot} / {ALL_SEATS.length}
            </div>
          </div>
          <div className="glass-pod rounded-[14px] px-4 py-2.5">
            <div className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8a8170]">
              Booked Now
            </div>
            <div className="font-display text-lg font-bold text-[#15130e]">
              {bookedCountForSlot}
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchBookings(date || getTodayDateString())}
            className="btn-glass-solarium font-display inline-flex cursor-pointer items-center gap-1.5 px-4 py-3 text-xs font-semibold"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </section>

      {/* MongoDB Connection Error Banner */}
      {dbError && (
        <div
          role="alert"
          className="mb-6 flex flex-col justify-between gap-4 rounded-[20px] border border-[#d9d4c8] bg-[#ece6da] p-5 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#896202]" />
            <div>
              <p className="font-display text-sm font-semibold text-[#15130e]">
                MongoDB Connection Required
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#6d6554]">
                {dbError} Configure{" "}
                <code className="font-mono-code rounded bg-[#fffdf7] px-1.5 py-0.5 text-[#15130e]">
                  MONGODB_URI
                </code>{" "}
                in{" "}
                <code className="font-mono-code rounded bg-[#fffdf7] px-1.5 py-0.5 text-[#15130e]">
                  .env.local
                </code>{" "}
                (or start local MongoDB on port 27017) and click Retry.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchBookings(date || getTodayDateString())}
            className="btn-neon-horizon font-display shrink-0 cursor-pointer px-4 py-2.5 text-xs font-semibold"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* Plan, Timing & Quick Checker Bar */}
      <section
        data-seats-reveal
        className="glass-pod mb-6 grid grid-cols-1 gap-5 rounded-[20px] p-5 lg:grid-cols-12 lg:p-6"
      >
        <div className="space-y-4 lg:col-span-5">
          <div>
            <label
              htmlFor="booking-date"
              className="font-mono-code mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6d6554]"
            >
              1. Date
            </label>
            <input
              id="booking-date"
              type="date"
              value={date}
              onChange={(e) => {
                setLoading(true);
                setDate(e.target.value);
              }}
              className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-3.5 py-2.5 text-sm text-[#15130e] focus:border-[#15130e] focus:outline-none"
            />
          </div>

          <div>
            <span className="font-mono-code mb-2 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6d6554]">
              2. Choose Plan
            </span>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(["6-hour", "full-day"] as PlanId[]).map((id) => {
                const p = plans[id] ?? BOOKING_PLANS[id];
                const active = planId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPlanId(id)}
                    className={`cursor-pointer rounded-[14px] border p-3.5 text-left transition-all ${
                      active
                        ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7]"
                        : "border-[#d9d4c8] bg-[#f6f1e7] text-[#15130e] hover:border-[#15130e]"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-sm font-bold">
                        {p.name}
                      </span>
                      <span
                        className={`font-mono-code text-base font-bold ${
                          active ? "text-[#8fd3b0]" : "text-[#15130e]"
                        }`}
                      >
                        ₹{p.price}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-xs ${
                        active ? "text-[#9a9283]" : "text-[#6d6554]"
                      }`}
                    >
                      {p.durationLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono-code text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6d6554]">
              3. Timing (8:00 AM – 10:00 PM)
            </span>
            <span className="font-mono-code inline-flex items-center gap-1 text-[11px] font-semibold text-[#0e7a51]">
              <Clock className="h-3 w-3" />
              {activeTimingLabel}
            </span>
          </div>

          {planId === "full-day" ? (
            <div className="flex h-[132px] flex-col justify-center rounded-[14px] border border-[#e5dec8] bg-[#f6f1e7] p-4">
              <p className="font-display text-sm font-semibold text-[#15130e]">
                Full Day Access: 8:00 AM – 10:00 PM
              </p>
              <p className="mt-1 text-xs text-[#6d6554]">
                Includes continuous 14-hour seating for ₹
                {plans["full-day"].price}. Switch to the 6 Hour Plan (₹
                {plans["6-hour"].price}) to choose a specific 6-hour shift.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {SIX_HOUR_START_HOURS.map((hr) => {
                const selected = startHour === hr;
                return (
                  <button
                    key={hr}
                    type="button"
                    onClick={() => setStartHour(hr)}
                    className={`font-mono-code cursor-pointer rounded-[12px] border px-2 py-2 text-[11px] font-semibold transition-all ${
                      selected
                        ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7]"
                        : "border-[#d9d4c8] bg-[#f6f1e7] text-[#6d6554] hover:border-[#15130e] hover:text-[#15130e]"
                    }`}
                  >
                    {formatTimingRange(hr, hr + 6).replace(/:00/g, "")}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="seat-checker"
            className="font-mono-code mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6d6554]"
          >
            4. Check Seat / Student
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#8a8170]" />
            <input
              id="seat-checker"
              type="text"
              value={checkQuery}
              onChange={(e) => setCheckQuery(e.target.value)}
              placeholder="Seat (e.g. 1, 35) or Name"
              className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] py-2.5 pl-9 pr-3 text-sm text-[#15130e] placeholder:text-[#8a8170] focus:border-[#15130e] focus:outline-none"
            />
          </div>

          <div className="mt-2.5 min-h-[78px] rounded-[12px] border border-[#e5dec8] bg-[#f6f1e7] p-3 text-xs">
            {!checkMatches ? (
              <p className="text-[#6d6554]">
                Type a seat number (<span className="font-semibold text-[#15130e]">1–34</span> right or{" "}
                <span className="font-semibold text-[#15130e]">35–45</span> left) or student
                name.
              </p>
            ) : checkMatches.kind === "seat" ? (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-code font-bold text-[#15130e]">
                    Seat {checkMatches.seat.id}
                  </span>
                  <span
                    className={`font-mono-code rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      checkMatches.booking
                        ? "border border-[#c4b5fd] bg-[#ddd6fe] text-[#15130e]"
                        : "bg-[#e9f0e6] text-[#0e7a51]"
                    }`}
                  >
                    {checkMatches.booking ? "Booked" : "Available"}
                  </span>
                </div>
                {checkMatches.booking ? (
                  <p className="mt-1.5 text-[#6d6554]">
                    Booked by{" "}
                    <span className="font-semibold text-[#15130e]">
                      {checkMatches.booking.studentName}
                    </span>{" "}
                    ({checkMatches.booking.timingLabel} • ₹
                    {checkMatches.booking.price})
                  </p>
                ) : (
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="text-[#6d6554]">
                      Free for {activeTimingLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedSeatId(checkMatches.seat.id)}
                      className="font-display cursor-pointer font-semibold text-[#0e7a51] underline"
                    >
                      Select
                    </button>
                  </div>
                )}
              </div>
            ) : checkMatches.bookings.length === 0 ? (
              <p className="text-[#6d6554]">
                No matching seat or student found for {date}.
              </p>
            ) : (
              <div className="space-y-1">
                {checkMatches.bookings.slice(0, 2).map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="truncate font-medium text-[#15130e]">
                      {b.studentName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedSeatId(b.seatId)}
                      className="font-mono-code shrink-0 cursor-pointer text-[11px] font-semibold text-[#0e7a51] underline"
                    >
                      Seat {b.seatId} ({b.timingLabel.replace(/:00/g, "")})
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Booked Seats Snapshot & Quick Free Seat Finder */}
      <section
        data-seats-reveal
        className="glass-pod mb-6 flex flex-col justify-between gap-4 rounded-[20px] p-4 sm:p-5 md:flex-row md:items-center"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6d6554]">
              Booked Seats ({activeTimingLabel.replace(/:00/g, "")})
            </span>
            <span className="font-mono-code rounded-full bg-[#e9f0e6] px-2.5 py-0.5 text-[10px] font-semibold text-[#0e7a51]">
              {availableCountForSlot} Free Seats Ready
            </span>
          </div>

          {bookedListForSlot.length === 0 ? (
            <p className="mt-1.5 text-xs text-[#6d6554]">
              All {availableCountForSlot} open seats are currently available for{" "}
              {activeTimingLabel}. Pick any chair in 3D or 2D below.
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {bookedListForSlot.map(({ seat, booking }) => (
                <button
                  key={seat.id}
                  type="button"
                  onClick={() => setSelectedSeatId(seat.id)}
                  title={`Seat ${seat.id} — Booked by ${booking?.studentName} (${booking?.timingLabel})`}
                  className={`font-mono-code inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                    selectedSeatId === seat.id
                      ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7]"
                      : "border-[#c4b5fd] bg-[#ede9fe] text-[#15130e] hover:border-[#8b5cf6]"
                  }`}
                >
                  <span>Seat {seat.id}</span>
                  <span className="max-w-[95px] truncate font-normal opacity-80">
                    • {booking?.studentName}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {firstAvailableSeat && (
          <button
            type="button"
            onClick={() => setSelectedSeatId(firstAvailableSeat.id)}
            className="btn-neon-horizon font-display shrink-0 cursor-pointer px-4 py-2.5 text-xs font-semibold"
          >
            Select Free Seat {firstAvailableSeat.id}
          </button>
        )}
      </section>

      {/* Main Grid: 3D / 2D Interactive Seat Explorer (Left 8 cols) + Booking Form (Right 4 cols) */}
      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div
          data-seats-reveal
          className="glass-pod overflow-hidden rounded-[20px] lg:col-span-8"
        >
          {/* Explorer Header & 3D/2D Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5dec8] px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#15130e]">
                {viewMode === "3d"
                  ? "3D Interactive Seat Picker (45 Seats)"
                  : "2D Library Seat Map (45 Seats)"}
              </h2>
              <p className="text-xs text-[#6d6554]">
                {viewMode === "3d"
                  ? "Click any chair (1–45) in 3D to check or book • Light Purple = Booked, White = Selected, Dark = Free"
                  : `Showing live status for ${date} • ${activeTimingLabel}`}
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-full border border-[#d9d4c8] bg-[#f6f1e7] p-1">
              <button
                type="button"
                onClick={() => setViewMode("3d")}
                className={`font-display inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  viewMode === "3d"
                    ? "bg-[#15130e] text-[#f6f1e7]"
                    : "text-[#6d6554] hover:text-[#15130e]"
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                <span>3D Room</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("2d")}
                className={`font-display inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  viewMode === "2d"
                    ? "bg-[#15130e] text-[#f6f1e7]"
                    : "text-[#6d6554] hover:text-[#15130e]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>2D Grid</span>
              </button>
            </div>
          </div>

          {viewMode === "3d" ? (
            <div className="relative flex h-[430px] flex-col bg-[#15130e] sm:h-[520px]">
              {/* Hover Status Tooltip + Legend */}
              <div className="pointer-events-none absolute left-4 right-4 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-3 rounded-full border border-[#2c2921] bg-[#15130e]/90 px-3.5 py-1.5 text-[11px] backdrop-blur-md">
                  <span className="inline-flex items-center gap-1.5 text-[#efe9dc]">
                    <span className="h-2.5 w-2.5 rounded-full border border-[#9a9283] bg-[#2c2921]" />
                    Free
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#efe9dc]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#d8b4fe]" />
                    Booked
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#efe9dc]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#f6f1e7]" />
                    Selected
                  </span>
                  {maintenanceSeatIds.size > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-[#efe9dc]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]" />
                      Maintenance
                    </span>
                  )}
                </div>

                {hoveredSeatId && (
                  <div className="rounded-xl border border-[#2c2921] bg-[#15130e]/95 px-3.5 py-1.5 text-xs backdrop-blur-md">
                    <span className="font-mono-code font-bold text-[#efe9dc]">
                      Seat {hoveredSeatId}
                    </span>
                    <span className="mx-1.5 text-[#9a9283]">•</span>
                    {hoveredMaintenance ? (
                      <span className="text-[#fbbf24]">
                        Maintenance ({hoveredMaintenance.note || "Unavailable"})
                      </span>
                    ) : hoveredBooking ? (
                      <span className="text-[#efe9dc]">
                        Booked by{" "}
                        <strong className="text-[#8fd3b0]">
                          {hoveredBooking.studentName}
                        </strong>{" "}
                        ({hoveredBooking.timingLabel})
                      </span>
                    ) : (
                      <span className="text-[#9a9283]">
                        {hoveredMeta?.label ?? "Available"} — Click to book
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="relative flex-1 bg-[#15130e]">
                <LibraryOverview3D
                  activeZone={activeZone}
                  autoOrbit={false}
                  nightFocus={false}
                  showGrid
                  bookedSeatIds={bookedSeatIds}
                  maintenanceSeatIds={maintenanceSeatIds}
                  selectedSeatId={selectedSeatId}
                  onSelectSeat={(seatId) => setSelectedSeatId(seatId)}
                  onHoverSeat={(seatId) => setHoveredSeatId(seatId)}
                />
              </div>

              {/* Camera Angle Quick Pills */}
              <div className="z-10 flex items-center gap-2 overflow-x-auto border-t border-[#2c2921] bg-[#15130e]/95 px-4 py-2.5">
                {LIBRARY_ZONES.map((zone) => (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => setActiveZoneId(zone.id)}
                    className={`font-display shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      activeZoneId === zone.id
                        ? "bg-[#f6f1e7] text-[#15130e]"
                        : "border border-[#2c2921] bg-[#1e1b14] text-[#9a9283] hover:border-[#6d6554] hover:text-[#efe9dc]"
                    }`}
                  >
                    {zone.shortLabel}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-5 sm:p-6">
              {/* Entrance Bar */}
              <div className="mb-4 grid grid-cols-12 gap-3 text-center">
                <div className="col-span-4 rounded-[12px] border border-[#e5dec8] bg-[#ece6da] px-2 py-2">
                  <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[#15130e]">
                    Billing Counter
                  </span>
                </div>
                <div className="col-span-3 rounded-[12px] border border-[#15130e] bg-[#15130e] px-2 py-2">
                  <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[#f6f1e7]">
                    Main Door ↑
                  </span>
                </div>
                <div className="col-span-5 rounded-[12px] border border-[#e5dec8] bg-[#f6f1e7] px-2 py-2">
                  <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[#6d6554]">
                    Right Front Entry
                  </span>
                </div>
              </div>

              {/* Left 11 Seats (35–45) + Right 6 Rows (1–34) */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
                <div className="flex flex-col gap-2.5 md:col-span-4">
                  <div className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6d6554]">
                    Left Wall Seats (35–45)
                  </div>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-1">
                    {leftSeats.map((seat) => renderSeatButton(seat.id, seat.id))}
                  </div>
                  <div className="mt-1 rounded-[12px] border border-[#e5dec8] bg-[#ece6da] p-3 text-center">
                    <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[#6d6554]">
                      Left-Side Bathroom (Basin + Chair Toilet)
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-3 md:col-span-8">
                  <div className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6d6554]">
                    Right Wing — Seats 1–34 (6 Rows)
                  </div>

                  {rightRows.map(({ row, front, back }) => (
                    <React.Fragment key={row}>
                      {row === 6 && (
                        <div className="flex items-center justify-between rounded-[12px] border border-dashed border-[#8a8170] bg-[#ece6da] px-3 py-2">
                          <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[#6d6554]">
                            Corridor Between Row 5 & Row 6
                          </span>
                          <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[#15130e]">
                            Back Gate →
                          </span>
                        </div>
                      )}

                      <div className="rounded-[16px] border border-[#e5dec8] bg-[#f6f1e7] p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="font-display text-xs font-semibold text-[#15130e]">
                            {row === 1
                              ? "Row 1 (Main Door Front • 2+2)"
                              : `Row ${row} (3+3)`}
                          </span>
                          <span className="font-mono-code text-[10px] text-[#6d6554]">
                            {row === 1 ? "4 Seats" : "6 Seats"}
                          </span>
                        </div>

                        <div className="space-y-2">
                          <div
                            className={`grid gap-2 ${
                              row === 1 ? "grid-cols-2" : "grid-cols-3"
                            }`}
                          >
                            {front.map((seat) =>
                              renderSeatButton(seat.id, seat.id)
                            )}
                          </div>
                          <div className="h-px w-full bg-[#e5dec8]" />
                          <div
                            className={`grid gap-2 ${
                              row === 1 ? "grid-cols-2" : "grid-cols-3"
                            }`}
                          >
                            {back.map((seat) =>
                              renderSeatButton(seat.id, seat.id)
                            )}
                          </div>
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Sticky Booking & Student Status Panel */}
        <aside
          data-seats-reveal
          className="glass-pod sticky top-24 rounded-[20px] p-6 lg:col-span-4"
        >
          <SeatBookingPanel
            selectedSeatId={selectedSeatId}
            date={date}
            planId={planId}
            startHour={startHour}
            plans={plans}
            bookings={bookings}
            activeBookingBySeat={activeBookingBySeat}
            maintenanceBySeat={maintenanceBySeat}
            dbError={dbError}
            onChangePlan={setPlanId}
            onChangeStartHour={setStartHour}
            onSelectSeat={setSelectedSeatId}
            onBookingChanged={fetchBookings}
          />
        </aside>
      </section>

      {/* Booked Students Directory */}
      <section data-seats-reveal className="glass-pod mt-8 rounded-[20px] p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#15130e]">
              Booked Seats & Student Names ({date})
            </h2>
            <p className="text-xs text-[#6d6554]">
              Live active seat allocations stored in MongoDB.
            </p>
          </div>
          <span className="font-mono-code rounded-full border border-[#e5dec8] bg-[#eae5dd] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#15130e]">
            {bookings.length} Active Booking{bookings.length === 1 ? "" : "s"}
          </span>
        </div>

        {bookings.length === 0 ? (
          <div className="rounded-[14px] border border-[#e5dec8] bg-[#f6f1e7] p-6 text-center text-sm text-[#6d6554]">
            {dbError
              ? "Connect MongoDB to view and manage live student bookings."
              : `No seats booked yet for ${date}. Click any seat in 3D or 2D to book.`}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#e5dec8] text-[11px] uppercase tracking-[0.1em] text-[#8a8170]">
                  <th className="font-mono-code py-3 pr-4">Seat</th>
                  <th className="font-mono-code py-3 pr-4">Reg No.</th>
                  <th className="font-mono-code py-3 pr-4">Student Name</th>
                  <th className="font-mono-code py-3 pr-4">Plan</th>
                  <th className="font-mono-code py-3 pr-4">Timing</th>
                  <th className="font-mono-code py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5dec8]">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-[#f6f1e7]/70">
                    <td className="font-mono-code py-3 pr-4 font-bold text-[#15130e]">
                      <button
                        type="button"
                        onClick={() => setSelectedSeatId(b.seatId)}
                        className="cursor-pointer underline-offset-4 hover:underline"
                      >
                        Seat {b.seatId}
                      </button>
                    </td>
                    <td className="font-mono-code py-3 pr-4 text-xs font-semibold text-[#0e7a51]">
                      {b.registrationNumber || "—"}
                    </td>
                    <td className="py-3 pr-4 font-medium text-[#15130e]">
                      {b.studentName}
                    </td>
                    <td className="py-3 pr-4 text-[#6d6554]">
                      {b.planLabel} • ₹{b.price}
                    </td>
                    <td className="py-3 pr-4 text-[#6d6554]">
                      {b.timingLabel}
                    </td>
                    <td className="py-3 text-right">
                      <span
                        className={`font-mono-code inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                          b.seatStatus === "checked-in"
                            ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7]"
                            : "border-[#c4b5fd] bg-[#ede9fe] text-[#15130e]"
                        }`}
                      >
                        {b.seatStatus === "checked-in" ? "Checked-In" : "Booked"} •{" "}
                        {b.feeStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
