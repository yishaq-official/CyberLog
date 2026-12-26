# 03 — Iterative Delivery Roadmap (`v0.2 Active`)

Each iteration delivers a **working, verified vertical slice**. Do not start the next iteration until the current one passes its exit criteria. We will refine scope at the start of each iteration by inspecting real examples and resolving relevant `[OQ-*]` questions.

---

## Iteration Overview

```mermaid
flowchart LR
    I0["Iter 0: Foundation & Security Baseline"]
    I1["Iter 1: Auth + Core Publishing (MVP)"]
    I2["Iter 2: Advanced Filtering & Discovery"]
    I3["Iter 3: Community, Bookmarks & Moderation"]
    I4["Iter 4: Courses, Recommendations & Advisories"]
    I5["Iter 5: SEO, Observability & Launch Hardening"]

    I0 --> I1 --> I2 --> I3 --> I4 --> I5
```

---

## Iteration 0 — Foundation & Backend Hygiene

**Goal:** Turn `cyber-server/` from a 10-line stub into a secure, testable, running modular monolith skeleton connected to MongoDB and Better Auth.

**Scope:**
- Fix [cyber-server/tsconfig.json](../cyber-server/tsconfig.json) (`"types": ["node"]` so Node globals type-check cleanly).
- Add `.env.example` for both `cyber-server/` and `cyber-client/`.
- Install only proportionate core dependencies in `cyber-server/`: `zod`, `helmet`, `express-rate-limit` (plus `vitest` / `supertest` for tests).
- Build `src/config/env.ts` (fail-fast Zod env validation), `src/config/db.ts`, `src/app.ts` (separate from `index.ts`), `src/middleware/security.ts`, `src/middleware/errorHandler.ts`, and `GET /api/v1/health`.
- Restrict CORS to explicit `CLIENT_ORIGIN` env var with `credentials: true`.
- Seed script for initial `topics` + sample published `contents` & `advisories` so frontend integration works immediately.

**Exit Criteria & Quality Gate:**
- [ ] `cyber-server` builds (`tsc`) cleanly with zero errors.
- [ ] Server refuses to boot when required secrets/env vars are missing or weak.
- [ ] `GET /api/v1/health` returns `200` with safe status payload and security headers (`helmet`).
- [ ] Cross-origin requests from unauthorized origins are blocked by CORS.
- [ ] Unexpected thrown errors return structured safe JSON without stack traces.

---

## Iteration 1 — Real Auth & Core Publishing (Open Blog MVP)

**Goal:** Replace static mocks with real email/password accounts (with email verification) and real Medium-style publishing + shareable article reading.

**Decisions locked (`v0.2`):** Email/password only (`[OQ-06]`); email verification required before publishing while drafting is immediate (`[OQ-03]`); `blog`/`tool` publish directly while `course`/`recommendation` submissions route to `pending_review` (`[OQ-01]`).

**Scope:**
- **Backend:** Wire `better-auth` + MongoDB adapter (`/api/auth/*`, email/password + email verification + password reset tokens — console/SMTP dev adapter), `requireAuth` / `requireVerifiedEmail` / `requireRole`, `posts` CRUD + draft/publish/unpublish lifecycle + unique slug generator, public author profile lookup.
- **Frontend:**
  - Wire `src/lib/api.ts` (`axios`) and `src/lib/auth.ts` (`better-auth` client).
  - Connect `/login` (and add `/register` + email verification banner/status) to live auth endpoints; hide or mark GitHub OAuth / Passkey buttons as "Coming soon" until Iteration 5 so UI matches reality.
  - Add `/posts/:slug` (`PostDetailPage`) with safe Markdown rendering (`react-markdown` + sanitization + syntax highlighting + copy-code button).
  - Add `/write` (`EditorPage`) with Markdown composer, live preview, tags/topic/difficulty selector, and draft/publish controls.
  - Add `/dashboard` showing author's own drafts, pending review items, & published posts.
  - Wire `HomePage` Spotlight & Latest sections to live API data with graceful loading/empty/error states.

**Exit Criteria & Quality Gate:**
- [ ] Auth flow works end-to-end (register, verify email, login, persist on reload, logout invalidates session server-side, password reset flow).
- [ ] Unverified user can save drafts but receives `403` when attempting to publish.
- [ ] IDOR tests pass: Author A cannot view Author B's draft/`pending_review` item or edit/delete Author B's post.
- [ ] XSS regression test passes: malicious Markdown payloads (`<script>`, `<img onerror>`, `[x](javascript:...)`) do not execute.
- [ ] Publishing a post creates a working shareable `/posts/:slug` URL surviving page refresh.

---

## Iteration 2 — Advanced Filtering, Search & Discovery *(Core Differentiator)*

**Goal:** Deliver CyberLog's signature discovery experience across blogs, tools, external indexed courses, and recommendations — plus lightweight review queue for submitted courses & recommendations.

**Decisions locked (`v0.2`):** Courses are external indexed resources with required URL + rich filtering (`[OQ-02]`); submitted `course` and `recommendation` entries enter `pending_review` until Moderator/Admin approval (`[OQ-01]`).

**Scope:**
- **Backend:** `discovery` module (`GET /api/v1/content`) supporting allowlisted multi-facet filtering (`type`, `topic`, `tags`, `difficulty`, `pricingTier`, `platform`, `format`, `resourceKind`), safe text search (`q`), allowlisted sorts, and bounded keyset/cursor pagination (`max limit=50`). Lightweight `moderation` review endpoints (`GET /api/v1/moderation/queue`, `POST /api/v1/moderation/content/:id/decision`) with `audit_logs`. Compound MongoDB indexes + `explain()` check.
- **Frontend:**
  - Build `/explore` (`ExplorePage`) with facet sidebar/drawer, dynamic type-specific filters, active filter chips, one-click reset, and **URL query-param sync** so filtered URLs are shareable.
  - Wire navbar `⌘K` `SearchModal` to the live search endpoint (debounced + keyboard navigation).
  - Update `TopicsSection` and landing page tabs to link cleanly into `/explore?...`.
  - Add optional cover image upload (size/MIME/magic-byte validated, opaque ID key) to `/write` if object storage is ready.

**Exit Criteria & Quality Gate:**
- [ ] Multi-facet filters combine accurately and survive page refresh/back navigation via URL params.
- [ ] Query injection payloads (`?tags[$ne]=...`, oversized `?limit=9999`, invalid `sort`) are cleanly rejected (`400`/`422`).
- [ ] `explain("executionStats")` confirms core browse queries use indexes (`IXSCAN`) rather than full collection scans (`COLLSCAN`).
- [ ] Mobile filter drawer is fully usable and keyboard accessible.

---

## Iteration 3 — Community Engagement, Newsletter & Moderation

**Goal:** Turn readers into returning community members and give CyberLog safe community moderation tools.

**Scope:**
- **Bookmarks & Reading Lists:** `bookmarks` collection + toggle on cards/detail pages + tab in `/dashboard`.
- **Reactions & Comments:** Unique-indexed reactions, bounded-depth (`<= 2`) sanitized Markdown comments with edit/delete ownership checks and rate limits.
- **Author Profiles (`/authors/:handle`):** Bio, specialties, social links, published content counts, follow/unfollow.
- **Real Newsletter:** Persist `/#subscribe` in `newsletter_subscribers` with duplicate handling, rate limiting, and safe unsubscribe flow.
- **Moderation & Safety:** `reports` workflow, moderator queue to review/hide abusive or malicious content, and append-only `audit_logs` for every moderator/admin action.

**Exit Criteria & Quality Gate:**
- [ ] Duplicate bookmark/reaction requests are idempotent and cannot inflate counters.
- [ ] Comment Markdown passes XSS sanitization tests; rate limits trigger `429` cleanly.
- [ ] Unprivileged users receive `403` on all moderation/admin endpoints.
- [ ] Moderation actions are recorded in `audit_logs`.

---

## Iteration 4 — Deeper Courses, Recommendations & Live Threat Log

**Goal:** Elevate the curated learning & threat intelligence pillars based on patterns explored from reference sites.

**Scope:**
- Expand **Course** & **Recommendation** rich detail views (duration, provider, certification alignment, external link safety notice, community ratings/reviews, curated learning paths/collections).
- Deterministic **related & recommended content engine** (tag + topic + difficulty overlap scoring — no external AI/vector DB needed initially).
- Wire **Threat Log (`advisories`)** to MongoDB with moderator CRUD + bidirectional linking between CVE advisories and community root-cause blog posts.
- Wire **Signal Shell** interactive terminal commands (`latest`, `cve --top`, `topics`, `search <term>`) to live read-only API endpoints.
- Explore **series / multi-part tutorials** for authors.

**Exit Criteria & Quality Gate:**
- [ ] Advisories link accurately to related write-ups without broken references when a post is archived/unpublished.
- [ ] Signal Shell strictly maps commands to read-only API queries (zero dynamic evaluation).
- [ ] Related content excludes drafts/archived items and never repeats the active article.

---

## Iteration 5 — SEO, Observability & Production Hardening

**Goal:** Prepare CyberLog for public internet traffic with strong security credibility and operational visibility.

**Scope:**
- **SEO & Link Previews:** Implement OpenGraph / canonical meta strategy chosen in `[OQ-05]` (dynamic server-injected meta tags for `/posts/:slug` or SSR/prerender) + `sitemap.xml` & `robots.txt`.
- **Optional Auth Hardening:** GitHub OAuth, Passkey / WebAuthn, and TOTP MFA (`better-auth` plugins).
- **Observability:** Structured JSON logs with `requestId`, slow-query logging threshold, uptime/health alerts.
- **CI & Supply Chain:** GitHub Actions running type-check, lint, unit/integration tests, and `npm audit` on both packages.
- **Pre-Launch Checklist (Deployment-Dependent):** Production TLS/HSTS, `Secure` cookie verification, `trust proxy` configuration, MongoDB backup + restore drill, SMTP SPF/DKIM/DMARC verification, and live CSP testing.

**Exit Criteria & Quality Gate:**
- [ ] Link previews render correct title, summary, and cover image on social crawlers.
- [ ] CI passes cleanly on pull requests with automated security/auth/filtering regression tests.
- [ ] Deployment-dependent items verified in staging before production cutover.
