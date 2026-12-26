# 05 — Launch Readiness Checklist (`v0.1`)

Honest separation between **source-verified** controls built in Modules 0–8 and **deployment-dependent** verification items that must be completed before opening CyberLog to public internet traffic.

> Do **not** treat passing unit/in-memory tests as a complete production security guarantee.

---

## 1. Source-Verified Controls (Confirmed in Repo)

- **Bootstrap & Transport**
  - Fail-fast Zod env validation (`BETTER_AUTH_SECRET >= 32` chars, valid URLs, no trailing slash on `CLIENT_ORIGIN`).
  - `helmet` security headers, `x-powered-by` disabled, bounded `x-request-id`, strict single-origin CORS with `credentials: true`.
  - Redacted structured JSON request logger (omits cookies, `Authorization`, bodies, and raw query strings).
  - Centralized safe error envelope (no stack traces leaked to clients).
- **Auth & Authorization**
  - Better Auth `1.7.1` mounted at `/api/auth/{*splat}` **before** `express.json()`.
  - `revokeSessionsOnPasswordReset: true`, `useSecureCookies` gated by `NODE_ENV === "production"`, `input: false` on `role`/`handle`/`bio`/`isBanned`.
  - Auth rate limiter (`30 req / 15 min`), API rate limiter (`120 req / min`).
  - Fail-closed guards (`requireAuth`, `requireVerifiedEmail`, `requireRole`, banned-user blocking).
- **Content, Discovery, Moderation & Engagement**
  - Strict `.strict()` Zod validation on profiles, content, discovery queries, comments, reports, advisories, and newsletter.
  - Pure-JSX `MarkdownRenderer` with zero `dangerouslySetInnerHTML` and `http:`/`https:`/relative-`/` link allowlist.
  - Hybrid curation enforced (`blog`/`tool` direct publish for verified users; `course`/`recommendation` → `pending_review` + post-approval edit re-review).
  - IDOR protection across drafts, edits, publishes, deletes, comments, and bookmarks.
  - Idempotent atomic bookmark/reaction counter guards and unique compound indexes.
  - Hashed newsletter unsubscribe tokens (`SHA-256`) and `POST`-only unsubscribe (scanner-safe).
  - XML-escaped `/sitemap.xml` pinned to `CLIENT_ORIGIN` (ignores spoofed `Host` headers).
- **Automated Test Suite**
  - `cyber-server`: 13 test suites (48 tests) covering auth, profiles, topics, content schemas/IDOR/lifecycle, discovery injection & indexes, moderation & reports, bookmarks, reactions, comments, newsletter, advisories, and SEO.

---

## 2. Deployment-Dependent Items (Must Verify Before Launch)

- [ ] **Real email provider (SMTP/Resend/SES):** Replace `createConsoleMailer` in `cyber-server/src/config/mailer.ts` (currently throws in `production` by design). Configure **SPF, DKIM, and DMARC** records.
- [ ] **Live MongoDB verification:**
  - Run `npm run seed` against staging/prod DB.
  - Smoke-test Better Auth registration, email verification, password reset, and Mongoose CRUD against real MongoDB collections (current automated suite uses `memoryAdapter` / in-memory stores).
  - Run `explain("executionStats")` on core `/api/v1/content` browse queries to confirm `IXSCAN` (not `COLLSCAN`).
  - Confirm `useTransactions: true` runs cleanly on MongoDB Atlas / replica set.
- [ ] **Dependency vulnerability triage:** Inspect `npm audit` in `cyber-server/` (6 advisories reported during Step `0.1` install: 1 low, 1 high, 4 critical — could not inspect full advisories inside offline sandbox). Upgrade affected packages intentionally without blind `--force`.
- [ ] **Reverse proxy & TLS:**
  - Confirm HTTPS/TLS termination + HSTS headers at edge/proxy.
  - Set Express `app.set("trust proxy", <hop-count>)` matching production proxy topology so rate limiting tracks real client IPs.
  - Verify session cookies carry `Secure`, `HttpOnly`, and `SameSite` flags in browser DevTools on the live HTTPS domain.
- [ ] **CSP & CORS:** Verify `CLIENT_ORIGIN` matches the exact production frontend domain and tune `helmet` CSP if external fonts/cover images require explicit origins.
- [ ] **Backups & recovery:** Enable automated MongoDB backups and execute at least one test restore.
- [ ] **Monitoring & alerting:** Forward stdout JSON logs to a log sink and alert on `5xx` spikes and `/api/v1/health` degraded (`503`) status.
- [ ] **Per-article social link previews (`[OQ-05]`):** Wire `renderArticleMetaTags(...)` at edge/proxy for `/posts/:slug` (or adopt prerender/SSR) when ready.
- [ ] **Content policy (`[OQ-04]`):** Publish clear acceptable-use rules for offensive security write-ups (e.g., PoC analysis allowed vs. live malware binaries/phishing kits prohibited).
- [ ] **Optional auth upgrades:** GitHub OAuth and Passkey/WebAuthn (`better-auth` plugins).
