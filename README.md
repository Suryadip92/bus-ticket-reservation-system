# BusGo — Online Bus Reservation System

BusGo is a full-stack **bus reservation system** built as a **DBMS project**. It combines a React + Vite single-page application with an Express.js REST API and a real **MySQL 8** relational database. Tickets, seats, payments, refunds and waiting-list entries are stored in MySQL — there is no mock data store or JSON file persistence in the application flow.

The project demonstrates both sides of a modern application:

- a working customer-facing booking experience, and
- a database-first design with primary/foreign keys, `UNIQUE` and `CHECK` constraints, indexes, views, triggers, stored procedures, stored functions and ACID transactions.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Requirement Analysis](#requirement-analysis)
- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [Project Directory Structure](#project-directory-structure)
- [Database Architecture](#database-architecture)
- [SQL File Documentation](#sql-file-documentation)
- [KPI Reports and Interpretations](#kpi-reports-and-interpretations)
- [Database Execution Order](#database-execution-order)
- [SQL File Safety and Destructiveness](#sql-file-safety-and-destructiveness)
- [Local MySQL Database Setup (Windows)](#local-mysql-database-setup-windows)
- [Frontend and Backend Local Setup](#frontend-and-backend-local-setup)
- [Database Verification and API Testing](#database-verification-and-api-testing)
- [Troubleshooting](#troubleshooting)
- [Technology and Security Notes](#technology-and-security-notes)
- [Demo Accounts](#demo-accounts)

---

## Project Overview

### What BusGo is

BusGo lets a passenger search for intercity bus trips, choose a seat on an interactive seat map, add passenger details, pay, receive a PNR, review bookings, and cancel a ticket with an automatically calculated refund. A second, administrator-facing area manages the fleet, routes, schedules, bookings, payments, refunds and waiting lists, and provides operational reports.

### The problem it solves

Running a bus service manually makes several things difficult:

- preventing the **same seat** from being sold twice,
- keeping **seat availability** accurate as bookings and cancellations happen,
- calculating **refund amounts** consistently,
- managing a **waiting list** when a trip is full,
- producing **revenue and booking reports** without spreadsheets, and
- keeping customer, booking, payment and refund records consistent.

BusGo solves these problems at the database level as well as in the API. Constraints and triggers protect data even if someone edits rows directly in MySQL Workbench, while the API adds validation, authentication and transactional business logic.

### Technology stack

Versions below are the **declared ranges** in the two `package.json` files.

| Layer | Technology | Role in BusGo |
| --- | --- | --- |
| Frontend | React `^19.0.1`, React DOM `^19.0.1` | Component-based user interface |
| Frontend build | Vite `^8.3.0`, TypeScript `^7.0.2` | Dev server, bundling and type checking |
| Routing | React Router DOM `^7.18.6` | Customer and admin page routing |
| Styling | Tailwind CSS `^4.3.3` via `@tailwindcss/vite` | Utility-first styling |
| Icons / charts | `lucide-react`, `recharts` | UI icons and dashboard charts |
| API runtime | Node.js (`>=20`), Express `^4.21.2` | HTTP server and route handling |
| Database driver | `mysql2` `^3.15.3` | Connection pool, prepared queries, transactions |
| Authentication | `jsonwebtoken` `^9.0.3`, `bcrypt` `^6.0.0` | JWT sessions and password hashing |
| Validation | `express-validator` `^7.3.1` | Request body/query validation |
| Security | `helmet` `^8.1.0`, `cors` `^2.8.5` | HTTP headers and origin control |
| Logging | `morgan` `^1.10.1` | Development request logs |
| Config | `dotenv` `^17.2.3` | Environment variables |
| Database | MySQL 8.x, InnoDB, `utf8mb4_unicode_ci` | Relational storage, views, triggers, routines |
| Tests | Node test runner + `supertest` `^7.1.4` | API and concurrency tests |

> **Note:** The frontend and backend are independent npm projects. There is no root `package.json`; each folder installs and runs its own dependencies.

---

## Requirement Analysis

### Business description

BusGo is an intercity bus reservation platform. A passenger searches for a **dated trip** (a bus running a route on a specific date and time), chooses seats, pays, receives a PNR, and can later cancel under a published refund policy. When a trip is sold out the passenger can join a first-in-first-out waiting list. An administrator maintains the fleet, corridors and schedules, monitors every booking, payment and refund, promotes waiting entries when seats are released, and reads operational reports.

### Actors

| Actor | Goals | Main operations |
| --- | --- | --- |
| **Customer** | Find and buy a seat, manage their own travel | Register/login, search trips, select seats, create a booking and payment, view/cancel own bookings and refunds, join and view the waiting list, update their profile |
| **Administrator** | Keep the service accurate and profitable | Manage buses, routes and schedules; inspect all bookings, passengers, payments, refunds and waiting entries; promote waiting entries; read KPI reports; export a snapshot |
| **Database (system actor)** | Protect invariants even outside the API | Keys, `UNIQUE`, `CHECK`, foreign keys, triggers, views, routines and transactions |

### Business rules and enforcement

| # | Business rule | How BusGo enforces it |
| ---: | --- | --- |
| 1 | A customer e-mail, bus number, PNR, corridor and gateway reference must each be unique. | `UNIQUE` keys `uq_users_email`, `uq_buses_number`, `uq_bookings_pnr`, `uq_routes_corridor`, `uq_payments_ref`. |
| 2 | Two active passengers cannot hold the same seat on the same dated trip. | `UNIQUE (schedule_id, seat_number)` plus row-locking booking transactions and `trg_passengers_before_insert/update`. |
| 3 | A seat label must look like `1A`–`15D` and fit inside the bus capacity. | `trg_passengers_before_insert/update`; the API also validates the seat map. |
| 4 | A passenger row must belong to the same schedule as its parent booking. | `trg_passengers_before_insert/update`; the API copies the schedule from the booking. |
| 5 | A booking can only be opened for a trip whose status is `Scheduled`. | `trg_bookings_before_insert`. |
| 6 | A booking's schedule is immutable and a cancelled booking cannot be reopened. | `trg_bookings_before_update`. |
| 7 | Numeric fields must stay in a sensible range (age 1–120, fare ≥ 0, rating 0–5, refund percentage 0–100, refund ≤ original fare). | `CHECK` constraints on `passengers`, `bookings`, `schedules`, `buses`, `payments` and `refunds`. |
| 8 | A payment amount must be positive and carry a well-formed gateway reference. | `chk_payments_amount`, `trg_payments_before_insert`. |
| 9 | A refund exists only for a cancelled booking, uses the booking fare and never exceeds it. | `trg_refunds_before_insert`, `chk_refunds_*` and `fn_refund_percentage`. |
| 10 | Cancelling a booking releases its seats, marks the payment refunded and writes a refund row atomically. | `sp_cancel_booking` and the API cancellation transaction (`START TRANSACTION` + `FOR UPDATE` + `COMMIT`/`ROLLBACK`). |
| 11 | The waiting list is only for a sold-out trip; requests are 1–6 seats, positions are ≥ 1, and a confirmed entry needs enough assigned seats. | `trg_waiting_before_insert/update`, `chk_waiting_seats`, `chk_waiting_position`. |
| 12 | `bookings.passenger_count` must always equal the number of passenger rows. | `trg_passengers_after_insert/update/delete`; verified by `verify-db.js` and Q15 in `queries.sql`. |
| 13 | Commercial changes must leave an audit trail. | `trg_bookings_after_*`, `trg_payments_after_*`, `trg_refunds_after_insert` write to `audit_log`. |

### Application roles versus MySQL accounts

These are two different security layers and both are required.

| Layer | What it controls | Where it is implemented |
| --- | --- | --- |
| **Application role** | Which HTTP features a person may use. `users.role` is `user` or `admin`; the JWT carries the role and `requireAdmin` guards admin routes. Services also scope rows so a customer sees only their own records. | `users.role`, `src/middleware/auth.js`, controllers/services |
| **MySQL roles** | Which SQL operations the backend process may perform. `busgo_read_role` = `SELECT`; `busgo_write_role` = `INSERT`, `UPDATE`, `DELETE`; `busgo_execute_role` = `EXECUTE` on `busgo_db.*`. | `backend/database/setup_user.sql` |
| **MySQL accounts** | `busgo_app` receives read + write + execute and is the runtime account; `busgo_report` receives read + execute only for reporting. The old direct `ALL PRIVILEGES` grant is revoked before the roles are attached. | `backend/database/setup_user.sql` |

> The API uses one MySQL account for every request; row-level ownership is enforced by the application. The MySQL roles therefore restrict *what the process can do*, not *which rows a customer can read*.

---

## Key Features

Only features that are implemented in the source code are listed.

### Customer features

- **Browse and search trips** — the home and search pages read buses, routes and dated schedules from the API.
- **Interactive seat selection** — `GET /api/schedules/:id/seats` returns the bus layout, booked seat labels, available count and waiting count.
- **Multi-passenger booking** — one booking can contain 1–6 passengers, each with name, age, gender, e-mail and phone.
- **PNR generation** — each booking receives a unique PNR and a system-generated booking identifier.
- **Payment record** — the selected payment method (UPI, Debit Card, Credit Card or Net Banking) is stored as a payment row with a unique transaction reference.
- **Booking history and lookup** — customers see their own bookings and can look up a booking by PNR; administrators can see all bookings.
- **Cancellation with refund** — cancelling a booking releases its seats, marks the payment refunded, writes a refund row and computes the refund using the shared policy.
- **Waiting list** — when a trip is sold out, a booking can join the FIFO waiting list; the customer sees the queue position.
- **Profile** — authenticated users can read and update their name, e-mail, phone and city.

### Administrator features

- **Dashboard overview** — counts of users, buses, routes, schedules, active/cancelled bookings, passengers, waiting entries, gross revenue, refunded amount and net revenue.
- **Fleet, route and schedule management** — create, update and delete buses, routes and dated schedules.
- **Operations views** — browse bookings, passengers, payments, refunds and waiting-list entries.
- **Waiting-list promotion** — an administrator can promote an eligible waiting entry and assign seats.
- **Reports** — booking, cancellation and revenue summaries filtered by date range and route.
- **Data export** — a JSON snapshot of users, buses, routes, schedules, bookings, payments, refunds and waiting entries.

### Database-level features

- 9 domain tables plus the `audit_log` infrastructure table, with 11 foreign keys.
- 35+ index objects, including 7 workload-specific secondary indexes.
- 5 reporting views.
- 21 triggers (10 validation/normalisation, 3 derived-value, 8 audit).
- 6 stored procedures and 1 stored function.
- `CHECK` constraints, `UNIQUE` keys and referential integrity.
- Transactional booking and cancellation with row locking and rollback.
- Least-privilege MySQL roles (`busgo_read_role`, `busgo_write_role`, `busgo_execute_role`) and two accounts (`busgo_app`, `busgo_report`).

---

## System Architecture

BusGo is a three-tier application: the browser never talks to MySQL directly.

### Frontend

The **React + Vite** application in `frontend/` is responsible for:

- rendering the customer journey and the administrator dashboard,
- keeping application state in `src/context/BusGoContext.tsx`,
- calling the API through the typed client in `src/api/client.ts`,
- storing the JWT in browser storage and attaching it as `Authorization: Bearer <token>`,
- showing errors, toasts and loading states.

In development, Vite serves the app on **port 3000** and proxies `/api` requests to the Express server. The browser only sees the `/api` path.

### Backend

The **Express.js** API in `backend/` is responsible for:

- HTTP routing (`src/routes/`),
- request validation (`express-validator`),
- authentication and role checks (`src/middleware/auth.js`),
- business logic in `src/services/`,
- SQL execution through a `mysql2` connection pool,
- transactional booking and cancellation,
- consistent JSON responses and centralized error handling.

The server starts on **port 5000** by default and verifies its MySQL connection before accepting requests.

### Database

**MySQL 8** stores the normalized application data in `busgo_db`. It is responsible for:

- durable records for users, buses, routes, schedules, bookings, passengers, payments, refunds and waiting entries,
- enforcing keys, uniqueness, `CHECK` constraints and referential integrity,
- recalculating availability through the `vw_schedule_availability` view,
- guarding manual edits through triggers,
- exposing reusable cancellation, queue and reporting routines,
- protecting consistency during concurrent bookings and cancellations.

### Communication flow

1. The user interacts with the React page (for example, selects seats and submits passenger details).
2. The frontend sends an HTTP request such as `POST /api/bookings` (through the Vite `/api` proxy in development).
3. The Express API authenticates the request, validates the payload, and calls the booking service.
4. The service opens a MySQL transaction, locks the schedule and relevant seat rows, and writes the booking, passengers and payment.
5. MySQL commits the transaction and returns the generated identifiers and rows.
6. The API formats the result as `{ "success": true, "data": … }` and sends it back; the frontend updates the UI or displays an error.

```mermaid
flowchart LR
    Browser["Browser<br/>React + Vite SPA<br/>localhost:3000"]
    Proxy["Vite dev proxy<br/>/api → localhost:5000"]
    API["Express API<br/>Node.js<br/>localhost:5000"]
    MW["Middleware<br/>Helmet · CORS · JWT · Validation"]
    SVC["Controllers + Services<br/>Transactions · Business rules"]
    DB[("MySQL 8<br/>busgo_db<br/>9 domain tables + audit_log<br/>5 views · 21 triggers<br/>6 procedures · 1 function")]

    Browser -->|"HTTP / fetch"| Proxy
    Proxy -->|"HTTP /api/*"| API
    API --> MW
    MW --> SVC
    SVC -->|"mysql2 pool + SQL"| DB
    DB -->|"rows / result sets"| SVC
    SVC -->|"JSON: success / data"| API
    API -->|"JSON response"| Browser
```

> In a production build served from another origin, the proxy is not used. Set `VITE_API_URL` to the full API base URL at build time and configure `CORS_ORIGIN` on the backend.

### Authentication and request flow

BusGo uses **JWT bearer authentication**:

1. `POST /api/auth/login` receives an e-mail and password.
2. The backend loads the user by e-mail and compares the password with the stored **bcrypt** hash.
3. On success, it signs a JWT containing the user id and role. The frontend stores the token and sends it on later requests.
4. Protected routes run `authenticate`, which verifies the token, loads the current user row and attaches it to `req.user`.
5. Admin-only routes additionally run `requireAdmin`.
6. Services scope data by role: a customer receives only their own bookings, payments, refunds and waiting entries; an administrator receives the complete operational view.

The frontend also supports the seeded **demo login** flow (`POST /api/auth/demo-login`). Demo login is passwordless but restricted to an allow-list and is disabled with `ALLOW_DEMO_LOGIN=false`. It exists so the original one-click demo experience can be preserved; a real deployment should use normal login.

Responses use a consistent envelope:

```json
{ "success": true, "data": { } }
```

```json
{ "success": false, "error": { "code": "SOME_CODE", "message": "Human readable message" } }
```

### API reference

Access levels are enforced by `authenticate` and `requireAdmin`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/`, `/api` | Public | Service info and endpoint index |
| GET | `/api/health` | Public | Liveness check |
| GET | `/api/health/db` | Public | MySQL version and database name |
| POST | `/api/auth/login` | Public | E-mail + password login |
| POST | `/api/auth/demo-login` | Public (allow-list) | Passwordless demo login |
| POST | `/api/auth/register` | Public | Customer registration |
| GET / PUT | `/api/auth/me` | Authenticated | Read / update own profile |
| GET | `/api/bootstrap` | Authenticated | One-call dataset for the frontend |
| GET | `/api/buses`, `/api/buses/:id` | Public | Bus catalog |
| GET | `/api/routes`, `/api/routes/:id` | Public | Route catalog |
| GET | `/api/schedules`, `/api/schedules/:id` | Public | Dated trips |
| GET | `/api/schedules/:id/seats` | Public | Seat map, availability and waiting count |
| POST / PUT / DELETE | `/api/buses`, `/api/routes`, `/api/schedules` | Admin | Manage catalog |
| GET / POST | `/api/bookings` | Authenticated | List own / all (admin) bookings; create a booking |
| GET | `/api/bookings/:idOrPnr` | Owner / admin | Booking detail |
| POST | `/api/bookings/:idOrPnr/cancel` | Owner / admin | Cancel and calculate refund |
| GET | `/api/bookings/refund-quote` | Authenticated | Preview a refund by fare and hours |
| GET | `/api/payments`, `/api/payments/:id` | Owner / admin | Payment records |
| GET | `/api/refunds`, `/api/refunds/:id` | Owner / admin | Refund records |
| GET | `/api/waiting-list` | Owner / admin | Waiting-list entries |
| POST | `/api/waiting-list/:id/promote` | Admin | Promote a waiting entry and assign seats |
| GET | `/api/passengers` | Admin | Passenger list |
| GET | `/api/admin/stats` | Admin | Dashboard totals |
| GET | `/api/admin/reports` | Admin | Date/route filtered reports |
| GET | `/api/admin/export` | Admin | JSON data snapshot |

---

## Project Directory Structure

The tree below reflects the actual repository. `node_modules/`, `dist/`, caches and lock files are intentionally omitted because they are installed or generated.

```text
Bus Go (DBMS Project)/
├── README.md
├── .gitignore
├── BusGo_Database_Architecture_Blueprint_(2).pdf
│
├── backend/
│   ├── .env.example                 # Environment template (no real secrets committed)
│   ├── .gitignore
│   ├── package.json                 # Backend scripts and dependencies
│   ├── database/
│   │   ├── setup_user.sql                   # Database, least-privilege roles and users
│   │   ├── migration_least_privilege_roles.sql # Non-destructive role migration for existing DBs
│   │   ├── schema.sql                       # 9 domain tables + audit_log, keys & constraints
│   │   ├── indexes.sql                      # Secondary indexes
│   │   ├── views.sql                        # 5 reporting views
│   │   ├── triggers.sql                     # 21 triggers (10 validation, 3 derived, 8 audit)
│   │   ├── procedures.sql                   # 6 procedures + 1 function
│   │   ├── seed.sql                         # Demo dataset (57 bookings, 15 buses/routes)
│   │   ├── queries.sql                      # 21 numbered assignment SQL queries
│   │   ├── kpi_reports.sql                  # 8 SQL business KPIs with interpretations
│   │   ├── verify.sql                       # Read-only verification queries
│   │   ├── migration_assignment_upgrade.sql # Safe additive migration for pre-upgrade DBs
│   │   └── busgo_full_setup.sql             # Generated all-in-one setup script
│   ├── scripts/
│   │   ├── build-sql.js             # Regenerates busgo_full_setup.sql
│   │   ├── run-sql.js               # Executes the combined setup from a terminal
│   │   ├── verify-db.js             # Structural + seed verification
│   │   └── hash-password.js         # Utility to create a bcrypt hash
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js               # Reads and validates environment variables
│   │   │   └── database.js          # mysql2 pool + withTransaction helper
│   │   ├── controllers/             # HTTP request/response handling
│   │   ├── middleware/              # Auth, validation, async wrapper, errors
│   │   ├── routes/                  # Express route definitions
│   │   ├── services/                # SQL and business logic
│   │   ├── utils/                   # IDs, mappers, seats, time, refund, errors
│   │   ├── app.js                   # Express app, CORS, Helmet, routers
│   │   └── server.js                # Startup, DB check, graceful shutdown
│   └── tests/
│       ├── api.test.js              # API integration tests
│       └── concurrency.test.js      # Simultaneous-seat race test
│
└── frontend/
    ├── .env.example                 # VITE_API_URL template (never database secrets)
    ├── index.html
    ├── package.json                 # Frontend scripts and dependencies
    ├── tsconfig.json
    ├── vite.config.ts               # React + Tailwind + /api proxy
    └── src/
        ├── api/client.ts            # Typed fetch client + token handling
        ├── assets/images/           # Hero and coach images
        ├── components/              # Navbar, Footer, StatusLabel, toasts, images
        ├── context/BusGoContext.tsx # API-backed application state
        ├── data/referenceData.ts    # UI reference data (cities, helpers)
        ├── pages/
        │   ├── HomePage.tsx
        │   ├── SearchResultsPage.tsx
        │   ├── SeatSelectionPage.tsx
        │   ├── PassengerDetailsPage.tsx
        │   ├── PaymentPage.tsx
        │   ├── BookingConfirmationPage.tsx
        │   ├── MyBookingsPage.tsx
        │   ├── ProfilePage.tsx
        │   └── admin/               # Dashboard, buses, routes, schedules,
        │                            # bookings, passengers, payments, refunds,
        │                            # waiting list, reports, settings, layout
        ├── types/busgo.ts           # Shared TypeScript types
        ├── utils/formatters.ts      # Date, currency and label formatting
        ├── App.tsx                  # Router and page layout
        ├── index.css                # Tailwind entry and global styles
        └── main.tsx                 # React root
```

### Important folders and files

| Path | Purpose |
| --- | --- |
| `backend/database/` | All SQL needed to recreate the schema, routines and demo data. |
| `backend/scripts/` | Build, setup, verification and password-hash helpers. |
| `backend/src/config/` | Environment parsing and the MySQL pool/transaction helper. |
| `backend/src/services/` | Business rules and the actual SQL queries. This is where booking/cancellation transactions live. |
| `backend/src/routes/` | URL-to-controller mapping and route-level validation. |
| `backend/tests/` | Integration and concurrency tests run with the Node test runner. |
| `frontend/src/api/` | Single API client that adds the JSON headers and JWT. |
| `frontend/src/context/` | Central application state hydrated from `/api/bootstrap`. |
| `frontend/vite.config.ts` | Dev server, `/api` proxy, Tailwind and build asset handling. |
| `backend/.env.example` / `frontend/.env.example` | Safe templates. Real `.env` files stay local and are gitignored. |

---

## Database Architecture

The database is named **`busgo_db`** and uses:

- **InnoDB** for transactions, row-level locking and foreign keys,
- **`utf8mb4` / `utf8mb4_unicode_ci`** for Unicode text,
- integer surrogate primary keys, mapped by the API to display codes such as `USR-01`, `SCH-04`, `BK-1001`.

### The nine domain tables

The domain model is the nine tables below. A tenth base table, `audit_log`, is infrastructure written only by triggers and is documented after the domain tables.

#### `users`

- **Purpose:** stores customers and administrators.
- **Important columns:** `user_id`, `full_name`, `email`, `phone`, `city`, `password_hash`, `role` (`user`/`admin`), `created_at`, `updated_at`.
- **Primary key:** `user_id`.
- **Foreign keys:** none.
- **Relationships:** one user can create many bookings (`users 1 → N bookings`). E-mail is unique.

#### `buses`

- **Purpose:** stores the fleet and its physical capacity.
- **Important columns:** `bus_id`, `bus_number`, `bus_name`, `operator`, `bus_type`, `is_ac`, `seat_category`, `total_seats`, `rating`, `amenities` (JSON), `image_url`.
- **Primary key:** `bus_id`.
- **Foreign keys:** none.
- **Relationships:** one bus is used by many dated schedules (`buses 1 → N schedules`). Bus numbers are unique; capacity is checked 1–60; rating is checked 0.0–5.0.

#### `routes`

- **Purpose:** stores a corridor and its stops.
- **Important columns:** `route_id`, `source`, `destination`, `stops` (JSON array), `distance_km`, `estimated_duration`.
- **Primary key:** `route_id`.
- **Foreign keys:** none.
- **Relationships:** one route can have many schedules (`routes 1 → N schedules`). The pair `(source, destination)` is unique and the two cities must differ.

#### `schedules`

- **Purpose:** represents a **dated trip** — a bus running a route on a particular date and time at a particular fare.
- **Important columns:** `schedule_id`, `bus_id`, `route_id`, `journey_date`, `departure_time`, `arrival_time`, `fare`, `status` (`Scheduled`/`Departed`/`Cancelled`), timestamps.
- **Primary key:** `schedule_id`.
- **Foreign keys:** `bus_id → buses.bus_id`, `route_id → routes.route_id`.
- **Relationships:** many schedules belong to one bus and one route; one schedule has many bookings, passengers and waiting entries. `(bus_id, journey_date, departure_time)` is unique so the same bus cannot be double-scheduled.

#### `bookings`

- **Purpose:** stores one ticket purchase and its commercial snapshot.
- **Important columns:** `booking_id`, `pnr`, `user_id`, `schedule_id`, `total_fare`, `booking_date`, `status` (`active`/`cancelled`), `seat_numbers` (JSON snapshot), `passenger_count` (stored derived count), timestamps.
- **Primary key:** `booking_id`.
- **Foreign keys:** `user_id → users.user_id`, `schedule_id → schedules.schedule_id`.
- **Relationships:** many bookings belong to one user and one schedule; one booking has many passengers, payment rows, refunds and at most a logical waiting entry. PNR is globally unique.
- **Derived attribute:** `passenger_count` is maintained by the `AFTER INSERT/UPDATE/DELETE` triggers on `passengers`, so summaries can avoid a repeated `COUNT(*)` while the base data stays normalized.

#### `passengers`

- **Purpose:** stores each traveller and the seat assigned on the trip.
- **Important columns:** `passenger_id`, `booking_id`, `schedule_id`, `full_name`, `age`, `gender`, `email`, `phone`, `seat_number`, `created_at`.
- **Primary key:** `passenger_id`.
- **Foreign keys:** `booking_id → bookings.booking_id`, `schedule_id → schedules.schedule_id`.
- **Relationships:** many passengers belong to one booking and one schedule. The pair `(schedule_id, seat_number)` is unique, which is the final guard against double-booking a seat. `seat_number` is nullable for waiting-list, released or unassigned passengers.

> `schedule_id` is intentionally denormalised here so availability and seat uniqueness are a single-table lookup. The API keeps it consistent with the parent booking.

#### `payments`

- **Purpose:** records gateway transactions; a booking can have more than one row over time (retry/refund trail).
- **Important columns:** `payment_id`, `booking_id`, `amount`, `method`, `transaction_ref`, `status` (`success`/`refunded`/`pending`), `paid_at`, `created_at`.
- **Primary key:** `payment_id`.
- **Foreign keys:** `booking_id → bookings.booking_id`.
- **Relationships:** many payments belong to one booking; one payment can be referenced by refunds. `transaction_ref` is unique and amounts must be positive.

#### `refunds`

- **Purpose:** stores cancellation refunds.
- **Important columns:** `refund_id`, `booking_id`, `payment_id`, `passenger_name`, `original_fare`, `cancelled_at`, `hours_before_departure`, `refund_percentage`, `refund_amount`, `status`, `created_at`.
- **Primary key:** `refund_id`.
- **Foreign keys:** `booking_id → bookings.booking_id`, `payment_id → payments.payment_id` (nullable).
- **Relationships:** many refunds can belong to one booking; each refund optionally points to the payment it reverses. Checks keep percentage 0–100 and refund amount within the original fare.

#### `waiting_list`

- **Purpose:** stores passengers waiting for seats on a sold-out trip.
- **Important columns:** `waiting_id`, `booking_id`, `schedule_id`, `passenger_name`, `passenger_phone`, `passenger_email`, `requested_seats`, `position`, `status` (`waiting`/`confirmed`/`cancelled`), `assigned_seats` (JSON), `joined_at`, `updated_at`.
- **Primary key:** `waiting_id`.
- **Foreign keys:** `booking_id → bookings.booking_id`, `schedule_id → schedules.schedule_id`.
- **Relationships:** many waiting entries belong to one booking and one schedule. Positions must be at least 1 and a request is limited to 1–6 seats.

#### `audit_log` (infrastructure table)

- **Purpose:** records who changed commercial rows and what changed, for traceability. It is not one of the nine domain entities and is never written by the API directly.
- **Important columns:** `audit_id`, `table_name`, `record_id`, `action` (`INSERT`/`UPDATE`/`DELETE`), `changed_by` (MySQL `CURRENT_USER()`), `old_values` (JSON), `new_values` (JSON), `changed_at`.
- **Primary key:** `audit_id`.
- **Foreign keys:** none — the log deliberately survives deletion of the row it describes.
- **Writers:** `trg_bookings_after_insert/update/delete`, `trg_payments_after_insert/update`, `trg_refunds_after_insert`, `trg_waiting_after_insert/update`. `passenger_count`-only booking updates and queue-compaction `position` shifts are ignored so the log stays focused on commercial events.

### Relationship summary

| Parent | Child | Cardinality | Meaning |
| --- | --- | --- | --- |
| `users` | `bookings` | 1 → N | A user places many bookings. |
| `buses` | `schedules` | 1 → N | A bus operates many dated trips. |
| `routes` | `schedules` | 1 → N | A route is served by many dated trips. |
| `schedules` | `bookings` | 1 → N | A trip has many bookings. |
| `schedules` | `passengers` | 1 → N | A trip has many passenger/seat rows. |
| `bookings` | `passengers` | 1 → N (identifying) | A booking contains multiple travellers; passengers are existence-dependent on the booking. |
| `bookings` | `payments` | 1 → N | A booking can have retry/refund payment rows. |
| `bookings` | `refunds` | 1 → N | A booking can have refund records. |
| `payments` | `refunds` | 1 → N (optional) | A payment can be reversed by refund records; `refunds.payment_id` is nullable. |
| `bookings` | `waiting_list` | 1 → N | A booking can have waiting entries. |
| `schedules` | `waiting_list` | 1 → N | A trip has a waiting queue. |

The schema does **not** define a strict one-to-one relationship. `passengers` and `waiting_list` are **weak entities** whose existence depends on a parent (`bookings`); they keep surrogate primary keys for simplicity but are semantically identified by their parent. `users` is the natural **specialization** base for the two application roles `Customer` and `Administrator`.

### Database object inventory

| Object type | Count | Details |
| --- | ---: | --- |
| Base tables | 10 | 9 domain tables plus the `audit_log` infrastructure table |
| Foreign keys | 11 | All relationships shown above |
| Index objects | 35+ | Primary, unique, FK-backed and secondary indexes |
| Views | 5 | Availability, booking summary, route revenue, waiting queue, daily sales |
| Triggers | 21 | 10 validation/normalisation, 3 derived-value, 8 audit |
| Stored procedures | 6 | Cancellation, refund quote, availability, queue, promotion, revenue |
| Stored functions | 1 | `fn_refund_percentage` |
| Analysis files | 2 | `queries.sql` (21 feature queries), `kpi_reports.sql` (8 KPIs) |

### Core database concepts

- **Primary key** — a column (or set of columns) that uniquely identifies each row. In BusGo, every table uses a surrogate integer key such as `user_id` or `booking_id`.
- **Foreign key** — a column that references a primary key in another table. It prevents a booking from pointing to a non-existent user or schedule.
- **One-to-one relationship** — one row in table A matches at most one row in table B. BusGo does not currently require a strict one-to-one relationship; the concept is included here because it is a standard relational-model topic.
- **One-to-many relationship** — one parent row matches many child rows. Example: one `bookings` row has many `passengers` rows. This is the dominant relationship in BusGo.
- **Unique constraint** — prevents duplicate values. BusGo uses it for `users.email`, `buses.bus_number`, `bookings.pnr`, `payments.transaction_ref`, `routes(source, destination)` and `passengers(schedule_id, seat_number)`.
- **Check constraint** — validates a condition on a row. Examples: age 1–120, fare ≥ 0, rating 0–5, refund percentage 0–100, refund amount ≤ original fare.
- **Index** — a data structure that speeds up lookups, joins, filtering and sorting. It trades a small amount of write cost for much faster reads.
- **Database view** — a saved `SELECT` query that behaves like a read-only table. Views hide complex joins and keep reporting queries short.
- **Trigger** — a block of SQL that runs automatically before or after an `INSERT`, `UPDATE` or `DELETE`. BusGo uses `BEFORE` triggers to normalise and reject invalid rows.
- **Stored procedure** — a named routine that can contain multiple statements, parameters, transactions, loops and `IF` logic. It is called with `CALL`.
- **Stored function** — a named routine that returns a single value and can be used inside a `SELECT`. `fn_refund_percentage` is one.
- **Referential integrity** — the guarantee that relationships stay valid: a child row cannot reference a missing parent, and configured `ON DELETE`/`ON UPDATE` actions keep related rows consistent.

#### Why these features matter in BusGo

- **Keys and foreign keys** keep bookings, passengers, payments and refunds tied to real users and trips.
- **`UNIQUE (schedule_id, seat_number)`** is the last line of defence against two customers buying the same seat at the same moment.
- **`CHECK` constraints** stop impossible data such as a negative fare or an age of 200.
- **Indexes** make schedule searches, passenger lookup and waiting-queue scans fast.
- **Views** give the API and evaluators ready-made availability and revenue reports.
- **Triggers** protect the data even when someone bypasses the API and edits rows manually.
- **Procedures and functions** package cancellation, refund and queue logic for direct database demonstrations.
- **Referential integrity** means a cancelled booking, its refund and its released seats stay consistent.

### Normalization and functional dependencies

Each of the 9 domain tables (plus `audit_log`) was evaluated against 1NF, 2NF and 3NF. Rather than overstating strict 3NF everywhere, the table below documents the actual functional dependencies (FDs), JSON document attributes, historical snapshots, and intentional denormalisations along with the safeguards that keep them consistent.

| Table | Primary Key | Candidate Key(s) | Important Functional Dependencies | 1NF | 2NF | 3NF | Notes & Denormalisation Justification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `users` | `user_id` | `user_id`, `email` | `user_id → full_name, email, phone, city, password_hash, role`; `email → user_id` | Yes | Yes | Yes | Strict 3NF; no transitive or partial dependencies. |
| `buses` | `bus_id` | `bus_id`, `bus_number` | `bus_id → all`; `bus_number → bus_id`; `bus_type → is_ac, seat_category` | Pragmatic (`amenities` JSON) | Yes | Partial (2NF) | `is_ac` and `seat_category` are transitively determined by `bus_type`, and `amenities` is a JSON array. **Intentional denormalisation** so fleet filters work without extra lookup/junction tables; kept consistent by API/seed derivation. |
| `routes` | `route_id` | `route_id`, `(source, destination)` | `route_id → source, destination, stops, distance_km, estimated_duration`; `(source, destination) → route_id` | Pragmatic (`stops` JSON) | Yes | Yes (scalar attrs) | `stops` is a multi-valued route sequence stored as a JSON document because it is always read/written as a whole rather than queried per stop. |
| `schedules` | `schedule_id` | `schedule_id`, `(bus_id, journey_date, departure_time)` | `schedule_id → bus_id, route_id, journey_date, departure_time, arrival_time, fare, status` | Yes | Yes | Yes | Strict 3NF; `fare` belongs to the dated trip rather than `routes` so prices vary by date/coach. |
| `bookings` | `booking_id` | `booking_id`, `pnr` | `booking_id → pnr, user_id, schedule_id, total_fare, booking_date, status, seat_numbers, passenger_count`; `pnr → booking_id` | Pragmatic (`seat_numbers` JSON) | Yes | Controlled | `seat_numbers` (JSON) and `total_fare` preserve an immutable **commercial snapshot** if fares change or seats are released on cancellation. `passenger_count` is a **stored derived attribute** kept exact by `trg_passengers_after_*` triggers. |
| `passengers` | `passenger_id` | `passenger_id`, `(schedule_id, seat_number)` (when non-NULL) | `passenger_id → booking_id, schedule_id, full_name, age, gender, email, phone, seat_number`; `booking_id → schedule_id` | Yes | Yes | Partial (2NF) | `schedule_id` is transitively determined by `booking_id` (`booking_id → schedule_id`). **Intentional denormalisation** so `UNIQUE (schedule_id, seat_number)` enforces double-booking prevention in one index; guarded by `trg_passengers_before_insert/update`. |
| `payments` | `payment_id` | `payment_id`, `transaction_ref` | `payment_id → booking_id, amount, method, transaction_ref, status, paid_at`; `transaction_ref → payment_id` | Yes | Yes | Yes | Strict 3NF; supports `1 → N` retry/refund payment rows per booking. |
| `refunds` | `refund_id` | `refund_id` | `refund_id → booking_id, payment_id, passenger_name, original_fare, cancelled_at, hours_before_departure, refund_percentage, refund_amount, status`; `hours_before_departure → refund_percentage`; `(original_fare, refund_percentage) → refund_amount` | Yes | Yes | Partial (2NF) | `original_fare`, `passenger_name`, `refund_percentage` and `refund_amount` are copied/derived at cancellation time as an **immutable financial snapshot** immune to later schedule fare edits; guarded by `trg_refunds_before_insert` and `CHECK` constraints. |
| `waiting_list` | `waiting_id` | `waiting_id` | `waiting_id → booking_id, schedule_id, passenger_name, passenger_phone, passenger_email, requested_seats, position, status, assigned_seats`; `booking_id → schedule_id` | Pragmatic (`assigned_seats` JSON) | Yes | Partial (2NF) | `schedule_id` and contact fields duplicate parent booking/passenger details for fast queue rendering without multi-table joins, and `assigned_seats` is a JSON array validated by `trg_waiting_before_update`. |
| `audit_log` | `audit_id` | `audit_id` | `audit_id → table_name, action, record_id, changed_by, changed_at, old_values, new_values, note` | Pragmatic (JSON snapshots) | Yes | Yes | Infrastructure table outside the 9-entity domain model; append-only JSON row images written exclusively by triggers. |

The JSON columns (`buses.amenities`, `routes.stops`, `bookings.seat_numbers`, `waiting_list.assigned_seats`, `audit_log.old_values/new_values`) are deliberate **document attributes**. They are read and written as whole values, so decomposing them into junction tables would add joins without benefiting any application query. Where invariants matter (seat labels, assigned seats, derived counts), triggers and `CHECK` constraints enforce consistency.

### Entity-relationship diagram

The visual handbook [BusGo_Database_Architecture_Blueprint_(2).pdf](file:///d:/Collage%20Projects/Bus%20Go%20(DBMS%20Project)/BusGo_Database_Architecture_Blueprint_(2).pdf) (Pages 3 and 6) matches this schema:

- **`BOOKINGS ||--o{ PAYMENTS` (1:N):** a booking can have multiple payment attempts/refund trail rows over its lifecycle.
- **Weak entities:** `PASSENGERS` and `WAITING_LIST` are existence-dependent on `BOOKINGS` (`ON DELETE CASCADE`) and use surrogate PKs (`passenger_id`, `waiting_id`) in MySQL for index/FK simplicity.
- **EER specialization:** `USERS` generalizes `Customer` (`role = 'user'`) and `Administrator` (`role = 'admin'`) via single-table role discrimination.

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : places
    BUSES ||--o{ SCHEDULES : operates
    ROUTES ||--o{ SCHEDULES : served_by
    SCHEDULES ||--o{ BOOKINGS : booked_for
    BOOKINGS ||--|{ PASSENGERS : contains_weak
    SCHEDULES ||--o{ PASSENGERS : assigns
    BOOKINGS ||--o{ PAYMENTS : paid_through
    BOOKINGS ||--o{ REFUNDS : refunded_by
    PAYMENTS |o--o{ REFUNDS : reversed_by
    BOOKINGS ||--o{ WAITING_LIST : queues_weak
    SCHEDULES ||--o{ WAITING_LIST : waitlisted_on

    USERS {
        int user_id PK
        varchar email UK
        varchar full_name
        varchar phone
        enum role
        varchar city
    }
    BUSES {
        int bus_id PK
        varchar bus_number UK
        varchar bus_name
        enum bus_type
        tinyint is_ac
        enum seat_category
        smallint total_seats
        decimal rating
    }
    ROUTES {
        int route_id PK
        varchar source UK
        varchar destination UK
        decimal distance_km
        json stops
    }
    SCHEDULES {
        int schedule_id PK
        int bus_id FK
        int route_id FK
        date journey_date
        time departure_time
        decimal fare
        enum status
    }
    BOOKINGS {
        int booking_id PK
        varchar pnr UK
        int user_id FK
        int schedule_id FK
        decimal total_fare
        enum status
        json seat_numbers
        smallint passenger_count
    }
    PASSENGERS {
        int passenger_id PK
        int booking_id FK
        int schedule_id FK
        varchar full_name
        varchar seat_number UK
    }
    PAYMENTS {
        int payment_id PK
        int booking_id FK
        varchar transaction_ref UK
        decimal amount
        enum method
        enum status
        datetime paid_at
    }
    REFUNDS {
        int refund_id PK
        int booking_id FK
        int payment_id FK
        decimal original_fare
        decimal refund_percentage
        decimal refund_amount
        enum status
    }
    WAITING_LIST {
        int waiting_id PK
        int booking_id FK
        int schedule_id FK
        smallint requested_seats
        int position
        enum status
        json assigned_seats
    }
```

---

## SQL File Documentation

Every file lives in `backend/database/`.

### setup_user.sql — Database, Roles and Least-Privilege Accounts

**Purpose:** creates the database, least-privilege MySQL roles, and the two project database accounts (`busgo_app` and `busgo_report`).

**What it does:**

- `CREATE DATABASE IF NOT EXISTS busgo_db` with `utf8mb4` and `utf8mb4_unicode_ci`.
- Creates three privilege roles (`CREATE ROLE IF NOT EXISTS`):
  - `busgo_read_role`: `SELECT` on `busgo_db.*`
  - `busgo_write_role`: `INSERT, UPDATE, DELETE` on `busgo_db.*`
  - `busgo_execute_role`: `EXECUTE` on `busgo_db.*`
- Creates (or updates) `busgo_app@localhost` (runtime API account) and `busgo_report@localhost` (read + execute reporting account) using `CHANGE_ME_*` placeholders—replace these locally and never commit real passwords.
- Explicitly runs `REVOKE ALL PRIVILEGES, GRANT OPTION` on both accounts before attaching roles, because running `GRANT` alone does not strip an older `ALL PRIVILEGES` grant.
- Grants `busgo_read_role`, `busgo_write_role`, `busgo_execute_role` to `busgo_app@localhost`, and `busgo_read_role`, `busgo_execute_role` to `busgo_report@localhost`, then enables them via `SET DEFAULT ROLE ALL`.
- Runs `FLUSH PRIVILEGES`.

> For an **existing** database where `busgo_app` already has a working password in `backend/.env`, run [`migration_least_privilege_roles.sql`](file:///d:/Collage%20Projects/Bus%20Go%20(DBMS%20Project)/backend/database/migration_least_privilege_roles.sql) as `root` instead of resetting `busgo_app`'s password.

**Administrator vs runtime/reporting accounts:**

| Account | Used for | Needs |
| --- | --- | --- |
| MySQL administrator / `root` | Initial database creation, creating roles/users, running DDL | `CREATE DATABASE`, `CREATE USER`, `CREATE ROLE`, `GRANT`, table/view/trigger/routine creation |
| `busgo_app` | Normal Express backend runtime | Read/write rows (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) and `EXECUTE` routines on `busgo_db.*`; no `CREATE`, `ALTER`, `DROP`, `INDEX`, or `GRANT OPTION` |
| `busgo_report` | Read-only SQL KPI reporting (`kpi_reports.sql`, `queries.sql`) | `SELECT` and `EXECUTE` on `busgo_db.*` only |

Database initialization needs administrative rights because it creates a database, roles and users. The running API uses the restricted `busgo_app` account so a compromised application cannot drop tables or create users.

> **Security:** This README never reproduces any password in this file or in `.env`. Treat real credentials as local secrets.

**Dependencies:** run first, as an administrator. **Safety:** safe on fresh setups; re-running `setup_user.sql` directly resets `busgo_app` and `busgo_report` passwords to the placeholder unless updated, so use `migration_least_privilege_roles.sql` on existing installations.

### schema.sql — Relational Database Schema

**Purpose:** creates the nine domain relational tables, the `audit_log` infrastructure table, and their integrity rules.

**What it does:**

1. Creates/uses `busgo_db` and sets the client character set.
2. Disables foreign-key checks temporarily.
3. Drops the five views and then the ten base tables (`audit_log` + the nine domain tables) in **reverse dependency order** (children first).
4. Re-enables foreign-key checks.
5. Creates the tables in **parent-to-child order** so every referenced table exists.

**Table creation order:**

1. `users`
2. `buses`
3. `routes`
4. `schedules`
5. `bookings` (includes derived `passenger_count`)
6. `passengers`
7. `payments`
8. `refunds`
9. `waiting_list`
10. `audit_log` (trigger-maintained audit table)

**Important rules enforced:**

- unique user e-mail, bus number, booking PNR and payment transaction reference;
- unique route corridor `(source, destination)`;
- unique bus time slot `(bus_id, journey_date, departure_time)`;
- unique active seat assignment through `(schedule_id, seat_number)` on `passengers`;
- `CHECK` constraints for names, e-mail shape, capacity, rating, fares, ages and refund amounts;
- foreign keys with `ON UPDATE CASCADE` and controlled `ON DELETE` behaviour;
- `created_at` defaults to `CURRENT_TIMESTAMP`; `updated_at` also updates automatically.

**How duplicate seats are prevented:** the `passengers` table has a unique key on `(schedule_id, seat_number)`. If two transactions try to insert the same seat on the same trip, MySQL rejects the second insert with a duplicate-key error. The API also locks the schedule and seat rows with `SELECT … FOR UPDATE` and re-checks availability, but the unique key remains the final guarantee. `NULL` seat numbers are allowed and do not conflict, which supports waiting-list and released seats.

**ON DELETE / ON UPDATE behaviour:**

- `ON UPDATE CASCADE` keeps child references correct if a parent key changes.
- `ON DELETE RESTRICT` protects parent rows such as users, buses, routes and schedules from accidental deletion while children exist.
- `ON DELETE CASCADE` removes dependent passenger, payment, refund and waiting rows when their booking is deleted.
- `refunds.payment_id` uses `ON DELETE SET NULL` so a refund record can survive without a payment link.

> **Warning — destructive:** `schema.sql` drops existing views and tables before recreating them. Running it against a database with real data destroys that data.

**Dependencies:** run after `setup_user.sql`, before indexes, views, triggers, procedures and seed.

### indexes.sql — Database Index Optimization

**Purpose:** adds secondary indexes for common filters and sorts.

**Why indexes help:** without an index, MySQL may scan every row to find matches (`full table scan`). An index lets it jump to the relevant rows and also helps `ORDER BY` and joins. The cost is extra storage and slightly slower writes.

**Secondary indexes created:**

| Table | Index columns | Helps with |
| --- | --- | --- |
| `users` | `(city)` | Customer lists and city filters |
| `users` | `(role)` | Admin/customer role filters |
| `buses` | `(bus_type, rating)` | Fleet filtering and sorting |
| `routes` | `(source)` | Route search by origin |
| `schedules` | `(fare)` | Fare filtering/sorting |
| `passengers` | `(full_name)` | Passenger lookup |
| `waiting_list` | `(joined_at)` | Queue/history scans |

Primary-key, unique and foreign-key-backed indexes are already defined inline in `schema.sql`. This file adds workload-specific secondary indexes.

> **Safety:** normally run **once**. Re-running ordinary `ALTER TABLE … ADD INDEX` statements can fail with a duplicate-index error. Drop the index first if you intentionally need to recreate it.

**Dependencies:** run after `schema.sql`.

### views.sql — Reporting and Data Retrieval Views

**Purpose:** encapsulates complex joins used by the API and by DBMS demonstrations.

The file uses `CREATE OR REPLACE VIEW`, so it can be re-run safely.

| View | What it returns | Why it is useful |
| --- | --- | --- |
| `vw_schedule_availability` | Trip, bus, route, `booked_seats`, `available_seats`, `waiting_count` | Live availability without repeating joins/counts in every query |
| `vw_booking_summary` | Booking + user + trip + bus + route + passenger count + latest payment + waiting info | One row per booking for dashboards and booking detail screens |
| `vw_revenue_by_route` | Bookings, gross revenue and refunded amount per corridor | Corridor-level revenue analysis |
| `vw_waiting_list_queue` | FIFO waiting entries with trip details and live availability | Shows queue order and remaining capacity |
| `vw_daily_sales` | Payments grouped by `DATE(paid_at)` with collected and refunded totals | Daily revenue reporting |

Views simplify complex SQL: callers select from a named view instead of repeating multi-table joins, and the business definition of “available seats” stays in one place.

**Dependencies:** run after `schema.sql` (views reference tables). They are also dropped by `schema.sql`.

### triggers.sql — Integrity, Derived-Value and Audit Triggers

**Purpose:** keeps business invariants true, maintains derived values (`bookings.passenger_count`), and records an audit trail (`audit_log`) even when rows are inserted or updated outside the Express API.

Triggers are created with `DROP TRIGGER IF EXISTS` first and wrapped in `DELIMITER $$ … DELIMITER ;` so their multi-statement bodies are sent to MySQL as one object.

| Trigger | Table / event | Responsibility |
| --- | --- | --- |
| `trg_users_before_insert` | `users` BEFORE INSERT | Lowercase/trim e-mail, trim full name |
| `trg_users_before_update` | `users` BEFORE UPDATE | Same normalisation on update |
| `trg_bookings_before_insert` | `bookings` BEFORE INSERT | Reject missing or non-`Scheduled` trips |
| `trg_bookings_before_update` | `bookings` BEFORE UPDATE | Freeze `schedule_id`; forbid reopening a cancelled booking |
| `trg_passengers_before_insert` | `passengers` BEFORE INSERT | Validate booking schedule, open trip, seat format and capacity |
| `trg_passengers_before_update` | `passengers` BEFORE UPDATE | Freeze booking/schedule; re-validate seat on change |
| `trg_payments_before_insert` | `payments` BEFORE INSERT | Validate transaction reference format and positive amount |
| `trg_refunds_before_insert` | `refunds` BEFORE INSERT | Require a cancelled booking, matching fare and refund cap |
| `trg_waiting_before_insert` | `waiting_list` BEFORE INSERT | Require an active booking and a sold-out trip |
| `trg_waiting_before_update` | `waiting_list` BEFORE UPDATE | Before confirming, require enough assigned seats that are not already occupied |
| `trg_passengers_after_insert` | `passengers` AFTER INSERT | Derived-value: increment `bookings.passenger_count` |
| `trg_passengers_after_update` | `passengers` AFTER UPDATE | Derived-value: adjust `bookings.passenger_count` if `booking_id` changes |
| `trg_passengers_after_delete` | `passengers` AFTER DELETE | Derived-value: decrement `bookings.passenger_count` |
| `trg_bookings_after_insert` | `bookings` AFTER INSERT | Audit: insert JSON snapshot into `audit_log` |
| `trg_bookings_after_update` | `bookings` AFTER UPDATE | Audit: log status, fare or seat-snapshot changes (ignores pure `passenger_count` updates) |
| `trg_bookings_after_delete` | `bookings` AFTER DELETE | Audit: log deleted booking image into `audit_log` |
| `trg_payments_after_insert` | `payments` AFTER INSERT | Audit: log payment creation into `audit_log` |
| `trg_payments_after_update` | `payments` AFTER UPDATE | Audit: log payment status/amount/method changes into `audit_log` |
| `trg_refunds_after_insert` | `refunds` AFTER INSERT | Audit: log refund creation into `audit_log` |
| `trg_waiting_after_insert` | `waiting_list` AFTER INSERT | Audit: log waiting-list entry creation into `audit_log` |
| `trg_waiting_after_update` | `waiting_list` AFTER UPDATE | Audit: log waiting-list status and `assigned_seats` changes into `audit_log` |

**Seat validation details:** the passenger triggers accept seat labels matching `^[0-9]{1,2}[A-D]$`, compute the seat index as `(row − 1) × 4 + column` and reject seats beyond the bus capacity. They also verify that the passenger’s `schedule_id` matches the parent booking.

**Rejecting invalid operations:** each trigger raises `SIGNAL SQLSTATE '45000'` with a readable message. That aborts the statement and, when inside a transaction, rolls the transaction back.

**Dependencies:** run after `schema.sql` (and after `views.sql` is fine). **Safety:** re-runnable; it drops and recreates its own triggers.

### procedures.sql — Stored Procedures and Stored Function

**Purpose:** packages reusable refund, cancellation, availability, queue and revenue logic inside MySQL.

**Stored procedure vs stored function:**

- A **stored procedure** is called with `CALL`, can have `IN`/`OUT` parameters, can run multiple statements and transactions, and does not have to return a value.
- A **stored function** returns exactly one value, can be used inside a `SELECT`, and is usually deterministic.

#### Stored function

`fn_refund_percentage(hours)` implements the shared refund policy:

| Time before departure | Refund percentage |
| --- | ---: |
| More than 24 hours | 90% |
| 12–24 hours | 75% |
| 4–12 hours | 50% |
| Less than 4 hours | 0% |

#### Stored procedures

| Procedure | What it does |
| --- | --- |
| `sp_refund_quote(fare, hours, OUT pct, OUT amount)` | Validates non-negative inputs via `SIGNAL`, calls `fn_refund_percentage`, and returns percentage and amount |
| `sp_cancel_booking(booking_id, cancel_at, OUT pct, OUT amount)` | Transactional cancellation: locks the booking, computes the refund, cancels the booking, releases seats, marks payments refunded and inserts the refund row |
| `sp_schedule_availability(schedule_id)` | Returns that trip from `vw_schedule_availability` |
| `sp_waiting_queue(schedule_id)` | Returns that trip’s waiting entries ordered by `position` |
| `sp_promote_waiting_manual(waiting_id, seat_csv)` | Runs inside `START TRANSACTION` with `FOR UPDATE` locking, validates active booking & scheduled trip, assigns seats on `waiting_list`, `bookings.seat_numbers` and `passengers`, and compacts the remaining queue |
| `sp_monthly_revenue(year)` | Returns monthly collected/refunded totals for a year |

`sp_cancel_booking` and `sp_promote_waiting_manual` own their top-level transaction boundaries (`START TRANSACTION`, `SELECT … FOR UPDATE`, `COMMIT`, and `EXIT HANDLER FOR SQLEXCEPTION` issuing `ROLLBACK; RESIGNAL`). Express API requests run inside Node's `withTransaction()` and do not invoke these procedures inside an outer transaction, preventing nested-transaction commits.

These routines **complement** the Node.js service layer, which owns the request-level transactions. They are also useful for direct demonstrations in MySQL Workbench.

**Dependencies:** run after tables and views. **Safety:** re-runnable; it drops and recreates its own routines. On servers with binary logging enabled, creating triggers/functions may require elevated privileges (see Troubleshooting).

### seed.sql — Demo and Sample Data

**Purpose:** loads a realistic demonstration dataset.

**What seed data is:** a known, repeatable set of rows that makes the UI and reports useful immediately after setup. Without it, the application would start with empty tables and no schedules to book.

**Insertion order** follows the foreign-key graph:

1. `users`
2. `buses`
3. `routes`
4. `schedules`
5. `bookings`
6. `passengers`
7. `payments`
8. `refunds`
9. `waiting_list`

Parents must exist before children, otherwise foreign-key checks fail.

**Seed counts:**

| Table | Rows |
| --- | ---: |
| `users` | 20 |
| `buses` | 15 |
| `routes` | 15 |
| `schedules` | 36 |
| `bookings` | 57 |
| `passengers` | 110 |
| `payments` | 57 |
| `refunds` | 7 |
| `waiting_list` | 2 |

**Demonstration scenarios included:**

- **Cancelled bookings with refunds** — 7 historical cancellations have `refunded` payments and matching `refunds` rows.
- **Fully booked `SCH-04`** — all 32 seats are sold, which makes the waiting-list behaviour demonstrable.
- **Waiting-list entries** — two passengers wait in FIFO order for `SCH-04`.
- **Large group bookings** — two bookings on the Bengal Cruiser trip contain 14 and 16 passengers, generated with recursive CTEs.

> **Warning — destructive:** `seed.sql` disables foreign-key checks, `TRUNCATE`s `audit_log` and all nine domain tables, and then inserts the demo rows. It does **not** preserve existing user data. For an existing database created before the expansion, use the additive [`migration_assignment_upgrade.sql`](file:///d:/Collage%20Projects/Bus%20Go%20(DBMS%20Project)/backend/database/migration_assignment_upgrade.sql) script instead.

**Dependencies:** run after tables and triggers. **Safety:** re-runnable, but destructive.

### queries.sql — Dedicated SQL Query Collection

**Purpose:** read-only workbook containing 21 numbered queries demonstrating `INNER JOIN`, `LEFT JOIN`, connecting-route `SELF JOIN` (`routes r1 JOIN routes r2 ON r1.destination = r2.source`), `GROUP BY` + `HAVING`, nested and correlated subqueries, `CASE`, date functions, `ROW_NUMBER()`, `RANK()` (routes by net revenue and buses by utilization), cumulative daily revenue (`SUM(daily_revenue) OVER (ORDER BY sale_date)`), cancellation rate, occupancy, and `audit_log` inspection.

### kpi_reports.sql — Business KPI SQL Definitions

**Purpose:** read-only file defining 8 management KPIs with 1–2 line interpretations (documented in [KPI Reports and Interpretations](#kpi-reports-and-interpretations) below). Safe to run as `busgo_report`.

### verify.sql — Read-Only Database Verification

**Purpose:** proves that the database structure and demo data match expectations.

**Checks performed:**

1. Count of base tables (10: 9 domain tables + `audit_log`) and object inventory (views, triggers, routines, foreign keys, `CHECK` constraints).
2. Seed record counts for every table (verifying 50+ bookings, 15 buses, 15 routes).
3. Derived `bookings.passenger_count` consistency check (`0` mismatches).
4. Sold-out trip availability for `SCH-04` and the waiting-list queue.
5. Duplicate active seat detection, overbooked trips, orphan payments, active-booking refunds, and passenger/schedule consistency checks (all must return zero rows).
6. Refund function output for 30, 18, 6 and 2 hours (90/75/50/0), latest `audit_log` entries, and `SHOW GRANTS FOR CURRENT_USER()`.

The script contains only `SELECT` statements and is intended to be **read-only**. It does not modify records, so it can be re-run at any time after setup.

**Dependencies:** run after all setup scripts. **Safety:** safe.

### busgo_full_setup.sql — Combined Database Setup Script

**Purpose:** a generated, single-file setup for MySQL Workbench or the terminal runner.

It is produced by:

```bash
npm run db:build
```

The generator is `backend/scripts/build-sql.js`. It concatenates the modular files in this order:

1. `setup_user.sql`
2. `schema.sql`
3. `indexes.sql`
4. `views.sql`
5. `triggers.sql`
6. `procedures.sql`
7. `seed.sql`

`verify.sql` is **not** included.

**Why a combined file is useful:** it lets a beginner initialize the whole database with one execution instead of opening seven files. The modular files remain the source of truth for reading, reviewing and editing.

**Why it is generated:** keeping the combined file in sync by hand is error-prone. Regenerating it from the modules guarantees the same content.

> **Do not edit `busgo_full_setup.sql` by hand** — the header says it is generated.

> **Warning — destructive:** the combined file includes `schema.sql` (drops tables) and `seed.sql` (truncates and repopulates). Running it against an existing database can destroy data. Use it only for an intentional fresh setup.

---

## KPI Reports and Interpretations

The canonical SQL definitions for all eight management KPIs live in [`backend/database/kpi_reports.sql`](file:///d:/Collage%20Projects/Bus%20Go%20(DBMS%20Project)/backend/database/kpi_reports.sql) and are safe to run under the read-only `busgo_report` account. In the React admin UI, `AdminOverviewPage` and `AdminReportsPage` fetch live SQL aggregates from `GET /api/admin/stats` and `GET /api/admin/reports` rather than mixing static monthly placeholders with database values.

| # | KPI Name | SQL Source / Metric | What It Measures & Management Interpretation |
| ---: | --- | --- | --- |
| 1 | Revenue funnel (gross, refunds, net) | `payments` + `refunds` (`SUM(amount)`, `SUM(refund_amount)`, `refund_ratio_pct`) | Net revenue is what BusGo retains after refunds; a rising refund ratio signals excessive cancellations or weak schedule reliability. |
| 2 | Total bookings & cancellation rate | `bookings` (`COUNT(*)`, `SUM(CASE WHEN status='cancelled'...) / COUNT(*) * 100`) | Tracks conversion volume versus lost tickets; high cancellation rates on a corridor point to timing or pricing issues. |
| 3 | Fleet & schedule occupancy % | `vw_schedule_availability` (`SUM(booked_seats) / SUM(total_seats) * 100`) | Shows how efficiently offered seats are sold; corridors under ~50% load need schedule pruning, smaller buses, or fare adjustments. |
| 4 | Route-wise revenue | `routes` + `schedules` + `bookings` + `refunds` (`gross_revenue`, `refunded_amount`, `revenue_per_trip`) | Identifies top-earning corridors to protect with premium coaches and underperforming routes needing promotion. |
| 5 | Waiting-list demand | `vw_schedule_availability` (`waiting_count > 0 OR available_seats = 0`) | Highlights sold-out trips with unserved passenger demand where adding an extra departure or larger coach captures lost sales. |
| 6 | Customer loyalty (repeat share) | `bookings` CTE grouped by `user_id` (`bookings >= 2`) | Measures retention; a high repeat share shows commuters return, while a low share means acquisition relies on one-off riders. |
| 7 | Refund leakage by corridor | `routes` + `schedules` + `bookings` + `refunds` (`SUM(refund_amount)`, `AVG(refund_percentage)`) | Pinpoints which corridors absorb the largest refund payouts so management can target operational fixes or policy review. |
| 8 | Daily sales & cumulative collections | `vw_daily_sales` (`collected`, `refunded`, `net_daily_sales`, `SUM(collected) OVER (ORDER BY sale_date)`) | Tracks day-by-day payment inflow versus refunds so finance can spot peak booking days and cash-flow slowdowns early. |

---

## Database Execution Order

Run the files in this order:

| Order | File | Purpose |
| ---: | --- | --- |
| 1 | `setup_user.sql` | Create `busgo_db`, least-privilege roles, `busgo_app` and `busgo_report`. |
| 2 | `schema.sql` | Create the 9 domain tables + `audit_log` and relationships. |
| 3 | `indexes.sql` | Add secondary indexes. |
| 4 | `views.sql` | Create the 5 reporting views. |
| 5 | `triggers.sql` | Create the 21 triggers (validation, derived-value, audit). |
| 6 | `procedures.sql` | Create the stored function and 6 procedures. |
| 7 | `seed.sql` | Insert the expanded demo dataset (57 bookings, 15 buses/routes). |
| 8 | `verify.sql` | Run read-only verification checks. |

**Why the order matters:**

- `setup_user.sql` must run first because every later file uses `busgo_db`.
- `schema.sql` must run before indexes, views, triggers and seed because they reference tables.
- `indexes.sql` must run after the tables exist.
- `views.sql` must run after the tables it joins.
- `triggers.sql` must run after the tables it guards; running it before `seed.sql` means the seed data is validated by the same triggers.
- `procedures.sql` references tables and views, so those must exist first.
- `seed.sql` must run after tables and triggers because its inserts must satisfy foreign keys and trigger rules.
- `verify.sql` runs last to confirm everything is present.

You can re-run `verify.sql` later at any time.

`busgo_full_setup.sql` is an **alternative** to running files 1–7 individually. Do not run it *and* the individual files as a second setup step; choose one path. After either path, run `verify.sql`.

---

## SQL File Safety and Destructiveness

| File | Re-run safety | Existing data impact |
| --- | --- | --- |
| `setup_user.sql` | Fresh setup / caution | Does not delete application records; sets placeholder passwords unless edited (use `migration_least_privilege_roles.sql` on existing DBs). |
| `migration_least_privilege_roles.sql` | Safe | Non-destructive role migration for existing servers without resetting `busgo_app`'s password. |
| `migration_assignment_upgrade.sql` | Safe / idempotent | Additive migration adding `audit_log`, `passenger_count`, and demo rows 23–57. |
| `schema.sql` | Destructive | Drops and recreates tables (and drops views). |
| `indexes.sql` | Normally once | Duplicate index creation may fail. |
| `views.sql` | Re-runnable | Replaces views with `CREATE OR REPLACE VIEW`. |
| `triggers.sql` | Re-runnable | Drops and recreates triggers. |
| `procedures.sql` | Re-runnable | Drops and recreates routines. |
| `seed.sql` | Destructive | Truncates and repopulates tables. |
| `queries.sql` | Safe | Read-only 21-query assignment workbook. |
| `kpi_reports.sql` | Safe | Read-only 8-KPI business report workbook. |
| `verify.sql` | Safe | Read-only checks. |
| `busgo_full_setup.sql` | Destructive | Includes schema and seed operations. |

> **Back up important data first.** Before running `schema.sql`, `seed.sql` or `busgo_full_setup.sql` against a database you care about, export a dump or copy the database. These scripts are designed for a fresh demo setup, not for migrating production data.

---

## Local MySQL Database Setup (Windows)

This guide assumes **Windows**, **MySQL Server 8**, **MySQL Workbench** and **Node.js** are installed or will be installed. Every developer uses their **own local MySQL installation**; the repository only provides the SQL scripts.

### MySQL Server vs MySQL Workbench

- **MySQL Server** is the actual database engine. It stores data, listens on port `3306` by default and executes SQL.
- **MySQL Workbench** is a graphical client used to connect to a server, run SQL and inspect objects.

Workbench without a running MySQL Server cannot store anything. Installing both is required.

### Step-by-step setup

1. **Install MySQL Server 8.**
   - Use the official MySQL Installer for Windows.
   - Choose a MySQL Server 8.x product and complete the configuration.
   - Remember the administrator (`root`) password in a safe place. Do not commit it anywhere.
   - Keep the default port `3306` unless you have a reason to change it.

2. **Install MySQL Workbench.**
   - Add MySQL Workbench from the same installer.
   - It is only a client; it does not replace the server.

3. **Start the local MySQL Server.**
   - Open **Services** (`services.msc`) and start the MySQL service, or start it from the MySQL Installer/Command Line.
   - Confirm the service is running before connecting.

4. **Open MySQL Workbench.**
   - Create or open a connection to `localhost` / `127.0.0.1` on port `3306`.

5. **Connect as an administrator.**
   - Use the `root` account (or another account with `CREATE DATABASE`, `CREATE USER`, `GRANT` and DDL rights).
   - The application account cannot create a database or a user.

6. **Open the SQL scripts.**
   - In Workbench, use **File → Open SQL Script** and browse to `backend/database/`.

7. **Run `setup_user.sql` first.**
   - Open `backend/database/setup_user.sql`.
   - Choose a strong password for the application account in the file, and plan to put the same value in `backend/.env`.
   - Execute the whole file with **Query → Execute (All or Selection)** or `Ctrl+Shift+Enter`.
   - This creates `busgo_db` and the restricted `busgo_app` account.

8. **Run the schema and remaining scripts in order.**
   - `schema.sql`
   - `indexes.sql`
   - `views.sql`
   - `triggers.sql`
   - `procedures.sql`
   - `seed.sql`
   - For each file: open it, confirm the connection is the local server, and execute the whole file.
   - The `DELIMITER $$` blocks in `triggers.sql` and `procedures.sql` are handled by Workbench when the whole file is executed.

   Alternatively, open the generated `backend/database/busgo_full_setup.sql` and execute it once. It performs steps 7 and 8 in the correct order.

9. **Refresh the Schemas panel.**
   - In the left sidebar, right-click **Schemas** and choose **Refresh All**.
   - Expand `busgo_db`.

10. **Inspect the objects.**
    - **Tables:** ten base tables (nine domain tables including `bookings`, `passengers` and `waiting_list`, plus `audit_log`).
    - **Views:** five `vw_*` views.
    - **Stored Procedures:** six `sp_*` routines.
    - **Functions:** `fn_refund_percentage`.
    - **Triggers:** twenty-one `trg_*` triggers (visible under each table or in the schema triggers list).

11. **Run `verify.sql`.**
    - Open `backend/database/verify.sql` and execute it.
    - It should report ten base tables, the expected seed counts (57+ bookings, 15 buses/routes), zero `passenger_count` mismatches, the sold-out `SCH-04` row, the waiting queue, zero duplicate seats, refund percentages of 90/75/50/0, and the active account grants.

> **No Docker is required.** This project uses a normal local MySQL Server installation.

---

## Frontend and Backend Local Setup

### Prerequisites

- Node.js **20 or newer** (declared in `backend/package.json`).
- npm (bundled with Node.js).
- A running local MySQL 8 server with the database set up as described above.

The frontend and backend have **independent `package.json` files**. Install dependencies separately in each folder.

### 1. Configure and start the backend

```bash
cd backend
npm install
```

Create the local environment file from the template:

```powershell
# Windows PowerShell / CMD
copy .env.example .env
```

```bash
# macOS / Linux
cp .env.example .env
```

Edit `backend/.env` and set your own local values. The variable **names** are:

```ini
NODE_ENV=development
PORT=5000
CORS_ORIGIN=http://localhost:3000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=busgo_app
DB_PASSWORD=<your-application-database-password>
DB_NAME=busgo_db
DB_CONNECTION_LIMIT=10

JWT_SECRET=<a-long-random-secret-at-least-32-characters>
JWT_EXPIRES_IN=12h

ALLOW_DEMO_LOGIN=true
DEMO_LOGIN_EMAILS=<comma-separated-demo-emails>
```

- Use the **same** application password you configured in `setup_user.sql`.
- `JWT_SECRET` is required and must be at least 32 characters; the server refuses to start otherwise.
- `DB_ADMIN_USER` / `DB_ADMIN_PASSWORD` are only needed if you use the terminal setup script (`npm run db:setup`). They are not needed when you run SQL in Workbench.
- Never commit `.env`. The repository `.gitignore` already excludes it; only `.env.example` is tracked.

Start the API:

```bash
npm start        # http://localhost:5000
# or
npm run dev      # node --watch for automatic restart
```

The server checks the database connection on startup and logs the MySQL version and database name.

### 2. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite serves the app at **http://localhost:3000**.

In development, `frontend/vite.config.ts` proxies `/api` to `http://localhost:5000` (overridable with `VITE_API_PROXY`). The browser therefore calls `/api/...` on port 3000 and Vite forwards the request to Express.

For a production build served from a different origin, set `VITE_API_URL` to the full API base URL before building:

```bash
# Example placeholder, not a real deployment URL
VITE_API_URL=https://api.example.com/api npm run build
```

### Frontend scripts

From `frontend/`:

| Command | What it does |
| --- | --- |
| `npm run dev` | Start Vite on port 3000 |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | Type-check with `tsc --noEmit` |
| `npm run start:api` | Start the backend once |
| `npm run dev:api` | Start the backend in watch mode |
| `npm run db:build` | Regenerate `busgo_full_setup.sql` |
| `npm run db:setup` | Run the combined setup from the terminal |
| `npm run db:verify` | Run database structural/seed verification |
| `npm run test:api` | Run the backend test suite |

The `*:api` and `db:*` scripts delegate to `../backend`.

### Backend scripts

From `backend/`:

| Command | What it does |
| --- | --- |
| `npm start` | Start Express on port 5000 |
| `npm run dev` | Start Express with `node --watch` |
| `npm run db:build` | Regenerate `database/busgo_full_setup.sql` from the modules |
| `npm run db:setup` | Execute the combined setup using admin credentials |
| `npm run db:verify` | Verify tables, seed counts, views, triggers, routines and refund policy |
| `npm run hash-password` | Generate a bcrypt hash (utility) |
| `npm test` | Run API and concurrency tests |

---

## Database Verification and API Testing

### 1. Structural verification with `verify-db.js`

From `backend/` (or `frontend/` with the delegating script):

```bash
npm run db:verify
```

This uses the database configured in `backend/.env` and checks:

- ten base tables (9 domain tables + `audit_log`) and `bookings.passenger_count`,
- minimum seed counts (55+ bookings, 15+ buses/routes, 30+ schedules, 100+ passengers),
- at least five views, twenty triggers and seven routines,
- zero duplicate active seat rows, zero overbooked trips, and zero passenger/schedule or derived-count mismatches,
- the refund function returns 90/75/50/0,
- `SCH-04` is sold out and has a waiting queue,
- least-privilege grants on the runtime MySQL account (no `ALL PRIVILEGES` or DDL grants).

The script prints `PASS`/`FAIL` lines and exits with a non-zero code if a check fails.

### 2. Manual SQL verification with `verify.sql`

Open `backend/database/verify.sql` in MySQL Workbench and execute it. It is read-only and can be re-run. Use it to inspect the table list, seed counts, sold-out trip, queue, duplicate-seat check and refund function output.

### 3. API health and smoke checks

With the backend running on port 5000:

| Check | Request | Expected |
| --- | --- | --- |
| Liveness | `GET http://localhost:5000/api/health` | `{ "success": true, "data": { "status": "ok", … } }` |
| Database | `GET http://localhost:5000/api/health/db` | MySQL version and database name |
| Route index | `GET http://localhost:5000/api` | List of available endpoint groups |
| Catalog | `GET http://localhost:5000/api/schedules` | Seed schedules |
| Seat map | `GET http://localhost:5000/api/schedules/SCH-01/seats` | Seats, booked labels, availability and waiting count |
| Bootstrap | `GET http://localhost:5000/api/bootstrap` (with bearer token) | One-call dataset for the frontend |

Example with PowerShell:

```powershell
Invoke-RestMethod http://localhost:5000/api/health
Invoke-RestMethod http://localhost:5000/api/health/db
Invoke-RestMethod http://localhost:5000/api/schedules
```

### 4. Integration and concurrency tests

```bash
cd backend
npm test
```

This runs the Node test runner over `tests/*.test.js`. The suite covers health endpoints, login, protected routes, bootstrap data, booking/cancellation behavior and a simultaneous double-booking race (`concurrency.test.js`) that expects exactly one request to succeed.

The tests use the same `backend/.env` database and may create test bookings. Point them at a disposable database if you do not want test rows in your demo dataset. Run the suite to see the current result rather than assuming a pass/fail count.

### What you can verify

| Area | How |
| --- | --- |
| Database connectivity | `GET /api/health/db` or the backend startup log |
| Tables and views | `npm run db:verify` or `verify.sql` |
| Seed data | `verify.sql` seed-count queries or `npm run db:verify` |
| Schedule availability | `GET /api/schedules/:id/seats` or `vw_schedule_availability` |
| Seat consistency | Duplicate-seat query in `verify.sql`; concurrency test |
| Refund calculation | `fn_refund_percentage` check in `verify.sql`; `/api/bookings/refund-quote` |
| Waiting-list behavior | `vw_waiting_list_queue`, `SCH-04` check, admin promotion endpoint |

---

## Troubleshooting

| Problem | Likely cause | Solution |
| --- | --- | --- |
| `MySQL server is not running` / connection refused | MySQL service is stopped or the port is wrong | Start the MySQL service in Windows Services; confirm `DB_HOST`/`DB_PORT`. |
| `Access denied for user 'busgo_app'` | Wrong password, wrong host, or the account was not created | Re-run `setup_user.sql`, then set the same password in `backend/.env`. Use the same host style (`localhost` vs `127.0.0.1`) consistently. |
| `Unknown database 'busgo_db'` | Database was never created | Run `setup_user.sql` and `schema.sql` as an administrator. |
| Missing tables or views | Setup stopped early or files were run out of order | Follow the execution order table and re-run the missing scripts. |
| Trigger/function creation error (for example error 1419 with binary logging) | Creating triggers/functions needs more privilege than the app account has | Run `triggers.sql` and `procedures.sql` as an administrator in Workbench, or have an administrator relax `log_bin_trust_function_creators` for the setup and restore it afterwards. Do not grant `SUPER` to the runtime account casually. |
| `DELIMITER` syntax error | Only part of a trigger/procedure file was executed | Execute the whole file with `Ctrl+Shift+Enter` in Workbench, or use `npm run db:setup`. |
| Backend exits with `JWT_SECRET is not set` | `.env` is missing or incomplete | Copy `.env.example` to `.env` and set a random secret of at least 32 characters. |
| Backend cannot connect to MySQL | Wrong `.env` values or the server is not running | Check `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`; start MySQL; confirm the app user works in Workbench. |
| Frontend shows “BusGo API unavailable” | Backend is not running on port 5000 | Start the backend with `npm start` or `npm run dev:api`, then retry. |
| CORS error | Frontend origin not allow-listed | Add the origin to `CORS_ORIGIN` (comma-separated) and restart the backend. |
| Port 3000 or 5000 already in use | Another process is using the port | Stop the other process, or change the Vite port / backend `PORT` and update the proxy target. |
| `Cannot find module` after cloning | Dependencies are not installed in that folder | Run `npm install` inside `frontend/` and separately inside `backend/`. |
| Duplicate index error when re-running `indexes.sql` | The indexes already exist | Skip the file, or drop the specific index before recreating it. |
| Demo sign-in is forbidden | Demo login disabled or e-mail not allow-listed | Set `ALLOW_DEMO_LOGIN=true` and add the e-mail to `DEMO_LOGIN_EMAILS`. Disable demo login for real deployments. |
| Seed data disappeared after running setup again | `schema.sql`/`seed.sql` are destructive | This is expected; do not run them over data you need. Restore from a backup. |

---

## Technology and Security Notes

### Credentials and environment files

- Real `.env` files are **private** and are excluded by `.gitignore`.
- Only `.env.example` templates belong in the repository.
- Never commit database passwords, JWT secrets, API keys or tokens.
- This README intentionally contains **no real credentials and no `.env` contents**. Values shown in examples are placeholders such as `<your-application-database-password>`.
- Each developer should configure their own local database credentials.

### Use the restricted application account

Run the API as `busgo_app`, not as `root`. The application account has only the row-level and `EXECUTE` privileges it needs. Keep `root` for one-time setup and administration.

### Secrets

- `JWT_SECRET` must be long, random and private. The server enforces a minimum length of 32 characters.
- Rotate secrets if they are exposed.
- Do not reuse the database password as the JWT secret.

### Authentication and transport

- Passwords are stored as **bcrypt** hashes, never plain text.
- JWTs are sent as `Authorization: Bearer <token>` and checked on protected routes.
- `helmet` sets safer HTTP headers, and `cors` limits browser origins.
- If MySQL is remote rather than local, use TLS and avoid sending credentials over untrusted networks.
- Disable `ALLOW_DEMO_LOGIN` in any real deployment.

### Git hygiene

- `.env`, `node_modules/`, `dist/`, coverage output and logs are ignored.
- `.env.example` is intentionally tracked.
- Review `git status` before committing to ensure no local secrets or build artifacts are included.

---

## Demo Accounts

The seed dataset contains customer and administrator accounts so the application can be explored immediately. The shared demo password is defined in `backend/database/seed.sql` and is deliberately **not repeated in this README**.

| Account e-mail | Role | Purpose |
| --- | --- | --- |
| `suryadip.das@busgo.in` | Admin | Default demo account with full customer and admin access |
| `priya.sharma@gmail.com` | Customer | Waiting-list position #1 on the sold-out `SCH-04` trip |
| `admin@busgo.in` | Admin | Separate administrator account |

The React app can sign in through the allow-listed demo-login flow, or through normal e-mail/password login when demo login is disabled.

---

## Summary

BusGo is a complete, database-backed reservation system:

- React + Vite frontend, Express + Node.js API, MySQL 8 database.
- Nine domain tables (plus `audit_log`) with 11 foreign keys, 35+ index objects, 5 views, 21 triggers, 6 procedures and 1 function.
- Transactional booking and cancellation with row locking and rollback.
- Automatic refund calculation and FIFO waiting-list promotion.
- Role-based customer and administrator experiences paired with least-privilege MySQL roles.
- Reproducible SQL setup, expanded 57-booking demo seed data, 21 analytical queries, 8 business KPIs and read-only verification.

For a fresh setup, create the local MySQL database with the scripts in `backend/database/`, configure `backend/.env`, install dependencies in both folders, start the API, start the frontend, and run `npm run db:verify`.

## 👥 Project Teammate
1. Suryadip Das
2. Srishti Kumari
3. Subhojit Patra
