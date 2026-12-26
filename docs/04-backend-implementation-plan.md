# 04 — Modular Backend Implementation Plan (`v0.1`)

**Stack:** MongoDB · Mongoose 9 · Express 5 · Better Auth 1.7 · Zod · TypeScript  
**Execution rule:** **1 step at a time.** Each step produces a small, runnable, verified change before moving to the next.  
**Module order:** Minimal bootstrap (required for Auth to boot safely) → **Auth first** → Profiles → Content/Publishing → Discovery/Filtering → Moderation → Engagement/Newsletter → Advisories → Hardening.

---

## Express 5 + Better Auth Gotchas (Read Before Coding)

Three real constraints in our exact dependency versions (`express@5.2.1`, `better-auth@1.7.1`, `typescript@7.0.2`) to respect from day one:

1. **Express 5 wildcard syntax:** `app.all("/api/auth/*", ...)` throws a `path-to-regexp` v8 error in Express 5. Mount Better Auth with **`app.all("/api/auth/{*splat}", toNodeHandler(auth))`**.
2. **Body parser order:** Mount `toNodeHandler(auth)` **before** `app.use(express.json())` so Better Auth reads the raw request body cleanly.
3. **`tsconfig.json` types defect (Confirmed):** [cyber-server/tsconfig.json](../cyber-server/tsconfig.json) currently sets `"types": []`, disabling `@types/node` globals like `process.env`. Update it to `"types": ["node"]` in Step `0.1`.

---

## Progress Tracker

Update `[ ]` → `[x]` as each step passes its verification check.

- **Module 0 — Bootstrap (Auth Prerequisite):** `0.1 [x]` · `0.2 [x]`
- **Module 1 — Auth & Identity (First Feature Module):** `1.1 [x]` · `1.2 [x]` · `1.3 [x]` · `1.4 [x]` · `1.5 [x]`
- **Module 2 — Users & Author Profiles:** `2.1 [x]` · `2.2 [x]`
- **Module 3 — Content & Publishing:** `3.1 [x]` · `3.2 [x]` · `3.3 [x]` · `3.4 [x]` · `3.5 [x]`
- **Module 4 — Discovery & Advanced Filtering:** `4.1 [x]` · `4.2 [x]` · `4.3 [x]`
- **Module 5 — Moderation & Safety:** `5.1 [x]` · `5.2 [x]` · `5.3 [x]`
- **Module 6 — Engagement & Newsletter:** `6.1 [x]` · `6.2 [x]` · `6.3 [x]` · `6.4 [x]`
- **Module 7 — Advisories & Live Signal Shell:** `7.1 [x]` · `7.2 [ ]`
- **Module 8 — Hardening & Launch Readiness:** `8.1 [ ]` · `8.2 [ ]`

---

## Module 0 — Minimal Bootstrap *(Prerequisite for Auth)*

Kept intentionally tiny — just enough for MongoDB, Express 5, and Better Auth to start safely.

### Step 0.1 — TypeScript Config, Env Validation & Dependencies
- **Goal:** Fix Node typing, install the minimal security/validation packages, and validate runtime env vars at startup (fail fast).
- **Files:**
  - `cyber-server/tsconfig.json` (`"types": ["node"]`)
  - `cyber-server/package.json` (add `zod`, `helmet`, `express-rate-limit`; dev: `vitest`, `supertest`, `@types/supertest`)
  - `cyber-server/.env.example` (`PORT`, `NODE_ENV`, `MONGODB_URI`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CLIENT_ORIGIN`)
  - `cyber-server/src/config/env.ts`
- **Security check:** Require `BETTER_AUTH_SECRET` >= 32 characters (no hardcoded fallback); validate `MONGODB_URI` and `CLIENT_ORIGIN` URLs; never commit `.env`.
- **Verify:** `npm run build` succeeds; booting without `BETTER_AUTH_SECRET` exits immediately with a clear error message.

### Step 0.2 — MongoDB Connection, Express App Factory & Health Endpoint
- **Goal:** Connect Mongoose cleanly, create a testable `createApp()` factory (separate from `listen()`), add security headers, strict CORS, safe error handling, and `GET /api/v1/health`.
- **Files:**
  - `cyber-server/src/config/db.ts`
  - `cyber-server/src/shared/errors.ts`
  - `cyber-server/src/middleware/security.ts` (`helmet`, `requestId`, strict CORS allowlist with `credentials: true`)
  - `cyber-server/src/middleware/errorHandler.ts` (safe RFC 9457-style JSON envelope, no stack traces in prod)
  - `cyber-server/src/app.ts`
  - `cyber-server/src/index.ts` (connect DB → start server → graceful `SIGINT`/`SIGTERM` shutdown)
- **Verify:** `npm run build`; `GET /api/v1/health` returns `200` with `helmet` headers and rejects disallowed CORS origins.

---

## Module 1 — Auth & Identity *(First Feature Module)*

Implements our locked `v0.2` decisions: **email/password only** (`[OQ-06]`), **email verification required to publish** (`[OQ-03]`), **default role `member`**.

### Step 1.1 — Better Auth Configuration with MongoDB Adapter
- **Goal:** Configure Better Auth backed by the native MongoDB client (`mongoose.connection.getClient().db()`) using `@better-auth/mongo-adapter`.
- **Files:**
  - `cyber-server/src/config/auth.ts`
  - `cyber-server/src/config/mailer.ts` (simple dev console/log mailer interface so email verification & password reset work locally without blocking on SMTP setup)
- **Config highlights:**
  - `emailAndPassword: { enabled: true, requireEmailVerification: false }` *(we allow sign-in & drafting immediately, and gate **publishing** via `requireVerifiedEmail` per `[OQ-03]`!)*
  - `emailVerification`: sends single-use verification link via `mailer.ts`
  - `sendResetPassword`: sends single-use reset link via `mailer.ts` (revokes sessions on password change)
  - `trustedOrigins: [env.CLIENT_ORIGIN]`
  - `advanced.useSecureCookies: env.NODE_ENV === "production"`
  - `user.additionalFields`: `role` (`defaultValue: "member"`, **`input: false`** so clients cannot self-assign `admin`!), `handle` (optional unique string), `bio`, `displayName`
- **Verify:** `npm run build` passes cleanly; `role` is explicitly marked `input: false`.

### Step 1.2 — Mount Better Auth Routes & Auth Rate Limiting
- **Goal:** Expose `/api/auth/*` on Express 5 in the exact safe middleware order and rate-limit auth endpoints against brute-force/stuffing.
- **Files:**
  - `cyber-server/src/middleware/rateLimit.ts` (strict limiter for `/api/auth/*`, general limiter for `/api/v1/*`)
  - `cyber-server/src/app.ts` — mount `app.all("/api/auth/{*splat}", authLimiter, toNodeHandler(auth))` **before** `app.use(express.json({ limit: "1mb" }))`.
- **Verify:** `POST /api/auth/sign-up/email` creates a user in MongoDB; `GET /api/auth/get-session` returns `null` when unauthenticated and returns session after login; repeated requests trigger `429`.

### Step 1.3 — Auth & Authorization Middleware + `/api/v1/auth/me`
- **Goal:** Provide reusable guards for all downstream modules and a clean session-inspection endpoint.
- **Files:**
  - `cyber-server/src/middleware/auth.ts` (`optionalAuth`, `requireAuth`, `requireVerifiedEmail`, `requireRole(...roles)`)
  - `cyber-server/src/types/express.d.ts` (typed `req.user` & `req.session`)
  - `cyber-server/src/modules/auth/routes.ts` (`GET /api/v1/auth/me`, `POST /api/v1/auth/resend-verification` or reuse Better Auth endpoint)
  - Wire into `cyber-server/src/app.ts`
- **Security check:** Every guard fails closed (`401` if unauthenticated, `403` if unverified email or insufficient role); never trusts client-supplied user IDs or roles.
- **Verify:** Unauthenticated `GET /api/v1/auth/me` returns `401`; authenticated returns safe user DTO (no password hash or internal fields).

### Step 1.4 — Wire `cyber-client` Auth Flow
- **Goal:** Replace the simulated `/login` state with real Better Auth calls, add `/register`, and show live session status.
- **Files:**
  - `cyber-client/package.json` (add `better-auth` client if desired, or call via configured `axios` with `withCredentials: true` — using `better-auth/react` is lightest and stays in sync with cookies/session hooks)
  - `cyber-client/.env.example` (`VITE_API_URL`)
  - `cyber-client/src/lib/api.ts` (Axios instance with `withCredentials: true` + normalized error helper)
  - `cyber-client/src/lib/auth.ts` (`createAuthClient` pointed at `VITE_API_URL`)
  - `cyber-client/src/pages/LoginPage.tsx` (real sign-in + reset password request; mark Passkey/GitHub clearly as planned/disabled)
  - `cyber-client/src/pages/RegisterPage.tsx` + route `/register` in `App.tsx`
  - `cyber-client/src/components/Navbar.tsx` (show user menu + Sign Out when authenticated; `Login` when signed out)
  - `cyber-client/src/components/AuthGuard.tsx` (protects `/write`, `/dashboard`, etc.)
- **Verify:** `npm run build && npm run lint` in `cyber-client/`; register → login → reload stays logged in → logout clears session.

### Step 1.5 — Auth Automated Tests
- **Goal:** Lock down auth correctness and prevent regressions before building feature modules.
- **Files:**
  - `cyber-server/src/modules/auth/auth.test.ts` (Vitest + Supertest against a separate test DB URI)
- **Test cases:**
  - Sign up creates `member` even if payload attempts `role: "admin"` (mass-assignment test).
  - Wrong password and unknown email both return uniform error status/message.
  - Protected endpoint rejects missing/tampered cookie (`401`).
  - Unverified user passes `requireAuth` but fails `requireVerifiedEmail` (`403`).
  - Sign out revokes the session so replaying the old cookie fails (`401`).
  - Disallowed `Origin` header is rejected.
- **Verify:** `npm test` passes cleanly.

---

## Module 2 — Users & Author Profiles

### Step 2.1 — Author Profile API
- **Goal:** Public author read endpoint + safe self-profile update.
- **Files:**
  - `cyber-server/src/modules/users/schema.ts` (Zod allowlist: `displayName`, `handle`, `bio`, `specialties`, `links` — `http/https` URLs only; max lengths)
  - `cyber-server/src/modules/users/routes.ts` (`GET /api/v1/authors/:handle`, `PATCH /api/v1/me/profile`)
- **Security check:** Unique lowercase `handle` check (`409` on conflict); strictly forbids modifying `role`, `email`, `emailVerified`, or `isBanned`.
- **Verify:** Profile updates persist; attempting to send `{ role: "admin" }` is rejected/stripped; `javascript:` social URLs rejected (`400`/`422`).

### Step 2.2 — Frontend Author Profile & Settings
- **Goal:** Add `/authors/:handle` public page and profile edit tab inside `/dashboard`.
- **Verify:** `tsc -b`, `vite build`, `eslint .` clean; profile edit reflects on `/authors/:handle`.

---

## Module 3 — Core Content & Publishing (`blog`, `tool`, `course`, `recommendation`)

### Step 3.1 — Topics Taxonomy Model & Seed
- **Goal:** Controlled topic list matching the landing page pillars (`offensive`, `malware-lab`, `cloud-sec`, `cryptography`, `dfir`, `appsec`).
- **Files:**
  - `cyber-server/src/modules/topics/model.ts`, `routes.ts` (`GET /api/v1/topics`)
  - `cyber-server/src/scripts/seed.ts` (idempotent upsert seed for topics + sample posts + advisories)
- **Verify:** Running seed twice creates zero duplicates; `GET /api/v1/topics` returns sorted topics.

### Step 3.2 — Unified `contents` Model, Schemas & Slug Helper
- **Goal:** Model all four content types in one indexable MongoDB collection (`schemaVersion: 1`) with discriminated Zod `meta` validation per type.
- **Files:**
  - `cyber-server/src/modules/posts/model.ts` (indexes per `02-architecture-plan.md`)
  - `cyber-server/src/modules/posts/schema.ts` (discriminated union on `type`; `course.externalUrl` required & `http/https`-only; bounded `tags` max 8)
  - `cyber-server/src/shared/sanitize.ts` (`slugify`, `isSafeHttpUrl`, `estimateReadTime`)
- **Verify:** Unit tests cover valid/invalid `meta` for all 4 types, collision-safe slug generation, and `javascript:`/`data:` URL rejection.

### Step 3.3 — Content CRUD & Publishing Lifecycle
- **Goal:** Complete author lifecycle with strict ownership and `[OQ-01]`/`[OQ-03]` gates.
- **Routes:**
  - `POST /api/v1/content` *(always starts as `draft`, sets `authorId = req.user.id` server-side)*
  - `PATCH /api/v1/content/:id` *(owner or mod/admin)*
  - `POST /api/v1/content/:id/publish` *(requires `requireVerifiedEmail`; `blog`/`tool` → `published`; `course`/`recommendation` → `pending_review`)*
  - `POST /api/v1/content/:id/unpublish` *(owner or mod/admin)*
  - `DELETE /api/v1/content/:id` *(owner or mod/admin)*
  - `GET /api/v1/me/content` *(owner's drafts, pending, published)*
  - `GET /api/v1/content/:slug` *(public only if `published`; non-public only if owner or mod/admin)*
- **Verify:** Publishing transitions follow the exact state machine; `stats.*`, `featured`, and `authorId` cannot be set by client payloads.

### Step 3.4 — Content Authorization & Lifecycle Tests
- **Goal:** Automated IDOR and state-transition suite covering every edge case.
- **Test cases:** Unverified publish (`403`), Author A reading/editing/deleting Author B's draft (`404`/`403`), course publish goes to `pending_review` (not public), blog publish goes to `published`, duplicate slug disambiguation.
- **Verify:** `npm test` passes.

### Step 3.5 — Frontend Publishing & Safe Markdown Reader
- **Goal:** Connect real reading, authoring, and landing feed to the API.
- **Files:**
  - `cyber-client/src/components/MarkdownRenderer.tsx` (`react-markdown` + safe AST — **no raw HTML**, strict URL scheme check, syntax highlighting + copy button)
  - `cyber-client/src/pages/PostDetailPage.tsx` (`/posts/:slug`)
  - `cyber-client/src/pages/EditorPage.tsx` (`/write`, live preview, dynamic fields by `type`)
  - `cyber-client/src/pages/DashboardPage.tsx` (`/dashboard`, drafts/pending/published)
  - Wire `HomePage.tsx` featured + latest sections to live API with loading/empty/error states.
- **Verify:** XSS regression test (`<script>`, `<img onerror=alert(1)>`, `[x](javascript:alert(1))`) renders harmlessly; build & lint pass.

---

## Module 4 — Discovery, Advanced Filtering & Search

### Step 4.1 — Faceted Query Builder & Paginated `GET /api/v1/content`
- **Goal:** Power cross-type and type-specific filtering (`type`, `topic`, `tags`, `difficulty`, `pricingTier`, `platform`, `format`, `resourceKind`, `q`, `sort`, `cursor`, `limit <= 50`).
- **Files:**
  - `cyber-server/src/shared/pagination.ts` (cursor encode/decode on `publishedAt + _id`)
  - `cyber-server/src/modules/discovery/schema.ts` & `queryBuilder.ts` & `routes.ts`
- **Security check:** Strict Zod schema rejects unknown/nested operator keys; allowlisted sort map only; safe text search without raw unescaped `$regex`.
- **Verify:** Multi-facet queries return accurate bounded pages with `nextCursor`.

### Step 4.2 — Index Plan & Injection Tests
- **Goal:** Confirm MongoDB uses `IXSCAN` for core browse queries and rejects adversarial query strings (`?tags[$ne]=foo`, `?limit=5000`, invalid `sort`).
- **Verify:** `explain("executionStats")` check documented + automated tests pass.

### Step 4.3 — Frontend `/explore` Page & Live `⌘K` Search
- **Goal:** URL-synced filter sidebar/drawer with dynamic course/tool/recommendation facets, active chips, one-click reset, and live debounced `SearchModal`.
- **Verify:** Filtering persists across reload/back button; mobile filter drawer works smoothly.

---

## Module 5 — Moderation Review Queue & Safety

### Step 5.1 — `audit_logs` & Course/Recommendation Approval Queue
- **Files:** `cyber-server/src/modules/moderation/` (`GET /api/v1/moderation/queue`, `POST /api/v1/moderation/content/:id/decision` gated by `requireRole("moderator", "admin")`).
- **Verify:** Approving moves `pending_review → published` and appends an immutable `audit_logs` entry; `member` gets `403`.

### Step 5.2 — User Reports Workflow
- **Files:** `POST /api/v1/reports` (rate-limited, auth), `GET /api/v1/moderation/reports`, `POST /api/v1/moderation/reports/:id/resolve`.
- **Verify:** Reports track status cleanly and actions write to `audit_logs`.

### Step 5.3 — Minimal Moderator Queue UI
- **Files:** Role-gated `/moderation` tab/page in `cyber-client`.

---

## Module 6 — Engagement & Newsletter

- **Step 6.1:** `bookmarks` collection (unique `(userId, contentId)`) + idempotent `PUT`/`DELETE /api/v1/me/bookmarks/:contentId` + UI bookmark toggle.
- **Step 6.2:** `reactions` collection (unique `(userId, contentId, kind)`) + atomic counter update (`$inc`).
- **Step 6.3:** `comments` collection (bounded `depth <= 2`, sanitized Markdown, ownership checks, rate limits) + thread UI on `/posts/:slug`.
- **Step 6.4:** `newsletter_subscribers` (unique normalized lowercase email, hashed unsubscribe token, rate limit, safe `POST` unsubscribe confirmation) + wire `/#subscribe`.

---

## Module 7 — Advisories (Threat Log) & Live Signal Shell

- **Step 7.1:** `advisories` CRUD (public read, `moderator`/`admin` write) + linked post references that degrade gracefully if a linked post is archived.
- **Step 7.2:** Wire `ThreatLog` and read-only `SignalTerminal` commands (`latest`, `cve --top`, `topics`) to live API endpoints.

---

## Module 8 — Hardening & Launch Readiness

- **Step 8.1:** SEO & social link-preview strategy (`[OQ-05]`), `sitemap.xml`, `robots.txt`.
- **Step 8.2:** Structured request logging (redacted secrets/cookies), CI workflow (type-check, lint, tests, `npm audit`), optional GitHub OAuth / Passkey plugins (`better-auth`), and deployment-dependent staging checklist (TLS/HSTS, `trust proxy`, `Secure` cookies, DB backup/restore drill, SMTP SPF/DKIM/DMARC).

---

## Next Step to Execute

Ready to start with **Step 0.1 — TypeScript Config, Env Validation & Dependencies** (the small prerequisite right before **Module 1: Auth**). Say **"start 0.1"** (or tell me any adjustment you want) and we'll execute it cleanly one step at a time.
