# tampisawweb

**Tampisaw Natural Spring Resort** — Public Guest Website, Walk-In Queue Pre-Registration, Advance Cottage Reservation Engine, Combined Reception & Cashier Console, and Manager Administration Portal.

## Stack
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4
- **Backend & Database:** Supabase (PostgreSQL 17, Auth, Storage, Row-Level Security, GIST double-booking exclusion constraints)

## Key Modules
- **Public Website (`/`, `/cottages`, `/cottages/[slug]`):** Editorial resort showcase, natural-water spring safety advisories, filterable cottage catalogue with live public availability, live DB-driven rates & policies switcher, FAQs, and contact inquiry form.
- **Walk-In Pre-Registration (`/walk-in`):** Peak-season queue express generating unique references (`W-YYYYMMDD-xxx`), daily queue numbers, opaque QR passes, and estimated fees subject to reception verification.
- **Advance Cottage Reservations (`/reserve`):** Grouped cottage variant pills, multi-facet filters, inline pre-checkout add-ons configurator (wellness, dining, linens/equipment), persistent Sanctuary Cart, 30-minute temporary holds with database-level double-booking locks, and payment proof upload.
- **Guest Portal (`/portal`):** Reservation & queue passes, deposit proof upload, change/cancellation requests, payment acknowledgements, notifications, and profile management.
- **Reception & Cashier Desk (`/staff`):** Live occupancy & capacity alerts, walk-in queue calling & verification with guest-count recalculation, manual counter walk-in fallback, proof verification, check-in/out with cottage cleaning turnover, cashier shift open/close reconciliation, and printable payment acknowledgements.
- **Manager Admin Portal (`/admin`):** Operations & revenue reports with CSV export, configurable pricing rules engine & live simulator, peak/holiday/closure calendar, cottage & add-on inventory, live resort status & policies, CMS announcements/inquiries, staff RBAC, and immutable audit logs.

## Local Development

1. Copy `.env.example` to `.env.local` and fill in your Supabase URL & publishable key:
   ```bash
   cp .env.example .env.local
   ```
2. Install dependencies and start the development server:
   ```bash
   npm install
   npm run dev
   ```
   *(On Windows PowerShell if scripts are restricted, run `npm.cmd run dev`.)*

3. Open [http://localhost:3000](http://localhost:3000).
