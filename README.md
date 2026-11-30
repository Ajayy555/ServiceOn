# ServiceON

> **Doorstep home services platform** — location-aware booking, real-time staff dispatch, AI chat + voice agent, and a role-gated ops dashboard. Built as a full-stack learning project (MERN + AI) with real startup-level architecture.

---

## What it does

Customers in Chandigarh / Tricity book doorstep home services (cleaning, cooking, plumbing, salon, electrician, etc.) through a landing page or by talking to an **AI voice/chat agent**. The moment a booking is confirmed, the backend:

1. **Geo-locates the customer** (lat/lng from browser or manual pin)
2. **Auto-assigns the nearest available staff** within a 30 km radius using MongoDB `$geoNear`
3. Notifies staff via Socket.IO in-app + Firebase push + email
4. Staff accepts/rejects from their `/team` dashboard — if rejected, the system cascades to the next nearest match automatically

No game logic, no dummy data flow — the entire booking-to-dispatch lifecycle is wired up end-to-end.

---

## Architecture

**Modular Monolith** (switched from microservices for cost + learning efficiency — can be split later)

```
serviceon-backend/     → Node.js + Express, single process, port 5001
serviceon-frontend/    → Next.js 14 App Router, port 3001
```

### Backend modules

| Module | Responsibility |
|--------|---------------|
| `auth` | JWT (httpOnly cookies) + refresh rotation, 5 roles, Redis token store |
| `booking` | Service catalog, slot management, booking CRUD, Redis slot-locking, geo auto-assignment |
| `payment` | Stripe Checkout, 20% online discount, webhook handler, COD flow |
| `support` | Tickets + Socket.IO live chat (rooms, typing indicators, read receipts) |
| `ai` | Groq function-calling chat agent + Deepgram STT + ElevenLabs TTS voice widget |
| `notification` | BullMQ (Redis) background queue → Nodemailer email + FCM push |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js, Express |
| Database | MongoDB (Mongoose), `$geoNear` for radius queries |
| Cache / Queues | Redis — slot locks, refresh token store, rate limiting, BullMQ jobs |
| Real-time | Socket.IO |
| Auth | JWT + httpOnly cookies + RBAC (Admin / Ops / Support / Staff / Customer) |
| Payments | Stripe Checkout (test mode) |
| AI Chat | Groq (Llama, function calling) |
| AI Voice | Deepgram (speech-to-text) + ElevenLabs (text-to-speech) |
| Push Notifications | Firebase Cloud Messaging (FCM) |
| Email | Nodemailer + free SMTP |
| Frontend | Next.js 14 App Router, Tailwind CSS, Redux Toolkit |
| State | Redux — booking feed, notification badges, role-aware UI |
| DevOps | Docker + Docker Compose, GitHub Actions CI/CD |
| Deployment | Railway / Render (planned) |

---

## Key Features

- 📍 **Location-based staff dispatch** — geo query finds nearest available staff in 30 km radius; cascades automatically on rejection
- 🤖 **AI booking agent** — chat or voice; Groq understands natural language intent, calls `createBooking()`, always shows a price confirmation before charging
- ⚡ **Real-time everything** — slot locking, booking feed, live chat, admin notification badges — all via Socket.IO
- 💳 **Dual payment flow** — Stripe online (20% discount) or cash on delivery; webhook-confirmed before booking is finalized
- 🔐 **Role-based access** — 5 roles, enforced at API level (middleware) and UI level (Next.js route guards + Redux role checks)
- 🔔 **3-channel notifications** — in-app (Socket.IO), email (Nodemailer), push (FCM) — all queued through Redis/BullMQ so the booking API never blocks on slow I/O
- 🛎️ **Needs Attention queue** — unassigned/rejected bookings surface immediately in the admin dashboard; never silently lost
- 📅 **Slot schedule config** — weekly recurring slot generation per service, Redis-locked during checkout to prevent double-booking

---

## Project Status

| Phase | Deliverable | Status |
|-------|------------|--------|
| 1 | Auth module — JWT, Redis refresh, 5 roles | ✅ Done |
| 2 | Booking module — services, slots, Redis locking | ✅ Done |
| 3 | Payment — Stripe Checkout + webhook + COD | ✅ Done |
| 4 | Staff auto-assignment — 30km geo, commission split, SLA monitor | ✅ Done |
| 5 | Socket.IO — live slot events, admin feed, in-app notifications | ✅ Done |
| 6 | Support module — tickets + live chat | ✅ Done |
| 7 | Notification module — BullMQ, email, FCM push | ✅ Done |
| 8 | AI module — Groq chat agent with function calling | ✅ Done |
| 9 | Voice widget — Deepgram STT + ElevenLabs TTS | ✅ Done |
| 10 | Frontend — Next.js landing page + `/team` dashboard | 🔜 Next |
| 11 | SEO — SSR/SSG, JSON-LD, sitemap, Lighthouse | 🔜 |
| 12 | Docker Compose + GitHub Actions CI/CD | 🔜 |
| 13 | Deploy to Railway/Render + demo | 🔜 |

---

## Local Setup

```bash
# 1. Clone
git clone https://github.com/your-username/serviceON.git
cd serviceON/serviceon-backend

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# → fill in MONGO_URI, REDIS_URL, JWT secrets, Stripe keys, Groq/Deepgram/ElevenLabs keys

# 4. Run (requires MongoDB + Redis running locally or via Docker)
npm run dev
```

> MongoDB + Redis can be spun up with Docker:
> ```bash
> docker run -d -p 27017:27017 mongo
> docker run -d -p 6379:6379 redis
> ```
> Full Docker Compose (all services together) is coming in Phase 12.

---

## Repository Structure

```
serviceON/
├── docs/
│   ├── ServiceON_FRD.md          ← Full functional requirements
│   ├── ServiceON_v2_Plan.md      ← Architecture + API reference
│   └── ServiceON_UI_Addendum.md  ← Frontend/UI specs
├── serviceon-backend/            ← Modular monolith (Express)
│   ├── index.js                  ← Single entry point, mounts all modules
│   └── src/
│       ├── config/               ← MongoDB + Redis connection
│       ├── middleware/           ← JWT protect + requireRole (shared)
│       ├── utils/                ← Token helpers, assignment engine
│       └── modules/              ← auth / booking / payment / support / ai / notification
└── serviceon-frontend/           ← Next.js App Router (Phase 10)
    ├── app/
    │   ├── (public)/             ← Landing page, booking widget
    │   └── (team)/team/          ← Protected dashboard (role-gated)
    └── store/                    ← Redux slices
```

---

## Learning Goals

This project is intentionally built **slow and in phases** to cover the full modern web stack in one real product:

- Modular Monolith → Microservices migration path
- JWT auth flow with refresh token rotation
- Geospatial queries + radius-based matching
- Redis for locking, caching, rate limiting, and queues
- Socket.IO real-time patterns (rooms, namespaces, reconnection)
- Stripe payment + webhook reliability
- BullMQ background jobs (don't block requests on I/O)
- AI agent with function calling (Groq)
- Voice pipeline (Deepgram → Groq → ElevenLabs)
- Role-based access at API and UI level
- Docker + CI/CD (GitHub Actions)

---

## License

MIT
