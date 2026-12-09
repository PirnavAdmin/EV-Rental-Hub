# EV Rental Hub - Project Submission Document

**Project Name:** EV Rental Hub  
**Version:** 1.0.0  
**Project Type:** React-based Frontend Prototype and PWA Demonstration  
**Submission Date:** 8 December 2026  
**Primary Location:** Hyderabad, India  
**Status:** Successfully built and ready for team review

---

## 1. Executive Summary

EV Rental Hub is a responsive electric-bike rental management application that demonstrates customer booking, fleet administration, hub operations, and delivery workflows. It is developed as a browser-based frontend prototype using React and Vite.

The application provides three role-based experiences:

1. **Customer:** browse bikes, create bookings, manage rentals and payments, submit requests, view hubs, and manage membership.
2. **Delivery person:** view assigned tasks, record inspections and work reports, manage repairs and parts, track bikes, and handle customer complaints.
3. **Administrator:** manage bikes, customers, KYC, payments, hubs, delivery personnel, inspections, repairs, inventory, complaints, requests, and reports.

All records are stored in browser Local Storage. The project is suitable for a college submission, frontend prototype, user-interface demonstration, or proof-of-concept review. It is not connected to a real backend and must not be used as a live rental or emergency platform.

---

## 2. Project Objectives

- Present an easy-to-use public website for electric-bike rental discovery.
- Demonstrate customer registration, login, password recovery, and role-based navigation.
- Allow customers to compare and book available electric bikes.
- Provide calculators and views for rental duration, tariff, membership, deposits, and payments.
- Provide an administrative dashboard for fleet and customer operations.
- Provide delivery-person tools for field and maintenance tasks.
- Demonstrate battery, hub, inventory, complaints, requests, and tracking workflows.
- Provide responsive light and dark interfaces.
- Include Progressive Web App metadata and offline caching.

---

## 3. Feature Summary

### 3.1 Public Website

- Responsive landing page
- Bike lineup and feature sections
- Area and date-based rental search
- Bike availability map
- Tariff and membership information
- Offers and rewards
- Customer login and registration
- Demo OTP password recovery
- Profile access
- Ride-assistant chat interface
- Light and dark themes

### 3.2 Customer Portal

- Customer dashboard
- Profile and emergency-contact management
- Profile photo upload
- Password changes
- Bike browsing and filtering
- Bike comparison
- Booking creation and cancellation
- Active-rental and bike-performance views
- Battery swap-hub reservation
- Rental and payment history
- Membership plans
- Service and repair requests
- Bike replacement requests
- Pickup and return requests
- Complaint submission
- Notification center
- Document information
- Feedback and ratings
- Help and support
- SOS alert recording

### 3.3 Delivery Dashboard

- Assigned task dashboard
- Bike inspection workflow
- Customer details
- Pending-rent information
- Bike tracking
- Repair management
- Spare-parts management
- Customer complaint handling
- Daily work reports
- Attendance-related records
- Swap-hub listing

### 3.4 Admin Dashboard

- Business and fleet overview
- Fleet map
- Bike creation, editing, status, and maintenance
- Customer and KYC management
- Payment review and updates
- Battery and fleet-health monitoring
- Swap-hub management
- Delivery-person management
- Inspection management
- Repair and maintenance management
- Spare-parts inventory
- Complaint management
- Customer-request review
- Work-report review

---

## 4. Technology Stack

| Area | Technology |
|---|---|
| Frontend library | React 18 |
| Build tool | Vite 5 |
| Routing | React Router DOM 6 |
| Forms | React Hook Form 7 |
| Icons | Lucide React |
| Charts | Recharts |
| Maps | Leaflet |
| Date utilities | date-fns |
| PDF generation | jsPDF |
| Notifications | Custom toast implementation |
| State and persistence | React Context and browser Local Storage |
| Styling | Custom global CSS |
| PWA | Web manifest and service worker |

---

## 5. System Architecture

```mermaid
flowchart TD
    Browser[Browser] --> Router[React Router]
    Router --> Public[Public Pages]
    Router --> Layout[Role-Based Dashboard Layout]

    Public --> Home[Home]
    Public --> Auth[Login and Registration]
    Public --> Tariff[Tariff and Offers]

    Layout --> Customer[Customer Portal]
    Layout --> Delivery[Delivery Dashboard]
    Layout --> Admin[Admin Dashboard]

    Customer --> Context[Application Context]
    Delivery --> Context
    Admin --> Context

    Context --> LocalStorage[(Browser Local Storage)]
    Context --> SeedData[Seed Data Modules]
    Context --> Theme[Theme State]

    ServiceWorker[Service Worker] --> Cache[(Browser Cache)]
```

The application uses `AppContext.jsx` as the central shared-state provider. Dashboard pages and public pages consume state and actions through `useApp()`. Static seed data is supplied by modules in `src/data/`, and persistent browser state is wrapped by `useLocalStorage`.

---

## 6. Application Structure

```text
ev-rental-hub/
├── public/
│   ├── bike-icon.svg
│   ├── manifest.webmanifest
│   └── sw.js
├── src/
│   ├── assets/
│   ├── components/
│   ├── context/
│   ├── dashboards/
│   ├── data/
│   ├── hooks/
│   ├── layouts/
│   ├── pages/
│   ├── styles/
│   └── utils/
├── index.html
├── package.json
├── vite.config.js
├── README.md
└── PROJECT_DOCUMENTATION.md
```

### Key Source Areas

| Area | Responsibility |
|---|---|
| `src/App.jsx` | Route definitions |
| `src/context/AppContext.jsx` | Shared application state, authentication actions, and demo mutations |
| `src/layouts/DashboardLayout.jsx` | Role-based sidebar and dashboard shell |
| `src/pages/` | Public and account pages |
| `src/dashboards/` | Customer, delivery, and admin views |
| `src/components/` | Maps, assistant, UI helpers, video, and credits |
| `src/data/` | Bike, hub, customer, payment, membership, and operation seed data |
| `src/hooks/useLocalStorage.js` | Persistent state hook |
| `src/utils/` | Password hashing, demo OTP, and helper functions |
| `src/styles/global.css` | Shared responsive styles and themes |
| `public/sw.js` | PWA cache behavior |

---

## 7. Routes and Role Navigation

### 7.1 Public Routes

| Route | Page |
|---|---|
| `/` | Home |
| `/login` | Sign-in page |
| `/register` | Customer registration |
| `/forgot-password` | Demo OTP password recovery |
| `/tariff` | Rental tariff |
| `/offers` | Offers |
| `/profile` | Public profile route |

### 7.2 Customer Routes

| Route | Feature |
|---|---|
| `/customer` | Dashboard overview |
| `/customer/profile` | Customer profile |
| `/customer/browse` | Browse and compare bikes |
| `/customer/bookings` | Booking list |
| `/customer/active` | Active rental |
| `/customer/performance` | Bike performance |
| `/customer/payments` | Rental payments |
| `/customer/payment-history` | Payment history |
| `/customer/service` | Service and repair |
| `/customer/replacement` | Bike replacement |
| `/customer/pickup-return` | Pickup and return |
| `/customer/complaints` | Complaints |
| `/customer/notifications` | Notifications |
| `/customer/documents` | Documents |
| `/customer/rewards` | Offers and rewards |
| `/customer/membership` | Membership |
| `/customer/feedback` | Feedback |
| `/customer/support` | Support |
| `/customer/requests` | Requests |
| `/customer/hubs` | Swap hubs |

### 7.3 Delivery Routes

| Route | Feature |
|---|---|
| `/delivery` | Assigned tasks |
| `/delivery/hubs` | Swap hubs |
| `/delivery/inspections` | Inspections |
| `/delivery/customers` | Customer details |
| `/delivery/payments` | Pending rent |
| `/delivery/tracking` | Bike tracking |
| `/delivery/repairs` | Repairs |
| `/delivery/parts` | Spare parts |
| `/delivery/complaints` | Complaints |
| `/delivery/reports` | Daily reports |

### 7.4 Admin Routes

| Route | Feature |
|---|---|
| `/admin` | Overview |
| `/admin/fleet` | Fleet map |
| `/admin/bikes` | Bike management |
| `/admin/kyc` | Customers and KYC |
| `/admin/payments` | Payments |
| `/admin/battery` | Battery monitoring |
| `/admin/hubs` | Swap hubs |
| `/admin/delivery-people` | Delivery personnel |
| `/admin/inspections` | Inspections |
| `/admin/repairs` | Repairs |
| `/admin/parts` | Spare parts |
| `/admin/complaints` | Complaints |
| `/admin/customer-requests` | Customer requests |
| `/admin/reports` | Work reports |

The dashboard layout verifies the signed-in role and redirects mismatched sessions to the correct dashboard.

---

## 8. Authentication and Demo Accounts

The sign-in page supports customer, delivery, and admin roles.

**Default customer account**

| Field | Value |
|---|---|
| Role | Customer |
| Email | `rahul.reddy@customer.evhub.test` |
| Password | `demo123` |
| Customer ID | `CUS-001` |

The admin and delivery roles are also selectable from the login form.

### Authentication Behavior

- Customer credentials are checked against demo account data.
- Newly registered passwords use browser Web Crypto PBKDF2-SHA-256 hashing.
- Password recovery generates a six-digit in-browser OTP.
- OTP codes expire after five minutes and allow up to five incorrect attempts.
- No real SMS, email, or backend identity service is used.
- User identity is stored in browser Local Storage and is not secure for production use.

---

## 9. Persistent Data

The following browser Local Storage keys are used:

| Key | Stored Data |
|---|---|
| `evhub_user` | Current demo user |
| `evhub_theme` | Selected theme |
| `evhub_bikes` | Bike inventory |
| `evhub_hubs` | Swap hubs |
| `evhub_customers` | Customer records |
| `evhub_customer_credentials` | Customer credential hashes |
| `evhub_payments` | Payments |
| `evhub_tasks` | Delivery tasks |
| `evhub_delivery_people` | Delivery personnel |
| `evhub_inspections` | Bike inspections |
| `evhub_repairs` | Repair records |
| `evhub_spare_parts` | Spare-parts inventory |
| `evhub_complaints` | Complaints |
| `evhub_customer_requests` | Customer requests |
| `evhub_customer_feedback` | Feedback |
| `evhub_customer_notifications` | Notifications |
| `evhub_customer_messages` | Support messages |
| `evhub_work_reports` | Work reports |
| `evhub_delivery_attendance` | Attendance |
| `evhub_tracking_history` | Tracking history |
| `evhub_bookings` | Customer bookings |
| `evhub_swap_reservations` | Battery swap reservations |
| `evhub_memberships` | Membership selections |
| `evhub_sos_alerts` | Demo SOS alerts |

Clearing browser site data or using the demo reset action restores or removes current browser changes.

---

## 10. Core Workflows

### 10.1 Customer Rental Booking

1. Customer browses bikes or opens a bike link.
2. The system filters bikes by area, price, battery, range, and text.
3. Customer selects a bike and rental duration.
4. The booking interface calculates rental cost, membership benefit, deposit, and estimated total.
5. The booking is stored in Local Storage.
6. Customer can view or cancel the booking from My Bookings.

### 10.2 Battery Swap Reservation

1. Customer opens active-rental or hub features.
2. Customer selects a swap hub.
3. Available demo stock is shown.
4. The reservation is stored in the browser.
5. The selected bike or booking status can be updated in the interface.

### 10.3 Customer Support

1. Customer submits a complaint or service request.
2. The request is stored with demo status and timestamps.
3. Delivery or admin dashboards display the request.
4. Staff can update status and add operational information.

### 10.4 KYC and Customer Administration

1. Admin opens Customer and KYC management.
2. Customer account and uploaded-document status are reviewed.
3. Demo KYC status can be updated.
4. Customer account status can be changed in the interface.

### 10.5 Delivery Operations

1. Delivery person signs in.
2. Assigned tasks appear on the dashboard.
3. The person updates inspections, repairs, payments, tracking, parts, complaints, or reports.
4. Updated records are written to browser state.
5. Admin and delivery views read the same shared demo data.

---

## 11. Membership Plans

Membership plans are stored in `src/data/membership.js` and are selected through the customer membership page.

Typical plan benefits include monthly pricing, rental discounts, deposit discounts, free minutes or services, priority handling, and support benefits. These values are demonstration terms and are not connected to real billing.

---

## 12. PWA and Offline Behavior

The project includes:

- `public/manifest.webmanifest`
- `public/bike-icon.svg`
- `public/sw.js`
- Production-only service-worker registration in `src/main.jsx`

The service worker caches:

- `/`
- `/index.html`
- `/manifest.webmanifest`

It uses a network-first strategy for navigation and cache-storage behavior for same-origin successful GET requests. PWA installation and offline support require HTTPS or localhost.

---

## 13. Theme and Responsive Design

- The theme is stored in `evhub_theme`.
- Values are `light` or `dark`.
- The selected theme is applied using `document.documentElement.dataset.theme`.
- Theme variables are declared in `src/styles/global.css`.
- Dashboard navigation adapts to desktop and mobile widths.
- The mobile sidebar can be opened and closed from the header.

---

## 14. Setup and Installation

### Prerequisites

- Node.js 18 or newer
- npm
- A modern web browser

### Install

```powershell
cd "C:\Users\Dell\OneDrive\Desktop\ALL PROJECTS\ev-rental-hub"
npm install
```

### Development

```powershell
npm run dev
```

Open the URL printed by Vite, normally `http://localhost:5173`.

### Production Build

```powershell
npm run build
```

The generated static application is placed in `dist/`.

### Production Preview

```powershell
npm run preview
```

---

## 15. Deployment Notes

Deploy the contents of `dist/` to a static web host such as Vercel, Netlify, GitHub Pages, Firebase Hosting, Apache, or Nginx.

React Router uses browser paths, so configure the server to rewrite unknown routes to `index.html`.

Example rewrite rule:

```text
/* -> /index.html
```

Use HTTPS for reliable PWA and service-worker behavior.

---

## 16. Build and Validation Status

Validation performed on 8 December 2026:

```powershell
npm run build
```

Result: successful.

The Vite build generated the `dist/` production output and completed with a large-chunk warning:

- Main JavaScript bundle: approximately 851 kB before compression
- Main CSS bundle: approximately 114 kB
- Bike availability map: lazy-loaded separate JavaScript and CSS chunks
- Hero video: approximately 7.9 MB

No automated test framework or test script is currently configured. Recommended manual checks cover login, registration, booking, role navigation, PWA, theme switching, browser reset, and responsive layout.

---

## 17. Testing Checklist

### Authentication

- Default customer sign-in
- Customer registration
- Suspended or inactive account behavior
- Incorrect password
- OTP request and verification
- OTP expiration and attempt limit
- Admin and delivery sign-in
- Logout and role redirect

### Customer Booking

- Browse filters
- Bike comparison
- Rental duration calculation
- Deposit and membership calculation
- Booking creation
- Booking cancellation
- Active-rental view
- Swap-hub reservation

### Administration

- Bike create, update, and status change
- Customer and KYC updates
- Payment updates
- Hub updates
- Delivery-person updates
- Inspection, repair, inventory, complaint, and report operations

### UI and Storage

- Desktop and mobile layouts
- Light and dark themes
- Browser reload persistence
- Demo reset
- Offline PWA behavior
- Route fallback after deployment

---

## 18. Security and Production Limitations

This project is a frontend demonstration and must not be deployed unchanged for real customers.

Current limitations:

- Authentication is browser-only.
- Authorization is not protected by server-side rules.
- Password credentials are stored locally.
- Browser developer tools can inspect or modify application data.
- No real SMS or email provider is integrated.
- OTP verification is generated locally.
- No real payment gateway or refund system exists.
- No backend database or API exists.
- No real KYC document verification exists.
- Fleet positions and telemetry are demo values.
- Hub addresses and stock are sample data.
- SOS alerts are not sent to emergency services.
- Data is isolated to each browser and origin.
- Clearing browser data removes application changes.

---

## 19. Recommended Production Improvements

### Backend

- REST or GraphQL API
- PostgreSQL, MySQL, or MongoDB database
- Server-side authentication and authorization
- Secure session or token management
- Server validation and audit logs
- Document and profile-photo storage

### Business Features

- Real-time bike and hub inventory
- Live GPS and battery telemetry
- Payment gateway integration
- Refund and invoice management
- E-signed rental agreements
- Real KYC verification
- SMS and email integration
- Push notifications
- Verified emergency-service integration
- Tax and accounting reports

### Engineering

- Unit and component tests
- End-to-end browser tests
- ESLint and Prettier
- Environment configuration
- API error handling
- Input sanitization and security headers
- Manual chunk optimization
- TypeScript migration
- Accessibility audit
- Image and video optimization
- Internationalization

---

## 20. Assets and Credits

The project includes local bike, hub, lineup, and video assets. Bike photo attribution information is maintained in `src/data/bikes.js` and rendered through `src/components/PhotoCredits.jsx`.

External UI resources include Google Fonts, Leaflet mapping, and Lucide icons. Hub records and contact details are explicitly demo placeholders.

---

## 21. Reset and Maintenance

To reset the demo:

1. Open the browser developer tools.
2. Open Application or Storage settings.
3. Remove Local Storage for the application origin.
4. Reload the application.

Where available, the application reset action also clears browser data and reloads to the home page.

Seed migration logic in `AppContext.jsx` updates older demo bike, hub, payment, customer, and delivery-person values when the application defaults change.

---

## 22. Project Conclusion

EV Rental Hub demonstrates a complete frontend system for electric-bike rental operations across customer, delivery, and administration roles. It combines responsive pages, role-based navigation, persistent browser state, dashboard workflows, mapping, PWA support, and theme selection in a cohesive application.

The implementation is suitable for team demonstration and academic review. Before real-world deployment, the team should replace browser-only storage and demo authentication with secure APIs, a production database, real payment and verification providers, live telemetry, and controlled authorization.
