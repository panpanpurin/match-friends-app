# Architecture

Atlax is a FastAPI backend and a React single-page app that talk over a JSON API, with
PostgreSQL as the only stateful service.

```
browser ──► nginx (static files, /api proxy) ──► FastAPI ──► PostgreSQL
   ▲                                                │  ▲          │
   └───────────── server-sent events ◄──────────────┘  └─ LISTEN ─┘
```

- **Backend** (`backend/app`): `api/routes` (HTTP only) → `services` (business rules, commits) →
  `repositories` (every query) → `models` (SQLAlchemy tables). Pydantic schemas in `schemas/`
  define the API, and Alembic migrations in `backend/migrations` define the database.
- **Frontend** (`frontend/src`): pages call the API through a client typed from the backend's
  OpenAPI schema, TanStack Query caches server state, and i18next serves English and Portuguese.

The records below explain the decisions that shape the code. Each one says what problem it
solved, what was chosen, and what it costs.

---

## ADR 1: Keep the session in an HttpOnly cookie, not in localStorage

**Status:** accepted

**Context.** The browser needs to prove who it is on every API call. The common choice for a
single-page app is a JWT kept in localStorage and sent in an `Authorization` header. Any script
running on the page can read localStorage, so a single XSS bug would leak every visitor's token.

**Decision.** After login the API sets the JWT in the `atlax_session` cookie with `HttpOnly`
and `SameSite=Lax` (`backend/app/api/routes/auth.py`). The frontend never sees the token; the
browser attaches it to same-site requests. The short-lived token for the second login step
(2FA) gets its own cookie, limited to `/api/auth`.

**Consequences.**
- JavaScript cannot read the token, so XSS cannot steal it, only act during the visit.
- `SameSite=Lax` stops other sites from sending cross-site POST, PUT and DELETE requests with
  the cookie, which covers cross-site request forgery without a separate CSRF token.
- The frontend and API must be served from the same site. In development Vite proxies `/api`;
  in production nginx does.
- A cookie cannot be withdrawn from a browser that keeps a copy, so revoking a session needs
  server state (ADR 4).

---

## ADR 2: Compute match scores in SQL

**Status:** accepted (replaced scoring in Python)

**Context.** Matches are ranked by the Jaccard index of two preference sets: shared preferences
divided by all distinct preferences of both sides. It is easy to explain and does not reward
people who tick every box. The first version loaded every user and their preferences, scored
them in Python and returned the whole list, so memory and response time grew with the number
of users and nothing was paginated.

**Decision.** `backend/app/repositories/similarity.py` builds the score as a SQLAlchemy
expression. One subquery counts, per user or group, its preferences and how many of them the
viewer shares; the score is `shared / (mine + theirs - shared)`, with `NULLIF` to avoid division
by zero. Ranking, `LIMIT/OFFSET` and the total count run in the same query, and the endpoints
return `{items, total}` pages of 12.

**Consequences.**
- Only the requested page leaves the database. On 20,000 users a page takes about 60–80 ms on a
  laptop.
- `EXPLAIN` showed the cost is aggregating every `user_preferences` row, which no index removes,
  so no extra index was added. Past a few hundred thousand users the next step would be a
  precomputed or approximate score (for example a materialized view refreshed in the background).
- The scoring rule lives in SQL, so it is tested through the repository against a real
  PostgreSQL rather than as a pure Python function.

---

## ADR 3: Live chat with server-sent events and PostgreSQL LISTEN/NOTIFY

**Status:** accepted (replaced polling every 4 seconds)

**Context.** The chat polled for new messages every 4 seconds: up to 4 seconds of delay and a
steady stream of requests even when nothing happened. Live updates only travel from server to
browser (sending a message is a normal POST), and the API may run as several processes, so a
message saved by one process must reach streams held by another.

**Decision.**
- `GET /api/events` is a server-sent events stream. The browser opens it with `EventSource`
  (`frontend/src/app/useLiveUpdates.ts`), which reconnects on its own.
- When a message is saved, the repository runs `NOTIFY atlax_events` in the same transaction,
  so the event is only sent if the message is committed.
- Each API process runs one `EventBroker` thread (`backend/app/core/events.py`) that `LISTEN`s on
  a dedicated connection and hands events to the open streams of the users concerned.
- An event only names what changed (`{"type": "direct", "user_id": 7}` or
  `{"type": "group", "group_id": 3}`). The browser then
  reloads that conversation through the normal API.

**Consequences.**
- No WebSocket server and no Redis: PostgreSQL, which is already there, delivers events between
  processes.
- Events carry no message content, so every permission and block rule is applied by the normal
  endpoints. Losing an event is harmless, because the next reload catches up. Each stream's
  queue is capped at 100 events, and after the broker reconnects every stream gets a `ready`
  event that makes the browser reload.
- Each open tab holds one HTTP connection. nginx disables buffering for `/api/events`, and the
  dev server shuts down with a 2 second grace period so open streams do not block reloads.
- `NOTIFY` payloads are limited to 8 KB and are not stored. That is fine for "something changed"
  signals, but this design would not work as a durable message queue.

---

## ADR 4: Store login sessions on the server

**Status:** accepted

**Context.** A JWT is valid until it expires (24 hours here). With only the token, signing out
just deleted the cookie: a copy taken from the browser would still work for the rest of the
day, and a user could not sign out a lost device. Each user already had a `token_version`
column, but bumping it signs out every device at once.

**Decision.** Each login creates a row in `login_sessions` (`backend/app/models/login_session.py`)
and puts its id in the token as the `sid` claim. Every request checks that the row still exists
and that the token's version matches the user's `token_version`.
- Signing out deletes this browser's row.
- "Sign out of other devices" (`POST /api/auth/logout-others`) bumps `token_version`, which ends
  every session, and gives this browser a fresh one.
- Changing the password or turning on 2FA also bumps `token_version`.
- Tokens are typed (`typ`), so a 2FA step token cannot be used as a session.

**Consequences.**
- Signing out really ends the session. A stolen token stops working as soon as the user signs out.
- Each authenticated request costs one extra primary-key lookup. That is cheap next to the query
  it serves, and it means the JWT is now mainly a signed carrier for the session id.
- Expired rows are deleted whenever someone logs in (`expires_at` is indexed for that).
- Tokens issued before this change had no `sid` and were rejected, so everyone had to sign in
  once more.

---

## ADR 5: Generate the frontend's API types from the backend

**Status:** accepted

**Context.** Hand-written TypeScript types for API responses drift from the backend without
anyone noticing, until something breaks at runtime.

**Decision.** The backend's Pydantic schemas are the single source of truth. `npm run api:types`
exports the OpenAPI document (`frontend/openapi.json`), and `openapi-typescript` turns it into
`frontend/src/api/schema.d.ts`. Requests go through `openapi-fetch`, so paths, parameters and
response bodies are all type-checked. CI regenerates the types and fails if they differ from the
committed ones.

**Consequences.**
- Renaming or removing a field in the backend shows up as a type error in the frontend.
- Changing an endpoint takes one extra command, and CI makes sure it is not forgotten.
- Errors carry a stable code, which the frontend maps to a message in both languages.
