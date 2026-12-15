# Snip: URL Shortener & Analytics API

Shorten links, pick custom names, set expiry dates and see who opens them.

![Home page](screenshots/home.png)

## Features

- Short and custom codes, optional expiry date
- Click analytics by day, device and source
- JWT authentication, every user sees only their own links
- Pagination, search and status filtering
- Redis cache on redirects, with automatic fallback to PostgreSQL
- Rate limiting on auth and link creation
- One-page web UI and Swagger docs at `/docs`

## Stack

Node.js, TypeScript, Express, PostgreSQL, Prisma, Redis, Zod, Vitest, Docker

## Architecture

```mermaid
flowchart LR
  Client --> Express
  Express --> Routes --> Services
  Services --> PostgreSQL[(PostgreSQL)]
  Routes -- redirect lookup --> Redis[(Redis)]
  Redis -. miss .-> PostgreSQL
```

## Database

```mermaid
erDiagram
  User ||--o{ Link : owns
  Link ||--o{ Click : receives
  User {
    string id PK
    string email UK
    string passwordHash
    datetime createdAt
  }
  Link {
    string id PK
    string code UK
    string targetUrl
    datetime expiresAt
    datetime createdAt
    string userId FK
  }
  Click {
    string id PK
    string referrer
    string userAgent
    datetime createdAt
    string linkId FK
  }
```

## Design decisions

- Redirects use `302`, so browsers keep hitting the server and every click is counted.
- A cached link never outlives its expiry date.
- Click tracking is not awaited, so it never slows down a redirect.

## Running locally

Requires Node.js 22.12+ and Docker.

```bash
npm install
cp .env.example .env
docker compose up -d
npm run db:deploy
npm run db:generate
npm run dev
```

In `.env`, set `POSTGRES_PASSWORD` (the same password goes inside `DATABASE_URL`) and a random `JWT_SECRET`.

Open http://localhost:3000. Run the tests with `npm test`.

## API

| Method | Path | Description |
| --- | --- | --- |
| POST | `/auth/register`, `/auth/login` | Get a token |
| GET | `/auth/me` | Current user |
| POST, GET | `/links` | Create and list links |
| GET, DELETE | `/links/:id` | Read or delete a link |
| GET | `/links/:id/stats` | Analytics |
| GET | `/:code` | Redirect |

![API documentation](screenshots/swagger.png)
