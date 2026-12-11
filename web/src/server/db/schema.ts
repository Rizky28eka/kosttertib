import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  char,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type { HandoverItem, NotificationType } from "@kosttertib/shared";

export const roleEnum = pgEnum("role", ["owner", "manager", "technician", "tenant", "prospect"]);
export const roomStatusEnum = pgEnum("room_status", ["available", "occupied", "maintenance"]);
export const contractStatusEnum = pgEnum("contract_status", ["active", "ended"]);
export const depositStatusEnum = pgEnum("deposit_status", ["held", "returned", "forfeited"]);
export const invoiceStatusEnum = pgEnum("invoice_status", ["unpaid", "paid", "cancelled"]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "confirmed", "rejected"]);
export const paymentMethodEnum = pgEnum("payment_method", ["transfer", "cash", "online"]);
export const ticketStatusEnum = pgEnum("ticket_status", ["open", "in_progress", "done"]);
export const ticketCategoryEnum = pgEnum("ticket_category", [
  "water",
  "electric",
  "furniture",
  "internet",
  "cleanliness",
  "other",
]);
export const announcementKindEnum = pgEnum("announcement_kind", ["announcement", "rule"]);

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const organizations = pgTable("organizations", {
  id: id(),
  name: varchar("name", { length: 120 }).notNull(),
  /** Kode kos untuk pendaftaran calon penghuni. */
  slug: varchar("slug", { length: 60 }).notNull().unique(),
  /** Denda keterlambatan per hari (rupiah) dan batas maksimumnya; 0 = tanpa denda. */
  lateFeePerDay: integer("late_fee_per_day").notNull().default(0),
  lateFeeCap: integer("late_fee_cap").notNull().default(0),
  /** Tarif per kWh dan per m3 untuk tagihan berbasis meter; 0 = pakai nominal tetap kontrak. */
  electricityRate: integer("electricity_rate").notNull().default(0),
  waterRate: integer("water_rate").notNull().default(0),
  /** Uang muka pemesanan kamar dan lama kamar ditahan menunggu pembayarannya. */
  bookingDp: integer("booking_dp").notNull().default(0),
  bookingHoldHours: integer("booking_hold_hours").notNull().default(24),
  createdAt: createdAt(),
});

export const users = pgTable(
  "users",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    email: varchar("email", { length: 200 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    role: roleEnum("role").notNull().default("prospect"),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("users_org_idx").on(t.orgId)],
);

/** Tautan masuk sosial: kunci adalah pengenal tetap penyedia (sub), bukan email (Apple bisa menyamarkan email). */
export const socialIdentities = pgTable(
  "social_identities",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: varchar("provider", { length: 20 }).notNull(),
    subject: varchar("subject", { length: 255 }).notNull(),
    email: varchar("email", { length: 200 }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("social_identities_provider_subject_uq").on(t.provider, t.subject),
    index("social_identities_user_idx").on(t.userId),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessHash: char("access_hash", { length: 64 }).notNull().unique(),
    refreshHash: char("refresh_hash", { length: 64 }).notNull().unique(),
    accessExpiresAt: timestamp("access_expires_at", { withTimezone: true }).notNull(),
    refreshExpiresAt: timestamp("refresh_expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const passwordResets = pgTable("password_resets", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: char("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    email: varchar("email", { length: 200 }).notNull(),
    success: boolean("success").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("login_attempts_email_at_idx").on(t.email, t.at)],
);

export const properties = pgTable("properties", {
  id: id(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  name: varchar("name", { length: 120 }).notNull(),
  address: text("address").notNull().default(""),
  /** Halaman publik kamar kosong: alamat, saklar terbit, dan nomor yang boleh dihubungi. */
  publicSlug: varchar("public_slug", { length: 60 }).unique(),
  published: boolean("published").notNull().default(false),
  contactPhone: varchar("contact_phone", { length: 30 }).notNull().default(""),
  createdAt: createdAt(),
});

export const floors = pgTable(
  "floors",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    name: varchar("name", { length: 60 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("floors_property_number_uq").on(t.propertyId, t.number)],
);

export const rooms = pgTable(
  "rooms",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    number: varchar("number", { length: 20 }).notNull(),
    type: varchar("type", { length: 60 }).notNull().default("Standar"),
    priceMonthly: integer("price_monthly").notNull(),
    facilities: text("facilities")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    status: roomStatusEnum("status").notNull().default("available"),
    /** Posisi pada denah; ketiganya terisi atau ketiganya kosong. */
    floorId: uuid("floor_id").references(() => floors.id),
    gridX: integer("grid_x"),
    gridY: integer("grid_y"),
    /** Foto untuk halaman publik; rujukan ke tabel files. */
    photoFileId: uuid("photo_file_id"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("rooms_property_number_uq").on(t.propertyId, t.number),
    uniqueIndex("rooms_floor_cell_uq").on(t.floorId, t.gridX, t.gridY),
    check(
      "rooms_cell_complete",
      sql`(${t.floorId} is null) = (${t.gridX} is null) and (${t.floorId} is null) = (${t.gridY} is null)`,
    ),
    index("rooms_org_idx").on(t.orgId),
    check("rooms_price_nonneg", sql`${t.priceMonthly} >= 0`),
  ],
);

export const tenants = pgTable(
  "tenants",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    /** Akun masuk penghuni (opsional; satu akun satu penghuni). */
    userId: uuid("user_id")
      .references(() => users.id)
      .unique(),
    name: varchar("name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 30 }).notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("tenants_org_idx").on(t.orgId)],
);

export const contracts = pgTable(
  "contracts",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    /** Tanggal jatuh tempo tiap bulan (1-28). */
    dueDay: integer("due_day").notNull().default(5),
    rent: integer("rent").notNull(),
    electricity: integer("electricity").notNull().default(0),
    water: integer("water").notNull().default(0),
    internet: integer("internet").notNull().default(0),
    deposit: integer("deposit").notNull().default(0),
    depositStatus: depositStatusEnum("deposit_status").notNull().default("held"),
    status: contractStatusEnum("status").notNull().default("active"),
    /** Potongan deposit dari serah terima keluar yang disetujui penghuni. */
    depositDeducted: integer("deposit_deducted").notNull().default(0),
    /** Perpanjangan otomatis: lama satu masa (bulan), tenggang pemberitahuan, dan pengajuan berhenti. */
    autoRenew: boolean("auto_renew").notNull().default(false),
    termMonths: integer("term_months").notNull().default(0),
    renewalNoticeDays: integer("renewal_notice_days").notNull().default(30),
    stopRequestedAt: timestamp("stop_requested_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    // Satu kamar hanya boleh punya satu kontrak aktif; begitu pula satu penghuni.
    check(
      "contracts_deduction_range",
      sql`${t.depositDeducted} >= 0 and ${t.depositDeducted} <= ${t.deposit}`,
    ),
    uniqueIndex("contracts_one_active_room")
      .on(t.roomId)
      .where(sql`${t.status} = 'active'`),
    uniqueIndex("contracts_one_active_tenant")
      .on(t.tenantId)
      .where(sql`${t.status} = 'active'`),
    index("contracts_org_idx").on(t.orgId),
    check("contracts_dates", sql`${t.endDate} > ${t.startDate}`),
    check("contracts_due_day", sql`${t.dueDay} between 1 and 28`),
    check(
      "contracts_amounts",
      sql`${t.rent} >= 0 and ${t.electricity} >= 0 and ${t.water} >= 0 and ${t.internet} >= 0 and ${t.deposit} >= 0`,
    ),
  ],
);

export const invoices = pgTable(
  "invoices",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    contractId: uuid("contract_id")
      .notNull()
      .references(() => contracts.id),
    /** "YYYY-MM". */
    period: char("period", { length: 7 }).notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    rent: integer("rent").notNull(),
    electricity: integer("electricity").notNull().default(0),
    water: integer("water").notNull().default(0),
    internet: integer("internet").notNull().default(0),
    lateFee: integer("late_fee").notNull().default(0),
    discount: integer("discount").notNull().default(0),
    total: integer("total").notNull(),
    status: invoiceStatusEnum("status").notNull().default("unpaid"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    // Menjamin tagihan bulanan dibuat tepat sekali per kontrak (kamar) per bulan.
    uniqueIndex("invoices_contract_period_uq").on(t.contractId, t.period),
    index("invoices_org_period_idx").on(t.orgId, t.period),
    check("invoices_period_fmt", sql`${t.period} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`),
    check(
      "invoices_total",
      sql`${t.total} = ${t.rent} + ${t.electricity} + ${t.water} + ${t.internet}`,
    ),
  ],
);

export const files = pgTable("files", {
  id: id(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  uploaderId: uuid("uploader_id")
    .notNull()
    .references(() => users.id),
  mime: varchar("mime", { length: 100 }).notNull(),
  size: integer("size").notNull(),
  path: text("path").notNull(),
  createdAt: createdAt(),
});

export const payments = pgTable(
  "payments",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id),
    amount: integer("amount").notNull(),
    method: paymentMethodEnum("method").notNull().default("transfer"),
    proofFileId: uuid("proof_file_id").references(() => files.id),
    status: paymentStatusEnum("status").notNull().default("pending"),
    /** Nominal sama dengan sisa tagihan saat diajukan (pencocokan otomatis). */
    autoMatched: boolean("auto_matched").notNull().default(false),
    note: text("note").notNull().default(""),
    /** Kosong untuk pembayaran dari penyedia pembayaran (webhook). */
    submittedBy: uuid("submitted_by").references(() => users.id),
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("payments_invoice_idx").on(t.invoiceId),
    check("payments_amount_pos", sql`${t.amount} > 0`),
  ],
);

export const tickets = pgTable(
  "tickets",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    roomId: uuid("room_id").references(() => rooms.id),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    assignedTo: uuid("assigned_to").references(() => users.id),
    title: varchar("title", { length: 160 }).notNull(),
    description: text("description").notNull().default(""),
    category: ticketCategoryEnum("category").notNull().default("other"),
    status: ticketStatusEnum("status").notNull().default("open"),
    photoFileId: uuid("photo_file_id").references(() => files.id),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("tickets_org_status_idx").on(t.orgId, t.status),
    index("tickets_assignee_idx").on(t.assignedTo),
  ],
);

export const announcements = pgTable("announcements", {
  id: id(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  kind: announcementKindEnum("kind").notNull().default("announcement"),
  title: varchar("title", { length: 160 }).notNull(),
  body: text("body").notNull(),
  pinned: boolean("pinned").notNull().default(false),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => users.id),
  createdAt: createdAt(),
});

/** Append-only: pemicu di basis data menolak UPDATE, DELETE, dan TRUNCATE (lihat migrasi). */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    actorId: uuid("actor_id").references(() => users.id),
    action: varchar("action", { length: 80 }).notNull(),
    entity: varchar("entity", { length: 60 }).notNull(),
    entityId: varchar("entity_id", { length: 80 }).notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_org_at_idx").on(t.orgId, t.at)],
);

export const adjustmentKindEnum = pgEnum("adjustment_kind", ["waive_late_fee", "discount"]);
export const adjustmentStatusEnum = pgEnum("adjustment_status", [
  "pending",
  "approved",
  "rejected",
]);

/** Keringanan atas tagihan; berlaku hanya setelah disetujui orang lain (pemilik). */
export const adjustments = pgTable(
  "adjustments",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id),
    kind: adjustmentKindEnum("kind").notNull(),
    amount: integer("amount").notNull(),
    reason: text("reason").notNull(),
    status: adjustmentStatusEnum("status").notNull().default("pending"),
    requestedBy: uuid("requested_by")
      .notNull()
      .references(() => users.id),
    decidedBy: uuid("decided_by").references(() => users.id),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("adjustments_invoice_idx").on(t.invoiceId),
    check("adjustments_amount_pos", sql`${t.amount} > 0`),
  ],
);

export const meterKindEnum = pgEnum("meter_kind", ["electricity", "water"]);

export const meterReadings = pgTable(
  "meter_readings",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id),
    kind: meterKindEnum("kind").notNull(),
    period: char("period", { length: 7 }).notNull(),
    /** Angka meter kumulatif (kWh atau m3). */
    reading: integer("reading").notNull(),
    recordedBy: uuid("recorded_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("meter_room_kind_period_uq").on(t.roomId, t.kind, t.period),
    check("meter_reading_nonneg", sql`${t.reading} >= 0`),
  ],
);

export const expenses = pgTable(
  "expenses",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id),
    /** Kosong = biaya bersama properti, dibagi rata ke semua kamar. */
    roomId: uuid("room_id").references(() => rooms.id),
    category: varchar("category", { length: 60 }).notNull(),
    amount: integer("amount").notNull(),
    spentOn: date("spent_on", { mode: "string" }).notNull(),
    note: text("note").notNull().default(""),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    index("expenses_org_date_idx").on(t.orgId, t.spentOn),
    check("expenses_amount_pos", sql`${t.amount} > 0`),
  ],
);

/** Kejadian webhook yang sudah diproses; kunci unik membuat pemrosesan idempoten. */
/** Satu permintaan bayar online (QRIS). id dipakai sebagai order_id ke penyedia. */
export const paymentIntents = pgTable(
  "payment_intents",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id),
    provider: varchar("provider", { length: 20 }).notNull(),
    amount: integer("amount").notNull(),
    status: varchar("status", { length: 20 }).$type<"pending" | "paid" | "expired">().notNull(),
    method: varchar("method", { length: 10 }).$type<"qris" | "va">().notNull().default("qris"),
    qrString: text("qr_string"),
    bank: varchar("bank", { length: 20 }),
    vaNumber: varchar("va_number", { length: 60 }),
    transactionId: varchar("transaction_id", { length: 100 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    // Paling banyak satu transaksi berjalan per tagihan.
    uniqueIndex("payment_intents_one_pending")
      .on(t.invoiceId)
      .where(sql`${t.status} = 'pending'`),
  ],
);

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: id(),
    provider: varchar("provider", { length: 30 }).notNull(),
    eventKey: varchar("event_key", { length: 200 }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("webhook_events_uq").on(t.provider, t.eventKey)],
);

/** Catatan notifikasi keluar; unik per (jenis, kunci) agar pengingat tidak terkirim ganda. */
export const notificationLog = pgTable(
  "notification_log",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    channel: varchar("channel", { length: 20 }).notNull(),
    dedupeKey: varchar("dedupe_key", { length: 200 }).notNull(),
    status: varchar("status", { length: 20 }).notNull(),
    error: text("error"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("notification_dedupe_uq").on(t.channel, t.dedupeKey)],
);

/** Notifikasi untuk satu pengguna. `inApp` salah: hanya dikirim lewat kanal lain. */
export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    type: varchar("type", { length: 20 }).$type<NotificationType>().notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    body: text("body").notNull(),
    link: varchar("link", { length: 200 }).notNull(),
    dedupeKey: varchar("dedupe_key", { length: 200 }).notNull(),
    inApp: boolean("in_app").notNull().default(true),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("notifications_dedupe_uq").on(t.userId, t.dedupeKey),
    index("notifications_user_idx").on(t.userId, t.createdAt),
  ],
);

/** Antrean kirim ke luar aplikasi; diproses worker agar kegagalan bisa dicoba ulang. */
export const notificationDeliveries = pgTable(
  "notification_deliveries",
  {
    id: id(),
    notificationId: uuid("notification_id")
      .notNull()
      .references(() => notifications.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    channel: varchar("channel", { length: 10 }).$type<"push" | "email">().notNull(),
    status: varchar("status", { length: 10 })
      .$type<"pending" | "sent" | "failed" | "skipped">()
      .notNull()
      .default("pending"),
    attempts: integer("attempts").notNull().default(0),
    error: text("error"),
    createdAt: createdAt(),
  },
  (t) => [index("notification_deliveries_status_idx").on(t.status)],
);

export const notificationPreferences = pgTable(
  "notification_preferences",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    type: varchar("type", { length: 20 }).$type<NotificationType>().notNull(),
    inApp: boolean("in_app").notNull(),
    push: boolean("push").notNull(),
    email: boolean("email").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.type] })],
);

/** Detak proses latar; dipakai pemeriksaan kesehatan. */
export const serviceHeartbeats = pgTable("service_heartbeats", {
  name: varchar("name", { length: 40 }).primaryKey(),
  beatAt: timestamp("beat_at", { withTimezone: true }).notNull(),
});

export const handoverTypeEnum = pgEnum("handover_type", ["checkin", "checkout"]);

/** Serah terima kamar; satu per jenis per kontrak, terkunci setelah disetujui penghuni. */
export const handovers = pgTable(
  "handovers",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    contractId: uuid("contract_id")
      .notNull()
      .references(() => contracts.id),
    type: handoverTypeEnum("type").notNull(),
    items: jsonb("items").$type<HandoverItem[]>().notNull(),
    deductionAmount: integer("deduction_amount").notNull().default(0),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    confirmedBy: uuid("confirmed_by").references(() => users.id),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    /** Pemilik memberlakukan potongan tanpa persetujuan penghuni. */
    overriddenBy: uuid("overridden_by").references(() => users.id),
    overriddenAt: timestamp("overridden_at", { withTimezone: true }),
    overrideReason: text("override_reason"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("handovers_contract_type_uq").on(t.contractId, t.type),
    index("handovers_org_idx").on(t.orgId),
    check("handovers_deduction_nonneg", sql`${t.deductionAmount} >= 0`),
  ],
);

export const bookingStatusEnum = pgEnum("booking_status", [
  "pending_dp",
  "confirmed",
  "expired",
  "cancelled",
  "converted",
]);

export const roomBookings = pgTable(
  "room_bookings",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id),
    applicantId: uuid("applicant_id")
      .notNull()
      .references(() => users.id),
    dpAmount: integer("dp_amount").notNull(),
    status: bookingStatusEnum("status").notNull().default("pending_dp"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    contractId: uuid("contract_id").references(() => contracts.id),
    /** Nasib uang muka bila dibatalkan setelah diterima. */
    dpOutcome: varchar("dp_outcome", { length: 12 }).$type<"forfeited" | "refund_due">(),
    createdAt: createdAt(),
  },
  (t) => [
    // Satu kamar dan satu calon hanya boleh punya satu pemesanan yang masih berjalan.
    uniqueIndex("bookings_one_open_room")
      .on(t.roomId)
      .where(sql`${t.status} in ('pending_dp', 'confirmed')`),
    uniqueIndex("bookings_one_open_applicant")
      .on(t.applicantId)
      .where(sql`${t.status} in ('pending_dp', 'confirmed')`),
    index("bookings_org_idx").on(t.orgId),
    check("bookings_dp_nonneg", sql`${t.dpAmount} >= 0`),
  ],
);

export const waitlistEntries = pgTable(
  "waitlist_entries",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    applicantId: uuid("applicant_id")
      .notNull()
      .references(() => users.id),
    /** Lebih besar didahulukan; sama besar diurutkan menurut waktu daftar. */
    priority: integer("priority").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("waitlist_property_applicant_uq").on(t.propertyId, t.applicantId)],
);

export const agreementStatusEnum = pgEnum("agreement_status", ["pending", "signed", "cancelled"]);

/** Draf kontrak digital. Isinya beku; kontrak baru dibuat saat penghuni menandatangani. */
export const agreements = pgTable(
  "agreements",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    dueDay: integer("due_day").notNull(),
    rent: integer("rent").notNull(),
    electricity: integer("electricity").notNull(),
    water: integer("water").notNull(),
    internet: integer("internet").notNull(),
    deposit: integer("deposit").notNull(),
    autoRenew: boolean("auto_renew").notNull(),
    termMonths: integer("term_months").notNull(),
    renewalNoticeDays: integer("renewal_notice_days").notNull(),
    templateVersion: varchar("template_version", { length: 20 }).notNull(),
    documentText: text("document_text").notNull(),
    documentHash: char("document_hash", { length: 64 }).notNull(),
    status: agreementStatusEnum("status").notNull().default("pending"),
    signedName: varchar("signed_name", { length: 120 }),
    signedAt: timestamp("signed_at", { withTimezone: true }),
    signedFileId: uuid("signed_file_id").references(() => files.id),
    contractId: uuid("contract_id").references(() => contracts.id),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("agreements_one_pending_room")
      .on(t.roomId)
      .where(sql`${t.status} = 'pending'`),
    uniqueIndex("agreements_one_pending_tenant")
      .on(t.tenantId)
      .where(sql`${t.status} = 'pending'`),
    index("agreements_org_idx").on(t.orgId),
  ],
);

/** Satu baris per perpanjangan; kunci unik membuat job aman diulang. */
export const contractRenewals = pgTable(
  "contract_renewals",
  {
    id: id(),
    contractId: uuid("contract_id")
      .notNull()
      .references(() => contracts.id),
    previousEndDate: date("previous_end_date", { mode: "string" }).notNull(),
    newEndDate: date("new_end_date", { mode: "string" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("renewals_contract_previous_uq").on(t.contractId, t.previousEndDate)],
);

/** Catatan permintaan subjek data (UU PDP). */
export const privacyRequests = pgTable(
  "privacy_requests",
  {
    id: id(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    type: varchar("type", { length: 10 }).notNull().$type<"export" | "erasure">(),
    status: varchar("status", { length: 10 }).notNull().$type<"completed" | "rejected">(),
    note: text("note").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("privacy_requests_org_idx").on(t.orgId)],
);
