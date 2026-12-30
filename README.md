# SmartQueue

A digital queue and appointment management system for colleges, built with React, TypeScript, Vite, Tailwind CSS, shadcn/ui, and Supabase.

## Features by Role

- **Student** (`/student/*`): Browse active queues, book time slots with priority categories (`normal`, `urgent`, `disabled`), track live queue position & wait times, rejoin missed slots, request special appointments, submit feedback & complaints, and receive real-time notifications.
- **Faculty** (`/faculty/*`): Create and manage queues, call next / complete / mark no-show in real time, review special appointment requests, view calendar schedules, post announcements, and view reports.
- **Super Admin** (`/admin/*`): Manage faculty accounts via the `admin-management` Edge Function, review and resolve student complaints, and view system-wide analytics.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, Framer Motion, Recharts, React Router
- **Backend / Database**: Supabase (PostgreSQL with Row Level Security, Realtime, Edge Functions)
- **Testing & Linting**: Vitest, Testing Library, Playwright, ESLint

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Variables

Configure `.env` with your Supabase project credentials:

```env
VITE_SUPABASE_URL=<your-supabase-url>
VITE_SUPABASE_PUBLISHABLE_KEY=<your-supabase-anon-key>
```

### 3. Database Migrations

Apply all SQL migrations in `supabase/migrations/` (including `20261229000000_security_hardening.sql`) to your Supabase project:

```bash
supabase db push
```

### 4. Edge Function Secrets

Before invoking `supabase/functions/seed-super-admin`, configure the following secrets in your Supabase project:

- `SEED_SECRET`: Shared secret required in the `x-seed-secret` request header
- `SUPER_ADMIN_EMAIL`: Initial super admin email
- `SUPER_ADMIN_PASSWORD`: Initial super admin password

## Available Scripts

- `npm run dev` — Start the Vite development server
- `npm run build` — Build for production
- `npm run lint` — Run ESLint
- `npm test` — Run Vitest unit tests

## Documentation

- [Bug & Vulnerability Report](docs/BUG_AND_VULNERABILITY_REPORT.md)
