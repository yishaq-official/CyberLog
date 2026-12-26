# 01 — Functional Requirements Specification (`v0.2 Active`)

## 1. Product Vision

**CyberLog** is a community-driven cybersecurity blogging and knowledge-sharing platform — similar in publishing openness to **Medium**, tailored specifically for security practitioners:

- Anyone can **register, write, publish, read, and browse** cybersecurity content.
- Beyond standard blog posts, CyberLog organizes **tool breakdowns, tutorials/write-ups, curated courses, recommendations, and threat advisories** under one **advanced filtering & discovery system**.
- Editorial tone and visual identity remain high-signal, dark-mode cyber (`Obsidian Black`, `Signal Crimson Red`, `Cold Steel Silver`).

---

## 2. User Roles & Permissions

| Role | Capabilities | Notes |
| :--- | :--- | :--- |
| **Visitor (Guest)** | Browse landing page, read published posts/courses/recommendations, use search & advanced filters, subscribe to newsletter | No account required to read public content |
| **Member / Author** | All Visitor rights + manage profile, write/save drafts, publish own content, edit/unpublish/delete **own** content, bookmark/save items, react/comment (later iteration) | Default role for any registered user |
| **Moderator / Editor** | All Author rights + review reported content, unpublish/hide policy-violating posts, manage featured spotlight slots, curate official recommendations/courses | Needed once open community posting is live |
| **Admin** | All Moderator rights + manage user roles, system taxonomy (categories/tags/topics), advisory records, and platform settings | Least-privilege; separate operational audits |

> **Authorization rule:** Every mutating endpoint verifies **both** authentication (who the actor is) and resource-level ownership/role authorization (what the actor may modify). Never rely on client-side hidden buttons.

---

## 3. Core Content Types (Taxonomy)

All publishable content shares common discovery metadata (title, slug, summary, author, tags, skill level, timestamps, status) while allowing type-specific attributes.

| Content Type | Purpose | Example Type-Specific Metadata |
| :--- | :--- | :--- |
| **Blog / Article (`blog`)** | Long-form research, essays, root-cause write-ups, news analysis | Read time, series/collection, optional CVE reference, code snippets |
| **Tool Guide (`tool`)** | Deep dives, usage guides, comparisons of security tools | Tool name, license/pricing model (`open-source`/`free`/`paid`), OS/platform, category (e.g., Recon, RE, Cloud, DFIR), repo URL |
| **Course / Learning Resource (`course`)** | Indexed external courses & learning paths (e.g., HTB, PortSwigger, Coursera) with rich filtering & community ratings | Provider, format (`video`/`text`/`lab`/`interactive`), price tier (`free`/`freemium`/`paid`), duration estimate, certification alignment, required `externalUrl` |
| **Recommendation (`recommendation`)** | Books, labs, CTF platforms, YouTube channels, podcasts, cheat sheets | Resource kind, creator/author, cost tier, endorsement note, external URL |
| **Advisory / Threat Log (`advisory`)** *(optional curator/community)* | Tracked CVEs and remediation notes (already previewed in landing UI) | CVE ID, affected component, attack vector, CVSS score (`0.0–10.0`), status (`active_exploit`/`mitigated`/`patched`) |

> **Publishing workflow (decided in `v0.2`):** `blog` and `tool` entries publish directly once the author's email is verified. `course` and `recommendation` submissions enter `pending_review` until approved by a Moderator/Admin.

---

## 4. Functional Requirements by Capability

Priority tags map directly to [03-iteration-roadmap.md](./03-iteration-roadmap.md): `P0` = MVP core, `P1` = Next slice, `P2` = Expansion.

### 4.1 Identity & Account Management

| ID | Priority | Requirement | Acceptance Criteria (High Level) |
| :--- | :--- | :--- | :--- |
| `FR-AUTH-01` | `P0` | Users can register with email + password and verify their email address. | Iteration 1 uses email/password only (OAuth deferred). Valid credentials create an account with default `member` role; unverified users can read & save drafts, while publishing requires `emailVerified = true`. Duplicate email/recovery responses avoid account enumeration. |
| `FR-AUTH-02` | `P0` | Users can sign in and maintain a secure server-backed session. | Session persists via `HttpOnly` cookies (via Better Auth); `/login` wires to real API with clear uniform error messages. |
| `FR-AUTH-03` | `P0` | Users can sign out, invalidating the active session server-side. | After logout, protected endpoints reject subsequent requests using the revoked session. |
| `FR-AUTH-04` | `P0` | Users can request a password reset via a time-limited, single-use token. | Uniform response regardless of email existence; active sessions invalidated after password change. |
| `FR-AUTH-05` | `P1` | Users can manage their public author profile (display name, handle, bio, avatar, links, specialties). | Unique URL handle (`/authors/:handle`); handle changes handled safely without broken internal IDs. |
| `FR-AUTH-06` | `P2` | Optional Passkey / WebAuthn & MFA (TOTP) support. | UI already hints at Passkey readiness on `/login`; add once Better Auth core flow is stable. |

### 4.2 Publishing & Authoring Workflow

| ID | Priority | Requirement | Acceptance Criteria (High Level) |
| :--- | :--- | :--- | :--- |
| `FR-PUB-01` | `P0` | Verified authors can create, edit, save as draft, publish/submit for review, unpublish, and delete their own content. | `blog`/`tool` transition `draft → published` directly (requires verified email). `course`/`recommendation` transition `draft → pending_review → published` via Moderator/Admin approval. Drafts and pending items are visible **only** to their author (and Moderators/Admins for review). Published items get a canonical shareable URL `/posts/:slug`. |
| `FR-PUB-02` | `P0` | Markdown-based authoring with live preview and syntax-highlighted code blocks. | Supports headings, lists, tables, fenced code blocks with language tags, blockquotes, links, and images. Rendered HTML is strictly sanitized against XSS (see `02-architecture-plan.md`). |
| `FR-PUB-03` | `P0` | Unique, collision-safe slug generation. | Derived from title + short unique suffix or incremental disambiguation; renaming a title after publish does not silently break old URLs (store immutable slug or redirect table). |
| `FR-PUB-04` | `P1` | Cover image upload or validated image URL support. | Size limit enforced server-side, content-type/magic-byte check, opaque server-generated filename/key; never accepts raw filesystem paths from client. |
| `FR-PUB-05` | `P1` | Author dashboard listing own drafts, published items, and basic stats (views, bookmarks). | Only returns records owned by the authenticated user. |
| `FR-PUB-06` | `P2` | Series / multi-part write-ups and post versioning history. | Lets authors chain sequential tutorials (e.g., "Kernel Exploitation Part 1–4"). |

### 4.3 Reading Experience & Landing Page

| ID | Priority | Requirement | Acceptance Criteria (High Level) |
| :--- | :--- | :--- | :--- |
| `FR-READ-01` | `P0` | Dedicated shareable article page (`/posts/:slug`) replacing the prototype modal for full reading. | Deep-linkable, shows author card, publish/updated date, read time, tags, difficulty, table of contents for long posts, formatted code blocks with copy button, and related content. |
| `FR-READ-02` | `P0` | Landing page pulls live published spotlight + latest dispatches from the API. | Graceful loading skeletons, empty state, and error fallback (no broken blank screen if API is unreachable). |
| `FR-READ-03` | `P1` | Interactive Signal Shell terminal on landing page queries live API read endpoints (optional progressive enhancement). | Falls back cleanly; never accepts arbitrary shell input server-side (read-only mapped command catalog). |
| `FR-READ-04` | `P1` | Public author profile page (`/authors/:handle`) listing published content filterable by type. | Shows bio, links, published blogs/tools/recommendations count, and paginated feed. |

### 4.4 Advanced Filtering, Search & Discovery *(Core Differentiator)*

| ID | Priority | Requirement | Acceptance Criteria (High Level) |
| :--- | :--- | :--- | :--- |
| `FR-DISC-01` | `P0` | Unified browse page (`/explore` or `/browse`) supporting faceted multi-criteria filtering. | All active filters are **synced to URL query parameters** so filtered views are shareable, bookmarkable, and survive refresh/back button. |
| `FR-DISC-02` | `P0` | Core cross-type filters: content type (`blog`, `tool`, `course`, `recommendation`), topic/domain (e.g., Offensive, Malware Lab, Cloud Sec, Cryptography, DFIR, AppSec, Network), tags (multi-select AND/OR), difficulty (`beginner`, `intermediate`, `advanced`), and sort (`latest`, `popular`, `most_bookmarked`, `top_rated`). | Bounded pagination (`limit` capped server-side); accurate result counts or clear "has more" indicator; zero unbounded queries. |
| `FR-DISC-03` | `P1` | Type-specific dynamic filters appear when a specific content type is selected. | **Courses:** cost (`free`/`freemium`/`paid`), format (`video`/`text`/`lab`), certification track, duration range.<br>**Tools:** OS/platform (`linux`/`windows`/`macos`/`cross-platform`), license (`oss`/`commercial`), tool phase (`recon`/`exploitation`/`reversing`/`detection`/`forensics`).<br>**Recommendations:** kind (`book`/`lab`/`ctf`/`channel`/`podcast`/`cheatsheet`), cost tier. |
| `FR-DISC-04` | `P0` | Full-text keyword search (`⌘K` palette + `/explore?q=...`). | Searches title, summary, tags, tool name, and body keywords; properly escaped/parameterized (no regex DoS or query injection); debounced on client. |
| `FR-DISC-05` | `P1` | "Zero-friction reset" and saved filter presets (for logged-in users in `P2`). | One click clears all facets; active filter chips display clearly and can be removed individually. |
| `FR-DISC-06` | `P2` | Smart recommendations ("Because you read X" / tag-overlap + difficulty-matched suggestions). | Starts simple via deterministic tag/category/difficulty scoring before considering any ML/embeddings. |

### 4.5 Community Engagement, Newsletter & Moderation

| ID | Priority | Requirement | Acceptance Criteria (High Level) |
| :--- | :--- | :--- | :--- |
| `FR-COM-01` | `P1` | Logged-in users can bookmark/save content to a personal reading list. | Idempotent add/remove (`PUT`/`DELETE` or unique compound index on `(userId, contentId)`). |
| `FR-COM-02` | `P1` | Reactions/upvotes and threaded (bounded-depth) comments on published posts. | Rate-limited; XSS-sanitized Markdown subset; users can edit/delete own comments; prevents duplicate vote inflation. |
| `FR-COM-03` | `P1` | Follow authors and/or topics to build a personalized "Following" feed. | Distinct from global Explore feed. |
| `FR-COM-04` | `P1` | Newsletter subscription persisted in MongoDB (with optional double opt-in). | Deduplicates email cleanly; supports one-click unsubscribe token; rate-limited against spam floods. |
| `FR-MOD-01` | `P1` | Report content/comment workflow for abuse, spam, or unsafe/malicious payloads (e.g., live malware links, doxxing). | Logged-in users submit report with reason; moderators resolve in a dedicated queue with audit trail. |
| `FR-MOD-02` | `P2` | Moderator/Admin dashboard to feature spotlight posts, manage curated tags/topics, and suspend abusive accounts. | Strictly role-gated server-side; all destructive/moderation actions logged to `audit_logs`. |

---

## 5. Non-Functional Requirements (NFRs)

| Area | Target / Baseline | Notes |
| :--- | :--- | :--- |
| **Security** | Aligned with OWASP ASVS / Top 10:2025 principles | Strict XSS sanitization on Markdown, CSRF protection on cookie-authenticated mutations, rate limiting on auth/write/subscribe endpoints, strict CORS allowlist, security headers (`helmet` + CSP), no secret leaks in client bundle or errors. |
| **Performance** | Browse/filter API p95 `< 300ms` for standard paginated queries (initial scale) | Compound MongoDB indexes matching real filter predicates, bounded pagination (`max limit = 50`), lazy-loaded images, no N+1 queries. |
| **Reliability & Integrity** | Fail-fast config validation at startup; centralized safe error responses; unique indexes enforcing slugs/emails/bookmarks | No unhandled promise rejections; structured error JSON without stack traces in production. |
| **SEO & Shareability** | Shareable canonical URLs (`/posts/:slug`, `/explore?...`) and proper OpenGraph/meta tags | SPA limitation noted in `02-architecture-plan.md` — plan prerender/SSR/meta-injection strategy before public launch. |
| **Accessibility** | Keyboard-navigable filters/modals/editor, visible focus states, WCAG AA contrast on Obsidian/Crimson/Steel | Maintain `prefers-reduced-motion` support already present in `index.css`. |
| **Maintainability** | Modular monolith boundaries, shared validation schemas, targeted automated tests for auth, ownership, filtering, and sanitization | Avoid premature microservices or unused abstraction layers. |

---

## 6. Out of Scope (For Initial Iterations)

To keep early iterations fast and shippable, the following are explicitly deferred:

- Real-time collaborative editing (Google Docs style CRDTs)
- Paid subscriptions, paywalls, or creator monetization/Stripe payouts
- Native mobile apps (responsive web first)
- ML/vector-search recommendation engine (start with MongoDB text/tag/faceted scoring)
- Hosting executable lab environments/VMs (link out to external labs or write text guides)
- Custom crypto or hand-rolled authentication (use `better-auth`)

---

## 7. Decisions & Remaining Open Questions

### Resolved Decisions (`v0.2`)

| ID | Decision |
| :--- | :--- |
| `[OQ-01]` | **Hybrid curation:** `blog` and `tool` guides publish openly; `course` and `recommendation` submissions go through lightweight Moderator/Admin review (`pending_review`). |
| `[OQ-02]` | **Courses model:** Index/link **external courses** (e.g., HTB, PortSwigger) with rich filtering and community ratings rather than hosting native multi-lesson courses. |
| `[OQ-03]` | **Publishing gate:** Require **email verification** before publishing; allow immediate reading and drafting on signup. |
| `[OQ-06]` | **Iteration 1 Auth:** **Email/password only** via Better Auth (GitHub OAuth and Passkeys deferred to later iterations). |

### Remaining Open Questions

| ID | Question | Impact |
| :--- | :--- | :--- |
| `[OQ-04]` | What **content safety policy** applies to offensive security write-ups (e.g., PoC code allowed vs. live malware binaries/active phishing kits prohibited, external download links policy)? | Defines moderation rules and upload/attachment constraints (needed by Iteration 1/3). |
| `[OQ-05]` | Is the initial **SEO / link-preview strategy** acceptable as a Vite SPA (adding lightweight server-side meta injection later), or do you want to evaluate SSR/framework migration before launch? | Affects hosting/routing complexity (needed before Iteration 5). |
