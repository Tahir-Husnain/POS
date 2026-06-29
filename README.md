# NovaPOS — Production-Grade Cloud POS System

A full-stack, offline-capable, multi-tenant Point of Sale system built with React, Node.js, PostgreSQL, Prisma, Socket.IO, and PWA support.

---

## Architecture Overview

```
pos-system/
├── client/          # React + TypeScript + Tailwind (PWA)
│   ├── src/
│   │   ├── components/    # Reusable UI + POS components
│   │   ├── pages/         # Route-level pages
│   │   ├── layouts/       # App shell with sidebar
│   │   ├── hooks/         # TanStack Query hooks
│   │   ├── services/      # Axios, Socket.IO, IndexedDB, sync
│   │   ├── store/         # Zustand (auth + cart)
│   │   ├── routes/        # Protected routing
│   │   ├── types/         # Shared TypeScript types
│   │   └── utils/         # Formatters
│   └── public/
│
└── server/          # Node.js + Express + TypeScript
    ├── src/
    │   ├── controllers/   # Route handlers
    │   ├── routes/        # Express router
    │   ├── middleware/     # Auth, validation, errors
    │   ├── services/      # Business logic (optional expansion)
    │   ├── prisma/        # Prisma client + seed
    │   ├── sockets/       # Socket.IO server
    │   ├── utils/         # JWT, logger, response, invoice
    │   └── config/        # Env config
    └── prisma/
        └── schema.prisma  # Full DB schema
```

---

## Tech Stack

| Layer        | Technology                        |
|--------------|-----------------------------------|
| Frontend     | React 18, TypeScript, Tailwind CSS|
| State        | Zustand, TanStack Query           |
| Routing      | React Router v6                   |
| Charts       | Recharts                          |
| Backend      | Node.js, Express.js, TypeScript   |
| Database     | PostgreSQL 16                     |
| ORM          | Prisma 5                          |
| Auth         | JWT + Refresh Tokens              |
| Real-time    | Socket.IO                         |
| Offline      | IndexedDB (idb) + Service Workers |
| PWA          | Vite PWA Plugin + Workbox         |
| Deployment   | Docker + Docker Compose + Nginx   |

---

## Quick Start (Local Development)

### Prerequisites
- Node.js 20+
- PostgreSQL 14+ running locally
- npm or yarn

### 1. Clone & Install

```bash
git clone https://github.com/your-org/pos-system.git
cd pos-system

# Install all dependencies
npm install               # root (concurrently)
npm install --prefix server
npm install --prefix client
```

### 2. Configure Environment

```bash
# Server
cp server/.env.example server/.env
# Edit server/.env:
#   DATABASE_URL=postgresql://user:pass@localhost:5432/pos_db
#   JWT_SECRET=your-32-char-secret
#   JWT_REFRESH_SECRET=your-32-char-refresh-secret
```

### 3. Setup Database

```bash
# Create DB, run migrations, seed demo data
cd server
npx prisma migrate dev --name init
npx ts-node src/prisma/seed.ts
```

### 4. Start Development

```bash
# From root (runs both server + client with hot reload)
npm run dev

# Or individually:
npm run dev --prefix server   # http://localhost:4000
npm run dev --prefix client   # http://localhost:5173
```

### Demo Credentials

| Role    | Email              | Password  |
|---------|--------------------|-----------|
| Admin   | admin@demo.com     | admin123  |
| Cashier | cashier@demo.com   | admin123  |

---

## Docker Deployment (Production)

### 1. Configure production env

```bash
cp server/.env.example .env
# Edit .env with production values:
```

```env
POSTGRES_USER=posuser
POSTGRES_PASSWORD=strongpassword123
POSTGRES_DB=pos_db
JWT_SECRET=your-very-long-secret-key-at-least-32-chars
JWT_REFRESH_SECRET=another-very-long-refresh-secret-key
CLIENT_URL=https://your-domain.com
VITE_API_URL=https://your-domain.com/api/v1
```

### 2. Build and run

```bash
docker-compose up -d --build

# Check logs
docker-compose logs -f server
docker-compose logs -f client

# Run seed (first time only)
docker-compose exec server npx ts-node src/prisma/seed.ts
```

### 3. Access the app

- Frontend: `http://localhost` (port 80)
- API: `http://localhost:4000`
- Prisma Studio: `npm run db:studio`

---

## Cloud Deployment (VPS / DigitalOcean / AWS EC2)

### Ubuntu server setup

```bash
# Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# Install Docker Compose
sudo apt-get install docker-compose-plugin

# Clone repo
git clone https://github.com/your-org/pos-system.git
cd pos-system

# Set up env, then:
docker-compose up -d --build
```

### SSL with Let's Encrypt (recommended)

```bash
# Install certbot
sudo snap install --classic certbot

# Get certificate
sudo certbot --nginx -d your-domain.com

# Update nginx.conf to redirect HTTP → HTTPS
```

---

## Vercel + Railway (Alternative)

### Backend → Railway

1. Connect GitHub repo to Railway
2. Select `server/` as root directory
3. Add environment variables in Railway dashboard
4. Railway auto-detects Node.js and deploys

### Frontend → Vercel

1. Connect GitHub repo to Vercel
2. Set root directory: `client/`
3. Set `VITE_API_URL` to your Railway backend URL
4. Deploy

---

## Key Features

### POS Billing (F-key shortcuts)
| Key  | Action                   |
|------|--------------------------|
| F2   | Focus product search     |
| F10  | Open checkout            |
| Esc  | Close modals / clear     |
| Enter| Scan barcode (numeric)   |

### Offline Mode
- Products and categories are cached in IndexedDB on first load
- Sales created offline are stored locally with a UUID
- On reconnect, pending sales auto-sync to the server
- Toast notifications for online/offline state changes

### Real-time (Socket.IO)
- `sale:created` — broadcasts new sale to all cashiers in store
- `stock:updated` — pushes live stock count after each sale
- Cashiers join a `store:{storeId}` room on connect

### Multi-tenant / SaaS
- Organizations → Stores → Users hierarchy
- Users can belong to multiple stores
- `x-store-id` header switches store context per request
- Subscription plan field on Organization for billing integration

---

## API Reference

### Auth
```
POST /api/v1/auth/register     Create org + admin
POST /api/v1/auth/login        Login (returns JWT pair)
POST /api/v1/auth/refresh      Refresh access token
POST /api/v1/auth/logout       Invalidate refresh token
GET  /api/v1/auth/me           Current user info
```

### Products
```
GET    /api/v1/products                   List (paginated, searchable)
GET    /api/v1/products/low-stock         Low stock alerts
GET    /api/v1/products/barcode/:barcode  Lookup by barcode
POST   /api/v1/products                   Create
PUT    /api/v1/products/:id               Update
DELETE /api/v1/products/:id               Soft delete
POST   /api/v1/products/:id/adjust-stock  Manual stock adjustment
```

### Sales
```
GET  /api/v1/sales               List (paginated, filterable)
POST /api/v1/sales               Create sale (deducts stock, logs)
GET  /api/v1/sales/:id           Full invoice detail
POST /api/v1/sales/:id/refund    Process refund
POST /api/v1/sales/sync/offline  Batch sync offline sales
```

### Dashboard
```
GET /api/v1/dashboard   Today revenue, top products, low stock, hourly chart
```

### Inventory
```
GET  /api/v1/inventory/logs          Activity log
GET  /api/v1/inventory/suppliers     List suppliers
POST /api/v1/inventory/suppliers     Add supplier
POST /api/v1/inventory/purchases     Record purchase (updates stock)
```

---

## Database Schema (Summary)

```
Organization ──< Store ──< Product ──< SaleItem ──> Sale ──> Payment
                       ──< Category                       ──> Refund
                       ──< User ──< UserStore
                       ──< Customer ──< Sale
                       ──< Supplier ──< Purchase ──< PurchaseItem
                       ──< InventoryLog
```

---

## Production Checklist

- [ ] Change all default passwords and JWT secrets
- [ ] Set `NODE_ENV=production` on server
- [ ] Configure HTTPS / SSL
- [ ] Set up database backups (pg_dump cron or managed DB)
- [ ] Configure log rotation for `server/logs/`
- [ ] Set `RATE_LIMIT_MAX` appropriately for your traffic
- [ ] Add monitoring (e.g. UptimeRobot, Datadog)
- [ ] Remove demo seed data before going live
- [ ] Set `staleTime` and cache durations per your needs
