"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  ShieldCheck,
  UserCheck,
  Wrench,
} from "lucide-react";
import {
  ALL_SEATS,
  BOOKING_PLANS,
  BookingPlan,
  CLOSE_HOUR,
  doTimingsOverlap,
  formatTimingRange,
  getTodayDateString,
  normalizeCustomerPhone,
  OPEN_HOUR,
  PlanId,
  SEAT_MAP,
  SeatBookingRecord,
  SeatOverrideRecord,
  SIX_HOUR_START_HOURS,
} from "@/lib/seats";

interface SeatBookingPanelProps {
  selectedSeatId: string;
  date: string;
  planId: PlanId;
  startHour: number;
  plans?: Record<PlanId, BookingPlan>;
  bookings: SeatBookingRecord[];
  activeBookingBySeat: Map<string, SeatBookingRecord>;
  maintenanceBySeat?: Map<string, SeatOverrideRecord>;
  dbError: string | null;
  onChangeDate?: (date: string) => void;
  onChangePlan?: (planId: PlanId) => void;
  onChangeStartHour?: (hour: number) => void;
  onSelectSeat?: (seatId: string) => void;
  showControls?: boolean;
  onBookingChanged: (activeDate: string) => Promise<void>;
}

export function SeatBookingPanel({
  selectedSeatId,
  date,
  planId,
  startHour,
  plans = BOOKING_PLANS,
  bookings,
  activeBookingBySeat,
  maintenanceBySeat,
  dbError,
  onChangeDate,
  onChangePlan,
  onChangeStartHour,
  onSelectSeat,
  showControls = false,
  onBookingChanged,
}: SeatBookingPanelProps) {
  const [studentName, setStudentName] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [lastReceipt, setLastReceipt] = useState<{
    registrationNumber: string;
    phone: string;
    smsStatus: string;
    message: string;
  } | null>(null);

  const activeStartHour = planId === "full-day" ? OPEN_HOUR : startHour;
  const activeEndHour = planId === "full-day" ? CLOSE_HOUR : startHour + 6;
  const activeTimingLabel = formatTimingRange(activeStartHour, activeEndHour);
  const activePlan = plans[planId] ?? BOOKING_PLANS[planId];

  const selectedSeatConflict = activeBookingBySeat.get(selectedSeatId) ?? null;
  const selectedSeatMaintenance = maintenanceBySeat?.get(selectedSeatId) ?? null;
  const selectedSeatMeta = SEAT_MAP.get(selectedSeatId);
  const selectedSeatBookings = useMemo(
    () => bookings.filter((b) => b.seatId === selectedSeatId),
    [bookings, selectedSeatId]
  );

  // Free 6-hour shifts still open on the user's clicked seat today
  const freeShiftsOnSameSeat = useMemo(() => {
    if (selectedSeatMaintenance) return [];
    return SIX_HOUR_START_HOURS.filter(
      (hr) =>
        !selectedSeatBookings.some((b) =>
          doTimingsOverlap(hr, hr + 6, b.startHour, b.endHour)
        )
    );
  }, [selectedSeatBookings, selectedSeatMaintenance]);

  // Closest free seats nearby (prioritizing same wing & adjacent seat numbers)
  const nearbyFreeSeats = useMemo(() => {
    const selectedNum = selectedSeatMeta?.seatNumber ?? 1;
    const selectedWing = selectedSeatMeta?.wing ?? "right";
    return ALL_SEATS.filter(
      (s) =>
        s.id !== selectedSeatId &&
        !activeBookingBySeat.has(s.id) &&
        !maintenanceBySeat?.has(s.id)
    )
      .sort((a, b) => {
        const aSameWing = a.wing === selectedWing ? 0 : 1;
        const bSameWing = b.wing === selectedWing ? 0 : 1;
        if (aSameWing !== bSameWing) return aSameWing - bSameWing;
        return (
          Math.abs(a.seatNumber - selectedNum) -
          Math.abs(b.seatNumber - selectedNum)
        );
      })
      .slice(0, 4);
  }, [
    selectedSeatId,
    selectedSeatMeta,
    activeBookingBySeat,
    maintenanceBySeat,
  ]);

  const handleBookSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setLastReceipt(null);

    const parsedPhone = normalizeCustomerPhone(phone);
    if (!parsedPhone.valid) {
      setFeedback({
        type: "error",
        message:
          "Please enter a valid 10-digit customer mobile number for registration.",
      });
      return;
    }

    setSubmitting(true);
    const activeDate = date || getTodayDateString();

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seatId: selectedSeatId,
          studentName,
          phone: parsedPhone.e164,
          planId,
          startHour: activeStartHour,
          date: activeDate,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error || "Could not complete seat booking.",
        });
      } else {
        setFeedback({
          type: "success",
          message:
            data.message ||
            `Seat ${selectedSeatId} booked for ${studentName}.`,
        });
        if (data.booking?.registrationNumber) {
          setLastReceipt({
            registrationNumber: data.booking.registrationNumber,
            phone: data.booking.phone || parsedPhone.e164,
            smsStatus: data.notification?.status || "queued_local",
            message:
              data.notification?.message ||
              `Reg No: ${data.booking.registrationNumber} confirmed for Seat ${selectedSeatId}.`,
          });
        }
        setStudentName("");
        setPhone("");
        await onBookingChanged(activeDate);
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while saving booking to MongoDB.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {showControls && (
        <div className="space-y-3 border-b border-[#e5dec8] pb-4">
          {onChangeDate && (
            <div>
              <label
                htmlFor="panel-date"
                className="font-mono-code mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6d6554]"
              >
                Date
              </label>
              <input
                id="panel-date"
                type="date"
                value={date}
                onChange={(e) => onChangeDate(e.target.value)}
                className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-3 py-2 text-xs text-[#15130e] focus:border-[#15130e] focus:outline-none"
              />
            </div>
          )}

          {onChangePlan && (
            <div className="grid grid-cols-2 gap-2">
              {(["6-hour", "full-day"] as PlanId[]).map((id) => {
                const p = plans[id] ?? BOOKING_PLANS[id];
                const active = planId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangePlan(id)}
                    className={`cursor-pointer rounded-[14px] border p-2.5 text-left transition-all ${
                      active
                        ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7]"
                        : "border-[#d9d4c8] bg-[#f6f1e7] text-[#15130e] hover:border-[#15130e]"
                    }`}
                  >
                    <div className="font-display text-xs font-bold">
                      {p.name}
                    </div>
                    <div
                      className={`font-mono-code text-xs font-semibold ${
                        active ? "text-[#8fd3b0]" : "text-[#6d6554]"
                      }`}
                    >
                      ₹{p.price}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {planId === "6-hour" && onChangeStartHour && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6d6554]">
                  Timing (8 AM – 10 PM)
                </span>
                <span className="font-mono-code inline-flex items-center gap-1 text-[10px] font-semibold text-[#0e7a51]">
                  <Clock className="h-3 w-3" />
                  {activeTimingLabel}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SIX_HOUR_START_HOURS.map((hr) => (
                  <button
                    key={hr}
                    type="button"
                    onClick={() => onChangeStartHour(hr)}
                    className={`font-mono-code cursor-pointer rounded-lg border px-1.5 py-1.5 text-[10px] font-semibold transition-all ${
                      startHour === hr
                        ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7]"
                        : "border-[#d9d4c8] bg-[#f6f1e7] text-[#6d6554] hover:border-[#15130e] hover:text-[#15130e]"
                    }`}
                  >
                    {formatTimingRange(hr, hr + 6).replace(/:00/g, "")}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Selected Seat Header */}
      <div className="border-b border-[#e5dec8] pb-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a8170]">
            Selected Seat
          </span>
          <span
            className={`font-mono-code rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] ${
              selectedSeatMaintenance
                ? "border border-[#b7791f]/40 bg-[#fef3c7] text-[#78350f]"
                : selectedSeatConflict
                  ? "border border-[#c4b5fd] bg-[#ddd6fe] text-[#15130e]"
                  : "border border-[#0e7a51]/25 bg-[#e9f0e6] text-[#0e7a51]"
            }`}
          >
            {selectedSeatMaintenance
              ? "Maintenance"
              : selectedSeatConflict
                ? selectedSeatConflict.seatStatus === "checked-in"
                  ? "Checked-In"
                  : "Booked"
                : "Available"}
          </span>
        </div>

        <h2 className="font-display mt-1 text-2xl font-bold text-[#15130e]">
          Seat {selectedSeatId}
        </h2>
        <p className="mt-0.5 text-xs text-[#6d6554]">
          {selectedSeatMeta?.label ?? "Library Seat"} • {activeTimingLabel}
        </p>
      </div>

      {dbError && (
        <div className="rounded-[14px] border border-[#d9d4c8] bg-[#ece6da] p-3 text-xs text-[#15130e]">
          {dbError}
        </div>
      )}

      {selectedSeatMaintenance ? (
        <div className="rounded-[14px] border border-[#b7791f]/35 bg-[#fef3c7] p-4 text-xs text-[#78350f]">
          <div className="mb-1.5 flex items-center gap-2 font-semibold uppercase tracking-[0.1em]">
            <Wrench className="h-4 w-4" />
            <span className="font-mono-code">Seat Unavailable</span>
          </div>
          <p className="leading-relaxed">
            This seat is temporarily placed under maintenance by library
            administration ({selectedSeatMaintenance.note || "Desk check"}).
            Please choose another seat in 3D or 2D.
          </p>
        </div>
      ) : selectedSeatConflict ? (
        <div className="space-y-3">
          <div className="rounded-[14px] border border-[#d9d4c8] bg-[#f6f1e7] p-4">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#6d6554]">
              <span className="inline-flex items-center gap-1.5">
                <UserCheck className="h-4 w-4 text-[#0e7a51]" />
                <span className="font-mono-code">Booked Student</span>
              </span>
              <span className="font-mono-code rounded-full border border-[#d9d4c8] bg-[#fffdf7] px-2 py-0.5 text-[9px] text-[#15130e]">
                Fee: {selectedSeatConflict.feeStatus}
              </span>
            </div>
            <p className="font-display text-lg font-bold text-[#15130e]">
              {selectedSeatConflict.studentName}
            </p>
            {selectedSeatConflict.registrationNumber && (
              <p className="font-mono-code mt-0.5 text-[11px] font-semibold text-[#0e7a51]">
                Reg No: {selectedSeatConflict.registrationNumber}
              </p>
            )}
            <p className="mt-1 text-xs text-[#15130e]">
              {selectedSeatConflict.planLabel} (₹{selectedSeatConflict.price})
            </p>
            <p className="mt-0.5 text-xs text-[#6d6554]">
              Timing: {selectedSeatConflict.timingLabel}
            </p>
            {selectedSeatConflict.phone && (
              <p className="mt-0.5 text-xs text-[#6d6554]">
                Phone: {selectedSeatConflict.phone}
              </p>
            )}

            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#e5dec8] bg-[#fffdf7] px-3 py-2.5 text-[11px] text-[#6d6554]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#0e7a51]" />
              <span>
                Seat cancellations, transfers & fee updates are managed at the
                Admin Billing Desk.
              </span>
            </div>
          </div>

          {/* Instant Alternative Options so user can still book smoothly */}
          {freeShiftsOnSameSeat.length > 0 && onChangeStartHour && (
            <div className="rounded-[14px] border border-[#0e7a51]/25 bg-[#e9f0e6]/55 p-3.5">
              <p className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[#0e7a51]">
                Still Want Seat {selectedSeatId}? Free 6h Shifts Today:
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {freeShiftsOnSameSeat.slice(0, 4).map((hr) => (
                  <button
                    key={hr}
                    type="button"
                    onClick={() => {
                      onChangePlan?.("6-hour");
                      onChangeStartHour(hr);
                    }}
                    className="font-mono-code cursor-pointer rounded-full border border-[#0e7a51]/30 bg-[#fffdf7] px-2.5 py-1 text-[10px] font-semibold text-[#15130e] transition-colors hover:bg-[#15130e] hover:text-[#f6f1e7]"
                  >
                    {formatTimingRange(hr, hr + 6).replace(/:00/g, "")}
                  </button>
                ))}
              </div>
            </div>
          )}

          {nearbyFreeSeats.length > 0 && onSelectSeat && (
            <div className="rounded-[14px] border border-[#e5dec8] bg-[#f6f1e7] p-3.5">
              <p className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[#6d6554]">
                Available Nearby Seats ({activeTimingLabel.replace(/:00/g, "")})
              </p>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {nearbyFreeSeats.map((seat) => (
                  <button
                    key={seat.id}
                    type="button"
                    onClick={() => onSelectSeat(seat.id)}
                    className="font-display inline-flex cursor-pointer items-center justify-between rounded-xl border border-[#d9d4c8] bg-[#fffdf7] px-3 py-2 text-xs font-semibold text-[#15130e] transition-all hover:border-[#15130e] hover:bg-[#15130e] hover:text-[#f6f1e7]"
                  >
                    <span>Seat {seat.id}</span>
                    <ArrowRight className="h-3 w-3 opacity-70" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleBookSeat} className="space-y-3.5">
          <div>
            <label
              htmlFor="panel-student-name"
              className="font-mono-code mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6d6554]"
            >
              Student Name
            </label>
            <input
              id="panel-student-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Enter student full name"
              className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-4 py-2.5 text-sm text-[#15130e] placeholder:text-[#8a8170] focus:border-[#15130e] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="panel-student-phone"
              className="font-mono-code mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6d6554]"
            >
              Customer Mobile Number <span className="text-[#9b1c1c]">*</span>
            </label>
            <input
              id="panel-student-phone"
              type="tel"
              required
              minLength={10}
              maxLength={18}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-4 py-2.5 text-sm text-[#15130e] placeholder:text-[#8a8170] focus:border-[#15130e] focus:outline-none"
            />
            <p className="mt-1 text-[10px] text-[#8a8170]">
              Required to receive Registration No. & booking/fee confirmation.
            </p>
          </div>

          <div className="rounded-[12px] border border-[#e5dec8] bg-[#f6f1e7] p-3 text-xs">
            <div className="flex items-center justify-between text-[#6d6554]">
              <span>Plan</span>
              <span className="font-semibold text-[#15130e]">
                {activePlan.name} (₹{activePlan.price})
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[#6d6554]">
              <span>Timing</span>
              <span className="font-semibold text-[#15130e]">
                {activeTimingLabel}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || Boolean(dbError)}
            className="btn-neon-horizon font-display w-full cursor-pointer px-5 py-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting
              ? "Saving Registration…"
              : `Book Seat ${selectedSeatId} • ₹${activePlan.price}`}
          </button>
        </form>
      )}

      {feedback && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-[12px] border p-3 text-xs ${
            feedback.type === "success"
              ? "border-[#0e7a51]/30 bg-[#e9f0e6] text-[#0e7a51]"
              : "border-[#b3261e]/30 bg-[#f4ede0] text-[#b3261e]"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {lastReceipt && (
        <div className="space-y-2 rounded-[14px] border border-[#0e7a51]/30 bg-[#f6f1e7] p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.1em] text-[#6d6554]">
              Registration Number
            </span>
            <span className="font-mono-code rounded-full bg-[#e9f0e6] px-2.5 py-0.5 text-[11px] font-bold text-[#0e7a51]">
              {lastReceipt.registrationNumber}
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-[#6d6554]">
            {lastReceipt.smsStatus === "sent"
              ? `OpenWA WhatsApp confirmation sent to ${lastReceipt.phone}.`
              : `Registered for ${lastReceipt.phone}. Keep your Registration Number for desk verification.`}
          </p>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(lastReceipt.message);
            }}
            className="font-display inline-flex cursor-pointer items-center gap-1.5 font-semibold text-[#0e7a51] underline underline-offset-4"
          >
            <Copy className="h-3 w-3" />
            <span>Copy Registration Receipt</span>
          </button>
        </div>
      )}

      {selectedSeatBookings.length > 0 && !selectedSeatConflict && (
        <div className="border-t border-[#e5dec8] pt-3">
          <p className="font-mono-code mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a8170]">
            Other Slots Booked on {selectedSeatId}
          </p>
          <div className="space-y-1.5">
            {selectedSeatBookings.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-lg border border-[#e5dec8] bg-[#f6f1e7] px-3 py-2 text-xs"
              >
                <span className="font-medium text-[#15130e]">
                  {b.studentName}
                </span>
                <span className="text-[#6d6554]">{b.timingLabel}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
