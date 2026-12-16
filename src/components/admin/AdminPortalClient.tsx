"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Armchair,
  Banknote,
  CheckCircle2,
  ClipboardList,
  Copy,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wrench,
} from "lucide-react";
import {
  ALL_SEATS,
  AdminAuditRecord,
  BookingPlan,
  BookingSeatStatus,
  DEFAULT_FEE_SCHEDULE,
  FeeSettingsRecord,
  FeeStatus,
  formatTimingRange,
  getTodayDateString,
  NotificationEventType,
  NotificationLogRecord,
  OPEN_HOUR,
  PlanId,
  SEAT_MAP,
  SeatBookingRecord,
  SeatOverrideRecord,
  SIX_HOUR_START_HOURS,
} from "@/lib/seats";
import { VidyaLogo } from "@/components/VidyaLogo";

interface InitialSession {
  configured: boolean;
  authenticated: boolean;
  username: string | null;
}

interface DashboardStats {
  totalSeats: number;
  activeBookingsCount: number;
  occupiedSeatsCount: number;
  checkedInCount: number;
  maintenanceCount: number;
  collectedAmount: number;
  pendingAmount: number;
  paidCount: number;
  pendingCount: number;
}

type AdminTab = "seats" | "fees" | "roster" | "security";

function feeBadgeStyle(status: FeeStatus): string {
  switch (status) {
    case "paid":
      return "border-[#0e7a51]/25 bg-[#e9f0e6] text-[#0e7a51]";
    case "partial":
      return "border-[#b7791f]/30 bg-[#fef3c7] text-[#92400e]";
    case "waived":
      return "border-[#d9d4c8] bg-[#eae5dd] text-[#6d6554]";
    case "pending":
    default:
      return "border-[#b3261e]/25 bg-[#fde8e8] text-[#9b1c1c]";
  }
}

function seatStatusBadgeStyle(status: BookingSeatStatus): string {
  switch (status) {
    case "checked-in":
      return "border-[#15130e] bg-[#15130e] text-[#f6f1e7]";
    case "cancelled":
      return "border-[#d9d4c8] bg-[#ece6da] text-[#8a8170]";
    case "active":
    default:
      return "border-[#c4b5fd] bg-[#ede9fe] text-[#15130e]";
  }
}

export function AdminPortalClient({
  initialSession,
}: {
  initialSession: InitialSession;
}) {
  const [configured] = useState(initialSession.configured);
  const [authenticated, setAuthenticated] = useState(
    initialSession.authenticated
  );
  const [adminUsername, setAdminUsername] = useState<string | null>(
    initialSession.username
  );

  // Login form state
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Dashboard state (initialized post-mount to keep prerendering deterministic)
  const [date, setDate] = useState<string>("");
  const [activeTab, setActiveTab] = useState<AdminTab>("seats");
  const [selectedSeatId, setSelectedSeatId] = useState<string>("1");
  const [loading, setLoading] = useState<boolean>(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [fees, setFees] = useState<FeeSettingsRecord>({
    sixHourFee: DEFAULT_FEE_SCHEDULE.sixHourFee,
    fullDayFee: DEFAULT_FEE_SCHEDULE.fullDayFee,
    updatedAt: "",
  });
  const [plans, setPlans] = useState<Record<PlanId, BookingPlan> | null>(null);
  const [notificationLogs, setNotificationLogs] = useState<
    NotificationLogRecord[]
  >([]);
  const [notificationProvider, setNotificationProvider] = useState<{
    configured: boolean;
    activeProvider: string;
  }>({ configured: false, activeProvider: "none" });
  const [dispatchPreviewText, setDispatchPreviewText] = useState<string | null>(
    null
  );
  const [bulkReminders, setBulkReminders] = useState<
    Array<{
      bookingId: string;
      registrationNumber: string;
      seatId: string;
      studentName: string;
      phone: string;
      balance: number;
      status: string;
      message: string;
    }>
  >([]);
  const [preparingBulkReminders, setPreparingBulkReminders] = useState(false);
  const [notifyingBookingId, setNotifyingBookingId] = useState<string | null>(
    null
  );
  const [waStatus, setWaStatus] = useState<{
    configured: boolean;
    connected: boolean;
    phoneNumberId: string;
    apiVersion: string;
    displayPhoneNumber?: string | null;
    verifiedName?: string | null;
    qualityRating?: string | null;
    templates?: {
      booking: string | null;
      feePaid: string | null;
      feeReminder: string | null;
    };
    error?: string | null;
  } | null>(null);
  const [waChecking, setWaChecking] = useState(false);
  const [waTesting, setWaTesting] = useState(false);
  const [testWaPhone, setTestWaPhone] = useState("");
  const [bookings, setBookings] = useState<SeatBookingRecord[]>([]);
  const [seatOverrides, setSeatOverrides] = useState<SeatOverrideRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditRecord[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalSeats: ALL_SEATS.length,
    activeBookingsCount: 0,
    occupiedSeatsCount: 0,
    checkedInCount: 0,
    maintenanceCount: 0,
    collectedAmount: 0,
    pendingAmount: 0,
    paidCount: 0,
    pendingCount: 0,
  });

  // Fee Tariff Form
  const [fee6hInput, setFee6hInput] = useState<string>("500");
  const [feeFullInput, setFeeFullInput] = useState<string>("800");
  const [savingFees, setSavingFees] = useState(false);

  // Search & filters
  const [rosterSearch, setRosterSearch] = useState("");
  const [feeFilter, setFeeFilter] = useState<
    "all" | "due" | "paid" | "waived"
  >("all");
  const [rosterStatusFilter, setRosterStatusFilter] = useState<
    "live" | "checked-in" | "active" | "cancelled" | "all"
  >("live");

  // Seat Maintenance Input
  const [maintenanceNote, setMaintenanceNote] = useState("");
  const [updatingSeatId, setUpdatingSeatId] = useState<string | null>(null);

  // Quick Assign Booking Form (in selected seat drawer)
  const [assignName, setAssignName] = useState("");
  const [assignPhone, setAssignPhone] = useState("");
  const [assignPlan, setAssignPlan] = useState<PlanId>("6-hour");
  const [assignStartHour, setAssignStartHour] = useState<number>(OPEN_HOUR);
  const [assignSeatStatus, setAssignSeatStatus] =
    useState<BookingSeatStatus>("checked-in");
  const [assignFeeStatus, setAssignFeeStatus] = useState<FeeStatus>("paid");
  const [assignCustomPrice, setAssignCustomPrice] = useState<string>("");
  const [assignAmountPaid, setAssignAmountPaid] = useState<string>("");
  const [assignNotes, setAssignNotes] = useState("");
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  // Edit existing booking drawer
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);
  const [editSeatId, setEditSeatId] = useState<string>("");
  const [editStudentName, setEditStudentName] = useState<string>("");
  const [editPhone, setEditPhone] = useState<string>("");
  const [editPrice, setEditPrice] = useState<string>("");
  const [editAmountPaid, setEditAmountPaid] = useState<string>("");
  const [editFeeStatus, setEditFeeStatus] = useState<FeeStatus>("pending");
  const [editSeatStatus, setEditSeatStatus] =
    useState<BookingSeatStatus>("active");
  const [editNotes, setEditNotes] = useState<string>("");
  const [savingBookingId, setSavingBookingId] = useState<string | null>(null);

  const showToast = useCallback(
    (type: "success" | "error", message: string) => {
      setToast({ type, message });
    },
    []
  );

  const applyDashboardPayload = useCallback(
    (data: {
      fees: FeeSettingsRecord;
      plans: Record<PlanId, BookingPlan>;
      notificationLogs?: NotificationLogRecord[];
      notificationProvider?: { configured: boolean; activeProvider: string };
      bookings: SeatBookingRecord[];
      seatOverrides: SeatOverrideRecord[];
      auditLogs: AdminAuditRecord[];
      stats: DashboardStats;
    }) => {
      setFees(data.fees);
      setFee6hInput(String(data.fees.sixHourFee));
      setFeeFullInput(String(data.fees.fullDayFee));
      setPlans(data.plans);
      if (data.notificationProvider) {
        setNotificationProvider(data.notificationProvider);
      }
      setNotificationLogs(
        Array.isArray(data.notificationLogs) ? data.notificationLogs : []
      );
      setBookings(Array.isArray(data.bookings) ? data.bookings : []);
      setSeatOverrides(
        Array.isArray(data.seatOverrides) ? data.seatOverrides : []
      );
      setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
      setStats(data.stats);
    },
    []
  );

  const loadDashboard = useCallback(
    async (targetDate?: string) => {
      if (!authenticated) return;
      const activeDate = targetDate || date || getTodayDateString();
      setLoading(true);
      try {
        const res = await fetch(
          `/api/admin/dashboard?date=${encodeURIComponent(activeDate)}`,
          { cache: "no-store" }
        );
        if (res.status === 401) {
          setAuthenticated(false);
          setAdminUsername(null);
          setAuthError("Admin session expired. Please sign in again.");
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          showToast("error", data.error || "Failed to load admin data.");
          return;
        }
        if (!date) setDate(activeDate);
        applyDashboardPayload(data);
      } catch {
        showToast("error", "Network error loading admin dashboard.");
      } finally {
        setLoading(false);
      }
    },
    [applyDashboardPayload, authenticated, date, showToast]
  );

  useEffect(() => {
    if (!authenticated) return;
    let cancelled = false;
    const targetDate = date || getTodayDateString();

    fetch(`/api/admin/dashboard?date=${encodeURIComponent(targetDate)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (cancelled) return;
        if (!date) setDate(targetDate);
        if (res.status === 401) {
          setAuthenticated(false);
          setAdminUsername(null);
          setAuthError("Admin session expired. Please sign in again.");
          return;
        }
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          showToast("error", data.error || "Failed to load admin data.");
          return;
        }
        applyDashboardPayload(data);
      })
      .catch(() => {
        if (!cancelled) {
          showToast("error", "Network error loading admin dashboard.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [applyDashboardPayload, authenticated, date, showToast]);

  // Load Meta WhatsApp Cloud API verification status in the Fee Reminders tab
  useEffect(() => {
    if (!authenticated || activeTab !== "fees") return;
    let cancelled = false;

    const loadStatus = async () => {
      try {
        const res = await fetch("/api/admin/whatsapp", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled) setWaStatus(data);
      } catch {
        // Silent status check failure
      }
    };

    void loadStatus();
    return () => {
      cancelled = true;
    };
  }, [activeTab, authenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: loginUser, password: loginPass }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Authentication failed.");
        return;
      }
      setAuthenticated(true);
      setAdminUsername(data.username);
      setLoginPass("");
      setAuthError(null);
    } catch {
      setAuthError("Unable to reach authentication server.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
    } finally {
      setAuthenticated(false);
      setAdminUsername(null);
      setBookings([]);
      setAuditLogs([]);
      setToast(null);
    }
  };

  const handleSaveFeeSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFees(true);
    try {
      const res = await fetch("/api/admin/fees", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sixHourFee: Number(fee6hInput),
          fullDayFee: Number(feeFullInput),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "Failed to update fees.");
        return;
      }
      showToast("success", data.message || "Library fee tariff updated.");
      await loadDashboard(date);
    } catch {
      showToast("error", "Network error saving fee tariff.");
    } finally {
      setSavingFees(false);
    }
  };

  const handlePrepareBulkReminders = async () => {
    const activeDate = date || getTodayDateString();
    setPreparingBulkReminders(true);
    try {
      const res = await fetch("/api/admin/fees/remind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: activeDate }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "Could not send fee reminders.");
        return;
      }
      setBulkReminders(Array.isArray(data.reminders) ? data.reminders : []);
      showToast(
        data.autoSent > 0 || data.count === 0 ? "success" : "error",
        data.message || "Fee reminders processed."
      );
      await loadDashboard(activeDate);
    } catch {
      showToast("error", "Network error sending WhatsApp fee reminders.");
    } finally {
      setPreparingBulkReminders(false);
    }
  };

  const handleCheckWhatsApp = async () => {
    setWaChecking(true);
    try {
      const res = await fetch("/api/admin/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "check" }),
        cache: "no-store",
      });
      const data = await res.json();
      setWaStatus(data);
      if (data.connected) {
        showToast(
          "success",
          `Meta Cloud API connected${
            data.displayPhoneNumber ? ` (${data.displayPhoneNumber})` : ""
          }.`
        );
      } else {
        showToast(
          "error",
          data.error || "Meta WhatsApp Cloud API not configured."
        );
      }
    } catch {
      showToast("error", "Could not reach /api/admin/whatsapp.");
    } finally {
      setWaChecking(false);
    }
  };

  const handleSendTestWhatsApp = async (mode: "hello_world" | "text") => {
    if (!testWaPhone.trim()) {
      showToast("error", "Enter a 10-digit WhatsApp test number first.");
      return;
    }
    setWaTesting(true);
    try {
      const res = await fetch("/api/admin/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test",
          phone: testWaPhone.trim(),
          mode,
        }),
        cache: "no-store",
      });
      const data = await res.json();
      if (data.status) setWaStatus(data.status);
      if (data.testResult?.ok) {
        showToast("success", `Test message sent to ${data.testResult.phone}.`);
      } else {
        showToast(
          "error",
          data.testResult?.detail || "Meta test message failed."
        );
      }
    } catch {
      showToast("error", "Network error sending Meta test message.");
    } finally {
      setWaTesting(false);
    }
  };

  const handleToggleMaintenance = async (
    seatId: string,
    targetStatus: "open" | "maintenance"
  ) => {
    setUpdatingSeatId(seatId);
    try {
      const res = await fetch(
        `/api/admin/seats/${encodeURIComponent(seatId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: targetStatus,
            note: targetStatus === "maintenance" ? maintenanceNote : "",
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "Failed to update seat status.");
        return;
      }
      setMaintenanceNote("");
      showToast("success", data.message);
      await loadDashboard(date);
    } catch {
      showToast("error", "Network error updating physical seat status.");
    } finally {
      setUpdatingSeatId(null);
    }
  };

  const handleQuickPatchBooking = async (
    bookingId: string,
    patch: Record<string, unknown>,
    successMsg?: string
  ) => {
    setSavingBookingId(bookingId);
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(bookingId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "Update failed.");
        return;
      }
      showToast("success", successMsg || data.message || "Booking updated.");
      setDispatchPreviewText(data.notification?.message ?? null);
      setEditingBookingId(null);
      await loadDashboard(date);
    } catch {
      showToast("error", "Network error updating booking.");
    } finally {
      setSavingBookingId(null);
    }
  };

  const handleResendNotification = async (
    bookingId: string,
    eventType?: NotificationEventType
  ) => {
    setNotifyingBookingId(bookingId);
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(bookingId)}/notify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(eventType ? { eventType } : {}),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "Could not send notification.");
        return;
      }
      setDispatchPreviewText(data.notification?.message ?? null);
      showToast(
        data.notification?.status === "sent" ? "success" : "error",
        data.message || "WhatsApp dispatch processed."
      );
      await loadDashboard(date);
    } catch {
      showToast("error", "Network error sending WhatsApp message.");
    } finally {
      setNotifyingBookingId(null);
    }
  };

  const handleAdminAssignSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeDate = date || getTodayDateString();
    setAssignSubmitting(true);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seatId: selectedSeatId,
          studentName: assignName,
          phone: assignPhone,
          planId: assignPlan,
          startHour: assignPlan === "6-hour" ? assignStartHour : OPEN_HOUR,
          date: activeDate,
          seatStatus: assignSeatStatus,
          feeStatus: assignFeeStatus,
          customPrice:
            assignCustomPrice.trim() !== ""
              ? Number(assignCustomPrice)
              : undefined,
          amountPaid:
            assignAmountPaid.trim() !== ""
              ? Number(assignAmountPaid)
              : undefined,
          notes: assignNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "Could not assign seat.");
        return;
      }
      setAssignName("");
      setAssignPhone("");
      setAssignCustomPrice("");
      setAssignAmountPaid("");
      setAssignNotes("");
      setDispatchPreviewText(data.notification?.message ?? null);
      showToast("success", data.message || `Assigned Seat ${selectedSeatId}.`);
      await loadDashboard(date);
    } catch {
      showToast("error", "Network error assigning seat.");
    } finally {
      setAssignSubmitting(false);
    }
  };

  const startEditingBooking = (b: SeatBookingRecord) => {
    setEditingBookingId(b.id);
    setEditSeatId(b.seatId);
    setEditStudentName(b.studentName);
    setEditPhone(b.phone);
    setEditPrice(String(b.price));
    setEditAmountPaid(String(b.amountPaid));
    setEditFeeStatus(b.feeStatus);
    setEditSeatStatus(b.seatStatus);
    setEditNotes(b.notes ?? "");
  };

  const maintenanceBySeat = useMemo(() => {
    const map = new Map<string, SeatOverrideRecord>();
    for (const o of seatOverrides) {
      map.set(o.seatId, o);
    }
    return map;
  }, [seatOverrides]);

  const liveBookingsBySeat = useMemo(() => {
    const map = new Map<string, SeatBookingRecord[]>();
    for (const b of bookings) {
      if (b.seatStatus === "cancelled") continue;
      const list = map.get(b.seatId) ?? [];
      list.push(b);
      map.set(b.seatId, list);
    }
    return map;
  }, [bookings]);

  const selectedSeatMeta = SEAT_MAP.get(selectedSeatId);
  const selectedSeatMaintenance = maintenanceBySeat.get(selectedSeatId) ?? null;
  const selectedSeatBookings = liveBookingsBySeat.get(selectedSeatId) ?? [];

  const leftSeats = useMemo(
    () => ALL_SEATS.filter((s) => s.wing === "left"),
    []
  );
  const rightRows = useMemo(
    () =>
      [1, 2, 3, 4, 5, 6].map((row) => ({
        row,
        front: ALL_SEATS.filter(
          (s) => s.wing === "right" && s.rowNumber === row && s.side === "front"
        ),
        back: ALL_SEATS.filter(
          (s) => s.wing === "right" && s.rowNumber === row && s.side === "back"
        ),
      })),
    []
  );

  const filteredFeeBookings = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (b.seatStatus === "cancelled") return false;
      if (feeFilter === "due") {
        if (b.feeStatus !== "pending" && b.feeStatus !== "partial") return false;
      } else if (feeFilter === "paid" && b.feeStatus !== "paid") {
        return false;
      } else if (feeFilter === "waived" && b.feeStatus !== "waived") {
        return false;
      }
      if (!q) return true;
      return (
        b.studentName.toLowerCase().includes(q) ||
        b.registrationNumber?.toLowerCase().includes(q) ||
        b.seatId.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q)
      );
    });
  }, [bookings, feeFilter, rosterSearch]);

  const filteredRosterBookings = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (rosterStatusFilter === "live") {
        if (b.seatStatus === "cancelled") return false;
      } else if (rosterStatusFilter !== "all") {
        if (b.seatStatus !== rosterStatusFilter) return false;
      }
      if (!q) return true;
      return (
        b.studentName.toLowerCase().includes(q) ||
        b.registrationNumber?.toLowerCase().includes(q) ||
        b.seatId.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q)
      );
    });
  }, [bookings, rosterSearch, rosterStatusFilter]);

  const currentPlanPrice = plans
    ? plans[assignPlan].price
    : assignPlan === "6-hour"
      ? fees.sixHourFee
      : fees.fullDayFee;

  // =========================================================
  // RENDER 1: SEPARATE HARDENED ADMIN LOGIN GATE
  // =========================================================
  if (!authenticated) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
        <div className="glass-pod overflow-hidden rounded-[24px] p-7 sm:p-8">
          <div className="mb-6 flex items-center justify-between gap-3 border-b border-[#e5dec8] pb-5">
            <VidyaLogo size="sm" showSubtitle />
            <span className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[#0e7a51]/25 bg-[#e9f0e6] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0e7a51]">
              <Lock className="h-3 w-3" />
              Admin Gate
            </span>
          </div>

          <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#15130e]">
            Restricted Admin Portal
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#6d6554]">
            Isolated management console for library fees, student fee ledgers,
            and 45-seat status control. Protected by HMAC-signed HttpOnly
            sessions and rate limiting.
          </p>

          {!configured && (
            <div className="mt-5 rounded-[14px] border border-[#b3261e]/30 bg-[#fde8e8] p-3.5 text-xs text-[#9b1c1c]">
              <p className="font-semibold">Admin Credentials Not Configured</p>
              <p className="mt-1 leading-relaxed">
                Set{" "}
                <code className="font-mono-code rounded bg-white/80 px-1">
                  ADMIN_USERNAME
                </code>
                ,{" "}
                <code className="font-mono-code rounded bg-white/80 px-1">
                  ADMIN_PASSWORD
                </code>{" "}
                and{" "}
                <code className="font-mono-code rounded bg-white/80 px-1">
                  ADMIN_SESSION_SECRET
                </code>{" "}
                in <code className="font-mono-code">.env.local</code>.
              </p>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-[14px] border border-[#b3261e]/30 bg-[#fde8e8] p-3 text-xs text-[#9b1c1c]"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="font-mono-code mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6d6554]"
              >
                Admin Username
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                required
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                placeholder="Enter admin username"
                className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-3.5 py-2.5 text-sm text-[#15130e] placeholder:text-[#8a8170] focus:border-[#15130e] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="font-mono-code mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6d6554]"
              >
                Admin Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] py-2.5 pl-3.5 pr-10 text-sm text-[#15130e] placeholder:text-[#8a8170] focus:border-[#15130e] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-2.5 cursor-pointer rounded-md p-1 text-[#6d6554] hover:text-[#15130e]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authLoading || !configured}
              className="btn-neon-horizon font-display inline-flex w-full cursor-pointer items-center justify-center gap-2 px-5 py-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {authLoading ? "Verifying Credentials…" : "Unlock Admin Desk"}
              </span>
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-[#e5dec8] pt-4 text-[11px] text-[#8a8170]">
            <span className="font-mono-code">5-try lockout • SameSite=Strict</span>
            <Link
              href="/"
              className="font-display font-semibold text-[#15130e] underline-offset-4 hover:underline"
            >
              Public Site →
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // =========================================================
  // RENDER 2: AUTHENTICATED ADMIN OPERATIONS PORTAL
  // =========================================================
  const renderAdminSeatTile = (seatId: string) => {
    const maint = maintenanceBySeat.get(seatId);
    const list = liveBookingsBySeat.get(seatId) ?? [];
    const primary = list[0] ?? null;
    const isSelected = selectedSeatId === seatId;
    const isCheckedIn = list.some((b) => b.seatStatus === "checked-in");
    const hasPendingFee = list.some(
      (b) => b.feeStatus === "pending" || b.feeStatus === "partial"
    );

    return (
      <button
        key={seatId}
        type="button"
        onClick={() => {
          setSelectedSeatId(seatId);
          setEditingBookingId(null);
        }}
        className={`flex min-h-[68px] cursor-pointer flex-col justify-between rounded-[14px] border p-2.5 text-left transition-all ${
          isSelected
            ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7] shadow-[0_10px_22px_-10px_rgba(21,19,14,0.5)]"
            : maint
              ? "border-[#b7791f]/40 bg-[#fef3c7]/70 text-[#78350f] hover:border-[#b7791f]"
              : primary
                ? "border-[#c4b5fd] bg-[#ede9fe]/80 text-[#15130e] hover:border-[#8b5cf6]"
                : "border-[#e5dec8] bg-[#fffdf7] text-[#15130e] hover:border-[#15130e]"
        }`}
      >
        <div className="flex w-full items-center justify-between gap-1">
          <span className="font-mono-code text-[11px] font-bold">
            #{seatId}
          </span>
          {maint ? (
            <span className="font-mono-code rounded-full bg-[#fde68a] px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[#78350f]">
              Maint
            </span>
          ) : primary ? (
            <span
              className={`font-mono-code rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                isCheckedIn
                  ? "bg-[#0e7a51] text-white"
                  : hasPendingFee
                    ? "bg-[#fde8e8] text-[#9b1c1c]"
                    : "bg-[#e9f0e6] text-[#0e7a51]"
              }`}
            >
              {isCheckedIn ? "In" : hasPendingFee ? "Due" : "Paid"}
            </span>
          ) : (
            <span
              className={`font-mono-code rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                isSelected
                  ? "bg-[#2c2921] text-[#8fd3b0]"
                  : "bg-[#eae5dd] text-[#6d6554]"
              }`}
            >
              Free
            </span>
          )}
        </div>

        <div
          className={`mt-1.5 w-full truncate text-[11px] font-medium ${
            isSelected
              ? "text-[#efe9dc]"
              : maint
                ? "text-[#92400e]"
                : primary
                  ? "text-[#15130e]"
                  : "text-[#8a8170]"
          }`}
        >
          {maint
            ? maint.note || "Maintenance"
            : primary
              ? list.length > 1
                ? `${primary.studentName} (+${list.length - 1})`
                : primary.studentName
              : "Open Seat"}
        </div>
      </button>
    );
  };

  return (
    <div className="min-h-dvh pb-14">
      {/* Top Isolated Admin Console Header */}
      <header className="sticky top-0 z-40 border-b border-[#e5dec8] bg-[#fffdf7]/90 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10">
          <div className="flex items-center gap-3">
            <VidyaLogo size="sm" />
            <div className="hidden h-6 w-px bg-[#e5dec8] sm:block" />
            <div className="flex items-center gap-2">
              <span className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[#0e7a51]/25 bg-[#e9f0e6] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0e7a51]">
                <ShieldCheck className="h-3 w-3" />
                Isolated Admin Desk
              </span>
              {adminUsername && (
                <span className="font-mono-code hidden text-[11px] text-[#6d6554] md:inline">
                  Signed in: <strong className="text-[#15130e]">{adminUsername}</strong>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Filter Bookings Date"
              value={date}
              onChange={(e) => setDate(e.target.value || getTodayDateString())}
              className="rounded-full border border-[#d9d4c8] bg-[#f6f1e7] px-3.5 py-1.5 text-xs font-medium text-[#15130e] focus:border-[#15130e] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => loadDashboard(date)}
              className="btn-glass-solarium font-display inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-neon-horizon font-display inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs font-semibold"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Lock Portal</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1320px] px-4 pt-6 sm:px-6 lg:px-10">
        {toast && (
          <div
            role="status"
            className={`mb-5 flex items-center justify-between gap-3 rounded-[16px] border px-4 py-3 text-xs font-medium ${
              toast.type === "success"
                ? "border-[#0e7a51]/30 bg-[#e9f0e6] text-[#0e7a51]"
                : "border-[#b3261e]/30 bg-[#fde8e8] text-[#9b1c1c]"
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
            <div className="flex items-center gap-3">
              {dispatchPreviewText && (
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(dispatchPreviewText);
                  }}
                  className="font-display inline-flex cursor-pointer items-center gap-1 underline"
                >
                  <Copy className="h-3 w-3" />
                  <span>Copy Message</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setToast(null);
                  setDispatchPreviewText(null);
                }}
                className="font-mono-code cursor-pointer text-[11px] underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* KPI Cards */}
        <section className="mb-6 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="glass-pod rounded-[18px] p-4 sm:p-5">
            <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a8170]">
              Seat Occupancy ({date})
            </span>
            <div className="font-display mt-1.5 text-2xl font-bold text-[#15130e]">
              {stats.occupiedSeatsCount} / {stats.totalSeats}
            </div>
            <p className="mt-1 text-xs text-[#0e7a51]">
              {stats.checkedInCount} checked-in • {stats.activeBookingsCount} slots
            </p>
          </div>

          <div className="glass-pod rounded-[18px] p-4 sm:p-5">
            <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a8170]">
              Fees Collected
            </span>
            <div className="font-display mt-1.5 text-2xl font-bold text-[#0e7a51]">
              ₹{stats.collectedAmount.toLocaleString("en-IN")}
            </div>
            <p className="mt-1 text-xs text-[#6d6554]">
              {stats.paidCount} settled booking{stats.paidCount === 1 ? "" : "s"}
            </p>
          </div>

          <div className="glass-pod rounded-[18px] p-4 sm:p-5">
            <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a8170]">
              Pending Fee Dues
            </span>
            <div className="font-display mt-1.5 text-2xl font-bold text-[#9b1c1c]">
              ₹{stats.pendingAmount.toLocaleString("en-IN")}
            </div>
            <p className="mt-1 text-xs text-[#6d6554]">
              {stats.pendingCount} pending / partial
            </p>
          </div>

          <div className="glass-pod rounded-[18px] p-4 sm:p-5">
            <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a8170]">
              Live Plan Rates
            </span>
            <div className="font-display mt-1.5 text-xl font-bold text-[#15130e]">
              ₹{fees.sixHourFee} / ₹{fees.fullDayFee}
            </div>
            <p className="mt-1 text-xs text-[#6d6554]">
              {stats.maintenanceCount} seat{stats.maintenanceCount === 1 ? "" : "s"} under maintenance
            </p>
          </div>
        </section>

        {/* Admin Mode Switcher */}
        <nav
          aria-label="Admin Sections"
          className="mb-6 flex flex-wrap items-center gap-2"
        >
          {(
            [
              { id: "seats", label: "Student Seats & Status (45)", icon: Armchair },
              { id: "fees", label: "Fee Tariffs & Ledger", icon: Banknote },
              { id: "roster", label: "Student Roster", icon: ClipboardList },
              { id: "security", label: "Security & Audit Log", icon: ShieldCheck },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`font-display inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all ${
                  active
                    ? "border-[#15130e] bg-[#15130e] text-[#f6f1e7]"
                    : "border-[#d9d4c8] bg-[#fffdf7] text-[#6d6554] hover:border-[#15130e] hover:text-[#15130e]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: STUDENT SEATS & STATUS */}
        {activeTab === "seats" && (
          <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Left 8 cols: 45-Seat Interactive Floor Control */}
            <div className="glass-pod rounded-[20px] p-5 sm:p-6 lg:col-span-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#e5dec8] pb-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#15130e]">
                    Hall Seat Status Controller (1–45)
                  </h2>
                  <p className="text-xs text-[#6d6554]">
                    Click any seat to check in students, update fee collection,
                    reassign seats, or toggle maintenance.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[10px]">
                  <span className="font-mono-code rounded-full bg-[#e9f0e6] px-2.5 py-1 font-semibold text-[#0e7a51]">
                    In / Paid
                  </span>
                  <span className="font-mono-code rounded-full bg-[#fde8e8] px-2.5 py-1 font-semibold text-[#9b1c1c]">
                    Fee Due
                  </span>
                  <span className="font-mono-code rounded-full bg-[#fde68a] px-2.5 py-1 font-semibold text-[#78350f]">
                    Maint
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
                <div className="space-y-2.5 md:col-span-4">
                  <div className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6d6554]">
                    Left Wall (Seats 35–45)
                  </div>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-1">
                    {leftSeats.map((s) => renderAdminSeatTile(s.id))}
                  </div>
                </div>

                <div className="space-y-3 md:col-span-8">
                  <div className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6d6554]">
                    Right Wing (Seats 1–34)
                  </div>
                  {rightRows.map(({ row, front, back }) => (
                    <div
                      key={row}
                      className="rounded-[16px] border border-[#e5dec8] bg-[#f6f1e7] p-3"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="font-display text-xs font-semibold text-[#15130e]">
                          {row === 1 ? "Row 1 (Main Door • 2+2)" : `Row ${row} (3+3)`}
                        </span>
                        <span className="font-mono-code text-[10px] text-[#6d6554]">
                          {row === 1 ? "Seats 1–4" : `6 Seats`}
                        </span>
                      </div>
                      <div className="space-y-2">
                        <div
                          className={`grid gap-2 ${
                            row === 1 ? "grid-cols-2" : "grid-cols-3"
                          }`}
                        >
                          {front.map((s) => renderAdminSeatTile(s.id))}
                        </div>
                        <div className="h-px bg-[#e5dec8]" />
                        <div
                          className={`grid gap-2 ${
                            row === 1 ? "grid-cols-2" : "grid-cols-3"
                          }`}
                        >
                          {back.map((s) => renderAdminSeatTile(s.id))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right 4 cols: Selected Seat Management Drawer */}
            <aside className="glass-pod sticky top-20 space-y-5 rounded-[20px] p-5 sm:p-6 lg:col-span-4">
              <div className="border-b border-[#e5dec8] pb-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a8170]">
                    Managing Seat
                  </span>
                  <span
                    className={`font-mono-code rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                      selectedSeatMaintenance
                        ? "bg-[#fde68a] text-[#78350f]"
                        : selectedSeatBookings.length > 0
                          ? "bg-[#ede9fe] text-[#15130e]"
                          : "bg-[#e9f0e6] text-[#0e7a51]"
                    }`}
                  >
                    {selectedSeatMaintenance
                      ? "Maintenance"
                      : selectedSeatBookings.length > 0
                        ? `${selectedSeatBookings.length} Booked`
                        : "Open"}
                  </span>
                </div>
                <h3 className="font-display mt-1 text-2xl font-bold text-[#15130e]">
                  Seat {selectedSeatId}
                </h3>
                <p className="text-xs text-[#6d6554]">
                  {selectedSeatMeta?.label}
                </p>
              </div>

              {/* Physical Seat Maintenance Toggle */}
              <div className="rounded-[14px] border border-[#e5dec8] bg-[#f6f1e7] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display inline-flex items-center gap-1.5 text-xs font-semibold text-[#15130e]">
                    <Wrench className="h-3.5 w-3.5 text-[#6d6554]" />
                    Physical Seat Status
                  </span>
                  {selectedSeatMaintenance ? (
                    <button
                      type="button"
                      disabled={updatingSeatId === selectedSeatId}
                      onClick={() =>
                        handleToggleMaintenance(selectedSeatId, "open")
                      }
                      className="font-display cursor-pointer rounded-full bg-[#0e7a51] px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      Re-open Seat
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={updatingSeatId === selectedSeatId}
                      onClick={() =>
                        handleToggleMaintenance(selectedSeatId, "maintenance")
                      }
                      className="font-display cursor-pointer rounded-full border border-[#b7791f]/40 bg-[#fef3c7] px-3 py-1 text-[11px] font-semibold text-[#78350f]"
                    >
                      Set Maintenance
                    </button>
                  )}
                </div>
                {!selectedSeatMaintenance ? (
                  <input
                    type="text"
                    value={maintenanceNote}
                    onChange={(e) => setMaintenanceNote(e.target.value)}
                    placeholder="Optional note (e.g. Power socket repair)"
                    className="mt-2.5 w-full rounded-lg border border-[#d9d4c8] bg-[#fffdf7] px-3 py-1.5 text-xs text-[#15130e] placeholder:text-[#8a8170] focus:border-[#15130e] focus:outline-none"
                  />
                ) : (
                  <p className="mt-1.5 text-xs text-[#92400e]">
                    Blocked from public booking: {selectedSeatMaintenance.note}
                  </p>
                )}
              </div>

              {/* Existing Student Allocations on Selected Seat */}
              {selectedSeatBookings.length > 0 && (
                <div className="space-y-3">
                  <p className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a8170]">
                    Active Student Allocations ({selectedSeatBookings.length})
                  </p>

                  {selectedSeatBookings.map((b) => {
                    const isEditing = editingBookingId === b.id;
                    return (
                      <div
                        key={b.id}
                        className="rounded-[14px] border border-[#d9d4c8] bg-[#f6f1e7] p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-display text-sm font-bold text-[#15130e]">
                              {b.studentName}
                            </p>
                            {b.registrationNumber && (
                              <p className="font-mono-code text-[10px] font-semibold text-[#0e7a51]">
                                {b.registrationNumber}
                              </p>
                            )}
                            <p className="text-[11px] text-[#6d6554]">
                              {b.timingLabel} • {b.planLabel}
                            </p>
                            {b.phone && (
                              <p className="text-[11px] text-[#6d6554]">
                                {b.phone}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <span
                              className={`font-mono-code rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase ${seatStatusBadgeStyle(
                                b.seatStatus
                              )}`}
                            >
                              {b.seatStatus}
                            </span>
                            <span
                              className={`font-mono-code rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase ${feeBadgeStyle(
                                b.feeStatus
                              )}`}
                            >
                              {b.feeStatus} (₹{b.amountPaid}/₹{b.price})
                            </span>
                          </div>
                        </div>

                        {!isEditing ? (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={savingBookingId === b.id}
                              onClick={() =>
                                handleQuickPatchBooking(b.id, {
                                  seatStatus:
                                    b.seatStatus === "checked-in"
                                      ? "active"
                                      : "checked-in",
                                })
                              }
                              className="font-display inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#15130e] px-2.5 py-1 text-[11px] font-semibold text-[#f6f1e7]"
                            >
                              <UserCheck className="h-3 w-3" />
                              <span>
                                {b.seatStatus === "checked-in"
                                  ? "Mark Active"
                                  : "Check In"}
                              </span>
                            </button>

                            {b.feeStatus !== "paid" && (
                              <button
                                type="button"
                                disabled={savingBookingId === b.id}
                                onClick={() =>
                                  handleQuickPatchBooking(b.id, {
                                    feeStatus: "paid",
                                    amountPaid: b.price,
                                  })
                                }
                                className="font-display cursor-pointer rounded-full bg-[#0e7a51] px-2.5 py-1 text-[11px] font-semibold text-white"
                              >
                                Mark ₹{b.price} Paid
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={notifyingBookingId === b.id || !b.phone}
                              onClick={() =>
                                handleResendNotification(
                                  b.id,
                                  b.feeStatus === "pending" ||
                                    b.feeStatus === "partial"
                                    ? "fee_reminder"
                                    : undefined
                                )
                              }
                              className="font-display inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#0e7a51]/30 bg-[#e9f0e6] px-2.5 py-1 text-[11px] font-semibold text-[#0e7a51] disabled:opacity-40"
                            >
                              <MessageSquare className="h-3 w-3" />
                              <span>
                                {notifyingBookingId === b.id
                                  ? "Sending…"
                                  : b.feeStatus === "pending" ||
                                      b.feeStatus === "partial"
                                    ? "Send Fee Reminder"
                                    : "Send Receipt SMS"}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => startEditingBooking(b)}
                              className="font-display cursor-pointer rounded-full border border-[#d9d4c8] bg-[#fffdf7] px-2.5 py-1 text-[11px] font-semibold text-[#15130e]"
                            >
                              Edit / Move
                            </button>

                            <button
                              type="button"
                              disabled={savingBookingId === b.id}
                              onClick={() =>
                                handleQuickPatchBooking(
                                  b.id,
                                  { seatStatus: "cancelled" },
                                  `Released Seat ${b.seatId} from ${b.studentName}.`
                                )
                              }
                              className="font-display cursor-pointer rounded-full border border-[#b3261e]/30 bg-[#fde8e8] px-2.5 py-1 text-[11px] font-semibold text-[#9b1c1c]"
                            >
                              Release
                            </button>
                          </div>
                        ) : (
                          <div className="mt-3 space-y-2.5 border-t border-[#d9d4c8] pt-3">
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="font-mono-code block text-[9px] uppercase text-[#6d6554]">
                                  Seat #
                                </label>
                                <select
                                  value={editSeatId}
                                  onChange={(e) => setEditSeatId(e.target.value)}
                                  className="mt-0.5 w-full rounded-lg border border-[#d9d4c8] bg-[#fffdf7] px-2 py-1.5 text-xs"
                                >
                                  {ALL_SEATS.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      Seat {s.id}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="font-mono-code block text-[9px] uppercase text-[#6d6554]">
                                  Seat Status
                                </label>
                                <select
                                  value={editSeatStatus}
                                  onChange={(e) =>
                                    setEditSeatStatus(
                                      e.target.value as BookingSeatStatus
                                    )
                                  }
                                  className="mt-0.5 w-full rounded-lg border border-[#d9d4c8] bg-[#fffdf7] px-2 py-1.5 text-xs"
                                >
                                  <option value="active">Active</option>
                                  <option value="checked-in">Checked-In</option>
                                  <option value="cancelled">Cancelled</option>
                                </select>
                              </div>
                            </div>

                            <input
                              type="text"
                              value={editStudentName}
                              onChange={(e) =>
                                setEditStudentName(e.target.value)
                              }
                              placeholder="Student Name"
                              className="w-full rounded-lg border border-[#d9d4c8] bg-[#fffdf7] px-2.5 py-1.5 text-xs"
                            />

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="font-mono-code block text-[9px] uppercase text-[#6d6554]">
                                  Fee ₹
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={editPrice}
                                  onChange={(e) => setEditPrice(e.target.value)}
                                  className="mt-0.5 w-full rounded-lg border border-[#d9d4c8] bg-[#fffdf7] px-2 py-1.5 text-xs"
                                />
                              </div>
                              <div>
                                <label className="font-mono-code block text-[9px] uppercase text-[#6d6554]">
                                  Paid ₹
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={editAmountPaid}
                                  onChange={(e) =>
                                    setEditAmountPaid(e.target.value)
                                  }
                                  className="mt-0.5 w-full rounded-lg border border-[#d9d4c8] bg-[#fffdf7] px-2 py-1.5 text-xs"
                                />
                              </div>
                              <div>
                                <label className="font-mono-code block text-[9px] uppercase text-[#6d6554]">
                                  Fee Status
                                </label>
                                <select
                                  value={editFeeStatus}
                                  onChange={(e) =>
                                    setEditFeeStatus(
                                      e.target.value as FeeStatus
                                    )
                                  }
                                  className="mt-0.5 w-full rounded-lg border border-[#d9d4c8] bg-[#fffdf7] px-2 py-1.5 text-xs"
                                >
                                  <option value="paid">Paid</option>
                                  <option value="partial">Partial</option>
                                  <option value="pending">Pending</option>
                                  <option value="waived">Waived</option>
                                </select>
                              </div>
                            </div>

                            <input
                              type="text"
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              placeholder="Admin remarks / receipt note"
                              className="w-full rounded-lg border border-[#d9d4c8] bg-[#fffdf7] px-2.5 py-1.5 text-xs"
                            />

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={savingBookingId === b.id}
                                onClick={() =>
                                  handleQuickPatchBooking(b.id, {
                                    seatId: editSeatId,
                                    studentName: editStudentName,
                                    phone: editPhone,
                                    price: Number(editPrice),
                                    amountPaid: Number(editAmountPaid),
                                    feeStatus: editFeeStatus,
                                    seatStatus: editSeatStatus,
                                    notes: editNotes,
                                  })
                                }
                                className="font-display cursor-pointer rounded-full bg-[#15130e] px-3 py-1.5 text-[11px] font-semibold text-[#f6f1e7]"
                              >
                                Save Changes
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingBookingId(null)}
                                className="font-display cursor-pointer rounded-full border border-[#d9d4c8] px-3 py-1.5 text-[11px] font-semibold text-[#6d6554]"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Desk Quick Assign Form */}
              {!selectedSeatMaintenance && (
                <form
                  onSubmit={handleAdminAssignSeat}
                  className="space-y-3 border-t border-[#e5dec8] pt-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-code inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0e7a51]">
                      <Plus className="h-3 w-3" />
                      Assign Student to Seat {selectedSeatId}
                    </span>
                    <span className="font-mono-code text-[10px] text-[#6d6554]">
                      ₹{currentPlanPrice}
                    </span>
                  </div>

                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={assignName}
                    onChange={(e) => setAssignName(e.target.value)}
                    placeholder="Student full name"
                    className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-3 py-2 text-xs text-[#15130e] focus:border-[#15130e] focus:outline-none"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="tel"
                      required
                      minLength={10}
                      maxLength={18}
                      value={assignPhone}
                      onChange={(e) => setAssignPhone(e.target.value)}
                      placeholder="Customer Mobile * (+91...)"
                      className="rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-3 py-2 text-xs text-[#15130e] focus:border-[#15130e] focus:outline-none"
                    />
                    <select
                      value={assignPlan}
                      onChange={(e) => setAssignPlan(e.target.value as PlanId)}
                      className="rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-2.5 py-2 text-xs text-[#15130e] focus:border-[#15130e] focus:outline-none"
                    >
                      <option value="6-hour">6 Hour (₹{fees.sixHourFee})</option>
                      <option value="full-day">
                        Full Day (₹{fees.fullDayFee})
                      </option>
                    </select>
                  </div>

                  {assignPlan === "6-hour" && (
                    <select
                      value={assignStartHour}
                      onChange={(e) =>
                        setAssignStartHour(Number(e.target.value))
                      }
                      className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-3 py-2 text-xs text-[#15130e]"
                    >
                      {SIX_HOUR_START_HOURS.map((hr) => (
                        <option key={hr} value={hr}>
                          Shift: {formatTimingRange(hr, hr + 6)}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={assignSeatStatus}
                      onChange={(e) =>
                        setAssignSeatStatus(e.target.value as BookingSeatStatus)
                      }
                      className="rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-2.5 py-2 text-xs text-[#15130e]"
                    >
                      <option value="checked-in">Checked-In Now</option>
                      <option value="active">Reserved (Active)</option>
                    </select>

                    <select
                      value={assignFeeStatus}
                      onChange={(e) =>
                        setAssignFeeStatus(e.target.value as FeeStatus)
                      }
                      className="rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-2.5 py-2 text-xs text-[#15130e]"
                    >
                      <option value="paid">Fee Paid</option>
                      <option value="pending">Fee Pending</option>
                      <option value="partial">Partial Fee</option>
                      <option value="waived">Waived</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      value={assignCustomPrice}
                      onChange={(e) => setAssignCustomPrice(e.target.value)}
                      placeholder={`Custom Fee (₹${currentPlanPrice})`}
                      className="rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-3 py-2 text-xs text-[#15130e]"
                    />
                    <input
                      type="number"
                      min={0}
                      value={assignAmountPaid}
                      onChange={(e) => setAssignAmountPaid(e.target.value)}
                      placeholder="Amount Paid ₹"
                      className="rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-3 py-2 text-xs text-[#15130e]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={assignSubmitting}
                    className="btn-neon-horizon font-display w-full cursor-pointer px-4 py-2.5 text-xs font-semibold disabled:opacity-50"
                  >
                    {assignSubmitting
                      ? "Saving Seat Allocation…"
                      : `Assign Seat ${selectedSeatId}`}
                  </button>
                </form>
              )}
            </aside>
          </section>
        )}

        {/* TAB 2: FEE MANAGEMENT */}
        {activeTab === "fees" && (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Live Plan Pricing Card */}
            <form
              onSubmit={handleSaveFeeSchedule}
              className="glass-pod space-y-5 rounded-[20px] p-6 lg:col-span-4"
            >
              <div className="border-b border-[#e5dec8] pb-4">
                <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0e7a51]">
                  Global Library Tariff
                </span>
                <h2 className="font-display mt-1 text-xl font-bold text-[#15130e]">
                  Plan Fee Schedule
                </h2>
                <p className="mt-1 text-xs text-[#6d6554]">
                  Saving here updates the authoritative prices in MongoDB for
                  all public bookings (`/seats` & `/overview`).
                </p>
              </div>

              <div>
                <label
                  htmlFor="admin-6h-fee"
                  className="font-mono-code mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6d6554]"
                >
                  6 Hour Plan Fee (₹)
                </label>
                <input
                  id="admin-6h-fee"
                  type="number"
                  min={0}
                  max={100000}
                  required
                  value={fee6hInput}
                  onChange={(e) => setFee6hInput(e.target.value)}
                  className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-3.5 py-2.5 text-sm font-semibold text-[#15130e]"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-fullday-fee"
                  className="font-mono-code mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6d6554]"
                >
                  Full Day Plan Fee (₹)
                </label>
                <input
                  id="admin-fullday-fee"
                  type="number"
                  min={0}
                  max={100000}
                  required
                  value={feeFullInput}
                  onChange={(e) => setFeeFullInput(e.target.value)}
                  className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] px-3.5 py-2.5 text-sm font-semibold text-[#15130e]"
                />
              </div>

              <button
                type="submit"
                disabled={savingFees}
                className="btn-neon-horizon font-display w-full cursor-pointer px-5 py-3 text-xs font-semibold disabled:opacity-50"
              >
                {savingFees ? "Saving Tariff…" : "Update Library Fees"}
              </button>

              {fees.updatedBy && (
                <p className="font-mono-code text-[10px] text-[#8a8170]">
                  Last updated by {fees.updatedBy}
                </p>
              )}
            </form>

            {/* Student Fee Ledger */}
            <div className="glass-pod rounded-[20px] p-6 lg:col-span-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#15130e]">
                    Student Fee Collection Ledger ({date})
                  </h2>
                  <p className="text-xs text-[#6d6554]">
                    Collect dues, mark partial payments, or waive student fees.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "due", label: "Due / Pending" },
                      { id: "paid", label: "Paid" },
                      { id: "waived", label: "Waived" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFeeFilter(f.id)}
                      className={`font-display cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                        feeFilter === f.id
                          ? "bg-[#15130e] text-[#f6f1e7]"
                          : "border border-[#d9d4c8] bg-[#f6f1e7] text-[#6d6554]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative mb-4">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8a8170]" />
                <input
                  type="text"
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="Filter student name, seat #, or phone..."
                  className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] py-2 pl-9 pr-3 text-xs text-[#15130e]"
                />
              </div>

              {filteredFeeBookings.length === 0 ? (
                <div className="rounded-[14px] border border-[#e5dec8] bg-[#f6f1e7] p-6 text-center text-xs text-[#6d6554]">
                  No bookings match the current filter for {date}.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#e5dec8] text-[10px] uppercase tracking-[0.1em] text-[#8a8170]">
                        <th className="font-mono-code py-2.5 pr-3">Seat</th>
                        <th className="font-mono-code py-2.5 pr-3">Student</th>
                        <th className="font-mono-code py-2.5 pr-3">Shift</th>
                        <th className="font-mono-code py-2.5 pr-3">Fee / Paid</th>
                        <th className="font-mono-code py-2.5 pr-3">Status</th>
                        <th className="font-mono-code py-2.5 text-right">
                          Fee Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5dec8]">
                      {filteredFeeBookings.map((b) => (
                        <tr key={b.id} className="hover:bg-[#f6f1e7]/65">
                          <td className="font-mono-code py-3 pr-3 font-bold text-[#15130e]">
                            #{b.seatId}
                          </td>
                          <td className="py-3 pr-3">
                            <div className="font-semibold text-[#15130e]">
                              {b.studentName}
                            </div>
                            {b.phone && (
                              <div className="text-[11px] text-[#6d6554]">
                                {b.phone}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-3 text-[#6d6554]">
                            <div>{b.planLabel}</div>
                            <div className="text-[11px]">{b.timingLabel}</div>
                          </td>
                          <td className="font-mono-code py-3 pr-3 text-[#15130e]">
                            ₹{b.amountPaid} / ₹{b.price}
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`font-mono-code rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${feeBadgeStyle(
                                b.feeStatus
                              )}`}
                            >
                              {b.feeStatus}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {(b.feeStatus === "pending" ||
                                b.feeStatus === "partial") &&
                                b.phone && (
                                  <button
                                    type="button"
                                    disabled={notifyingBookingId === b.id}
                                    onClick={() =>
                                      handleResendNotification(
                                        b.id,
                                        "fee_reminder"
                                      )
                                    }
                                    className="font-display inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#0e7a51]/30 bg-[#e9f0e6] px-2.5 py-1 text-[11px] font-semibold text-[#0e7a51]"
                                  >
                                    <MessageSquare className="h-3 w-3" />
                                    <span>
                                      {notifyingBookingId === b.id
                                        ? "Sending…"
                                        : "Send Reminder"}
                                    </span>
                                  </button>
                                )}
                              {b.feeStatus !== "paid" && (
                                <button
                                  type="button"
                                  disabled={savingBookingId === b.id}
                                  onClick={() =>
                                    handleQuickPatchBooking(b.id, {
                                      feeStatus: "paid",
                                      amountPaid: b.price,
                                    })
                                  }
                                  className="font-display cursor-pointer rounded-full bg-[#0e7a51] px-2.5 py-1 text-[11px] font-semibold text-white"
                                >
                                  Collect ₹{b.price}
                                </button>
                              )}
                              {b.feeStatus !== "waived" && (
                                <button
                                  type="button"
                                  disabled={savingBookingId === b.id}
                                  onClick={() =>
                                    handleQuickPatchBooking(b.id, {
                                      feeStatus: "waived",
                                      amountPaid: 0,
                                    })
                                  }
                                  className="font-display cursor-pointer rounded-full border border-[#d9d4c8] bg-[#f6f1e7] px-2.5 py-1 text-[11px] font-semibold text-[#6d6554]"
                                >
                                  Waive
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSeatId(b.seatId);
                                  setActiveTab("seats");
                                  startEditingBooking(b);
                                }}
                                className="font-display cursor-pointer rounded-full border border-[#15130e] px-2.5 py-1 text-[11px] font-semibold text-[#15130e]"
                              >
                                Edit
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Meta WhatsApp Cloud API Engine & Fee Reminders */}
            <div className="glass-pod rounded-[20px] p-6 lg:col-span-12">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#e5dec8] pb-4">
                <div>
                  <h2 className="font-display inline-flex items-center gap-2 text-lg font-semibold text-[#15130e]">
                    <MessageSquare className="h-4 w-4 text-[#0e7a51]" />
                    Meta WhatsApp Cloud Reminders ({date})
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6d6554]">
                    {notificationProvider.configured
                      ? "Powered directly by Meta WhatsApp Cloud API on Vercel — no external Chrome/Render server needed."
                      : "Set WHATSAPP_CLOUD_ACCESS_TOKEN and WHATSAPP_CLOUD_PHONE_NUMBER_ID in Vercel or .env.local."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={waChecking}
                    onClick={handleCheckWhatsApp}
                    className="btn-glass-solarium font-display inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>
                      {waChecking ? "Verifying API…" : "Verify Meta API"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={preparingBulkReminders}
                    onClick={handlePrepareBulkReminders}
                    className="btn-neon-horizon font-display inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 text-xs font-semibold disabled:opacity-50"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-[#8fd3b0]" />
                    <span>
                      {preparingBulkReminders
                        ? "Sending via Meta API…"
                        : `Send All Due (${stats.pendingCount})`}
                    </span>
                  </button>
                </div>
              </div>

              {waStatus && (
                <div className="mb-4 flex flex-col items-start justify-between gap-4 rounded-[14px] border border-[#e5dec8] bg-[#f6f1e7] p-4 lg:flex-row lg:items-center">
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code font-bold text-[#15130e]">
                        Meta Graph {waStatus.apiVersion}
                      </span>
                      <span
                        className={`font-mono-code rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          waStatus.connected
                            ? "bg-[#e9f0e6] text-[#0e7a51]"
                            : waStatus.configured
                              ? "bg-[#fde8e8] text-[#9b1c1c]"
                              : "bg-[#fef3c7] text-[#92400e]"
                        }`}
                      >
                        {waStatus.connected
                          ? `Connected${
                              waStatus.displayPhoneNumber
                                ? ` (${waStatus.displayPhoneNumber})`
                                : ""
                            }`
                          : waStatus.configured
                            ? "Token / API Error"
                            : "Not Configured"}
                      </span>
                      {waStatus.verifiedName && (
                        <span className="font-mono-code rounded-full border border-[#d9d4c8] bg-white px-2 py-0.5 text-[10px] text-[#15130e]">
                          {waStatus.verifiedName}
                        </span>
                      )}
                    </div>
                    <p className="font-mono-code text-[11px] text-[#6d6554]">
                      Phone Number ID: {waStatus.phoneNumberId || "Not set"} •
                      Templates:{" "}
                      {waStatus.templates?.booking ||
                      waStatus.templates?.feePaid ||
                      waStatus.templates?.feeReminder
                        ? [
                            waStatus.templates.booking && "Booking",
                            waStatus.templates.feePaid && "FeePaid",
                            waStatus.templates.feeReminder && "Reminder",
                          ]
                            .filter(Boolean)
                            .join(", ")
                        : "24h Text Mode (no custom templates set)"}
                    </p>
                    {waStatus.error && (
                      <p className="text-[11px] text-[#9b1c1c]">
                        {waStatus.error}
                      </p>
                    )}
                  </div>

                  {waStatus.configured && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="tel"
                        value={testWaPhone}
                        onChange={(e) => setTestWaPhone(e.target.value)}
                        placeholder="Test No (e.g. 9876543210)"
                        className="font-mono-code w-48 rounded-lg border border-[#d9d4c8] bg-white px-2.5 py-1.5 text-[11px] text-[#15130e] focus:border-[#0e7a51] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={waTesting || !testWaPhone.trim()}
                        onClick={() => handleSendTestWhatsApp("hello_world")}
                        className="btn-glass-solarium font-display cursor-pointer px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50"
                      >
                        {waTesting ? "Sending…" : "Send hello_world"}
                      </button>
                      <button
                        type="button"
                        disabled={waTesting || !testWaPhone.trim()}
                        onClick={() => handleSendTestWhatsApp("text")}
                        className="btn-glass-solarium font-display cursor-pointer px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50"
                      >
                        Send Text
                      </button>
                    </div>
                  )}
                </div>
              )}

              {bulkReminders.length === 0 ? (
                <div className="rounded-[14px] border border-[#e5dec8] bg-[#f6f1e7] p-5 text-xs text-[#6d6554]">
                  Click <strong>Send Reminder</strong> next to any due student
                  above, or click <strong>Send All Due</strong> to dispatch
                  WhatsApp fee reminders via Meta Cloud API for {date}.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {bulkReminders.map((r) => (
                    <div
                      key={r.bookingId}
                      className="flex flex-col justify-between gap-3 rounded-[14px] border border-[#e5dec8] bg-[#f6f1e7] p-4 text-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-code font-bold text-[#15130e]">
                            Seat {r.seatId} • {r.registrationNumber}
                          </span>
                          <span
                            className={`font-mono-code rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              r.status === "sent"
                                ? "bg-[#e9f0e6] text-[#0e7a51]"
                                : "bg-[#fde8e8] text-[#9b1c1c]"
                            }`}
                          >
                            {r.status === "sent"
                              ? "Sent"
                              : r.status === "failed"
                                ? "Failed"
                                : "Needs API Key"}{" "}
                            • ₹{r.balance}
                          </span>
                        </div>
                        <p className="mt-1 font-semibold text-[#15130e]">
                          {r.studentName}
                        </p>
                        <p className="font-mono-code text-[11px] text-[#6d6554]">
                          {r.phone}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(r.message);
                          showToast(
                            "success",
                            `Copied reminder message for ${r.studentName}.`
                          );
                        }}
                        className="btn-glass-solarium font-display inline-flex cursor-pointer items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-semibold text-[#15130e]"
                      >
                        <Copy className="h-3 w-3" />
                        <span>Copy Reminder Text</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 3: STUDENT ROSTER */}
        {activeTab === "roster" && (
          <section className="glass-pod rounded-[20px] p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#15130e]">
                  Student Seat Roster ({date})
                </h2>
                <p className="text-xs text-[#6d6554]">
                  Manage active, checked-in, and cancelled student bookings.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  ["live", "checked-in", "active", "cancelled", "all"] as const
                ).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setRosterStatusFilter(st)}
                    className={`font-display cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-semibold capitalize ${
                      rosterStatusFilter === st
                        ? "bg-[#15130e] text-[#f6f1e7]"
                        : "border border-[#d9d4c8] bg-[#f6f1e7] text-[#6d6554]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative mb-4 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8a8170]" />
              <input
                type="text"
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                placeholder="Search student or seat..."
                className="w-full rounded-[12px] border border-[#d9d4c8] bg-[#f6f1e7] py-2 pl-9 pr-3 text-xs text-[#15130e]"
              />
            </div>

            {filteredRosterBookings.length === 0 ? (
              <div className="rounded-[14px] border border-[#e5dec8] bg-[#f6f1e7] p-6 text-center text-xs text-[#6d6554]">
                No student allocations match this filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e5dec8] text-[10px] uppercase tracking-[0.1em] text-[#8a8170]">
                      <th className="font-mono-code py-2.5 pr-3">Seat</th>
                      <th className="font-mono-code py-2.5 pr-3">Student</th>
                      <th className="font-mono-code py-2.5 pr-3">Timing</th>
                      <th className="font-mono-code py-2.5 pr-3">Seat Status</th>
                      <th className="font-mono-code py-2.5 pr-3">Fee Status</th>
                      <th className="font-mono-code py-2.5 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5dec8]">
                    {filteredRosterBookings.map((b) => (
                      <tr key={b.id} className="hover:bg-[#f6f1e7]/65">
                        <td className="font-mono-code py-3 pr-3 font-bold text-[#15130e]">
                          Seat {b.seatId}
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-[#15130e]">
                            {b.studentName}
                          </div>
                          <div className="font-mono-code text-[10px] font-semibold text-[#0e7a51]">
                            {b.registrationNumber || "—"}
                          </div>
                          <div className="text-[11px] text-[#6d6554]">
                            {b.phone || "No phone"}
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-[#6d6554]">
                          {b.timingLabel} • ₹{b.price}
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`font-mono-code rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${seatStatusBadgeStyle(
                              b.seatStatus
                            )}`}
                          >
                            {b.seatStatus}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`font-mono-code rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${feeBadgeStyle(
                              b.feeStatus
                            )}`}
                          >
                            {b.feeStatus} (₹{b.amountPaid}/₹{b.price})
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {b.seatStatus !== "cancelled" && (
                              <button
                                type="button"
                                disabled={savingBookingId === b.id}
                                onClick={() =>
                                  handleQuickPatchBooking(b.id, {
                                    seatStatus:
                                      b.seatStatus === "checked-in"
                                        ? "active"
                                        : "checked-in",
                                  })
                                }
                                className="font-display cursor-pointer rounded-full bg-[#15130e] px-2.5 py-1 text-[11px] font-semibold text-[#f6f1e7]"
                              >
                                {b.seatStatus === "checked-in"
                                  ? "Set Active"
                                  : "Check In"}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSeatId(b.seatId);
                                setActiveTab("seats");
                                startEditingBooking(b);
                              }}
                              className="font-display cursor-pointer rounded-full border border-[#d9d4c8] bg-[#fffdf7] px-2.5 py-1 text-[11px] font-semibold text-[#15130e]"
                            >
                              Manage
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 4: SECURITY & AUDIT LOG */}
        {activeTab === "security" && (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="glass-pod space-y-4 rounded-[20px] p-6 lg:col-span-4">
              <span className="font-mono-code text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0e7a51]">
                Hardened Controls Active
              </span>
              <h2 className="font-display text-xl font-bold text-[#15130e]">
                Security Posture
              </h2>
              <ul className="space-y-2.5 text-xs text-[#6d6554]">
                <li className="rounded-[12px] border border-[#e5dec8] bg-[#f6f1e7] p-3">
                  <strong className="text-[#15130e]">
                    Isolated Admin Surface:
                  </strong>{" "}
                  Unlinked from public nav/footer with{" "}
                  <code className="font-mono-code">noindex</code> and{" "}
                  <code className="font-mono-code">X-Frame-Options: DENY</code>.
                </li>
                <li className="rounded-[12px] border border-[#e5dec8] bg-[#f6f1e7] p-3">
                  <strong className="text-[#15130e]">
                    Signed HttpOnly Session:
                  </strong>{" "}
                  HMAC-SHA256 verified token in{" "}
                  <code className="font-mono-code">SameSite=Strict</code> cookie
                  + same-origin CSRF check on mutations.
                </li>
                <li className="rounded-[12px] border border-[#e5dec8] bg-[#f6f1e7] p-3">
                  <strong className="text-[#15130e]">
                    Brute-Force Lockout:
                  </strong>{" "}
                  5 failed login attempts per IP trigger a 15-minute cooldown.
                </li>
                <li className="rounded-[12px] border border-[#e5dec8] bg-[#f6f1e7] p-3">
                  <strong className="text-[#15130e]">
                    Public DELETE Locked:
                  </strong>{" "}
                  Public visitors cannot release bookings or modify fees;{" "}
                  <code className="font-mono-code">DELETE /api/bookings</code>{" "}
                  requires an active Admin Session.
                </li>
              </ul>
            </div>

            <div className="glass-pod rounded-[20px] p-6 lg:col-span-8">
              <h2 className="font-display mb-4 text-lg font-semibold text-[#15130e]">
                Recent Admin & Security Audit Trail
              </h2>
              {auditLogs.length === 0 ? (
                <div className="rounded-[14px] border border-[#e5dec8] bg-[#f6f1e7] p-6 text-center text-xs text-[#6d6554]">
                  No audit entries recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#e5dec8] text-[10px] uppercase tracking-[0.1em] text-[#8a8170]">
                        <th className="font-mono-code py-2.5 pr-3">Time</th>
                        <th className="font-mono-code py-2.5 pr-3">Event</th>
                        <th className="font-mono-code py-2.5 pr-3">Actor / IP</th>
                        <th className="font-mono-code py-2.5">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5dec8]">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-[#f6f1e7]/65">
                          <td className="font-mono-code whitespace-nowrap py-2.5 pr-3 text-[11px] text-[#6d6554]">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`font-mono-code rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                log.severity === "warning"
                                  ? "bg-[#fde8e8] text-[#9b1c1c]"
                                  : "bg-[#eae5dd] text-[#15130e]"
                              }`}
                            >
                              {log.action}
                            </span>
                          </td>
                          <td className="font-mono-code py-2.5 pr-3 text-[11px] text-[#15130e]">
                            {log.actor} • {log.ip}
                          </td>
                          <td className="py-2.5 text-[#6d6554]">
                            {log.details}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Notification Dispatch Log (Registration & Fee Paid Messages) */}
            <div className="glass-pod rounded-[20px] p-6 lg:col-span-12">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#e5dec8] pb-4">
                <div>
                  <h2 className="font-display inline-flex items-center gap-2 text-lg font-semibold text-[#15130e]">
                    <MessageSquare className="h-4 w-4 text-[#0e7a51]" />
                    Meta WhatsApp Cloud Dispatch Log
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6d6554]">
                    Automatic registration numbers, booking confirmations & fee
                    reminders sent via Meta WhatsApp Cloud API.
                  </p>
                </div>
                <span
                  className={`font-mono-code rounded-full border px-3 py-1 text-[10px] font-semibold uppercase ${
                    notificationProvider.configured
                      ? "border-[#0e7a51]/25 bg-[#e9f0e6] text-[#0e7a51]"
                      : "border-[#b7791f]/30 bg-[#fef3c7] text-[#92400e]"
                  }`}
                >
                  {notificationProvider.configured
                    ? "Meta Cloud API Configured"
                    : "Set WHATSAPP_CLOUD_ACCESS_TOKEN"}
                </span>
              </div>

              {notificationLogs.length === 0 ? (
                <div className="rounded-[14px] border border-[#e5dec8] bg-[#f6f1e7] p-6 text-center text-xs text-[#6d6554]">
                  No registration or fee confirmation messages recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#e5dec8] text-[10px] uppercase tracking-[0.1em] text-[#8a8170]">
                        <th className="font-mono-code py-2.5 pr-3">Reg No.</th>
                        <th className="font-mono-code py-2.5 pr-3">
                          Student / Mobile
                        </th>
                        <th className="font-mono-code py-2.5 pr-3">Event</th>
                        <th className="font-mono-code py-2.5 pr-3">Status</th>
                        <th className="font-mono-code py-2.5">Message</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5dec8]">
                      {notificationLogs.map((n) => (
                        <tr key={n.id} className="hover:bg-[#f6f1e7]/65">
                          <td className="font-mono-code py-2.5 pr-3 font-bold text-[#0e7a51]">
                            {n.registrationNumber}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="font-semibold text-[#15130e]">
                              {n.studentName} (Seat {n.seatId})
                            </div>
                            <div className="font-mono-code text-[11px] text-[#6d6554]">
                              {n.phone}
                            </div>
                          </td>
                          <td className="font-mono-code py-2.5 pr-3 text-[11px] text-[#15130e]">
                            {n.eventType}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`font-mono-code rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                n.status === "sent"
                                  ? "bg-[#e9f0e6] text-[#0e7a51]"
                                  : n.status === "failed"
                                    ? "bg-[#fde8e8] text-[#9b1c1c]"
                                    : "bg-[#eae5dd] text-[#6d6554]"
                              }`}
                            >
                              {n.status} ({n.channel})
                            </span>
                          </td>
                          <td className="max-w-md py-2.5 text-[11px] text-[#6d6554]">
                            {n.message}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
