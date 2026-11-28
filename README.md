# Atlax

[![CI](https://github.com/panpanpurin/match-friends-app/actions/workflows/ci.yml/badge.svg)](https://github.com/panpanpurin/match-friends-app/actions/workflows/ci.yml)
![Python 3.12](https://img.shields.io/badge/python-3.12-3776AB?logo=python&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

Match people and groups by shared preferences. English by default, with a Portuguese option.

| Folder | What it is |
|---|---|
| `backend/` | FastAPI, SQLAlchemy, Alembic (Python 3.12, managed by uv) |
| `frontend/` | React, TypeScript, Vite, Tailwind, TanStack Query, i18next |
| `docker-compose.yml` | PostgreSQL 17, only reachable from this computer on port 5433 |

## Run it

Needs Node 22+, [uv](https://docs.astral.sh/uv/) and Docker Desktop (running).

```bash
npm run setup   # first time only: .env, dependencies, database, demo data
npm run dev     # app on http://localhost:5173, API docs on http://localhost:8000/api/docs
```

Demo accounts: `admin`, `alice`, `bob`, `carol`, `dave`. Password: `demo12345`.

## Commands

| Command | Does |
|---|---|
| `npm test` | Backend and frontend tests (backend uses a separate `atlax_test` database) |
| `npm run lint` | Ruff, ESLint, Prettier and TypeScript checks |
| `npm run format` | Formats the backend (Ruff) and frontend (Prettier) code |
| `npm run build` | Production build of the frontend |
| `npm run api:types` | Regenerates the frontend API types after a backend change |
| `npm run db:migrate` | Applies database migrations |
| `npm run db:down` | Stops PostgreSQL (data is kept) |

Run inside `backend/`:

```bash
uv run alembic revision --autogenerate -m "describe the change"   # after editing app/models
uv run python -m app.cli create-admin NAME                        # real administrator
uv run python -m app.cli reset-two-factor NAME                    # lost phone and recovery codes
```

## How the code is organized

**Backend:** `api/routes` → `services` → `repositories` → `models`. Each layer only calls the next.

- `api/`: HTTP only (routes, cookies, dependencies)
- `schemas/`: what goes in and out of the API
- `services/`: business rules, permissions between users, commits
- `repositories/`: every database query
- `core/`: settings, database, security, errors

**Frontend:** pages live in `features/<name>/`; `components/` is shared UI; `app/` has routes, guards
and the query client; `api/` is the only HTTP code.

- **Texts** live in `src/i18n/locales`. A key missing from `pt.ts` fails the type check.
- **API errors** carry a `code`, translated under `errors` in those files.
- **Login limit:** 5 failures per account and address, 30 per address, every 15 minutes
  (`LOGIN_*` settings in `backend/app/core/config.py`, can be overridden in `.env`).
- **Sign-up limit:** 5 attempts per address (or IPv6 /64) per hour (`SIGNUP_*` settings).
- **Sessions** are stored on the server (`login_sessions` table) and their id is inside the
  signed cookie. Signing out deletes the row, so a copied cookie stops working at once instead of
  staying valid until it expires. Profile → "Sign out of other devices" ends every other session.
  Changing the password or turning on two-step login does the same.
- **Two-step login** (optional, turned on in Profile): a code from an authenticator app (TOTP),
  or one of 10 single-use recovery codes. After the password, a 5-minute cookie allows only the
  code step. Codes cannot be reused, and 5 wrong codes per account lock the step for 15 minutes
  from any address (`TWO_FACTOR_*` settings). Turning it on signs out other devices. The app
  secret is stored as plain text in the database, like most small apps; encrypt it if the
  database could leak separately from the server.
- **Matching** scores people and groups with the Jaccard index (shared preferences ÷ all distinct
  preferences of both sides). Scoring, ranking and paging run in one SQL query
  (`backend/app/repositories/similarity.py`), so only the requested page leaves the database.
  On 20,000 users with 8 preferences each, a page takes about 60–80 ms on a laptop.
- **Live chat** uses server-sent events and PostgreSQL `LISTEN/NOTIFY`, so it needs no Redis
  and works with several API processes. Sending a message calls `pg_notify` in the same
  transaction (no event if it rolls back); each process has one listening thread
  (`backend/app/core/events.py`) that wakes the browser streams (`GET /api/events`). Events only
  name the conversation that changed, and the browser reloads it through the normal API, so
  every permission and block rule still applies. Streams end every 5 minutes and reconnect,
  which re-checks the session. Older messages load 50 at a time.
- **Artwork** is original, drawn with the shapes in `src/illustrations`.
- **Session cookie** is HttpOnly; Vite proxies `/api`, so there is no CORS setup.

## Deploying

- Set `ENVIRONMENT=production` (secure cookies, no demo data) and serve over HTTPS.
- Serve `frontend/dist` and `/api` from the same domain.
- The login limit needs the visitor's address. Behind a reverse proxy, run uvicorn with
  `--proxy-headers --forwarded-allow-ips <proxy address>`, and have the proxy **replace** the
  `X-Forwarded-For` header. Without a proxy, use `--no-proxy-headers`: uvicorn trusts
  forwarded addresses sent from the same machine by default.

## License

[MIT](LICENSE)
