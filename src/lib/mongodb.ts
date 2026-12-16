import { randomBytes } from "crypto";
import { Collection, Db, Filter, MongoClient, ObjectId } from "mongodb";
import {
  AdminAuditRecord,
  BookingSeatStatus,
  DEFAULT_FEE_SCHEDULE,
  FeeSettingsRecord,
  FeeStatus,
  NotificationDeliveryStatus,
  NotificationEventType,
  NotificationLogRecord,
  PhysicalSeatStatus,
  PlanId,
  SeatBookingRecord,
  SeatOverrideRecord,
} from "./seats";

export interface SeatBookingDocument {
  _id?: ObjectId;
  registrationNumber?: string;
  seatId: string;
  studentName: string;
  phone: string;
  planId: PlanId;
  planLabel: string;
  price: number;
  amountPaid?: number;
  feeStatus?: FeeStatus;
  notificationStatus?: NotificationDeliveryStatus;
  notificationChannel?: string;
  notes?: string;
  date: string;
  startHour: number;
  endHour: number;
  timingLabel: string;
  status: BookingSeatStatus;
  createdAt: Date;
  updatedAt?: Date;
}

export interface NotificationLogDocument {
  _id?: ObjectId;
  registrationNumber: string;
  bookingId: ObjectId;
  seatId: string;
  studentName: string;
  phone: string;
  eventType: NotificationEventType;
  channel: string;
  status: NotificationDeliveryStatus;
  message: string;
  providerResponse?: string;
  createdAt: Date;
}

export interface LibrarySettingsDocument {
  _id: string;
  sixHourFee: number;
  fullDayFee: number;
  updatedAt: Date;
  updatedBy: string;
}

export interface SeatOverrideDocument {
  _id?: ObjectId;
  seatId: string;
  status: PhysicalSeatStatus;
  note: string;
  updatedAt: Date;
  updatedBy: string;
}

export interface AdminAuditDocument {
  _id?: ObjectId;
  action: string;
  actor: string;
  ip: string;
  target?: string;
  details: string;
  severity: "info" | "warning";
  createdAt: Date;
}

export interface RateLimitDocument {
  _id: string;
  count: number;
  windowStart: Date;
  lockedUntil?: Date;
}

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
  var _mongoIndexesReady: boolean | undefined;
}

const DEFAULT_URI = "mongodb://127.0.0.1:27017/vidya_library";

async function getClient(): Promise<MongoClient> {
  const rawUri = process.env.MONGODB_URI?.trim() || DEFAULT_URI;
  const uri = rawUri.replace(/^["']|["']$/g, "");
  const isSrv = uri.startsWith("mongodb+srv://");

  if (!global._mongoClientPromise) {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: isSrv ? 8000 : 4000,
      connectTimeoutMS: isSrv ? 8000 : 4000,
      autoSelectFamily: false,
    });
    global._mongoClientPromise = client.connect().catch((err) => {
      global._mongoClientPromise = undefined;
      throw err;
    });
  }

  return global._mongoClientPromise;
}

export async function getDatabase(): Promise<Db> {
  const client = await getClient();
  const dbName = process.env.MONGODB_DB?.trim() || "vidya_library";
  return client.db(dbName);
}

export async function getBookingsCollection(): Promise<
  Collection<SeatBookingDocument>
> {
  const db = await getDatabase();
  const collection = db.collection<SeatBookingDocument>("bookings");

  if (!global._mongoIndexesReady) {
    await Promise.all([
      collection.createIndex({ date: 1, seatId: 1, status: 1 }),
      db
        .collection<SeatOverrideDocument>("seat_overrides")
        .createIndex({ seatId: 1 }, { unique: true }),
      db
        .collection<AdminAuditDocument>("admin_audit_logs")
        .createIndex({ createdAt: -1 }),
      db
        .collection<NotificationLogDocument>("notification_logs")
        .createIndex({ createdAt: -1 }),
      collection.createIndex({ registrationNumber: 1 }, { sparse: true }),
    ]);
    global._mongoIndexesReady = true;
  }

  return collection;
}

export async function getNotificationLogsCollection(): Promise<
  Collection<NotificationLogDocument>
> {
  const db = await getDatabase();
  return db.collection<NotificationLogDocument>("notification_logs");
}

export function generateRegistrationNumber(
  seatId: string,
  dateStr: string
): string {
  const mmdd = dateStr.replace(/-/g, "").slice(4, 8) || "0000";
  const seatTag = seatId.padStart(2, "0");
  const suffix = randomBytes(2).toString("hex").toUpperCase();
  return `VL-${mmdd}-S${seatTag}-${suffix}`;
}

export function buildLiveSeatFilter(
  date: string,
  seatId?: string
): Filter<SeatBookingDocument> {
  const base: Filter<SeatBookingDocument> = {
    date,
    status: { $in: ["active", "checked-in"] },
  };
  if (seatId) {
    return { ...base, seatId };
  }
  return base;
}

export async function getFeeSettingsCollection(): Promise<
  Collection<LibrarySettingsDocument>
> {
  const db = await getDatabase();
  return db.collection<LibrarySettingsDocument>("library_settings");
}

export async function getSeatOverridesCollection(): Promise<
  Collection<SeatOverrideDocument>
> {
  const db = await getDatabase();
  return db.collection<SeatOverrideDocument>("seat_overrides");
}

export async function getAuditLogsCollection(): Promise<
  Collection<AdminAuditDocument>
> {
  const db = await getDatabase();
  return db.collection<AdminAuditDocument>("admin_audit_logs");
}

export async function getRateLimitCollection(): Promise<
  Collection<RateLimitDocument>
> {
  const db = await getDatabase();
  return db.collection<RateLimitDocument>("admin_rate_limits");
}

export async function getLiveFeeSettings(): Promise<FeeSettingsRecord> {
  const settings = await getFeeSettingsCollection();
  const doc = await settings.findOne({ _id: "fee_schedule" });
  if (!doc) {
    return {
      sixHourFee: DEFAULT_FEE_SCHEDULE.sixHourFee,
      fullDayFee: DEFAULT_FEE_SCHEDULE.fullDayFee,
      updatedAt: new Date(0).toISOString(),
      updatedBy: "system-default",
    };
  }
  return {
    sixHourFee: doc.sixHourFee,
    fullDayFee: doc.fullDayFee,
    updatedAt: doc.updatedAt.toISOString(),
    updatedBy: doc.updatedBy,
  };
}

export function serializeBooking(doc: SeatBookingDocument): SeatBookingRecord {
  const feeStatus: FeeStatus = doc.feeStatus ?? "pending";
  const amountPaid =
    typeof doc.amountPaid === "number"
      ? doc.amountPaid
      : feeStatus === "paid"
        ? doc.price
        : 0;

  const fallbackReg = doc._id
    ? `VL-${doc._id.toString().slice(-6).toUpperCase()}`
    : "";

  return {
    id: doc._id ? doc._id.toString() : "",
    registrationNumber: doc.registrationNumber || fallbackReg,
    seatId: doc.seatId,
    studentName: doc.studentName,
    phone: doc.phone,
    planId: doc.planId,
    planLabel: doc.planLabel,
    price: doc.price,
    amountPaid,
    feeStatus,
    seatStatus: doc.status ?? "active",
    notificationStatus: doc.notificationStatus,
    notificationChannel: doc.notificationChannel,
    notes: doc.notes ?? "",
    date: doc.date,
    startHour: doc.startHour,
    endHour: doc.endHour,
    timingLabel: doc.timingLabel,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : undefined,
  };
}

export function serializeNotificationLog(
  doc: NotificationLogDocument
): NotificationLogRecord {
  return {
    id: doc._id ? doc._id.toString() : "",
    registrationNumber: doc.registrationNumber,
    bookingId: doc.bookingId.toString(),
    seatId: doc.seatId,
    studentName: doc.studentName,
    phone: doc.phone,
    eventType: doc.eventType,
    channel: doc.channel,
    status: doc.status,
    message: doc.message,
    providerResponse: doc.providerResponse,
    createdAt: doc.createdAt.toISOString(),
  };
}

export function serializeSeatOverride(
  doc: SeatOverrideDocument
): SeatOverrideRecord {
  return {
    seatId: doc.seatId,
    status: doc.status,
    note: doc.note,
    updatedAt: doc.updatedAt.toISOString(),
    updatedBy: doc.updatedBy,
  };
}

export function serializeAuditLog(doc: AdminAuditDocument): AdminAuditRecord {
  return {
    id: doc._id ? doc._id.toString() : "",
    action: doc.action,
    actor: doc.actor,
    ip: doc.ip,
    target: doc.target,
    details: doc.details,
    severity: doc.severity,
    createdAt: doc.createdAt.toISOString(),
  };
}
