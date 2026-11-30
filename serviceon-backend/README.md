# serviceon-backend

Monorepo for all ServiceON microservices.

## Services

| Service | Port | Status |
|---|---|---|
| auth-service | 5001 | ✅ Phase 1 |
| booking-service | 5002 | 🔜 Phase 2 |
| payment-service | 5003 | 🔜 Phase 3 |
| support-service | 5004 | 🔜 Phase 6 |
| ai-service | 5005 | 🔜 Phase 8 |
| notification-service | 5006 | 🔜 Phase 7 |

## Shared Infrastructure
- **MongoDB** — shared cluster, separate collection namespaces per service
- **Redis** — single instance, used by auth (refresh tokens), booking (slot locks), notifications (BullMQ queue)

## Running locally (Phase 1)
```bash
# Start MongoDB + Redis via Docker (Phase 11 adds full compose)
# For now, run auth-service directly:

cd auth-service
npm install
npm run dev
```

## Environment
Each service has its own `.env` file. See `.env.example` inside each service folder.
