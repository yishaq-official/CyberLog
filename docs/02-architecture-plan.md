# 02 — Architectural Plan (`v0.2 Active`)

## 1. Current-State Repository Audit (Confirmed)

Before designing forward, here is what actually exists in the repository today:

| Area | Confirmed State | Key Observation / Defect |
| :--- | :--- | :--- |
| **`cyber-client/`** | React `19.2`, TypeScript `~6.0`, Vite `8.2`, `react-router-dom@7.18`, `axios@1.19`, ESLint `10.8`. Routes `/` and `/login` work with Obsidian/Crimson/Steel UI, filters, terminal widget, `⌘K` search, and reader modal. | **All data is static mock data** (`src/data/dispatches.ts`). `axios` is installed but unused. No article route (`/posts/:slug`), no Markdown pipeline, no live auth/API integration. |
| **`cyber-server/`** | Express `5.2`, Mongoose `9.9`, `better-auth@1.7`, `@better-auth/mongo-adapter@1.7`, `cors`, `dotenv`, `tsx`, TypeScript `7.0`. | **10-line stub** (`src/index.ts`). Wide-open `app.use(cors())`. No DB connection, auth handler, models, validation, security headers, rate limiting, or env validation. |
| **`cyber-server/tsconfig.json`** | Strict flags enabled (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `module: "nodenext"`). | **Confirmed defect:** `"types": []` disables Node ambient types even though `@types/node` is installed; `process.env` and Node APIs will fail type-checking until updated to include `"node"`. |
| **Root / Ops** | `cyber-client/` and `cyber-server/` are separate npm packages; root `README.md` exists. | No `.env.example`, no automated tests, no CI workflow, no root dev scripts. |

---

## 2. Architectural Approach & Proportionality

**Recommended style: Modular Monolith** across the existing two-package layout (`cyber-client/` + `cyber-server/`).

Why this fits CyberLog right now:
- One product, small team / solo-led iterative build, shared domain data in MongoDB.
- **No premature complexity:** No microservices, no Kubernetes, no Redis, no Kafka/queues, no Elasticsearch until concrete scale or latency metrics prove MongoDB cannot handle search/filtering.
- Strong **internal module boundaries** inside `cyber-server/src/modules/` let us evolve features (publishing, filtering, courses, moderation) cleanly without coupling business rules to Express routes.

### High-Level System Diagram

```mermaid
flowchart LR
    Browser["cyber-client (React 19 + Vite SPA)"]
    API["cyber-server (Express 5 Modular Monolith)"]
    Auth["Better Auth Handler (/api/auth/*)"]
    Modules["Domain Modules (posts, discovery, users, engagement, advisories, newsletter, moderation)"]
    DB[("MongoDB (Mongoose 9)")]
    Obj["Object Storage (Iteration 2+ Cover Images)"]
    Mail["SMTP / Email Provider (Reset & Newsletter)"]

    Browser -->|"HTTPS + HttpOnly Session Cookie + JSON"| API
    API --> Auth
    API --> Modules
    Auth --> DB
    Modules --> DB
    Modules -.->|"Opaque Key Uploads"| Obj
    Auth -.->|"Verification / Reset"| Mail
    Modules -.->|"Weekly Digest"| Mail
```

---

## 3. Trust Boundaries & Security Architecture

Because CyberLog is a **cybersecurity platform accepting open user-generated content**, security hygiene is both a real risk requirement and a brand credibility requirement.

| Trust Boundary | Threats | Required Controls |
| :--- | :--- | :--- |
| **1. Browser → Express API** | CORS abuse, CSRF on cookie sessions, brute-force, payload flooding, header sniffing/clickjacking | Strict CORS allowlist (`credentials: true`, explicit `CLIENT_ORIGIN` env var — never `*` with cookies); `helmet` + CSP; explicit JSON body size limit (e.g., `1mb`); rate limiting on auth, write, search, and subscribe routes; CSRF verification (`Origin`/`Sec-Fetch-Site` + Better Auth's built-in origin/CSRF protection — verify configuration explicitly!). |
| **2. Request Payload → Domain Logic** | Mass assignment (e.g., setting `role: "admin"` or `authorId` in request body), type confusion, NoSQL operator injection (`$ne`, `$gt`, `$where`), regex DoS | Validate **all** params, query strings, and bodies with **Zod** using strict allowlisted schemas (strip/reject unknown fields); never spread raw `req.body` into Mongoose `.create()`/`.updateOne()`; cast IDs safely; escape regex/search input or use MongoDB `$text` index. |
| **3. Auth / Session → Protected Route** | Account takeover, broken access control (IDOR), privilege escalation, session fixation, unverified-account spam | `better-auth` handles email/password hashing, verification tokens, CSPRNG sessions, rotation, and `HttpOnly` + `Secure` (prod) + `SameSite=Lax` cookies; central `requireAuth`, `requireVerifiedEmail` (on publish/submit), and `requireRole(...)` middleware; verify **resource ownership** (`post.authorId === req.user.id` or moderator/admin) inside domain logic on every mutate and non-public read (`draft`/`pending_review`). |
| **4. User Markdown → Reader Browser** | **Stored XSS** via `<script>`, inline handlers, `javascript:` URLs, SVG payloads, malformed HTML | Store raw Markdown server-side; render safely using a strict Markdown AST pipeline (`react-markdown` with **no raw HTML plugin**, or `rehype-sanitize` strict allowlist) and validate link/image schemes (`http:`, `https:`, relative `/`, block `javascript:`/`data:`). Avoid `dangerouslySetInnerHTML` unless output passes strict DOMPurify sanitization. |
| **5. Uploaded Images / External Links** | Path traversal, malicious SVG/HTML uploads, SSRF via server-side link preview fetching | Never construct filesystem paths from user filenames — use opaque server-generated IDs (`uuid`); enforce MIME + file-size limits + allowlist (`jpeg`, `png`, `webp` — reject raw `svg` unless sanitized or converted); serve from separate storage/bucket or safe headers. **Do not** fetch user-supplied URLs server-side without strict SSRF controls (IP/private-range blocking after DNS resolution + redirect checks). |
| **6. Errors & Logs → Client** | Leaked stack traces, internal DB errors, secret exposure | Centralized Express error handler returning structured safe JSON (`{ code, message, details?, requestId }`). Log full error details server-side with `requestId`; redact cookies, auth headers, tokens, and raw passwords from logs. |

---

## 4. Target Module Structure

### 4.1 Backend (`cyber-server/src/`)

```text
cyber-server/src/
  index.ts                  # Composition root: load env -> connect DB -> mount app -> listen -> graceful shutdown
  app.ts                    # Express app factory (testable without binding a port!)
  config/
    env.ts                  # Zod-validated environment config (fail fast on startup)
    db.ts                   # Mongoose connection + lifecycle logging
    auth.ts                 # Better Auth configuration (Mongo adapter, origins, cookie policy, hooks)
  middleware/
    security.ts             # Helmet, CORS allowlist, requestId, body limits
    rateLimit.ts            # Tiered rate limiters (auth, write, subscribe, global)
    auth.ts                 # requireAuth, optionalAuth, requireRole
    validate.ts             # Zod request validator helper
    errorHandler.ts         # Centralized safe error mapping (RFC 9457-style envelope)
  modules/
    posts/                  # Blogs, tools, courses, recommendations (CRUD + publish lifecycle + slugging)
    discovery/              # Faceted filtering, search, sort, tag/topic aggregations
    users/                  # Public author profiles & author stats
    advisories/             # Threat Log CVE entries (curated/moderator managed)
    engagement/             # Bookmarks, reactions, comments, follows (Iteration 3+)
    newsletter/             # Subscriptions, deduplication, unsubscribe token flow
    moderation/             # Reports, moderation queue, audit logs (Iteration 3+)
  shared/
    pagination.ts           # Bounded cursor/offset helpers
    errors.ts               # Domain error classes (NotFound, Forbidden, Conflict, Validation)
    sanitize.ts             # URL/protocol checks, slugify helpers
```

> Keeping `app.ts` separate from `index.ts` makes integration testing with Supertest clean and avoids pass-through abstraction layers. Each module contains cohesive files only as needed (`model.ts`, `schema.ts`, `service.ts`, `routes.ts`).

### 4.2 Frontend (`cyber-client/src/`)

```text
cyber-client/src/
  main.tsx
  App.tsx                   # Route table (/, /explore, /posts/:slug, /authors/:handle, /write, /dashboard, /login, /register)
  lib/
    api.ts                  # Configured axios instance (baseURL, withCredentials: true, error normalization)
    auth.ts                 # Better Auth client helper (React session hook / signIn / signOut)
    queryParams.ts          # Typed URL <-> filter state serializer for /explore
  types/
    api.ts                  # Shared API response DTO types
  data/
    fallback.ts             # Optional seed/showcase metadata (temporary until API live)
  components/
    layout/                 # Navbar, Footer, AuthGuard
    content/                # PostCard, ContentTypeBadge, MarkdownRenderer, CodeBlock, FilterSidebar
    modals/                 # SearchModal, ReportModal
    ...existing landing components...
  pages/
    HomePage.tsx
    ExplorePage.tsx         # Advanced faceted filtering & search
    PostDetailPage.tsx      # Full shareable article / tool / course view
    AuthorProfilePage.tsx
    EditorPage.tsx          # Markdown composer + live preview + metadata facets
    DashboardPage.tsx       # Author drafts, published items, bookmarks
    LoginPage.tsx
    RegisterPage.tsx
```

---

## 5. MongoDB Data Model (Access-Pattern First)

Following MongoDB best practices: **embed tightly bounded objects** read together; **reference unbounded or independently queried collections**. Include `schemaVersion: 1` on core content documents so future schema evolutions remain safe.

### 5.1 Collections Overview

1. **`user` / `session` / `account` / `verification`** — Managed by `better-auth` via `@better-auth/mongo-adapter`.
   - Extend user profile fields cleanly (`handle` unique, `displayName`, `bio`, `avatarUrl`, `role`, `specialties[]`, `links[]`, `isBanned`).
2. **`contents`** *(unified discovery collection for `blog`, `tool`, `course`, `recommendation`)*
   - Why unified instead of 4 separate collections? Because **advanced cross-type filtering, global search, author feeds, bookmarks, and cursor pagination** all operate smoothly on a single collection with a single index strategy, while keeping type-specific details in a strongly validated nested subdocument (`meta`).
   - Core fields:
     - `schemaVersion`: `1`
     - `type`: `'blog' | 'tool' | 'course' | 'recommendation'`
     - `status`: `'draft' | 'pending_review' | 'published' | 'archived'`
     - `slug`: unique string (immutable once published, or backed by `slug_redirects`)
     - `title`, `summary`, `bodyMarkdown`, `coverImageUrl?`, `readTimeMinutes`
     - `authorId` (ref to user), **bounded author snapshot** (`authorHandle`, `authorDisplayName`) for fast feed rendering (refreshed on profile edit or resolved via controlled lookup)
     - `topic`: string (controlled taxonomy, e.g., `offensive`, `malware-lab`, `cloud-sec`, `cryptography`, `dfir`, `appsec`)
     - `tags`: bounded string array (max 8 normalized lowercase tags)
     - `difficulty`: `'beginner' | 'intermediate' | 'advanced'`
     - `meta`: discriminated subdocument validated by Zod per `type`:
       - `blog`: `{ cveIds?: string[], seriesId?: ObjectId, seriesOrder?: number }`
       - `tool`: `{ toolName, license, pricingTier, platforms: string[], phase, repoUrl?, docsUrl? }`
       - `course`: `{ provider, format, pricingTier, durationHours?, certification?, externalUrl }` *(required `https://`/`http://` external URL; external course indexing per `[OQ-02]`)*
       - `recommendation`: `{ resourceKind, creator?, pricingTier, externalUrl }`
     - `stats`: `{ views, bookmarks, reactions, comments }` (server-managed atomic `$inc`, never client-writable)
     - `featured`: boolean
     - `publishedAt?`, `createdAt`, `updatedAt`
   - **Planned Indexes (verify with `explain("executionStats")`):**
     - `{ slug: 1 }` *(unique)*
     - `{ status: 1, type: 1, publishedAt: -1, _id: -1 }` *(default browse + cursor pagination)*
     - `{ status: 1, topic: 1, difficulty: 1, publishedAt: -1 }` *(faceted browse)*
     - `{ status: 1, tags: 1, publishedAt: -1 }` *(tag filtering)*
     - `{ authorId: 1, status: 1, updatedAt: -1 }` *(author dashboard & profile)*
     - `{ status: 1, "meta.pricingTier": 1, "meta.format": 1 }` *(sparse/partial index for `course` filters once volume justifies it)*
     - Text index on `{ title: "text", summary: "text", tags: "text", "meta.toolName": "text" }` with safe weights *(reassess Atlas Search / dedicated search engine only if query latency or relevance demands it later)*
3. **`topics`** — Small controlled taxonomy collection (`slug` unique, `name`, `description`, `order`, `icon`).
4. **`advisories`** — Curated Threat Log CVE records (`cve` unique, `component`, `vector`, `cvss`, `severity`, `status`, `summary`, `linkedPostIds[]`, `publishedAt`).
5. **`bookmarks`** — Referenced collection (never an unbounded array on `user` or `contents`!):
   - `{ userId, contentId, createdAt }`, unique compound index `{ userId: 1, contentId: 1 }`.
6. **`reactions`** — Referenced collection preventing duplicate upvotes:
   - `{ userId, contentId, kind, createdAt }`, unique compound index `{ userId: 1, contentId: 1, kind: 1 }`.
7. **`comments`** — Referenced collection with bounded nesting (`parentId?`, `depth <= 2`), soft-delete status, author ref, sanitized Markdown.
8. **`newsletter_subscribers`** — `{ email` *(unique normalized lowercase)*, `status: 'pending' | 'active' | 'unsubscribed'`, `unsubscribeTokenHash`, `subscribedAt }`.
9. **`reports`** — Moderation reports (`reporterId`, `targetType`, `targetId`, `reason`, `status`, `resolvedBy?`, `resolvedAt?`).
10. **`audit_logs`** — Append-only security & moderation trail (`actorId`, `action`, `targetType`, `targetId`, `metadata`, `createdAt`).

---

## 6. REST API Contract Baseline (`/api/v1`)

Using consistent REST nouns, accurate HTTP status codes, **bounded pagination** (default `limit=12`, max `limit=50`), explicit response DTOs (never dump raw Mongoose docs including internal fields), and structured errors:

### Error Envelope

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Invalid query parameters",
  "details": [{ "path": "limit", "message": "Must be between 1 and 50" }],
  "requestId": "req_01J..."
}
```

### Core Endpoints Map

| Domain | Endpoints | Auth |
| :--- | :--- | :--- |
| **Auth** | `/api/auth/*` (handled by Better Auth: sign-up, sign-in, sign-out, session, reset, OAuth) | Public / Session |
| **Health** | `GET /api/v1/health` (liveness + DB readiness without leaking internal URIs) | Public |
| **Discovery** | `GET /api/v1/content` (faceted filter, `q`, `type`, `topic`, `tags`, `difficulty`, `pricingTier`, `platform`, `format`, `sort`, `cursor`, `limit`)<br>`GET /api/v1/content/featured`<br>`GET /api/v1/content/:slug`<br>`GET /api/v1/topics` | Public *(drafts rejected unless owner/mod)* |
| **Authoring** | `POST /api/v1/content` *(create draft)*<br>`PATCH /api/v1/content/:id`<br>`POST /api/v1/content/:id/publish` *(`blog`/`tool` → `published`; `course`/`recommendation` → `pending_review`)*<br>`POST /api/v1/content/:id/unpublish`<br>`DELETE /api/v1/content/:id`<br>`GET /api/v1/me/content` | Auth *(verified email required to publish/submit; ownership enforced)* |
| **Profiles** | `GET /api/v1/authors/:handle`<br>`PATCH /api/v1/me/profile` | Public / Auth |
| **Advisories** | `GET /api/v1/advisories`<br>`POST / PATCH / DELETE /api/v1/advisories/:id` | Public read / Mod+ write |
| **Newsletter** | `POST /api/v1/newsletter/subscribe`<br>`GET /api/v1/newsletter/unsubscribe?token=...` *(or `POST` confirmation page to avoid scanner pre-fetching unsubscribing users!)* | Public *(rate limited)* |
| **Engagement** *(Iter 3)* | `PUT / DELETE /api/v1/me/bookmarks/:contentId`<br>`GET /api/v1/me/bookmarks`<br>`PUT / DELETE /api/v1/content/:id/reaction`<br>`GET / POST /api/v1/content/:id/comments`<br>`PATCH / DELETE /api/v1/comments/:id` | Auth for mutations |
| **Moderation** *(Iter 2/3)* | `POST /api/v1/reports`<br>`GET /api/v1/moderation/queue` *(`pending_review` courses/recommendations)*<br>`POST /api/v1/moderation/content/:id/decision` *(`approve`/`reject`)*<br>`GET /api/v1/moderation/reports`<br>`POST /api/v1/moderation/reports/:id/resolve` | Auth / Mod+ |

> Note on pagination: Prefer **keyset/cursor pagination** (`publishedAt` + `_id` tie-breaker) for feeds so live publishing doesn't cause duplicate/skipped cards while users scroll.

---

## 7. SEO & Link Previews Strategy (Known SPA Trade-off)

Because `cyber-client` is currently a **Vite SPA**:
- **Acceptable trade-off for Iterations 0–2:** Fast development, clean existing setup, zero migration risk.
- **Limitation:** Social crawlers (X, Discord, Slack, LinkedIn) and some search indexers do not execute client JS to read per-article `<meta>` tags.
- **Low-complexity path before public launch (Iteration 5):** Either add a tiny Express middleware/edge worker serving dynamic OpenGraph HTML meta shells for `/posts/:slug`, **or** evaluate migrating public read routes to SSR/prerender once content volume justifies it (`[OQ-05]`).

---

## 8. Quality, Testing & Verification Strategy

Proportionate test layers — focused on real risk, not vanity coverage numbers:

1. **Unit tests (`vitest`):**
   - Zod request & discriminated `meta` schemas (rejecting unknown fields, invalid URLs, out-of-range CVSS/limits).
   - Slug generation, URL sanitization (`javascript:` blocked), Markdown AST sanitizer allowlist.
   - Filter query builder mapping query params → safe MongoDB filter/sort objects (verifying operator injection payloads are rejected).
2. **API Integration tests (`vitest` + `supertest` + isolated test MongoDB):**
   - Auth lifecycle (register → login → protected call → logout invalidates session).
   - **Authorization & IDOR matrix:** Author A cannot read Author B's draft, cannot edit/delete Author B's post, cannot self-assign `role: "admin"`, cannot inflate `stats.views`/`featured`.
   - **Discovery / filtering:** Multi-facet combinations, cursor pagination stability with tie-breaker `_id`, `limit=9999` clamped/rejected.
   - **Newsletter:** Duplicate email idempotency, rate limit trigger, malformed email rejected.
3. **Frontend smoke & build checks:**
   - `tsc -b`, `vite build`, `eslint .` on every iteration.
   - Key UI flows (filter URL sync, login error/success, Markdown XSS regression test rendering `<img onerror=alert(1)>` and `[x](javascript:alert(1))`).
4. **Deployment-Dependent Verification Gaps (to check before production launch):**
   - Live HTTPS/TLS termination & HSTS, production cookie `Secure` flag, reverse-proxy `trust proxy` setting for accurate rate-limit IPs.
   - Managed MongoDB backups & tested restore procedure.
   - Live SMTP/SPF/DKIM/DMARC deliverability for resets & newsletters.
   - Production CSP report-only validation, uptime monitoring, and dependency audit (`npm audit`) in CI.
