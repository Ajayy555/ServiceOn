# ServiceON — Functional Requirements Document (FRD)

**Doorstep Cleaning & Cooking Services Platform**
**Location Focus:** Chandigarh / Tricity (Mohali, Panchkula)
**Purpose:** Learning project (MERN + DevOps + AI) with real startup potential

*** IMPORTANT:
create attractive Landing page 
categories Cooking ,Cleaning,Plumbing ,Salon and Spa,electrician + aur bhi categories bhi ;eye catching attarctive aur achaa sa Landing hona chahiye bikul ek profesioanl vibrant and colourful use free Images Avaiaable ;Ai Agent widget bhi ek dam clasic and p rofesional hona chahiye.
-Build each single phase with slow phase so i can learn from that all techstack used as i build this project to learn all teck stack help me out reach the goal.
koi tool key required toh muhe guide krna setup k liye


## 1. Project Overview

ServiceON is a SaaS-style platform where customers book doorstep home services
(cleaning, cooking, etc.) via a website. Bookings are managed by an internal
Admin/Ops/Support team through a protected dashboard. Customers can pay online
(20% discount incentive) or opt for cash. An AI agent (chat + voice) on the
landing page can understand natural language and directly create a booking.

**Core Goal:** Cover CI/CD, Docker, Stripe, Redux, Socket.IO, AI agent widgets
(chat + voice), MongoDB, JWT + cookie auth, role-based authorization, and a
microservices architecture — inside one real, resume-worthy product.

**How this document should be used:** This FRD is detailed enough to hand to
an AI coding tool and have it build the full system. However, the build is
intentionally done **slowly, in small chunks, one piece at a time** (see
Section 9 — Phased Build Plan), not all at once — the goal is learning
alongside building, not just getting finished code. Each phase should be its
own focused session: understand it, build it, test it, THEN move to the
next phase.

---

## 2. Tech Stack (Finalized)

| Layer | Technology | Notes |
|---|---|---|
| Frontend (Landing + Admin) | Next.js (App Router) | Single codebase, route groups for public vs protected |
| State Management | Redux (Redux Toolkit) | Admin dashboard state — bookings, live stats, notifications |
| Styling | Tailwind CSS | |
| Backend | Node.js + Express | **Modular Monolith** — all modules in one Express app, one process |
| Database | MongoDB | Single `serviceon` database, separate collections per module |
| Auth | JWT + httpOnly Cookies | Access + refresh token pattern |
| Authorization | Role-Based Access Control (RBAC) | Admin / Ops / Support / Staff / Customer |
| Real-time | Socket.IO | Chat, live slot updates, live admin stats |
| Push Notifications | Firebase Cloud Messaging (FCM) | Background/offline alerts |
| In-app Notifications | Socket.IO | Real-time bell/toast while app is open |
| Email Notifications | Nodemailer + free SMTP (e.g. Resend/Brevo free tier) | Booking confirmation, receipts, ticket updates |
| Caching / Queues | Redis | Session/refresh token store, slot-lock cache, rate limiting, job queue (BullMQ) |
| AI (Chat) | Groq (Llama models, function calling) | Free tier, fast inference |
| AI (Voice) | ElevenLabs + Deepgram | Deepgram = speech-to-text, ElevenLabs = text-to-speech |
| Payments | Stripe (Test Mode) | Learning-focused; Razorpay swap possible later for real launch |
| Containerization | Docker + Docker Compose | Single container for the monolith + MongoDB + Redis |
| CI/CD | GitHub Actions | Auto build/test on push |
| Deployment (later) | Railway / Render (free tier) | One service deployment — cost-effective |

---

## 3. Codebase Structure

**Architecture Decision (Updated):** Switched from Microservices → **Modular Monolith**
for cost-efficiency, simpler deployment, and learning focus. All modules live in one
Express app, one process, one port. Can be split into microservices later if scale demands it.

### Repo 1: `serviceon-backend` (Modular Monolith)
```
serviceon-backend/
├── index.js                    ← ONE Express app entry point — mounts all modules
├── package.json                ← ONE set of dependencies for all modules
├── .env                        ← ONE environment file
├── .env.example
├── .gitignore
├── README.md
├── .github/workflows/ci.yml    ← Phase 11
└── src/
    ├── config/
    │   ├── db.js               ← shared MongoDB connection (serviceon database)
    │   └── redis.js            ← shared Redis client
    ├── middleware/
    │   └── auth.js             ← shared protect + requireRole (used by all modules)
    ├── utils/
    │   └── token.js            ← shared JWT generate/verify + cookie helpers
    └── modules/
        ├── auth/               ✅ Phase 1
        │   ├── models/User.js
        │   ├── controllers/authController.js
        │   └── routes/authRoutes.js
        ├── booking/            ✅ Phase 2
        │   ├── models/ (Service.js, Slot.js, Booking.js)
        │   ├── controllers/ (serviceController, slotController, bookingController)
        │   └── routes/bookingRoutes.js
        ├── payment/            ✅ Phase 3
        │   ├── models/Payment.js
        │   ├── controllers/paymentController.js
        │   └── routes/paymentRoutes.js
        ├── support/            🔜 Phase 5
        ├── ai/                 🔜 Phase 8
        └── notification/       🔜 Phase 7
```

### Repo 2: `serviceon-frontend` (standalone Next.js app)
```
serviceon-frontend/
├── app/
│   ├── (public)/         → landing, pricing, booking widget
│   ├── (team)/team/      → single dashboard route — PROTECTED
│   │   ├── page.tsx      → role-aware home (renders different sections per role)
│   │   ├── bookings/     → visible to admin, ops (full), staff (own jobs only)
│   │   ├── tickets/      → visible to admin, support
│   │   └── settings/     → visible to admin only
│   └── api/              → optional BFF routes
├── middleware.ts         → JWT cookie check on /team/*, redirects if not logged in
├── store/                → Redux store, slices (includes current user's role)
├── components/
│   └── team/             → role-gated buttons/sections (shown/hidden by role)
└── README.md
```
**One route, role-based UI** — not separate `/admin` and `/staff` paths.
After login, everyone lands on `/team`. `middleware.ts` only checks "is this
user logged in at all" (any of admin/ops/support/staff). Inside the page,
components check `user.role` and conditionally render sections/buttons —
e.g. Staff sees only "My Jobs" card, Admin sees "My Jobs" + "All Bookings" +
"Pricing" + "Team Management". This teaches **UI-level role gating**, on top
of the **API-level role gating** already built in the backend
(`requireRole()` shared middleware) — both matter, since hiding a button in
the UI is not real security, the backend check is what actually protects data.

**Route protection concept (Next.js Middleware):**
- `middleware.ts` intercepts every request to `/team/*`
- Reads JWT from httpOnly cookie → verifies signature/expiry
- No valid token → redirect to `/login`
- Inside `/team`, page/component-level checks handle role gating (e.g.
  Support sees no "Pricing" section) — middleware just gates "logged in or not"

---

## 4. User Roles & Permissions

| Role | Access |
|---|---|
| **Admin** | Full access — pricing, services, all bookings, all tickets, user management, analytics |
| **Ops** | Manage bookings, assign staff, view schedules — no pricing/user management |
| **Support** | View & respond to tickets, live chat — no booking/pricing edit access |
| **Staff** | Specialized per service category (e.g. Cleaning, Cooking) — sees only own assigned bookings, updates job status (accepted/on-the-way/completed) |
| **Customer** | Public booking flow, own booking history, own support tickets |

**Staff specialization & assignment logic:**
- Staff profile has a `specialization` field (e.g. `["cleaning"]`, `["cooking"]`, or both) and a `location` (lat/lng)
- Jobs are **auto-assigned** to the nearest matching, available staff within
  a 30 km radius — no manual step needed for the normal case
- Full matching, notification, accept/reject, and admin-fallback logic is
  detailed in **Section 5.2.2 – 5.2.4**
- Staff dashboard view (inside `/team`, gated by role) shows only bookings
  assigned to them, with earnings (post-commission) clearly shown
- Status flow: `Assigned → Accepted → On the way → In progress → Completed`
  each transition triggers a Socket.IO event + notification to customer

---

## 5. Core Modules & Features

### 5.1 Landing Page (Public, SEO-focused)
- Service listing (Cleaning, Cooking, etc.) with pricing
- City-specific SEO pages (`/cleaning-services-chandigarh`, `/cleaning-services-mohali`)
- Next.js SSR/SSG for fast load + crawlability
- Meta tags, Open Graph tags, JSON-LD structured data (SoftwareApplication/LocalBusiness schema)
- `sitemap.xml` + `robots.txt`
- Core Web Vitals: `next/image` optimization, lazy loading, font optimization

### 5.2 Booking Flow
- Select service → select date/time slot (calendar UI)
- Real-time slot locking via Socket.IO (prevents double-booking)
- Enter address (with lat/lng — captured via browser geolocation or manual pin)
- **Price confirmation screen** (mandatory, both entry points — see 5.2.1)
- Choose payment: **Online (20% discount)** or **Cash on Delivery (full price)**
- Stripe Checkout / PaymentIntent for online payment
- Booking confirmation → triggers auto-assignment (see 5.2.2)

#### 5.2.1 Price Confirmation (before payment, both Landing form AND AI agent)
Whether the customer books via the normal landing page form OR via the AI
chat/voice agent, **both paths must converge on the same confirmation step**
before payment is taken:
- Service name + description
- Base price
- Discount applied (if online payment chosen) — show original price struck
  through + discounted price
- Final price to be charged
- Selected date/time/address, editable before confirming
- Explicit "Confirm & Pay" action — nothing is booked or charged before this

This is a shared component/logic used by both the booking form and the AI
agent's `createBooking()` function — the AI agent should call the SAME
pricing/summary logic as the manual form, not duplicate it, so numbers can
never mismatch between the two entry points.

#### 5.2.2 Staff Auto-Assignment Logic
Once a booking is confirmed (paid or COD), the system automatically finds
and notifies a staff member — no manual admin step needed for the happy path.

**Matching rules (in order):**
1. Staff `role = staff`
2. Staff `specialization` includes the booked service category (e.g. "cleaning")
3. Staff `isActive = true` and currently marked available (not on another job)
4. Staff `location` is within a **30 km radius** of the booking address
   (calculated using lat/lng — MongoDB geospatial query `$geoNear` /
   `$maxDistance`, or a simple Haversine distance check for v1 simplicity)

**If one or more staff match:**
- Nearest matching staff is notified first (Socket.IO in-app + FCM push +
  email) with: service type, customer address, scheduled time, **job price
  after commission** (see 5.2.3)
- Staff has a time window to **Accept** or **Reject** from their `/team` view
- **Accept** → booking's `jobStatus` becomes `assigned`, customer notified
  ("Your service partner has been assigned")
- **Reject** (or no response in time window) → system tries the **next
  nearest matching staff** automatically, same flow repeats

**If NO staff matches at all (none in radius / none available):**
- Booking's `jobStatus` becomes `unassigned` — customer is shown/notified:
  *"No service partner available in your area right now."*
- Booking still exists (already paid, if online) — it now needs **manual
  admin handling** (see 5.2.4), it does NOT get silently lost

#### 5.2.3 Staff Commission & Pricing
- Each service has a `basePrice`
- Platform commission is a configurable percentage (e.g. `commissionPercent`
  field on Service or a global config — decide exact value later, keep it
  editable, not hardcoded)
- Staff sees, per job offer/notification: **job price they will actually
  earn** = `basePrice - commission`, clearly labeled (e.g. "You earn ₹400
  (platform fee ₹100 of ₹500)") — full transparency before they accept
- Admin dashboard can see both numbers too: customer-paid price and
  staff-payout price, per booking

#### 5.2.4 Admin Handling of Unassigned/Rejected Bookings
This needs a **clearly visible queue** in the admin dashboard — not buried:
- A dedicated "Needs Attention" / "Unassigned Bookings" section on `/team`
  (visible to Admin + Ops roles)
- Shows: booking details, why it's here (no staff in radius / all nearby
  staff rejected), how long it's been waiting
- Admin/Ops can **manually assign any staff** (even outside the normal
  30 km auto-match, if they judge it reasonable) from a searchable staff list
- Once manually assigned, same Accept/Reject notification flow applies to
  that staff member
- If manually assigned staff also rejects, it returns to this same queue —
  it should never disappear or get "stuck" silently anywhere

### 5.3 AI Agent Widget (Landing Page)
**Two modes, same widget:**
- **Chat mode:** Text conversation via Groq (function calling) — understands
  intent ("book cleaning tomorrow, 2BHK"), asks follow-ups, calls a
  `createBooking()` function once details are confirmed
- **Voice mode:** Deepgram converts speech → text → sent to Groq agent →
  response converted to speech via ElevenLabs → played back to user
- Before finalizing, the agent must show the **same price confirmation
  summary** described in 5.2.1 (service, price, discount, final amount,
  date/time/address) and get an explicit "yes, confirm" from the user —
  the agent cannot silently charge/book without this step
- Fallback: if AI can't resolve, escalate to human support agent via
  Socket.IO live chat

### 5.4 Support & Ticketing
- Customers raise tickets (post-booking issues) or use live chat
- Socket.IO: typing indicators, online/offline agent presence, read receipts,
  room-based chat (1 room per conversation), reconnection handling
- AI pre-triage: auto-categorize ticket (Booking issue / Payment issue /
  Service quality) before reaching a human agent

### 5.5 Admin Dashboard (inside `/team`, role-gated, Redux-driven)
- Live bookings feed (real-time via Socket.IO)
- **"Needs Attention" queue** — unassigned/rejected bookings (see 5.2.4),
  front and center, not buried in a tab — this is the queue that needs the
  fastest human reaction time in the whole system
- Manual staff assignment (search/filter staff, override the 30 km auto-match if needed)
- Ticket queue (Support role)
- Basic analytics (bookings/day, revenue, commission earned, active chats)
- Redux manages: active chats, notification badges, live booking list,
  unassigned-bookings count (for a persistent badge/alert), staff status

### 5.6 Notifications (3 channels — each teaches a different concept)

| Channel | Tech | When it fires | What it teaches |
|---|---|---|---|
| **In-app real-time** | Socket.IO | User/admin has tab open — instant toast/bell update | Event-driven real-time UI, Redux notification slice |
| **Email** | Nodemailer + SMTP | Booking confirmed, payment receipt, ticket resolved | Transactional email, templating, async job handling |
| **Push (background)** | Firebase Cloud Messaging | App/tab closed — booking status change, staff arriving, new ticket (admin) | Device tokens, background delivery, service workers |

**Reliability pattern (this is where Redis fits in):**
- Notification "jobs" (email/push) are pushed to a **Redis queue (BullMQ)**
  instead of sent synchronously in the request — so booking API responds
  fast, and a worker process sends email/push in the background
- This teaches a real production pattern: **don't block the main request on
  slow I/O (SMTP/FCM calls)**

### 5.6.1 Redis — where it's used across the project
- **Slot locking:** when a customer selects a time slot, lock it in Redis for
  ~5 minutes (`SETEX`) so no one else can book it while they pay — released
  on payment success/failure or timeout
- **Refresh token store:** store valid refresh tokens in Redis for fast
  revocation (logout = delete key) instead of only relying on JWT expiry
- **Rate limiting:** `express-rate-limit` backed by Redis store (works across
  multiple service instances, not just in-memory per-process)
- **Notification queue:** BullMQ (built on Redis) for email/push background jobs
- **Caching:** cache frequently-read data like service list/pricing (rarely
  changes) to reduce MongoDB load

### 5.7 Auth & Security
- JWT (short-lived access token + long-lived refresh token)
- httpOnly, Secure cookies (no token exposure to JS/XSS)
- Refresh token rotation
- `express-rate-limit` on auth routes (brute-force protection)
- Role middleware on every protected route (frontend **and** backend)

---

## 6. Microservices Breakdown

| Service | Responsibility | Key Endpoints (sample) |
|---|---|---|
| **auth-service** | Signup, login, JWT issue/refresh, role management | `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/me` |
| **booking-service** | Services catalog, slots, bookings CRUD | `/services`, `/slots`, `/bookings` |
| **payment-service** | Stripe session creation, webhook handling, discount logic | `/payments/create-session`, `/payments/webhook` |
| **support-service** | Tickets + Socket.IO chat gateway | `/tickets`, socket namespace `/chat` |
| **ai-service** | Groq agent (chat), Deepgram (STT), ElevenLabs (TTS) | `/ai/chat`, `/ai/voice` |
| **notification-service** | Email (Nodemailer) + Push (FCM) via Redis/BullMQ queue | internal queue consumer, no public REST needed initially |

**Shared infra:** Redis instance used by `auth-service` (refresh tokens),
`booking-service` (slot locks), `notification-service` (job queue) — one
Redis container in `docker-compose.yml`, accessed by multiple services.

Each service: own Dockerfile, own MongoDB connection (or separate DB name on
shared cluster), communicates via REST internally for now (message queue is a
possible future upgrade, not v1).

---

## 7. Data Models (High-Level)

- **User** — name, email, passwordHash, role (admin/ops/support/staff/customer), specialization (array, staff only), location (`{ lat, lng }`, staff only, GeoJSON point for `$geoNear`), isAvailable (staff only), fcmToken, createdAt
- **Service** — name, description, basePrice, commissionPercent, category, active
- **Slot** — serviceId, date, time, status (available/locked/booked)
- **Booking** — userId, serviceId, slotId, address (`{ text, lat, lng }`), assignedStaffId, jobStatus (`unassigned/assigned/accepted/on-the-way/in-progress/completed/rejected`), staffPayoutAmount, customerPaidAmount, paymentStatus, paymentMode, discountApplied, assignmentAttempts (array — which staff were offered, response, timestamp), status
- **Payment** — bookingId, stripeSessionId, amount, status, webhookEvents
- **Ticket** — userId, bookingId (optional), subject, category (AI-assigned), status, assignedAgentId
- **Message** — ticketId/roomId, senderId, content, seenAt, createdAt
- **Notification** — userId, type (email/push/in-app), channel status (queued/sent/failed), payload, createdAt

*(Detailed field-level schema can be documented in Phase 2 during actual coding.)*

---

## 8. DevOps Plan

### Docker
- No AWS needed for learning phase
- `docker-compose up` runs all services + MongoDB locally
- Each service = separate container, isolated `Dockerfile`

### CI/CD (GitHub Actions)
- On push to `main`: install deps → run lint/tests → build check
- (Later) auto-deploy to Railway/Render on successful build

### Deployment (Future Phase)
- Railway or Render — free tier, Docker-native, good for demo/portfolio
- AWS (EC2/ECS) — only if project evolves into a real startup

---

## 9. Phased Build Plan

| Phase | Deliverable | Status |
|---|---|---|
| **Phase 1** | Monolith scaffolding + `auth` module (JWT + httpOnly cookies + all 5 roles + Redis refresh tokens) | ✅ Done |
| **Phase 2** | `booking` module — Service catalog, Slot management, Booking flow + Redis slot-locking | ✅ Done |
| **Phase 3** | `payment` module — Stripe Checkout session + 20% discount logic + webhook handler | ✅ Done |
| **Phase 4** | Staff auto-assignment engine — 30km radius matching, commission split, accept/reject flow, "Needs Attention" admin queue | ✅ Done |
| **Phase 5** | Socket.IO real-time — live slot lock events, live admin booking feed, in-app notifications + Redux integration | ✅ Done |
| **Phase 6** | `support` module — tickets + live chat (Socket.IO rooms, typing indicators, read receipts) | ✅ Done |
| **Phase 7** | `notification` module — Redis + BullMQ queue, email (Nodemailer) + FCM push background jobs | ✅ Done |
| **Phase 8** | `ai` module — Groq chat agent with function calling (booking creation via chat) | ✅ Done |
| **Phase 9** | Voice widget — Deepgram (STT) + ElevenLabs (TTS) integration | ✅ Done |
| **Phase 10** | `serviceon-frontend` — Next.js App Router, landing page, `/team` dashboard (role-gated UI + Redux) | 🔜 Next |
| **Phase 11** | Landing page SEO — SSR/SSG, meta tags, JSON-LD, sitemap, Lighthouse pass | 🔜 |
| **Phase 12** | Docker Compose (monolith + MongoDB + Redis) + GitHub Actions CI/CD | 🔜 |
| **Phase 13** | Deploy to Railway/Render, final polish, README + demo recording | 🔜 |

---

## 10. Open Items / Future Enhancements (Not in v1)
- Dedicated staff mobile app (v1 has responsive web view only)
- Razorpay integration for real India launch
- Kafka/RabbitMQ between microservices (Redis+BullMQ is enough for v1 scale)
- Multi-language support
- SMS notifications (Twilio/Telnyx — already familiar with Telnyx)
- Staff live location tracking ("worker is 10 min away" map view)

---

**Architecture:** Modular Monolith (switched from microservices — Phase 1 decision for cost + learning efficiency)
**Backend Status:** All backend modules (Phases 1–9) complete! Server running at `http://localhost:5001`.
**Next Step:** Phase 10 — `serviceon-frontend` (Next.js App Router, vibrant landing page, AI Agent widget, protected `/team` dashboard with Redux)
**Frontend:** Not started — Phase 10 (after core backend logic is solid)

## 11. Environment Variables Reference

| Variable | Used By | Required From |
|---|---|---|
| `PORT` | server | Phase 1 |
| `MONGO_URI` | db.js | Phase 1 |
| `ACCESS_TOKEN_SECRET` | token.js | Phase 1 |
| `REFRESH_TOKEN_SECRET` | token.js | Phase 1 |
| `ACCESS_TOKEN_EXPIRY` | token.js | Phase 1 |
| `REFRESH_TOKEN_EXPIRY` | token.js | Phase 1 |
| `REDIS_URL` | redis.js | Phase 1 |
| `CLIENT_URL` | CORS | Phase 1 |
| `STRIPE_SECRET_KEY` | paymentController | Phase 3 (needs real key to test) |
| `STRIPE_WEBHOOK_SECRET` | paymentController | Phase 3 (from Stripe CLI) |
| `STRIPE_SUCCESS_URL` | paymentController | Phase 3 |
| `STRIPE_CANCEL_URL` | paymentController | Phase 3 |
| `NODEMAILER_HOST` | notification module | Phase 7 |
| `NODEMAILER_USER` | notification module | Phase 7 |
| `NODEMAILER_PASS` | notification module | Phase 7 |
| `FCM_SERVICE_ACCOUNT` | notification module | Phase 7 |
| `GROQ_API_KEY` | ai module | Phase 8 |
| `DEEPGRAM_API_KEY` | ai module | Phase 9 |
| `ELEVENLABS_API_KEY` | ai module | Phase 9 |

