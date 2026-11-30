# ServiceON — Master Plan & Architecture (v2.1 Updated)

**Purpose:** Complete roadmap addressing all implementation phases. Last updated: 2026-07-30.

---

## 1. Architecture Overview

### Tech Stack
- **Backend**: Node.js + Express (Modular Monolith) — Port 5001
- **Frontend**: Next.js 14 App Router — Port 3000/3001
- **Database**: MongoDB (Mongoose)
- **Cache/Locks**: Redis (ioredis) — graceful degradation if offline
- **Payments**: Stripe Checkout (hosted payment page)
- **Real-time**: Socket.IO
- **Auth**: JWT (httpOnly cookies) + refresh token rotation

### Module Structure (Backend)
```
src/
  modules/
    auth/       → User model, login/register/refresh/team CRUD
    booking/    → Service, Category, Slot, SlotConfig, Booking, Review
    payment/    → Stripe Checkout session + webhook
    support/    → Ticket, Message, live chat
    ai/         → Groq AI agent widget
    notification/ → BullMQ (Phase 7, planned)
  middleware/
    auth.js     → JWT protect + requireRole
  config/
    db.js       → MongoDB connect
    redis.js    → Redis client (graceful degradation)
    socket.js   → Socket.IO init
  utils/
    token.js    → JWT generate/verify/store (Redis-safe)
    assignmentEngine.js → 30km geo auto-assignment + SLA monitor
```

---

## 2. Feature Status

### ✅ Phase 1 — Core Backend
- [x] User model (customer/staff/ops/support/admin roles)
- [x] JWT auth with refresh token rotation (Redis-graceful)
- [x] Category model + GET /categories (public)
- [x] Service model + CRUD (admin)
- [x] Slot model + auto-replenish + Redis locking
- [x] **SlotConfig model** — Weekly recurring schedule per service
- [x] Booking creation with pricing (discount + commission)
- [x] 30km geo auto-assignment engine
- [x] 4-hour SLA monitor (cron every 60s)

### ✅ Phase 2 — Payment
- [x] Stripe Checkout session creation
- [x] Stripe webhook (payment confirmed → booking updated)
- [x] Payment success page (`/payment/success`)
- [x] COD flow (no Stripe, direct to orders)

### ✅ Phase 3 — Customer Flows
- [x] Landing page with dynamic services + category tabs
- [x] Service detail page (`/services/[id]`) — booking form
- [x] Slot selection + date picker
- [x] Online payment → Stripe redirect
- [x] Customer orders page (`/orders`) — live stepper
- [x] Review & rating system
- [x] Support ticket creation + live chat

### ✅ Phase 4 — Admin Dashboard (`/team`)
- [x] Overview & Financials (revenue, commission, payouts, SLA count)
- [x] Needs Attention queue (unassigned bookings) + Assign modal
- [x] 4-Hour SLA Expired tab with Reassign Now
- [x] Master Orders list with concern highlights + Order Detail modal
- [x] Staff & Team CRUD (add/edit/reset-password/deactivate)
- [x] **Weekly Slot Schedule Manager** — per-service day-of-week config
- [x] **Support Desk** — ticket list + live chat panel + resolve button
- [x] Real-time Socket.IO updates for all tabs

### 🔜 Phase 5 — Staff Mobile App (Planned)
- [ ] Staff job acceptance/rejection UI
- [ ] GPS location update
- [ ] COD cash collection confirmation

### 🔜 Phase 6 — AI Enhancement (Planned)
- [ ] Auto ticket categorization via Groq
- [ ] AI-suggested staff reassignment

### 🔜 Phase 7 — Notifications (Planned)
- [ ] BullMQ notification queue
- [ ] Email (Nodemailer) on booking confirmation
- [ ] SMS integration

---

## 3. API Reference

### Auth Routes (`/auth`)
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/auth/register` | Public | Customer self-register |
| POST | `/auth/login` | Public | Login (all roles) |
| POST | `/auth/refresh` | Cookie | Rotate tokens |
| POST | `/auth/logout` | Cookie | Clear tokens |
| GET | `/auth/me` | JWT | Current user profile |
| GET | `/auth/team` | Admin/Ops | List team members |
| POST | `/auth/team` | Admin | Create team member |
| PATCH | `/auth/team/:id` | Admin | Edit team member |
| DELETE | `/auth/team/:id` | Admin | Deactivate team member |
| PATCH | `/auth/team/:id/reset-password` | Admin | Reset staff password |

### Booking Routes
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/categories` | Public | All active categories |
| GET | `/services` | Public | All active services |
| GET | `/services/:id` | Public | Single service |
| GET | `/slots?serviceId&date` | Public | Available slots |
| POST | `/slots/:id/lock` | JWT | Lock slot for 5 min |
| GET | `/slots/config` | Admin/Ops | Slot configs |
| POST | `/slots/config` | Admin/Ops | Upsert slot config |
| POST | `/slots/generate-from-config` | Admin/Ops | Generate slots from config |
| POST | `/slots/bulk` | Admin/Ops | Bulk generate (all services) |
| POST | `/bookings` | JWT | Create booking |
| GET | `/bookings` | JWT | My bookings (role-filtered) |
| GET | `/bookings/unassigned` | Admin/Ops | Attention queue |
| GET | `/bookings/sla-expired` | Admin/Ops | SLA violation list |
| POST | `/bookings/:id/assign` | Admin/Ops | Manual staff assignment |
| POST | `/bookings/:id/respond` | Staff | Accept/reject job |
| POST | `/bookings/:id/review` | Customer | Rate completed service |

### Payment Routes
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/payments/create-session` | JWT | Create Stripe checkout session |
| POST | `/payments/webhook` | Stripe | Webhook (raw body) |
| GET | `/payments/booking/:id` | JWT | Payment status |

### Support Routes
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/tickets` | JWT | Create support ticket |
| GET | `/tickets` | JWT | List tickets (role-filtered) |
| GET | `/tickets/:id/messages` | JWT | Get chat messages |
| POST | `/tickets/:id/messages` | JWT | Send chat message |
| PATCH | `/tickets/:id/status` | JWT | Update ticket status |

---

## 4. Environment Variables (Backend `.env`)

```env
# Server
PORT=5001
NODE_ENV=development

# MongoDB
MONGODB_URI=mongodb://localhost:27017/serviceon

# Redis
REDIS_URL=redis://127.0.0.1:6379

# JWT Secrets
ACCESS_TOKEN_SECRET=your_access_secret_here
REFRESH_TOKEN_SECRET=your_refresh_secret_here
ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d

# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_SUCCESS_URL=http://localhost:3001/payment/success
STRIPE_CANCEL_URL=http://localhost:3001

# AI
GROQ_API_KEY=your_groq_key

# Frontend
CLIENT_URL=http://localhost:3001
```

---

## 5. Socket.IO Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `booking:update` | Server → Client | Job status changed |
| `job:assigned` | Server → Admin | New job assigned |
| `job:declined` | Server → Admin | Staff declined job |
| `job:sla_expired` | Server → Admin | 4h SLA expired |
| `slot:locked` | Server → All | Slot temporarily held |
| `slot:unlocked` | Server → All | Slot released |
| `ticket:created` | Server → Admin | New support ticket |
| `ticket:message` | Server → Room | New chat message |
| `ticket:status_changed` | Server → Room | Ticket resolved/closed |
