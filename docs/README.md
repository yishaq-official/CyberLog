# CyberLog Documentation

This folder holds the living product, functional, architectural, and delivery documentation for **CyberLog** — an open cybersecurity publishing and learning platform where practitioners publish blogs, tool breakdowns, advisories, courses, and curated recommendations.

## Document Index

| Document | Purpose | Status |
| :--- | :--- | :--- |
| [01-functional-requirements.md](./01-functional-requirements.md) | Vision, user roles, content types, functional requirements (FRs), advanced filtering spec, non-functional requirements (NFRs), and open questions | `v0.2 Active` |
| [02-architecture-plan.md](./02-architecture-plan.md) | Evidence-based current-state audit, modular monolith architecture, trust boundaries, MongoDB data model, REST API contract standards, security baselines, and quality/testing strategy | `v0.2 Active` |
| [03-iteration-roadmap.md](./03-iteration-roadmap.md) | Step-by-step iterative roadmap with concrete scope, exit criteria, and verification gates per iteration | `v0.2 Active` |
| [04-backend-implementation-plan.md](./04-backend-implementation-plan.md) | 1-step-at-a-time modular backend implementation plan (MongoDB · Express 5 · Better Auth), starting with Bootstrap + Auth | `v0.1 Complete` |
| [05-launch-checklist.md](./05-launch-checklist.md) | Honest launch readiness checklist separating source-verified controls from deployment-dependent verification gaps | `v0.1 Active` |

## How We Work (Iterative Methodology)

CyberLog evolves in **small, vertical iterations** rather than a big-bang specification:

1. **Explore & Decide:** Review reference examples from other platforms (e.g., Medium's editor/reading UX, roadmap/course filtering patterns, security advisory feeds) and resolve relevant `[OQ-*]` open questions.
2. **Update Docs First (Lightly):** Adjust only the affected FRs, schemas, or API contracts in `docs/` before coding.
3. **Build Vertical Slice:** Ship a working end-to-end slice across `cyber-server/` and `cyber-client/`.
4. **Verify With Quality Engineering Rigor:** Confirm functional correctness, security boundaries, query/index behavior, lint/build, and regression tests before starting the next iteration.
5. **Log Decisions:** Record key trade-offs and architectural changes in the changelog below (or add `docs/adr/` entries when a major irreversible decision arises).

## Evidence & Decision Labels

Throughout these docs, statements are explicitly separated to avoid treating guesses as facts:

- **Confirmed** — Verified directly in the repository today.
- **Baseline (v0.1)** — Proposed default aligned to the existing stack and domain; subject to change as iterations evolve.
- **Open Question (`[OQ-*]`)** — Needs your product decision before the corresponding iteration starts.
- **Deployment-Dependent** — Cannot be verified from source alone (e.g., production TLS, CDN/WAF headers, managed DB backups, SMTP deliverability).

## Change Log

| Date | Version | Summary |
| :--- | :--- | :--- |
| 2026-12-26 | `v1.0` | Completed Modules 0–8 in code and added [05-launch-checklist.md](./05-launch-checklist.md) + CI workflow |
| 2026-12-26 | `v0.3` | Added [04-backend-implementation-plan.md](./04-backend-implementation-plan.md) — modular 1-step-at-a-time plan starting with Auth (Express 5 + Better Auth + MongoDB) |
| 2026-12-26 | `v0.2` | Resolved `[OQ-01]`, `[OQ-02]`, `[OQ-03]`, and `[OQ-06]` (external course indexing, open blogs/tools + reviewed courses/recommendations, email verification before publishing, email/password-only auth for Iteration 1) |
| 2026-12-26 | `v0.1` | Initial baseline created from repository audit and product vision |
