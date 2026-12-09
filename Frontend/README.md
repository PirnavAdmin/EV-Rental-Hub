# EV Rental Hub — Premium Electric Bike Rental Platform

**Ride smart. Rent electric. Deliver more.**  
A complete React + Vite frontend prototype for electric-bike rentals, fleet management and delivery operations in **Hyderabad, Telangana, India**.

> **Demonstration notice:** OTP, authentication, payments, GPS, KYC, SOS, notifications and support integrations are **simulated**. No real money moves, no SMS is sent, no real identity documents are stored and no live GPS is used. Brand names are supported work use cases, not official partnerships.

---

## 1. Features

### Public website
- Premium branded home page with hero, live fleet search, delivery partner programme, battery network, offers, memberships, testimonials, FAQs and contact.
- Fleet catalogue with working search, availability, category, brand, area, price, battery, range and sorting filters.
- Compare up to three bikes, view detailed specifications, tariff, inspection report, hub map and rent a bike.
- Bike detail page with gallery, tariff, security deposit, inspection, return policy and live hub map.
- Pricing & offers with live cost calculator, coupons and membership plans.
- Interactive Leaflet + OpenStreetMap battery hub network with marker filters, directions and doorstep battery-swap requests.
- Delivery-partner plans with cargo fleet, cost estimator, onboarding steps and savings comparison.
- Premium split-screen login / registration with role cards, OTP simulation, password recovery, validation and demo credentials.

### Customer workspace (`/customer`)
Overview, Browse bikes, My bookings, Active rental, Booking history, Delivery tracking, Battery hubs, Payments, Membership, Offers & coupons, Rewards, Documents & KYC, Customer requests, Complaints, Notifications, Feedback, Support and Profile settings.
- Create, cancel and settle bookings with exact price breakdowns.
- Extend active rentals, schedule returns, view handover OTP.
- Purchase memberships, redeem reward points, copy coupons.
- Submit KYC file names (simulated), track verification status.
- Raise requests and complaints; admin queue updates shared state.
- Simulated live delivery tracking and SOS panel.

### Delivery partner workspace (`/delivery`)
Overview, Assigned tasks, Pickups & delivery, Bike returns, Customer details, Rent collection, Bike inspection, Bike performance, Battery & swaps, Repair reports, Spare parts, Complaints, Daily reports, Attendance and Profile.
- Duty toggle, task acceptance, start/complete workflow, OTP handover.
- Field inspections, repair reporting, stock requests and battery swap completion.
- Collections, earning charts, attendance clock-in/out and daily reports.

### Admin workspace (`/admin`)
Overview, Analytics, Fleet map, Bike management, Battery management, Hub management, Inspections, Repairs, Spare-parts inventory, Customers, Delivery team, KYC review, Attendance, Work reports, Bookings, Payments, Memberships, Offers, Complaints, Customer requests, Notifications and Settings.
- Add/edit/retire bikes with confirmation.
- Approve or reject KYC, resolve complaints, approve/decline requests.
- Update repair pipeline, stock quantities (never below zero), battery charge and hub stock.
- Manage offers, memberships, payments, refunds and notification broadcasts.
- Settings, local data export and a full demo reset.

---

## 2. Tech stack

| Layer | Technology |
|---|---|
| UI | React 19, Vite, custom CSS3 design system |
| Routing | React Router DOM (HashRouter for static hosting) |
| State | React Context API + Local Storage (`evhub_` prefix) |
| Icons | Lucide React |
| Charts | Recharts |
| Maps | Leaflet + OpenStreetMap |
| PWA | `manifest.json`, service worker, offline shell, install prompt |
| Fonts | Poppins, Inter, Manrope |

**No UI framework** (no Tailwind/Bootstrap classes) is used for application styling. The design system is in `src/index.css` and `src/styles/dashboard.css`.

---

## 3. Project structure

```
public/
  icons/                PWA application icons (SVG)
  images/               Generated demonstration bike & rider imagery
  manifest.json         Web app manifest
  sw.js                 Service worker (network-first nav, cache-first assets)
src/
  components/           Reusable UI: bike cards, booking modal, OTP, maps, charts, tables
  context/AppContext.tsx  Auth, session, theme, persistence, CRUD actions, toasts, PWA install
  data/seed.ts          Typed Hyderabad demonstration dataset + helpers
  layouts/              PublicLayout, DashboardLayout, navigation config, ProtectedRoute
  pages/public/         Home, bikes, detail, pricing, hubs, delivery partners
  pages/auth/           Login & registration
  pages/customer/       Customer dashboard pages
  pages/delivery/       Delivery partner dashboard pages
  pages/admin/          Admin dashboard modules
  styles/dashboard.css  Dashboard & responsive design system
  App.tsx               All routes, error boundary, protected access
  main.tsx              React root, service worker registration
  index.css             Design tokens, base components, public UI
```

---

## 4. Installation

```bash
npm install
npm run dev       # Vite development server
npm run build     # production build
npm run preview   # preview the production build
```

Production build output is in `dist/`. The project uses `vite-plugin-singlefile`, so `dist/index.html` contains the bundled application; public images, icons, manifest and service worker are served alongside it. For full PWA and map behaviour, serve over HTTPS (or localhost) with network access to OpenStreetMap tiles.

---

## 5. Demo credentials

| Role | Phone | Password | OTP |
|---|---|---|---|
| Customer | `98490 12345` | not required (OTP) | `123456` |
| Delivery partner | `98490 22334` | not required (OTP) | `123456` |
| Admin | `98490 00001` | `admin123` | `123456` |

There is a **“tap to fill”** demo credentials section on the login screen. Registration is available for new customer accounts. Admin account creation is intentionally restricted in the prototype to seeded administrators.

---

## 6. Local storage keys

| Key | Purpose |
|---|---|
| `evhub_db_v3` | Whole demonstration database (fleet, hubs, bookings, payments, KYC, tasks, repairs, complaints, inventory, notifications, settings, etc.) |
| `evhub_session` | Simulated role-based session |
| `evhub_theme` | `light` or `dark` theme preference |

Use **Admin → Settings → Reset all demo data** (or Customer → Profile) to restore seeded data. Invalid or outdated JSON safely falls back to the seed dataset.

---

## 7. Testing checklist

- [x] All three login roles and role-based redirects
- [x] Customer registration and OTP simulation
- [x] Forgot password simulated flow
- [x] Protected routes and cross-role access prevention
- [x] Bike filtering, sorting, comparison and count
- [x] Booking creation, duplicate booking prevention, cost validation
- [x] Booking cancellation/refund simulation, payment settlement
- [x] Rental extension, return scheduling and final billing
- [x] Membership activation and offer validation
- [x] Battery hub filters, map markers, directions and swap request
- [x] KYC upload filename handling, admin approval/rejection
- [x] Complaint submission, review and resolution
- [x] Customer request approval with shared state
- [x] Delivery task acceptance, start, OTP completion
- [x] Inspection submission, repair pipeline updates
- [x] Spare-parts stock clamped at zero and persisted
- [x] Notifications read/unread and composition
- [x] Admin bike add/edit/delete with confirmations
- [x] Theme switch and persistence
- [x] Demo reset and local data export
- [x] Offline indicator and PWA shell
- [x] Responsive desktop, tablet and mobile layouts
- [x] Production build (`npm run build`)

---

## 8. Production recommendations

1. Replace the simulated OTP/auth with a real identity provider (phone OTP + server-issued JWT/session) and server-enforced RBAC.
2. Move all state and validation to a secure backend; never trust client-side booking, payment or KYC data.
3. Integrate a PCI-compliant payment gateway using server-created payment intents and webhook verification.
4. Use a privacy-reviewed KYC provider and encrypted object storage with short-lived signed URLs. Do not log identity data.
5. Connect IoT telematics for battery state-of-charge, GPS, geofencing and tamper alerts instead of demonstration coordinates.
6. Implement a signed service worker build, versioned caches, push notifications and background sync.
7. Add audit logging, rate limiting, monitoring, error reporting and end-to-end tests.
8. Replace demonstration brand references with formally approved partner integrations and terms.
9. Perform accessibility and performance audits, image optimisation (AVIF/WebP), and localise currency, language and legal terms.

---

## 9. Disclaimer

This repository is a frontend demonstration prepared for design and workflow evaluation. It contains fictional customers, riders, vehicles, registration numbers, hubs and transactions. It must not be used to collect real Aadhaar, payment card, banking or personal identity information.
