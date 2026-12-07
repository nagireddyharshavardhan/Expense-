# Expense++ — AI-Powered Expense Tracker

**Live App**: https://expense-plus-plus.vercel.app

Full-stack, production-ready personal finance and expense tracking web application built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Prisma ORM + PostgreSQL**, **Better Auth**, **Vercel Blob**, **Recharts**, and **Gemini AI (Vercel AI SDK)**.

## Core Features
- **Authentication & Security**: Email + password (scrypt hashing), email verification, forgot/reset password, Google OAuth, `httpOnly` cookie sessions, Next.js `proxy.ts` route protection, rate limiting on auth & AI endpoints, strict `userId` scoping on every query, and an admin-only aggregate stats dashboard.
- **Expense Tracking & Analytics**: Full CRUD for expenses & income, custom categories with colors, recurring bills/subscriptions, monthly category budgets with 80%/100% alerts, savings goals with contribution history, search/filter/sort/pagination, CSV/PDF export, CSV import, and Recharts visualizations.
- **AI Financial Assistant**: Floating drawer + full-page copilot powered by Gemini (`@ai-sdk/google` / Vercel AI Gateway) with sanitized user-scoped context, quick prompts, persisted chat history, weekly dashboard insights, and natural-language transaction confirmation.
- **Receipt & Bank Statement Scanning**: Live camera capture (`getUserMedia`), drag-and-drop image/PDF upload, crop/rotate/retake preview, AI Vision extraction + editable review screen, private Vercel Blob storage, and multi-transaction CSV/PDF bank statement import with duplicate detection.
- **Automatic Bank Sync (Adapter Pattern)**: Pluggable provider layer (`Plaid` Sandbox/Live, `India Account Aggregator` Setu/Finvu, and built-in `Sandbox Simulator` fallback), AES-256-GCM encrypted access tokens, consent flow, manual & scheduled/webhook sync, and AI auto-categorization.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure required variables (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY`, etc.), or pull from Vercel:
   ```bash
   vercel env pull .env.local --yes
   ```
3. Push database schema and seed demo data:
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```

### Demo Credentials
- **Standard User**: `demo@expenseplusplus.app` / `DemoPass123!`
- **Admin User**: `admin@expenseplusplus.app` / `AdminPass123!`

## Testing
- **Unit Tests (Vitest)**: `npm test`
- **Typecheck**: `npm run typecheck`
- **End-to-End Tests (Playwright)**: `npm run test:e2e`

## Going Live with Real Bank Integrations
1. **Plaid (Global)**: Register in the Plaid Dashboard for Production access, set `PLAID_CLIENT_ID`, `PLAID_SECRET`, `PLAID_ENV=production`, `PLAID_WEBHOOK_SECRET`, and configure `/api/bank/webhook` in Plaid.
2. **India Account Aggregator (Setu / Finvu)**: Complete Sahamati / RBI AA FIU onboarding and configure `AA_CLIENT_ID`, `AA_CLIENT_SECRET`, and `AA_BASE_URL`.

## Deployment to Vercel
1. Link project (`vercel link`), provision Postgres & Blob storage, and set secrets (`BETTER_AUTH_SECRET`, `ENCRYPTION_KEY`, optional `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_GENERATIVE_AI_API_KEY`).
2. Set `BETTER_AUTH_URL` to your production domain (`https://your-app.vercel.app`) in Vercel Production env vars.
3. Run `npx prisma db push` (or `migrate deploy`) against the production database and deploy with `vercel --prod`.
