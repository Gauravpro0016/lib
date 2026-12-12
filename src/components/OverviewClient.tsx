"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import {
  Armchair,
  Grid3X3,
  Info,
  Moon,
  Orbit,
  RotateCcw,
  Sun,
  MousePointerClick,
} from "lucide-react";
import { LIBRARY_ZONES, LibraryZone } from "@/data/library";
import {
  BOOKING_PLANS,
  BookingPlan,
  CLOSE_HOUR,
  doTimingsOverlap,
  getTodayDateString,
  OPEN_HOUR,
  PlanId,
  SEAT_MAP,
  SeatBookingRecord,
  SeatOverrideRecord,
} from "@/lib/seats";
import { LibraryOverview3D } from "@/components/three/LibraryOverview3D";
import { SeatBookingPanel } from "@/components/SeatBookingPanel";

export function OverviewClient() {
  const [activeZoneId, setActiveZoneId] =
    useState<LibraryZone["id"]>("overview");
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [nightFocus, setNightFocus] = useState(false);
  const [showGrid, setShowGrid] = useState(true);

  const [inspectorTab, setInspectorTab] = useState<"book" | "zone">("book");
  const [date, setDate] = useState<string>("");
  const [planId, setPlanId] = useState<PlanId>("6-hour");
  const [startHour, setStartHour] = useState<number>(8);
  const [selectedSeatId, setSelectedSeatId] = useState<string>("1");
  const [hoveredSeatId, setHoveredSeatId] = useState<string | null>(null);
  const [plans, setPlans] = useState<Record<PlanId, BookingPlan>>(BOOKING_PLANS);
  const [phonepeConfigured, setPhonepeConfigured] = useState<boolean>(false);
  const [maintenanceSeats, setMaintenanceSeats] = useState<SeatOverrideRecord[]>([]);
  const [bookings, setBookings] = useState<SeatBookingRecord[]>([]);
  const [dbError, setDbError] = useState<string | null>(null);

  const inspectorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const paramZone = new URLSearchParams(window.location.search).get(
        "zone"
      ) as LibraryZone["id"] | null;
      if (paramZone && LIBRARY_ZONES.some((z) => z.id === paramZone)) {
        setActiveZoneId(paramZone);
        if (paramZone !== "overview") {
          setInspectorTab("zone");
        }
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const activeZone =
    LIBRARY_ZONES.find((z) => z.id === activeZoneId) ?? LIBRARY_ZONES[0];

  const activeStartHour = planId === "full-day" ? OPEN_HOUR : startHour;
  const activeEndHour = planId === "full-day" ? CLOSE_HOUR : startHour + 6;

  const fetchBookings = useCallback(async (targetDate: string) => {
    try {
      const res = await fetch(
        `/api/bookings?date=${encodeURIComponent(targetDate)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        setDbError(
          data.error ||
            "MongoDB not connected. Set MONGODB_URI in .env.local to save bookings."
        );
        setBookings([]);
      } else {
        setDbError(null);
        if (data.plans) setPlans(data.plans);
        if (data.phonepe) setPhonepeConfigured(Boolean(data.phonepe.configured));
        setMaintenanceSeats(
          Array.isArray(data.maintenanceSeats) ? data.maintenanceSeats : []
        );
        setBookings(Array.isArray(data.bookings) ? data.bookings : []);
      }
    } catch {
      setDbError("Unable to reach booking API.");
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
              "MongoDB not connected. Set MONGODB_URI in .env.local to save bookings."
          );
          setBookings([]);
        } else {
          setDbError(null);
          if (data.plans) setPlans(data.plans);
          if (data.phonepe) setPhonepeConfigured(Boolean(data.phonepe.configured));
          setMaintenanceSeats(
            Array.isArray(data.maintenanceSeats) ? data.maintenanceSeats : []
          );
          setBookings(Array.isArray(data.bookings) ? data.bookings : []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          if (!date) setDate(targetDate);
          setDbError("Unable to reach booking API.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [date]);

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

  useEffect(() => {
    if (!inspectorRef.current || inspectorTab !== "zone") return;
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
  }, [activeZoneId, inspectorTab]);

  const handleSelectZone = (zoneId: LibraryZone["id"]) => {
    setActiveZoneId(zoneId);
    if (zoneId !== "overview") {
      setAutoOrbit(false);
    }
  };

  const handleReset = () => {
    setActiveZoneId("overview");
    setAutoOrbit(false);
  };

  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12 lg:px-10">
      {/* Header & Controls */}
      <section className="mb-6 flex flex-col justify-between gap-5 lg:mb-8 lg:flex-row lg:items-end">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#0e7a51]/25 bg-[#e9f0e6] px-3 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0e7a51]" />
            <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0e7a51]">
              45 Interactive Seats • 3D Sanctuary
            </span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#15130e] sm:text-4xl">
            3D Library Overview & Seat Booking
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#6d6554] sm:text-base">
            Click any of the 45 chairs directly in the 3D room to check if it is
            booked, view the student name, and book with MongoDB.
          </p>
        </div>

        {/* Scene Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoOrbit((v) => !v)}
            aria-pressed={autoOrbit}
            className={`font-display inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-all ${
              autoOrbit
                ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7]"
                : "border-[#d9d4c8] bg-[#fffdf7] text-[#6d6554] hover:border-[#15130e] hover:text-[#15130e]"
            }`}
          >
            <Orbit className="h-3.5 w-3.5" />
            <span>Auto Orbit</span>
          </button>

          <button
            type="button"
            onClick={() => setNightFocus((v) => !v)}
            aria-pressed={nightFocus}
            className={`font-display inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-all ${
              nightFocus
                ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7]"
                : "border-[#d9d4c8] bg-[#fffdf7] text-[#6d6554] hover:border-[#15130e] hover:text-[#15130e]"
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
            className={`font-display inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-all ${
              showGrid
                ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7]"
                : "border-[#d9d4c8] bg-[#fffdf7] text-[#6d6554] hover:border-[#15130e] hover:text-[#15130e]"
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            <span>Floor Grid</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="font-display inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#d9d4c8] bg-[#eae5dd] px-4 py-2 text-xs font-semibold text-[#15130e] transition-colors hover:bg-[#e5dec8]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </section>

      {/* Main 3D Viewport + Seat/Zone Inspector */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="stage-dark relative flex h-[410px] flex-col overflow-hidden rounded-[20px] sm:h-[490px] lg:col-span-8 lg:h-[600px]">
          <div className="pointer-events-none absolute left-4 right-4 top-4 z-10 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2c2921] bg-[#15130e]/90 px-3.5 py-1.5 backdrop-blur-md">
              <MousePointerClick className="h-3.5 w-3.5 text-[#8fd3b0]" />
              <span className="font-mono-code text-[11px] text-[#efe9dc]">
                Click any 3D chair (1–45) to book • Light Purple = Booked, White = Selected
              </span>
            </div>

            {hoveredSeatId && (
              <div className="rounded-xl border border-[#2c2921] bg-[#15130e]/95 px-3 py-1.5 text-xs backdrop-blur-md">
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
                    </strong>
                  </span>
                ) : (
                  <span className="text-[#9a9283]">
                    {hoveredMeta?.label ?? "Available"}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="relative flex-1 bg-[#15130e]">
            <LibraryOverview3D
              activeZone={activeZone}
              autoOrbit={autoOrbit}
              nightFocus={nightFocus}
              showGrid={showGrid}
              bookedSeatIds={bookedSeatIds}
              maintenanceSeatIds={maintenanceSeatIds}
              selectedSeatId={selectedSeatId}
              onSelectSeat={(seatId) => {
                setSelectedSeatId(seatId);
                setInspectorTab("book");
              }}
              onHoverSeat={(seatId) => setHoveredSeatId(seatId)}
            />
          </div>

          <div className="z-10 flex items-center gap-2 overflow-x-auto border-t border-[#2c2921] bg-[#15130e]/95 px-3 py-3 sm:px-4">
            {LIBRARY_ZONES.map((zone) => {
              const active = zone.id === activeZone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => handleSelectZone(zone.id)}
                  className={`font-display shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? "bg-[#f6f1e7] text-[#15130e]"
                      : "border border-[#2c2921] bg-[#1e1b14] text-[#9a9283] hover:border-[#6d6554] hover:text-[#efe9dc]"
                  }`}
                >
                  {zone.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <aside
          ref={inspectorRef}
          className="glass-pod flex flex-col justify-between rounded-[20px] p-6 lg:col-span-4"
        >
          <div>
            <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-full border border-[#e5dec8] bg-[#f6f1e7] p-1">
              <button
                type="button"
                onClick={() => setInspectorTab("book")}
                className={`font-display inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-all ${
                  inspectorTab === "book"
                    ? "bg-[#15130e] text-[#f6f1e7]"
                    : "text-[#6d6554] hover:text-[#15130e]"
                }`}
              >
                <Armchair className="h-3.5 w-3.5" />
                <span>Book 3D Seat</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab("zone")}
                className={`font-display inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-all ${
                  inspectorTab === "zone"
                    ? "bg-[#15130e] text-[#f6f1e7]"
                    : "text-[#6d6554] hover:text-[#15130e]"
                }`}
              >
                <Info className="h-3.5 w-3.5" />
                <span>Zone Info</span>
              </button>
            </div>

            {inspectorTab === "book" ? (
              <SeatBookingPanel
                selectedSeatId={selectedSeatId}
                date={date}
                planId={planId}
                startHour={startHour}
                plans={plans}
                phonepeConfigured={phonepeConfigured}
                bookings={bookings}
                activeBookingBySeat={activeBookingBySeat}
                maintenanceBySeat={maintenanceBySeat}
                dbError={dbError}
                showControls
                onChangeDate={(newDate) => setDate(newDate)}
                onChangePlan={(newPlan) => setPlanId(newPlan)}
                onChangeStartHour={(hr) => setStartHour(hr)}
                onBookingChanged={fetchBookings}
              />
            ) : (
              <div>
                <div
                  data-inspector-animate
                  className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#0e7a51]/25 bg-[#e9f0e6] px-3 py-1 text-[#0e7a51]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0e7a51]" />
                  <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em]">
                    {activeZone.badge}
                  </span>
                </div>

                <h2
                  data-inspector-animate
                  className="font-display text-2xl font-semibold tracking-tight text-[#15130e]"
                >
                  {activeZone.title}
                </h2>

                <p
                  data-inspector-animate
                  className="mt-3 text-sm leading-relaxed text-[#6d6554]"
                >
                  {activeZone.description}
                </p>

                <div
                  data-inspector-animate
                  className="mt-6 grid grid-cols-2 gap-3"
                >
                  {activeZone.specs.map((spec) => (
                    <div
                      key={spec.label}
                      className="rounded-[14px] border border-[#e5dec8] bg-[#f6f1e7] p-3.5"
                    >
                      <div className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8a8170]">
                        {spec.label}
                      </div>
                      <div className="font-display mt-1 text-sm font-semibold text-[#15130e]">
                        {spec.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-2.5 border-t border-[#e5dec8] pt-4">
            <Link
              href="/seats"
              className="btn-glass-solarium font-display inline-flex w-full items-center justify-center px-5 py-2.5 text-xs font-semibold"
            >
              Open Full Seat Roster ({bookings.length} Booked)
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
              onClick={() => {
                handleSelectZone(zone.id);
                setInspectorTab("zone");
              }}
              className={`cursor-pointer rounded-[20px] border p-5 text-left transition-all duration-150 ${
                selected
                  ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7]"
                  : "border-[#e5dec8] bg-[#fffdf7] text-[#15130e] hover:border-[#d9d4c8] shadow-[0_1px_2px_rgba(21,19,14,0.04)]"
              }`}
            >
              <span
                className={`font-mono-code inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                  selected
                    ? "border-[#2c2921] bg-[#2c2921] text-[#8fd3b0]"
                    : "border-[#e5dec8] bg-[#eae5dd] text-[#15130e]"
                }`}
              >
                {zone.shortLabel}
              </span>
              <h3 className="font-display mt-3 text-base font-semibold">
                {zone.title}
              </h3>
              <p
                className={`mt-1 line-clamp-2 text-xs leading-relaxed ${
                  selected ? "text-[#9a9283]" : "text-[#6d6554]"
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
