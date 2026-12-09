# Jesse Pratt Digital Ecosystem

Official unified full-stack digital platform for Liberian gospel musician **Jesse Pratt**, built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Drizzle ORM**, and **PostgreSQL**.

## Unified Architecture

- **Public Website (`/`, `/events/[slug]`, `/tickets`, `/ticket/[token]`)**: Official artist homepage, biography, upcoming & historical events, music releases, online ticket purchasing (Orange Money, Lonestar MTN Mobile Money, Bank Transfer), passwordless QR ticket retrieval, booking/partnership inquiries, and newsletter signups.
- **Agent Portal (`/agent`)**: Live financial accountability dashboard (Allocated Value vs Tickets Sold vs Verified Remittance vs Outstanding Balance), Register Existing Physical Ticket Holders (zero re-charge, links physical serial to QR digital pass), Bulk CSV Registration, New Ticket Sales, and Remittance Submissions.
- **Finance Portal (`/finance`)**: Online payment verification queue, Agent remittance approval/clarification/rejection queue, Expected vs Actual Verified Revenue reconciliation, and CSV exports.
- **Gate Check-In Portal (`/gate`)**: Mobile camera QR scanner + manual Ticket/Physical Serial verification, atomic concurrency-safe duplicate prevention, attendee search, and live gate logs (no financial data exposed).
- **Central Admin Dashboard (`/admin`)**: Real-time ecosystem KPIs, multi-event creation, agent ticket allocations with audit trail, RBAC user management, Audience CRM, WhatsApp/Email delivery outbox with retry, Website CMS editor, and immutable audit logs.

## Local Setup

1. Ensure PostgreSQL is running (local instance initialized in `.pgdata` on port `5439`, or set `DATABASE_URL` in `.env.local` to any PostgreSQL/Neon database):
   ```bash
   /opt/homebrew/bin/pg_ctl -D ./.pgdata -l ./.pgdata/postgres.log -o "-p 5439 -k /tmp" start
   ```
2. Push schema & seed initial data:
   ```bash
   npm run db:push
   npm run db:seed
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Run the automated acceptance test suite:
   ```bash
   npm test
   ```

## Seeded Role Accounts (`/login`)

| Role | Email | Password | Portal |
|---|---|---|---|
| Super Admin (Jesse Pratt) | `jesse@jessepratt.org` | `Admin123!` | `/admin` |
| Event Administrator | `eventadmin@jessepratt.org` | `Event123!` | `/admin` |
| Ticket-Selling Agent 1 | `agent1@jessepratt.org` | `Agent123!` | `/agent` |
| Ticket-Selling Agent 2 | `agent2@jessepratt.org` | `Agent123!` | `/agent` |
| Finance Officer | `finance@jessepratt.org` | `Finance123!` | `/finance` |
| Gate Officer 1 | `gate1@jessepratt.org` | `Gate123!` | `/gate` |
| Gate Officer 2 | `gate2@jessepratt.org` | `Gate123!` | `/gate` |
