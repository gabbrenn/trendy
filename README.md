# TRENDY

TRENDY is a full-stack e-commerce and marketplace platform built with a React + Vite frontend, a NestJS REST API, and PostgreSQL with Prisma ORM.

## Technology Stack

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS, React Router
- **Backend**: NestJS 11, TypeScript, REST, Passport/JWT, class-validator, Throttler
- **Database**: PostgreSQL, Prisma ORM
- **Local Infrastructure**: Docker Compose (PostgreSQL); Nginx configuration placeholder

## Implemented Modules

- **Authentication & Authorization** (`/api/auth`): Registration, login, `httpOnly` cookie refresh-token rotation, logout, email/phone verification, password reset, and role-based access control (`CUSTOMER`, `INDEPENDENT_SELLER`, `PLATFORM_ADMIN`).
- **Customer Account Management** (`/api/account`): Profile and avatar uploads, delivery addresses, discreet shopping preferences, persistent wishlist, active session management, and password changes.
- **Seller Onboarding & Portal** (`/api/seller-onboarding`, `/api/seller`): Seller application submission/resubmission, admin approval/rejection workflow, and independent seller dashboard.
- **Product Catalogue & Marketplace Management** (`/api/catalogue`, `/api/seller/products`, `/api/admin/catalogue`): Public product and category browsing, platform-owned and independent-seller product CRUD with variants/SKUs and images, category hierarchy management, and product moderation (`DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `REJECTED`, `SUSPENDED`, `ARCHIVED`).
- **Platform Admin** (`/api/admin`): Admin dashboard summary, customer/seller directories, user details, seller application review, category management, and product moderation.
- **Media & Email Infrastructure** (`/api/media`): Local media upload/serving and Brevo transactional email integration (with development log fallback).
- **Public Storefront**: Homepage (`/`), Shop (`/shop`), Product Detail (`/products/:slug`), and customer/seller/admin portals.

## Repository Structure

```text
frontend/                 React + Vite application
backend/                  NestJS REST API, Prisma schema, migrations, and seeds
docs/                     Architecture, database, and frontend design documents
infrastructure/           Docker and Nginx configuration placeholders
docker-compose.yml        Local PostgreSQL service
.env.example              Root Docker Compose PostgreSQL environment template
```

## Prerequisites

- Node.js 22.12 or newer (Node.js 24 recommended)
- npm
- Docker Desktop with Docker Compose

## Install

From the repository root, copy `.env.example` to `.env` if you do not already have one, and ensure `backend/.env` and `frontend/.env` are configured for your local environment:

```powershell
Copy-Item .env.example .env
npm --prefix frontend install
npm --prefix backend install
```

Keep `.env` files local; they are ignored by Git.

## Run PostgreSQL

From the repository root:

```powershell
docker compose up -d postgres
docker compose ps
```

PostgreSQL is published on `127.0.0.1` using `POSTGRES_PORT` (`55432` by default) and persists data in the `postgres_data` Docker volume.

## Database Migrations & Seeding

From `backend/`:

```powershell
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
npm run db:seed:categories
```

To verify Prisma connectivity without modifying data:

```powershell
'SELECT 1;' | npm run db:check
```

## Run the Applications

Start the backend API (listens on `http://localhost:3000`, health check at `GET /api/health`):

```powershell
npm --prefix backend run start:dev
```

Start the frontend dev server (normally `http://localhost:5173`):

```powershell
npm --prefix frontend run dev
```

## Tests and Checks

Backend (`backend/`):

```powershell
npm --prefix backend test
npm --prefix backend run test:e2e
npm --prefix backend run lint
npm --prefix backend run build
```

Frontend (`frontend/`):

```powershell
npm --prefix frontend run lint
npm --prefix frontend run build
```

## Nginx

`infrastructure/nginx/nginx.conf` is a placeholder for future deployment configuration.
