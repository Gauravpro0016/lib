"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Armchair,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { PaymentTransactionRecord, SeatBookingRecord } from "@/lib/seats";

export function PhonePeCallbackClient() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId")?.trim() ?? "";

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [transaction, setTransaction] =
    useState<PaymentTransactionRecord | null>(null);
  const [booking, setBooking] = useState<SeatBookingRecord | null>(null);
  const [notificationInfo, setNotificationInfo] = useState<{
    status: string;
    channel: string;
    message: string;
    whatsappUrl: string | null;
  } | null>(null);
  const [message, setMessage] = useState<string>(
    "Verifying payment status directly with PhonePe..."
  );

  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollCountRef = useRef(0);
  const verifyRef = useRef<(silent?: boolean) => Promise<void>>(async () => {});

  const verifyOrder = useCallback(
    async (silent = false) => {
      if (!orderId) {
        setLoading(false);
        setError("Missing PhonePe order reference.");
        return;
      }
      if (!silent) setLoading(true);
      setError(null);

      try {
        const res = await fetch(
          `/api/payments/phonepe/verify?orderId=${encodeURIComponent(orderId)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Unable to verify PhonePe payment.");
          return;
        }

        setTransaction(data.transaction ?? null);
        setBooking(data.booking ?? null);
        setNotificationInfo(data.notification ?? null);
        setMessage(data.message || "Payment status updated.");

        if (
          data.transaction?.status === "PENDING" &&
          pollCountRef.current < 10
        ) {
          pollCountRef.current += 1;
          pollTimerRef.current = setTimeout(() => {
            void verifyRef.current(true);
          }, 3000);
        }
      } catch {
        setError("Network error while verifying payment with PhonePe.");
      } finally {
        setLoading(false);
      }
    },
    [orderId]
  );

  useEffect(() => {
    verifyRef.current = verifyOrder;
  }, [verifyOrder]);

  useEffect(() => {
    let active = true;
    if (!orderId) {
      Promise.resolve().then(() => {
        if (!active) return;
        setLoading(false);
        setError("Missing PhonePe orderId in callback URL.");
      });
      return () => {
        active = false;
      };
    }

    fetch(`/api/payments/phonepe/verify?orderId=${encodeURIComponent(orderId)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Unable to verify PhonePe payment.");
          return;
        }
        setTransaction(data.transaction ?? null);
        setBooking(data.booking ?? null);
        setNotificationInfo(data.notification ?? null);
        setMessage(data.message || "Payment status updated.");

        if (data.transaction?.status === "PENDING") {
          pollCountRef.current = 1;
          pollTimerRef.current = setTimeout(() => {
            void verifyOrder(true);
          }, 3000);
        }
      })
      .catch(() => {
        if (active) {
          setError("Network error while verifying payment with PhonePe.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    };
  }, [orderId, verifyOrder]);

  const status = transaction?.status ?? (loading ? "PENDING" : "FAILED");

  return (
    <main className="mx-auto flex min-h-[75dvh] w-full max-w-lg flex-col justify-center px-4 py-12">
      <div className="glass-pod rounded-[24px] p-7 sm:p-8">
        <div className="mb-5 flex items-center justify-between border-b border-[#e5dec8] pb-4">
          <span className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[#0e7a51]/25 bg-[#e9f0e6] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0e7a51]">
            <ShieldCheck className="h-3.5 w-3.5" />
            PhonePe Auto-Verify
          </span>
          {transaction?.env && (
            <span className="font-mono-code rounded-full bg-[#eae5dd] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#6d6554]">
              {transaction.env}
            </span>
          )}
        </div>

        {error ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-[16px] border border-[#b3261e]/30 bg-[#fde8e8] p-4 text-sm text-[#9b1c1c]">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-display font-semibold">
                  Verification Issue
                </p>
                <p className="mt-1 text-xs">{error}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => verifyOrder(false)}
                className="btn-neon-horizon font-display inline-flex cursor-pointer items-center gap-2 px-5 py-2.5 text-xs font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry Verification</span>
              </button>
              <Link
                href="/seats"
                className="btn-glass-solarium font-display inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold"
              >
                <span>Back to Seats</span>
              </Link>
            </div>
          </div>
        ) : status === "COMPLETED" && transaction ? (
          <div className="space-y-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#e9f0e6] text-[#0e7a51]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold text-[#15130e]">
                  Payment Verified & Seat Confirmed
                </h1>
                <p className="mt-1 text-xs text-[#6d6554]">{message}</p>
              </div>
            </div>

            <div className="space-y-2.5 rounded-[16px] border border-[#e5dec8] bg-[#f6f1e7] p-4 text-xs">
              {(booking?.registrationNumber || transaction.registrationNumber) && (
                <div className="flex justify-between">
                  <span className="text-[#6d6554]">Registration Number</span>
                  <span className="font-mono-code rounded-full bg-[#e9f0e6] px-2.5 py-0.5 font-bold text-[#0e7a51]">
                    {booking?.registrationNumber ||
                      transaction.registrationNumber}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#6d6554]">Seat Allocated</span>
                <span className="font-mono-code font-bold text-[#15130e]">
                  Seat {transaction.seatId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6d6554]">Student Name</span>
                <span className="font-semibold text-[#15130e]">
                  {transaction.studentName}
                </span>
              </div>
              {transaction.phone && (
                <div className="flex justify-between">
                  <span className="text-[#6d6554]">Customer Mobile</span>
                  <span className="font-mono-code font-medium text-[#15130e]">
                    {transaction.phone}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#6d6554]">Date & Timing</span>
                <span className="font-medium text-[#15130e]">
                  {transaction.date} • {transaction.timingLabel}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6d6554]">Amount Paid (PhonePe)</span>
                <span className="font-mono-code font-bold text-[#0e7a51]">
                  ₹{transaction.amountRupees} (PAID)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6d6554]">Order ID</span>
                <span className="font-mono-code text-[11px] text-[#15130e]">
                  {transaction.merchantOrderId}
                </span>
              </div>
              {booking?.paymentRef && (
                <div className="flex justify-between">
                  <span className="text-[#6d6554]">Gateway Ref</span>
                  <span className="font-mono-code text-[11px] text-[#15130e]">
                    {booking.paymentRef}
                  </span>
                </div>
              )}
            </div>

            {notificationInfo && (
              <div className="rounded-[14px] border border-[#0e7a51]/25 bg-[#e9f0e6]/60 p-3.5 text-xs text-[#15130e]">
                <p className="font-medium">
                  {notificationInfo.status === "sent"
                    ? `Fee confirmation SMS sent to ${transaction.phone}.`
                    : `Registration & fee paid receipt ready for ${transaction.phone}.`}
                </p>
                {notificationInfo.whatsappUrl && (
                  <a
                    href={notificationInfo.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-display mt-1.5 inline-flex items-center gap-1.5 font-semibold text-[#0e7a51] underline underline-offset-4"
                  >
                    <span>Send Paid Receipt on WhatsApp</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Link
                href="/seats"
                className="btn-neon-horizon font-display inline-flex flex-1 items-center justify-center gap-2 px-5 py-3 text-xs font-semibold"
              >
                <Armchair className="h-4 w-4" />
                <span>View Seat Board</span>
              </Link>
              <Link
                href="/overview"
                className="btn-glass-solarium font-display inline-flex items-center justify-center px-5 py-3 text-xs font-semibold"
              >
                <span>3D Room</span>
              </Link>
            </div>
          </div>
        ) : status === "PENDING" ? (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#eae5dd] text-[#15130e]">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[#15130e]">
                Confirming Payment Automatically…
              </h1>
              <p className="mt-1.5 text-xs text-[#6d6554]">{message}</p>
              {orderId && (
                <p className="font-mono-code mt-2 text-[11px] text-[#8a8170]">
                  Order: {orderId}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => verifyOrder(false)}
              className="btn-glass-solarium font-display inline-flex cursor-pointer items-center gap-2 px-5 py-2.5 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Re-check Status Now</span>
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-[16px] border border-[#b3261e]/30 bg-[#fde8e8] p-4 text-[#9b1c1c]">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <h1 className="font-display text-lg font-bold">
                  Payment Not Completed ({status})
                </h1>
                <p className="mt-1 text-xs">{message}</p>
              </div>
            </div>
            <Link
              href="/seats"
              className="btn-neon-horizon font-display inline-flex w-full items-center justify-center gap-2 px-5 py-3 text-xs font-semibold"
            >
              <span>Return to Seat Booking</span>
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
