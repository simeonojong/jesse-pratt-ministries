import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
  pgEnum,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ── Enums ────────────────────────────────────────────────────────────────────

export const userRoleEnum = pgEnum("user_role", [
  "super_admin",
  "event_admin",
  "agent",
  "finance_officer",
  "gate_officer",
  "attendee",
]);

export const eventStatusEnum = pgEnum("event_status", [
  "draft",
  "published",
  "active",
  "completed",
  "cancelled",
  "archived",
]);

export const salesChannelEnum = pgEnum("sales_channel", [
  "online",
  "agent_existing_physical",
  "agent_new_sale",
  "box_office",
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "orange_money",
  "mtn_momo",
  "bank_transfer",
  "cash",
  "online_card",
]);

export const orderPaymentStatusEnum = pgEnum("order_payment_status", [
  "pending_verification",
  "verified",
  "agent_collected",
  "rejected",
  "cancelled",
  "refunded",
]);

export const ticketFormatEnum = pgEnum("ticket_format", [
  "digital",
  "physical_converted",
]);

export const ticketStatusEnum = pgEnum("ticket_status", [
  "pending_payment",
  "confirmed",
  "checked_in",
  "cancelled",
  "revoked",
]);

export const checkInResultEnum = pgEnum("check_in_result", [
  "admitted",
  "duplicate_blocked",
  "unpaid_blocked",
  "invalid_blocked",
  "cancelled_blocked",
]);

export const remittanceStatusEnum = pgEnum("remittance_status", [
  "pending",
  "verified",
  "rejected",
  "clarification_requested",
]);

export const allocationActionEnum = pgEnum("allocation_action", [
  "initial_issue",
  "increase",
  "decrease",
  "return",
  "transfer_in",
  "transfer_out",
]);

export const supporterCategoryEnum = pgEnum("supporter_category", [
  "first_time",
  "returning",
  "frequent",
  "vip",
  "sponsor",
  "partner",
  "subscriber",
]);

export const messageChannelEnum = pgEnum("message_channel", [
  "whatsapp",
  "sms",
  "email",
]);

export const messageTriggerEnum = pgEnum("message_trigger", [
  "ticket_registration",
  "payment_submitted",
  "payment_approved",
  "ticket_generated",
  "event_reminder",
  "check_in",
  "post_event",
  "announcement",
]);

export const messageStatusEnum = pgEnum("message_status", [
  "queued",
  "sent",
  "failed",
]);

export const inquiryTypeEnum = pgEnum("inquiry_type", [
  "booking",
  "partnership",
  "contact",
  "volunteer",
  "merch_interest",
]);

export const inquiryStatusEnum = pgEnum("inquiry_status", [
  "new",
  "reviewed",
  "approved",
  "archived",
]);

// ── 1. Users & Sessions (RBAC) ───────────────────────────────────────────────

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull().unique(),
    phone: text("phone"),
    fullName: text("full_name").notNull(),
    avatarUrl: text("avatar_url"),
    passwordHash: text("password_hash").notNull(),
    role: userRoleEnum("role").notNull().default("attendee"),
    isActive: boolean("is_active").notNull().default(true),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("users_role_idx").on(t.role)]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)]
);

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    channel: text("channel").notNull().default("whatsapp"), // "whatsapp" | "email"
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("password_reset_tokens_user_idx").on(t.userId, t.expiresAt)]
);

// ── 2. Audience CRM (Contacts) ───────────────────────────────────────────────

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    whatsapp: text("whatsapp"),
    email: text("email"),
    supporterCategory: supporterCategoryEnum("supporter_category")
      .notNull()
      .default("first_time"),
    marketingConsent: boolean("marketing_consent").notNull().default(false),
    newsletterSubscribed: boolean("newsletter_subscribed").notNull().default(false),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("contacts_phone_unique_idx").on(t.phone),
    index("contacts_email_idx").on(t.email),
  ]
);

// ── 3. Multi-Event Management ────────────────────────────────────────────────

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    tagline: text("tagline"),
    description: text("description").notNull(),
    bannerUrl: text("banner_url"),
    eventDate: timestamp("event_date", { withTimezone: true }).notNull(),
    eventEndDate: timestamp("event_end_date", { withTimezone: true }),
    venue: text("venue").notNull(),
    city: text("city").notNull().default("Monrovia, Liberia"),
    capacity: integer("capacity").notNull().default(1000),
    status: eventStatusEnum("status").notNull().default("draft"),
    registrationOpensAt: timestamp("registration_opens_at", { withTimezone: true }),
    registrationClosesAt: timestamp("registration_closes_at", { withTimezone: true }),
    paymentInstructions: jsonb("payment_instructions")
      .$type<{
        orangeMoney?: { number: string; name: string; instructions: string };
        mtnMomo?: { number: string; name: string; instructions: string };
        bankTransfer?: { bank: string; accountName: string; accountNumber: string; instructions: string };
      }>()
      .default({}),
    admissionInstructions: text("admission_instructions"),
    createdById: uuid("created_by_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("events_status_idx").on(t.status)]
);

export const eventOfficers = pgTable(
  "event_officers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: userRoleEnum("role").notNull(),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("event_officers_unique_idx").on(t.eventId, t.userId, t.role),
    index("event_officers_user_idx").on(t.userId),
  ]
);

// ── 4. Ticket Categories ─────────────────────────────────────────────────────

export const ticketCategories = pgTable(
  "ticket_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    description: text("description"),
    priceCents: integer("price_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    inventoryLimit: integer("inventory_limit").notNull().default(500),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("ticket_categories_event_code_idx").on(t.eventId, t.code),
    index("ticket_categories_event_idx").on(t.eventId),
  ]
);

// ── 5. Agent Ticket Allocations & Audit History ──────────────────────────────

export const agentAllocations = pgTable(
  "agent_allocations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => ticketCategories.id, { onDelete: "cascade" }),
    allocatedQty: integer("allocated_qty").notNull().default(0),
    returnedQty: integer("returned_qty").notNull().default(0),
    unitPriceCents: integer("unit_price_cents").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("agent_allocations_unique_idx").on(t.eventId, t.agentId, t.categoryId),
    index("agent_allocations_agent_idx").on(t.agentId),
  ]
);

export const allocationHistory = pgTable(
  "allocation_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    allocationId: uuid("allocation_id")
      .notNull()
      .references(() => agentAllocations.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => ticketCategories.id, { onDelete: "cascade" }),
    deltaQty: integer("delta_qty").notNull(),
    action: allocationActionEnum("action").notNull(),
    reason: text("reason"),
    performedById: uuid("performed_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("allocation_history_alloc_idx").on(t.allocationId)]
);

// ── 6. Orders & Tickets ──────────────────────────────────────────────────────

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderCode: text("order_code").notNull().unique(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id),
    salesChannel: salesChannelEnum("sales_channel").notNull(),
    agentId: uuid("agent_id").references(() => users.id),
    totalAmountCents: integer("total_amount_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    paymentStatus: orderPaymentStatusEnum("payment_status").notNull(),
    paymentMethod: paymentMethodEnum("payment_method").notNull(),
    paymentReference: text("payment_reference"),
    paymentEvidenceUrl: text("payment_evidence_url"),
    saleDate: timestamp("sale_date", { withTimezone: true }).defaultNow().notNull(),
    notes: text("notes"),
    verifiedById: uuid("verified_by_id").references(() => users.id),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdById: uuid("created_by_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("orders_payment_ref_unique_idx")
      .on(t.paymentMethod, t.paymentReference)
      .where(sql`${t.paymentReference} IS NOT NULL AND ${t.paymentReference} <> ''`),
    index("orders_event_idx").on(t.eventId),
    index("orders_agent_idx").on(t.agentId),
    index("orders_status_idx").on(t.paymentStatus),
  ]
);

export const tickets = pgTable(
  "tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ticketNumber: text("ticket_number").notNull().unique(),
    secureToken: text("secure_token").notNull().unique(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => ticketCategories.id),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id),
    attendeeName: text("attendee_name").notNull(),
    attendeePhone: text("attendee_phone").notNull(),
    attendeeWhatsapp: text("attendee_whatsapp"),
    attendeeEmail: text("attendee_email"),
    priceCents: integer("price_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    ticketFormat: ticketFormatEnum("ticket_format").notNull().default("digital"),
    physicalSerial: text("physical_serial"),
    salesChannel: salesChannelEnum("sales_channel").notNull(),
    agentId: uuid("agent_id").references(() => users.id),
    status: ticketStatusEnum("status").notNull().default("pending_payment"),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
    checkedInById: uuid("checked_in_by_id").references(() => users.id),
    checkedInGate: text("checked_in_gate"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // Prevents registering the same physical ticket serial twice for an event
    uniqueIndex("tickets_event_physical_serial_unique_idx")
      .on(t.eventId, t.physicalSerial)
      .where(sql`${t.physicalSerial} IS NOT NULL AND ${t.physicalSerial} <> ''`),
    index("tickets_event_idx").on(t.eventId),
    index("tickets_agent_idx").on(t.agentId),
    index("tickets_contact_idx").on(t.contactId),
    index("tickets_status_idx").on(t.status),
  ]
);

// ── 7. Gate Check-In Logs ────────────────────────────────────────────────────

export const checkInLogs = pgTable(
  "check_in_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id),
    ticketId: uuid("ticket_id").references(() => tickets.id),
    ticketNumberScanned: text("ticket_number_scanned").notNull(),
    gateOfficerId: uuid("gate_officer_id")
      .notNull()
      .references(() => users.id),
    gateLocation: text("gate_location").notNull().default("Main Gate"),
    result: checkInResultEnum("result").notNull(),
    notes: text("notes"),
    scannedAt: timestamp("scanned_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("checkin_logs_event_idx").on(t.eventId),
    index("checkin_logs_ticket_idx").on(t.ticketId),
  ]
);

// ── 8. Agent Financial Remittances ───────────────────────────────────────────

export const agentRemittances = pgTable(
  "agent_remittances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => users.id),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    paymentMethod: paymentMethodEnum("payment_method").notNull(),
    transactionReference: text("transaction_reference"),
    paymentDate: timestamp("payment_date", { withTimezone: true }).notNull(),
    receiptUrl: text("receipt_url"),
    notes: text("notes"),
    status: remittanceStatusEnum("status").notNull().default("pending"),
    reviewedById: uuid("reviewed_by_id").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNotes: text("review_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("remittances_ref_unique_idx")
      .on(t.paymentMethod, t.transactionReference)
      .where(sql`${t.transactionReference} IS NOT NULL AND ${t.transactionReference} <> ''`),
    index("remittances_event_agent_idx").on(t.eventId, t.agentId),
    index("remittances_status_idx").on(t.status),
  ]
);

// ── 9. Automated Communications (WhatsApp & Email) ───────────────────────────

export const messageTemplates = pgTable(
  "message_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
    trigger: messageTriggerEnum("trigger").notNull(),
    channel: messageChannelEnum("channel").notNull(),
    subject: text("subject"),
    body: text("body").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("message_templates_event_trigger_idx").on(t.eventId, t.trigger)]
);

export const messageLogs = pgTable(
  "message_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id").references(() => events.id),
    contactId: uuid("contact_id").references(() => contacts.id),
    ticketId: uuid("ticket_id").references(() => tickets.id),
    channel: messageChannelEnum("channel").notNull(),
    recipient: text("recipient").notNull(),
    trigger: messageTriggerEnum("trigger").notNull(),
    subject: text("subject"),
    body: text("body").notNull(),
    provider: text("provider").notNull().default("outbox"),
    status: messageStatusEnum("status").notNull().default("queued"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("message_logs_event_idx").on(t.eventId),
    index("message_logs_status_idx").on(t.status),
  ]
);

// ── 10. Security & Audit Logs ────────────────────────────────────────────────

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => users.id),
    actorRole: text("actor_role"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    eventId: uuid("event_id").references(() => events.id),
    beforeState: jsonb("before_state"),
    afterState: jsonb("after_state"),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("audit_logs_entity_idx").on(t.entityType, t.entityId),
    index("audit_logs_actor_idx").on(t.actorId),
    index("audit_logs_created_idx").on(t.createdAt),
  ]
);

// ── 11. Public Website CMS & Expansion Modules ───────────────────────────────

export const siteContent = pgTable("site_content", {
  id: uuid("id").defaultRandom().primaryKey(),
  sectionKey: text("section_key").notNull().unique(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  body: text("body").notNull(),
  mediaUrl: text("media_url"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  updatedById: uuid("updated_by_id").references(() => users.id),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const musicReleases = pgTable("music_releases", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  releaseType: text("release_type").notNull().default("single"),
  releaseDate: text("release_date").notNull(),
  coverUrl: text("cover_url"),
  streamingLinks: jsonb("streaming_links")
    .$type<{ spotify?: string; appleMusic?: string; youtube?: string; audiomack?: string }>()
    .default({}),
  description: text("description"),
  isFeatured: boolean("is_featured").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const inquiries = pgTable(
  "inquiries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    type: inquiryTypeEnum("type").notNull(),
    fullName: text("full_name").notNull(),
    organization: text("organization"),
    email: text("email"),
    phone: text("phone").notNull(),
    eventDate: text("event_date"),
    details: text("details").notNull(),
    status: inquiryStatusEnum("status").notNull().default("new"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("inquiries_type_status_idx").on(t.type, t.status)]
);

// ── 12. Ministry Community: Feed, Projects, Donations, Chat & Automation ─────

export const ministryPosts = pgTable(
  "ministry_posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    body: text("body").notNull(),
    flyerUrl: text("flyer_url"),
    category: text("category").notNull().default("update"),
    isPinned: boolean("is_pinned").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("ministry_posts_created_idx").on(t.createdAt)]
);

export const postReactions = pgTable(
  "post_reactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    postId: uuid("post_id")
      .notNull()
      .references(() => ministryPosts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reaction: text("reaction").notNull().default("amen"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("post_reactions_unique_idx").on(t.postId, t.userId)]
);

export const ministryProjects = pgTable("ministry_projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  flyerUrl: text("flyer_url"),
  goalCents: integer("goal_cents").notNull().default(500000),
  raisedCents: integer("raised_cents").notNull().default(0),
  status: text("status").notNull().default("active"),
  targetDate: text("target_date"),
  createdById: uuid("created_by_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const donations = pgTable(
  "donations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id").references(() => ministryProjects.id, {
      onDelete: "set null",
    }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    donorName: text("donor_name").notNull(),
    donorPhone: text("donor_phone").notNull(),
    donorEmail: text("donor_email"),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    paymentMethod: paymentMethodEnum("payment_method").notNull(),
    paymentReference: text("payment_reference").notNull(),
    notes: text("notes"),
    status: text("status").notNull().default("pending"),
    verifiedById: uuid("verified_by_id").references(() => users.id),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("donations_project_idx").on(t.projectId)]
);

export const communityMessages = pgTable(
  "community_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    channel: text("channel").notNull().default("general"),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("community_messages_channel_idx").on(t.channel, t.createdAt)]
);

export const ministryResources = pgTable(
  "ministry_resources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    type: text("type").notNull(), // "video" | "publication" | "book"
    title: text("title").notNull(),
    author: text("author").notNull().default("Jesse Pratt Ministries"),
    description: text("description").notNull(),
    coverUrl: text("cover_url"),
    resourceUrl: text("resource_url").notNull(),
    publishedDate: text("published_date").notNull().default("2026"),
    isFeatured: boolean("is_featured").notNull().default(true),
    createdById: uuid("created_by_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("ministry_resources_type_idx").on(t.type)]
);

export const chatRooms = pgTable("chat_rooms", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  createdById: uuid("created_by_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const postComments = pgTable(
  "post_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    postId: uuid("post_id")
      .notNull()
      .references(() => ministryPosts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("post_comments_post_idx").on(t.postId, t.createdAt)]
);

export const testimonials = pgTable(
  "testimonials",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    authorName: text("author_name").notNull(),
    authorRole: text("author_role").notNull().default("attendee"),
    authorLocation: text("author_location").default("Monrovia, Liberia"),
    title: text("title").notNull(),
    body: text("body").notNull(),
    category: text("category").notNull().default("testimonial"), // "testimonial" | "praise_report" | "story"
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("testimonials_created_idx").on(t.createdAt)]
);

export const ticketClaims = pgTable(
  "ticket_claims",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id),
    categoryId: uuid("category_id").references(() => ticketCategories.id),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    whatsapp: text("whatsapp").notNull(),
    email: text("email").notNull(),
    physicalSerial: text("physical_serial"),
    ticketPhotoData: text("ticket_photo_data").notNull(),
    sourceRef: text("source_ref"),
    notes: text("notes"),
    status: text("status").notNull().default("pending"), // "pending" | "approved" | "rejected"
    reviewedById: uuid("reviewed_by_id").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNotes: text("review_notes"),
    generatedTicketId: uuid("generated_ticket_id").references(() => tickets.id),
    generatedUserId: uuid("generated_user_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("ticket_claims_status_idx").on(t.status, t.createdAt),
    index("ticket_claims_event_idx").on(t.eventId),
  ]
);

export const voiceParticipants = pgTable(
  "voice_participants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roomSlug: text("room_slug").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    isMuted: boolean("is_muted").notNull().default(false),
    joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
    lastPingAt: timestamp("last_ping_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("voice_participants_room_user_idx").on(t.roomSlug, t.userId),
    index("voice_participants_room_ping_idx").on(t.roomSlug, t.lastPingAt),
  ]
);

export const voiceSignals = pgTable(
  "voice_signals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roomSlug: text("room_slug").notNull(),
    fromUserId: uuid("from_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    toUserId: uuid("to_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // "offer" | "answer" | "ice"
    payload: jsonb("payload").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("voice_signals_target_idx").on(t.roomSlug, t.toUserId, t.createdAt)]
);

