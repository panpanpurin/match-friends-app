# Atlax

[![CI](https://github.com/panpanpurin/match-friends-app/actions/workflows/ci.yml/badge.svg)](https://github.com/panpanpurin/match-friends-app/actions/workflows/ci.yml)
![Python 3.12](https://img.shields.io/badge/python-3.12-3776AB?logo=python&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

Match people and groups by shared preferences, then chat with them in real time.
A full-stack app built with FastAPI, PostgreSQL and React. English by default, with a Portuguese option.

![Atlax home page](docs/screenshots/home.png)

## Screenshots

| People matches | Group matches |
|---|---|
| ![People ranked by shared preferences](docs/screenshots/matches-people.png) | ![Groups ranked by shared topics](docs/screenshots/matches-groups.png) |
| **Live chat** | **Sign in** |
| ![Direct messages with a friend](docs/screenshots/chat.png) | ![Sign-in page](docs/screenshots/login.png) |
| **Administration** | **On a phone** |
| ![Admin page: groups, accounts and report](docs/screenshots/admin.png) | <img src="docs/screenshots/mobile-chat.png" alt="Chat on a phone" width="260"> |

## Features

- **Matching:** people and groups ranked by how many preferences they share with you, best first, paginated.
- **Friends and blocking:** add friends, block someone to hide both of you from each other.
- **Live chat:** direct messages and group chats update instantly, with older messages loading on demand.
- **Groups:** join and leave groups, each with its own chat.
- **Accounts:** sign up, change password, optional two-step login (authenticator app + recovery codes),
  "sign out of other devices".
- **Administration:** manage preferences, create, edit and delete groups, find and delete accounts,
  download a report.
- **Two languages:** English and Portuguese, switchable at any time.
- **Responsive:** works on phones and desktops.

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React + TanStack Query<br/>typed client from OpenAPI"]
    end
    subgraph API["FastAPI (one or more processes)"]
        R["routes"] --> S["services"] --> Repo["repositories"] --> M["models"]
        L["listener thread<br/>(LISTEN)"]
    end
    DB[("PostgreSQL 17")]

    UI -- "REST /api, HttpOnly cookie" --> R
    L -- "server-sent events /api/events" --> UI
    M --> DB
    S -- "pg_notify in the same transaction" --> DB
    DB -- "NOTIFY" --> L
```

The browser talks to one origin: in development Vite proxies `/api` to FastAPI, so there is no CORS
setup. The frontend's API types are generated from the backend's OpenAPI schema, and CI fails if they
fall out of date.

## Technical decisions

The longer reasoning, with trade-offs, is in [docs/architecture.md](docs/architecture.md).

- **Session in an HttpOnly cookie, not localStorage.** JavaScript cannot read the token, so an XSS bug
  cannot steal it. SameSite=Lax blocks cross-site form posts. Sessions are also stored on the server
  (`login_sessions`), so signing out really ends the session instead of waiting for the token to expire.
- **Jaccard index in SQL.** The score is shared preferences ÷ all distinct preferences of both sides,
  which is simple to explain and does not favor people who tick everything. Scoring, ranking and paging
  run in one query (`backend/app/repositories/similarity.py`), so only the requested page leaves the
  database: about 60–80 ms per page on 20,000 users on a laptop. An earlier version scored in Python
  and loaded every user into memory.
- **Server-sent events with PostgreSQL `LISTEN/NOTIFY`, not WebSockets and Redis.** Chat updates only
  flow from server to browser, which is what SSE is for, and Postgres already delivers notifications
  between API processes. Events only name the conversation that changed; the browser reloads it through
  the normal API, so every permission and block rule still applies.
- **Layers: routes → services → repositories → models.** Routes only deal with HTTP, services hold the
  business rules and commit, repositories hold every query. Each layer can be read and tested on its own.
- **Tests against a real PostgreSQL**, not SQLite: the matching query, `LISTEN/NOTIFY` and constraints are
  Postgres features. Each test runs in a transaction that is rolled back. 141 backend tests (98% coverage)
  and 42 frontend tests run on every push.
- **End-to-end tests with Playwright** drive the real app in Chromium: signing up and getting matches,
  signing out and in, and a live chat between two browsers that proves messages arrive without a
  reload. They start their own API and frontend on separate ports, against a fresh `atlax_e2e`
  database, so they can run while `npm run dev` is open.
- **Accessibility checked on every push:** axe-core scans every page (signed out and signed in, plus
  the open menus on desktop and phone) against WCAG 2.2 AA inside the Playwright run.
- **Logs with a request id:** nginx gives each request an id, the API adds it to every log line and
  returns it in `X-Request-ID`, so one request can be followed from the proxy to the error. Logs are
  JSON lines in production and short readable lines in development.
- **Kept up to date:** Dependabot opens weekly grouped updates for npm, Python (uv), GitHub Actions
  and the Docker base images; a pre-commit hook lints and formats staged files.

## Run it

Needs Node 22+, [uv](https://docs.astral.sh/uv/) and Docker Desktop (running).

```bash
npm run setup   # first time only: .env, dependencies, database, demo data
npm run dev     # app on http://localhost:5173, API docs on http://localhost:8000/api/docs
```

Demo accounts: `admin`, `alice`, `bob`, `carol`, `dave`. Password: `demo12345`.

| Folder | What it is |
|---|---|
| `backend/` | FastAPI, SQLAlchemy, Alembic (Python 3.12, managed by uv) |
| `frontend/` | React, TypeScript, Vite, Tailwind, TanStack Query, i18next |
| `docker-compose.yml` | PostgreSQL 17, only reachable from this computer on port 5433 |

## Commands

| Command | Does |
|---|---|
| `npm test` | Backend and frontend tests (backend uses a separate `atlax_test` database) |
| `npm run test:e2e` | Playwright end-to-end tests (first time: `npx -w e2e playwright install chromium`) |
| `npm run lint` | Ruff, ESLint, Prettier and TypeScript checks |
| `npm run format` | Formats the backend (Ruff) and frontend (Prettier) code |
| `npm run build` | Production build of the frontend |
| `npm run api:types` | Regenerates the frontend API types after a backend change |
| `npm run db:migrate` | Applies database migrations |
| `npm run db:down` | Stops PostgreSQL (data is kept) |

A pre-commit hook (installed by `npm install`) runs Ruff on staged Python files and ESLint and
Prettier on staged frontend files, fixing what it can and stopping the commit on errors it cannot fix.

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
- **Sessions:** the session id is inside the signed cookie. Signing out deletes the row, so a copied
  cookie stops working at once. Profile → "Sign out of other devices" ends every other session.
  Changing the password or turning on two-step login does the same.
- **Two-step login** (optional, turned on in Profile): a code from an authenticator app (TOTP),
  or one of 10 single-use recovery codes. After the password, a 5-minute cookie allows only the
  code step. Codes cannot be reused, and 5 wrong codes per account lock the step for 15 minutes
  from any address (`TWO_FACTOR_*` settings). Turning it on signs out other devices. The app
  secret is stored as plain text in the database, like most small apps; encrypt it if the
  database could leak separately from the server.
- **Live chat:** sending a message calls `pg_notify` in the same transaction (no event if it rolls
  back); each process has one listening thread (`backend/app/core/events.py`) that wakes the browser
  streams (`GET /api/events`). Streams end every 5 minutes and reconnect, which re-checks the
  session. Older messages load 50 at a time.
- **Artwork** is original, drawn with the shapes in `src/illustrations`.

## Deploying

The production build runs in Docker with one command (needs `.env`, which `npm run setup` creates):

```bash
npm run prod:up     # builds the images, migrates, starts everything: http://localhost:8080
docker compose -f docker-compose.prod.yml exec api python -m app.cli create-admin NAME
npm run prod:down   # stops it (data is kept in its own volume)
```

| Service | Image | What it does |
|---|---|---|
| `web` | `frontend/Dockerfile` | nginx (non-root) serving the built frontend and proxying `/api`: SPA routes, long-lived caching for hashed assets, security headers and a Content-Security-Policy, no buffering for live updates |
| `api` | `backend/Dockerfile` | uvicorn (non-root) with only the runtime dependencies, installed by uv from the lockfile; not published, reachable only through nginx |
| `migrate` | same as `api` | runs `alembic upgrade head` once; the API starts only after it succeeds |
| `db` | `postgres:17-alpine` | data in the `atlax-prod_db-data` volume, separate from development |

CI builds both images, starts the stack and checks it through nginx on every push. The stack
serves plain HTTP on localhost; for a real deployment, put it behind a proxy that terminates HTTPS.

- Set `ENVIRONMENT=production` (secure cookies, no demo data, JSON logs) and serve over HTTPS.
- Serve `frontend/dist` and `/api` from the same domain.
- The login limit needs the visitor's address. Behind a reverse proxy, run uvicorn with
  `--proxy-headers --forwarded-allow-ips <proxy address>`, and have the proxy **replace** the
  `X-Forwarded-For` header. Without a proxy, use `--no-proxy-headers`: uvicorn trusts
  forwarded addresses sent from the same machine by default.

## License

[MIT](LICENSE)
