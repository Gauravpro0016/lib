export type PlanId = "6-hour" | "full-day";
export type FeeStatus = "paid" | "pending" | "partial" | "waived";
export type BookingSeatStatus =
  | "active"
  | "checked-in"
  | "pending_payment"
  | "cancelled";
export type PhysicalSeatStatus = "open" | "maintenance";
export type PaymentGatewayStatus =
  | "PENDING"
  | "COMPLETED"
  | "FAILED"
  | "EXPIRED";
export type NotificationEventType = "booking_confirmed" | "fee_paid";
export type NotificationDeliveryStatus = "sent" | "queued_local" | "failed";

export interface BookingPlan {
  id: PlanId;
  name: string;
  price: number;
  durationLabel: string;
  durationHours: number;
  description: string;
}

export interface FeeSettingsRecord {
  sixHourFee: number;
  fullDayFee: number;
  updatedAt: string;
  updatedBy?: string;
}

export interface SeatOverrideRecord {
  seatId: string;
  status: PhysicalSeatStatus;
  note: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface LibrarySeat {
  id: string;
  seatNumber: number;
  wing: "left" | "right";
  rowNumber: number;
  side: "wall" | "front" | "back";
  position: number;
  label: string;
}

export interface SeatBookingRecord {
  id: string;
  registrationNumber: string;
  seatId: string;
  studentName: string;
  phone: string;
  planId: PlanId;
  planLabel: string;
  price: number;
  amountPaid: number;
  feeStatus: FeeStatus;
  seatStatus: BookingSeatStatus;
  paymentProvider?: "phonepe" | "counter";
  paymentOrderId?: string;
  paymentRef?: string;
  notificationStatus?: NotificationDeliveryStatus;
  notificationChannel?: string;
  notes?: string;
  date: string;
  startHour: number;
  endHour: number;
  timingLabel: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PaymentTransactionRecord {
  id: string;
  merchantOrderId: string;
  registrationNumber?: string;
  bookingId: string;
  seatId: string;
  studentName: string;
  phone: string;
  date: string;
  timingLabel: string;
  planId: PlanId;
  amountRupees: number;
  amountPaise: number;
  mode: "v2" | "v1";
  env: "sandbox" | "production";
  status: PaymentGatewayStatus;
  gatewayOrderId?: string;
  gatewayTransactionId?: string;
  gatewayState?: string;
  paymentMode?: string;
  verifiedBy?: "webhook" | "status_api" | "admin";
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationLogRecord {
  id: string;
  registrationNumber: string;
  bookingId: string;
  seatId: string;
  studentName: string;
  phone: string;
  eventType: NotificationEventType;
  channel: string;
  status: NotificationDeliveryStatus;
  message: string;
  providerResponse?: string;
  createdAt: string;
}

export interface AdminAuditRecord {
  id: string;
  action: string;
  actor: string;
  ip: string;
  target?: string;
  details: string;
  severity: "info" | "warning";
  createdAt: string;
}

export const OPEN_HOUR = 8; // 8:00 AM
export const CLOSE_HOUR = 22; // 10:00 PM

export const DEFAULT_FEE_SCHEDULE = {
  sixHourFee: 500,
  fullDayFee: 800,
} as const;

export function buildBookingPlans(fees?: {
  sixHourFee?: number;
  fullDayFee?: number;
}): Record<PlanId, BookingPlan> {
  const sixHourFee =
    typeof fees?.sixHourFee === "number" && Number.isFinite(fees.sixHourFee)
      ? fees.sixHourFee
      : DEFAULT_FEE_SCHEDULE.sixHourFee;
  const fullDayFee =
    typeof fees?.fullDayFee === "number" && Number.isFinite(fees.fullDayFee)
      ? fees.fullDayFee
      : DEFAULT_FEE_SCHEDULE.fullDayFee;

  return {
    "6-hour": {
      id: "6-hour",
      name: "6 Hour Plan",
      price: sixHourFee,
      durationLabel: "6 Hours",
      durationHours: 6,
      description: "Any 6-hour shift between 8:00 AM and 10:00 PM",
    },
    "full-day": {
      id: "full-day",
      name: "Full Day Plan",
      price: fullDayFee,
      durationLabel: "Full Day (8 AM – 10 PM)",
      durationHours: 14,
      description: "Complete access from 8:00 AM to 10:00 PM",
    },
  };
}

export const BOOKING_PLANS: Record<PlanId, BookingPlan> = buildBookingPlans();

export const SIX_HOUR_START_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16] as const;

export function formatHour(hour24: number): string {
  const normalized = ((hour24 % 24) + 24) % 24;
  const suffix = normalized >= 12 ? "PM" : "AM";
  const hour12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${hour12}:00 ${suffix}`;
}

export function formatTimingRange(startHour: number, endHour: number): string {
  return `${formatHour(startHour)} – ${formatHour(endHour)}`;
}

export function doTimingsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function normalizeCustomerPhone(rawInput: string): {
  valid: boolean;
  e164: string;
  local10: string;
  waDigits: string;
} {
  const cleaned = rawInput.replace(/[\s\-().]/g, "").trim();
  const digitsOnly = cleaned.replace(/^\+/, "");

  if (!/^\d{10,15}$/.test(digitsOnly)) {
    return { valid: false, e164: "", local10: "", waDigits: "" };
  }

  // Standard 10-digit Indian mobile number (starts 6-9)
  if (/^[6-9]\d{9}$/.test(digitsOnly)) {
    return {
      valid: true,
      e164: `+91${digitsOnly}`,
      local10: digitsOnly,
      waDigits: `91${digitsOnly}`,
    };
  }

  // Indian number with leading 0 (11 digits)
  if (/^0[6-9]\d{9}$/.test(digitsOnly)) {
    const local10 = digitsOnly.slice(1);
    return {
      valid: true,
      e164: `+91${local10}`,
      local10,
      waDigits: `91${local10}`,
    };
  }

  // Indian number with 91 country code
  if (/^91[6-9]\d{9}$/.test(digitsOnly)) {
    const local10 = digitsOnly.slice(2);
    return {
      valid: true,
      e164: `+${digitsOnly}`,
      local10,
      waDigits: digitsOnly,
    };
  }

  // General valid E.164 international mobile number
  return {
    valid: true,
    e164: `+${digitsOnly}`,
    local10: digitsOnly.slice(-10),
    waDigits: digitsOnly,
  };
}

// Build canonical 45 seats matching the 3D library floor plan 1-to-1:
// - Right Wing (from Main Door forward): Seats 1 to 34 (Row 1 = 2+2=4, Rows 2..6 = 5 x 6=30)
// - Left Wing (along Left Wall from Billing Counter to Bathroom): Seats 35 to 45 (11 seats)
function buildAllSeats(): LibrarySeat[] {
  const seats: LibrarySeat[] = [];
  let num = 1;

  for (let row = 1; row <= 6; row++) {
    const seatsPerSide = row === 1 ? 2 : 3;
    for (let pos = 1; pos <= seatsPerSide; pos++) {
      const seatNumber = num++;
      seats.push({
        id: String(seatNumber),
        seatNumber,
        wing: "right",
        rowNumber: row,
        side: "front",
        position: pos,
        label: `Seat ${seatNumber} • Right Row ${row} (Front)`,
      });
    }
    for (let pos = 1; pos <= seatsPerSide; pos++) {
      const seatNumber = num++;
      seats.push({
        id: String(seatNumber),
        seatNumber,
        wing: "right",
        rowNumber: row,
        side: "back",
        position: pos,
        label: `Seat ${seatNumber} • Right Row ${row} (Back)`,
      });
    }
  }

  for (let i = 1; i <= 11; i++) {
    const seatNumber = num++; // 35..45
    seats.push({
      id: String(seatNumber),
      seatNumber,
      wing: "left",
      rowNumber: i,
      side: "wall",
      position: i,
      label: `Seat ${seatNumber} • Left Side Wall`,
    });
  }

  return seats;
}

export const ALL_SEATS: LibrarySeat[] = buildAllSeats();
export const SEAT_MAP = new Map<string, LibrarySeat>(
  ALL_SEATS.map((s) => [s.id, s])
);
