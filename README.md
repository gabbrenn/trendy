# TRENDY

TRENDY is a multi-application development workspace. This repository provides
the initial frontend, REST API, and local PostgreSQL environment; it intentionally
does not include storefront features, business entities, or database migrations.

## Technology stack

- Frontend: React, Vite, TypeScript, Tailwind CSS
- Backend: NestJS, TypeScript, REST
- Database: PostgreSQL, Prisma ORM
- Local infrastructure: Docker Compose; an Nginx configuration placeholder

## Repository structure

```text
frontend/                 React + Vite application
backend/                  NestJS REST API and Prisma schema
docs/
  architecture/           Architecture design documents
  database/               Database design documents
  frontend/               Frontend structure documents
  business/               Business documents
infrastructure/
  docker/                 Docker-related infrastructure
  nginx/                  Nginx configuration placeholder
docker-compose.yml        Local PostgreSQL service
.env.example              Placeholder environment configuration
```

## Prerequisites

- Node.js 22.12 or newer (Node.js 24 recommended)
- npm
- Docker Desktop with Docker Compose

## Install

From the repository root, copy the example environment file only if you do not
already have a local `.env` file. Do not overwrite an existing local environment
file.

```powershell
Copy-Item .env.example .env
npm --prefix frontend install
npm --prefix backend install
```

Update `.env` if your local PostgreSQL credentials or ports differ. Keep `.env`
local; it is ignored by Git.

## Run PostgreSQL

From the repository root:

```powershell
docker compose up -d postgres
docker compose ps
```

The database is published on `127.0.0.1` using `POSTGRES_PORT` (55432 by default)
and persists data in the `postgres_data` Docker volume. Stop it with
`docker compose down`; use `docker compose down -v` only when you intentionally
want to delete the local database volume.

## Run the applications

Start the backend from a terminal:

```powershell
Set-Location backend
npm run start:dev
```

The API listens on `http://localhost:3000` by default. Its health endpoint is
`GET http://localhost:3000/api/health`.

Start the frontend from another terminal:

```powershell
Set-Location frontend
npm run dev
```

Vite prints the local URL (normally `http://localhost:5173`). The frontend and
backend are run locally; only PostgreSQL runs in Docker at this stage.

## Environment variables

The root `.env.example` lists the local development settings:

- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`
- `DATABASE_URL` for Prisma
- `PORT`, `API_PREFIX`, `CORS_ORIGIN` for the API
- `VITE_API_URL` for frontend API configuration

NestJS and Vite are configured to read the root `.env`. Prisma commands also
load it from the backend directory.

## Database preparation

The Prisma schema contains only the PostgreSQL datasource and Prisma Client
generator. No business models or migrations have been created.

From `backend/`, validate the schema and generate the client:

```powershell
npm run db:validate
npm run db:generate
```

To confirm Prisma can connect to PostgreSQL without changing data, run:

```powershell
'SELECT 1;' | npm run db:check
```

## Tests and checks

Backend, from `backend/`:

```powershell
npm test
npm run test:e2e
npm run lint
npm run build
```

Frontend, from `frontend/`:

```powershell
npm run lint
npm run build
```

The frontend does not yet include a separate unit-test framework.

## Nginx

`infrastructure/nginx/nginx.conf` is a placeholder for future local or
deployment configuration. No production proxy or deployment configuration is
included.
