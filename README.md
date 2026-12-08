# LedgerFlow — Full-Stack Expense & Budget Tracker

A responsive, PWA-installable personal finance and expense tracking web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Recharts**, **Zod**, and **Prisma ORM** (SQLite by default, PostgreSQL-ready).

## Features

- **Dashboard Overview:** Live KPI cards (Total Income, Total Expenses, Net Balance with savings rate, and Monthly Budget Progress bar with >=80% warning and >100% alert states), dynamic category spending donut chart, switchable daily cash-flow / 6-month comparison charts, payment method mix, and recent transactions with quick edit/delete.
- **Transactions Management:** Add/Edit modal with Expense/Income toggle, multi-currency selection (`INR`, `USD`, `EUR`, `GBP`), recurring flag, payment methods (`UPI`, `Cash`, `Credit Card`, `Debit Card`, `Bank Transfer`, `Other`), full search, filtering (month, type, category, payment method), sorting, and **CSV export** (`/api/export`).
- **Categories & Budgets:** Create, edit, and delete custom categories with a color & Lucide icon picker, plus overall monthly budget and per-category spending limits (`/api/budgets`).
- **Safe Monetary Storage:** All amounts are stored as integer minor currency units (paise/cents) in the database to prevent floating-point drift.
- **PWA Support:** Web App Manifest (`/manifest.webmanifest`), PNG app icons, and service worker (`/sw.js`) for mobile/desktop home screen installation.
- **Sample Data & Fresh Start:** Idempotent CLI seed (`npx prisma db seed`) plus one-click **Load Sample Data** and **Start Fresh** controls in the UI.

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 + Lucide React icons
- **Charts:** Recharts
- **Validation:** Zod
- **ORM & Database:** Prisma 6 + SQLite (`file:./dev.db`) by default

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` (already preconfigured for zero-config SQLite):
   ```bash
   cp .env.example .env
   ```

3. **Run database migrations and seed sample data:**
   ```bash
   npx prisma migrate dev
   npx prisma db seed
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Switching to PostgreSQL

The Prisma schema and all queries use standard Prisma Client operations without SQLite-specific raw SQL:

1. Update `provider = "postgresql"` in `prisma/schema.prisma`.
2. Set `DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DB_NAME?schema=public"` in `.env`.
3. Run `npx prisma migrate deploy` (or `npx prisma migrate dev`) and `npx prisma db seed`.

## API Endpoints

- `GET /api/transactions`, `POST /api/transactions`
- `GET /api/transactions/[id]`, `PATCH /api/transactions/[id]`, `DELETE /api/transactions/[id]`
- `GET /api/categories`, `POST /api/categories`
- `PATCH /api/categories/[id]`, `DELETE /api/categories/[id]`
- `GET /api/budgets`, `PUT /api/budgets`
- `GET /api/summary`
- `GET /api/export` (CSV download)
- `POST /api/seed` (`{ "action": "sample" | "fresh" }`)
