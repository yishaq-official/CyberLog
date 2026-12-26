import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { AdvisoryModel } from "../modules/advisories/model.js";
import { ContentModel } from "../modules/posts/model.js";
import { createMongoTopicStore } from "../modules/topics/routes.js";
import { seedTopics } from "../modules/topics/seedData.js";
import { estimateReadTimeMinutes } from "../shared/sanitize.js";

const DEFAULT_AUTHOR_EMAIL = "hackerzero@gmail.com";

interface RawUserDoc {
  _id: mongoose.Types.ObjectId | string;
  email?: string;
  name?: string;
  handle?: string | null;
}

interface SeedContentEntry {
  type: "blog" | "tool" | "course" | "recommendation";
  slug: string;
  title: string;
  summary: string;
  bodyMarkdown: string;
  topic: string;
  tags: string[];
  difficulty: "beginner" | "intermediate" | "advanced";
  featured?: boolean;
  publishedAt: string;
  meta: Record<string, unknown>;
}

const SEED_CONTENTS: readonly SeedContentEntry[] = [
  {
    type: "blog",
    slug: "2026-cve-surge-120k-vulnerability-volume",
    title: "The 2026 CVE Surge: Why Vulnerability Volume Doubled Past 120,000",
    summary:
      "NVD surpassed 120,000 published CVEs in 2026 — more than 2.5x the 2025 total. Why AI-assisted auditing broke CVSS-only triage and what defenders are shifting to.",
    topic: "dfir",
    tags: ["cve", "rbvm", "epss", "kev", "vulnerability-management"],
    difficulty: "intermediate",
    featured: true,
    publishedAt: "2026-12-20T10:00:00.000Z",
    meta: {},
    bodyMarkdown: `## What Changed in 2026

Across 2025, CVE numbering authorities published roughly **48,150** CVEs. By mid-December 2026, the National Vulnerability Database (NVD) crossed **120,000** published entries — averaging over 300–400 new identifiers per day.

## Primary Drivers

- **AI-assisted discovery:** Automated fuzzing harnesses and LLM-assisted code auditing dramatically reduced the cost of surfacing latent bugs in both legacy appliances and open-source libraries.
- **Core ecosystem volume:** Expanded CVE issuance across major projects (including the Linux kernel and ecosystem security advisories) pushed raw totals higher.
- **Shrinking exploitation windows:** Threat intelligence tracking indicates more than **23% of CISA KEV entries** showed active exploitation on or before the day their CVE ID was published.

## Why CVSS Alone Fails

Treating every high-CVSS score as a fire drill collapses patch workflows at 120,000+ CVEs per year. Mature teams combine three signals:

1. **Exploitation evidence:** Prioritize CISA KEV and verified in-the-wild telemetry first.
2. **Probability scoring:** Pair with EPSS percentiles to cut alert noise.
3. **Exposure context:** Separate internet-facing edge devices (VPNs, gateways, load balancers) from isolated internal services.

> Patch prioritization is now a threat-exposure problem, not a spreadsheet-sorting exercise.`,
  },
  {
    type: "blog",
    slug: "ivanti-connect-secure-chain-cve-2026-104935",
    title: "Ivanti Connect Secure Zero-Day Chain: CVE-2026-104935 & CVE-2026-111357",
    summary:
      "Breakdown of the October 2026 CISA KEV exploit chain targeting Ivanti Connect Secure: header-spoofed authentication bypass chained with local root privilege escalation.",
    topic: "offensive",
    tags: ["ivanti", "zero-day", "auth-bypass", "lpe", "edge"],
    difficulty: "advanced",
    publishedAt: "2026-12-14T09:00:00.000Z",
    meta: {
      cveIds: ["CVE-2026-104935", "CVE-2026-111357", "CVE-2026-118527"],
    },
    bodyMarkdown: `## Advisory Overview

In October 2026, CISA added **CVE-2026-104935** (CVSS **8.6**, High) to the Known Exploited Vulnerabilities (KEV) catalog after active zero-day exploitation against Ivanti Connect Secure appliances. Later that month, two companion post-auth flaws (**CVE-2026-111357**, CVSS **8.8**, and **CVE-2026-118527**, CVSS **4.3**) were also added as part of a full root takeover chain.

## How the Chain Works

- **CVE-2026-104935 (CWE-290):** An authentication bypass via spoofed request headers/paths allows unauthenticated remote attackers to reach privileged command-execution surfaces.
- **CVE-2026-118527:** Predictable filenames permit attacker-controlled file placement post-authentication.
- **CVE-2026-111357:** Local privilege escalation elevates execution from restricted service context to **root**.

## Defensive Priorities

1. Apply vendor security updates immediately and rotate all secrets/certificates stored on exposed appliances.
2. Audit edge access logs for anomalous request paths or unexpected header normalization differences.
3. Enforce strict out-of-band management isolation and hardware-backed MFA downstream of VPN concentrators.
4. Assume compromise if exposed unpatched during active exploitation windows — rebuild from clean media rather than patching in place alone.`,
  },
  {
    type: "blog",
    slug: "citrix-netscaler-cve-2026-88771-88772",
    title: "Citrix NetScaler Critical Flaws (CVE-2026-88771 & CVE-2026-88772): Edge Memory Safety",
    summary:
      "Two CVSS 9.5 critical flaws hit Citrix NetScaler ADC and Gateway in default configurations, reminding teams why internet-facing C appliances demand fast isolation.",
    topic: "cloud-sec",
    tags: ["citrix", "netscaler", "rce", "memory-corruption", "kev"],
    difficulty: "advanced",
    publishedAt: "2026-12-08T11:30:00.000Z",
    meta: {
      cveIds: ["CVE-2026-88771", "CVE-2026-88772"],
    },
    bodyMarkdown: `## Why These Flaws Matter

Added to the CISA KEV catalog in late September 2026, **CVE-2026-88771** and **CVE-2026-88772** both carry a **CVSS 9.5 (Critical)** score and impact Citrix NetScaler ADC and NetScaler Gateway deployments in default configurations.

## Technical Summary

- **CVE-2026-88771:** Improper input validation enabling unauthenticated remote code execution (RCE).
- **CVE-2026-88772:** Improper restriction of operations within the bounds of a memory buffer, leading to memory corruption (RCE or DoS), with exposure reported via DTLS components.

## Hardening & Response Checklist

- Upgrade affected ADC/Gateway builds to fixed vendor releases immediately.
- Restrict unnecessary DTLS/management listeners from the public internet via perimeter ACLs.
- Hunt for unauthorized active sessions, unexpected outbound connections from appliance subnets, and tampered configuration files.
- Rotate LDAP/SAML signing keys and service credentials reachable from the gateway tier.`,
  },
  {
    type: "blog",
    slug: "checkpoint-gaia-dynamiccli-cve-2026-123039",
    title: "Check Point Gaia DynamicCLI Root Escalation (CVE-2026-123039) Explained",
    summary:
      "A world-writable local UNIX socket listened on by a root daemon without peer authentication turned low-privilege edge access into full gateway takeover.",
    topic: "offensive",
    tags: ["checkpoint", "gaia", "unix-socket", "cwe-732", "lpe"],
    difficulty: "intermediate",
    publishedAt: "2026-12-02T14:00:00.000Z",
    meta: {
      cveIds: ["CVE-2026-123039"],
    },
    bodyMarkdown: `## The Core Mistake

Added to CISA KEV in November 2026, **CVE-2026-123039** (CVSS **7.8**, High) affects Check Point Quantum Gateways, Management, and Multi-Domain Servers running Gaia OS.

The DynamicCLI daemon executed as **root** while listening on a world-writable local socket (\`/tmp/dynamic_socket\`) without authenticating connecting local processes (**CWE-732** — Incorrect Permission Assignment for Critical Resource).

## Why Local Bugs Become Critical

Chained alongside an initial edge web vulnerability, any low-privilege command execution on the appliance can immediately speak to \`/tmp/dynamic_socket\` and escalate to full root control over the security gateway itself.

## Secure Design Lesson for Engineers

\`\`\`bash
# Never place privileged IPC sockets in world-writable /tmp with lax modes.
# Restrict socket directory ownership and verify peer credentials (SO_PEERCRED).
ls -la /run/service-ipc/
\`\`\`

- Place IPC sockets inside root-owned \`0700\` / \`0750\` runtime directories under \`/run\`, never \`/tmp\`.
- Always check connecting peer UID/GID via \`SO_PEERCRED\` before executing privileged commands.`,
  },
  {
    type: "tool",
    slug: "bloodhound-ce-ad-attack-path-guide",
    title: "BloodHound CE: Mapping Active Directory & Azure Attack Paths",
    summary:
      "How defenders and red teamers use BloodHound Community Edition graph analysis to find hidden privilege escalation chains before attackers do.",
    topic: "offensive",
    tags: ["bloodhound", "active-directory", "graph", "recon"],
    difficulty: "intermediate",
    publishedAt: "2026-11-26T08:30:00.000Z",
    meta: {
      toolName: "BloodHound CE",
      license: "open-source",
      pricingTier: "free",
      platforms: ["linux", "cross-platform", "web"],
      phase: "recon",
      repoUrl: "https://github.com/SpecterOps/BloodHound",
    },
    bodyMarkdown: `## Why Graph Analysis Wins

Defenders often audit permissions one object at a time, while attackers think in **graphs**. A harmless group membership chained with a forgotten \`GenericWrite\` ACL and a stale Kerberos delegation can quietly yield Domain Admin.

## Quick Defensive Workflow

1. Collect directory state on an authorized scope using SharpHound or AzureHound.
2. Load data into BloodHound CE and inspect **Tier Zero** paths first.
3. Remediate the smallest *choke points* (single ACLs or memberships that sever dozens of attack paths at once).

> Fix choke points, not individual alerts — removing one bad delegation often eliminates ten downstream paths.`,
  },
  {
    type: "tool",
    slug: "ghidra-headless-binary-analysis",
    title: "Ghidra Headless Analysis for Triaging Stripped Binaries",
    summary:
      "Automate decompilation, string recovery, and function signature extraction across malware samples using NSA's open-source reverse engineering suite.",
    topic: "malware-lab",
    tags: ["ghidra", "reversing", "malware", "automation"],
    difficulty: "intermediate",
    publishedAt: "2026-11-18T16:00:00.000Z",
    meta: {
      toolName: "Ghidra",
      license: "open-source",
      pricingTier: "free",
      platforms: ["linux", "windows", "macos", "cross-platform"],
      phase: "reversing",
      repoUrl: "https://github.com/NationalSecurityAgency/ghidra",
    },
    bodyMarkdown: `## Scaling Beyond Manual Clicks

Opening every binary in a GUI works for deep dives, not triage queues. Ghidra's **analyzeHeadless** runner lets analysts script bulk imports, apply FLIRT-style signatures, and dump suspicious call graphs directly to JSON.

## Example Invocation

\`\`\`bash
analyzeHeadless ./projects triage_proj \\
  -import ./sample.bin \\
  -postScript ExportSuspiciousStrings.py \\
  -deleteProject
\`\`\`

Always run untrusted binaries and scripts inside an isolated, network-restricted analysis VM.`,
  },
  {
    type: "course",
    slug: "portswigger-web-security-academy",
    title: "PortSwigger Web Security Academy",
    summary:
      "Free hands-on interactive labs covering SQLi, SSRF, XSS, OAuth flaws, JWT attacks, prototype pollution, and access control from the makers of Burp Suite.",
    topic: "appsec",
    tags: ["web", "appsec", "labs", "burp", "owasp"],
    difficulty: "beginner",
    publishedAt: "2026-11-10T12:00:00.000Z",
    meta: {
      provider: "PortSwigger",
      format: "lab",
      pricingTier: "free",
      certification: "BSCP (optional exam)",
      externalUrl: "https://portswigger.net/web-security",
    },
    bodyMarkdown: `## Why It's Recommended

PortSwigger Web Security Academy remains the gold-standard **free** web security curriculum. Every concept pairs concise technical explanations directly with live, exploitable labs grouped by apprentice, practitioner, and expert tiers.

## Suggested Path

- **Start:** Access control, authentication, SQL injection, and XSS.
- **Next:** SSRF, CSRF, CORS misconfigurations, and JWT attacks.
- **Advanced:** Request smuggling, cache poisoning, and deserialization.`,
  },
  {
    type: "recommendation",
    slug: "practical-binary-analysis-book",
    title: "Practical Binary Analysis by Dennis Andriesse",
    summary:
      "Clear, hands-on book covering ELF/PE internals, binary instrumentation, taint analysis, and symbolic execution using real C/C++ examples.",
    topic: "malware-lab",
    tags: ["book", "binary", "elf", "reversing"],
    difficulty: "intermediate",
    publishedAt: "2026-11-04T15:00:00.000Z",
    meta: {
      resourceKind: "book",
      creator: "Dennis Andriesse",
      pricingTier: "paid",
      externalUrl: "https://nostarch.com/binaryanalysis",
    },
    bodyMarkdown: `## Who It's For

Engineers moving from basic disassembly into **building their own analysis tools**. Chapters walk step-by-step through writing a custom binary loader, dynamic instrumentation tools, and automated taint/symbolic analyzers.

Pairs especially well with hands-on Ghidra and GDB practice.`,
  },
];

const SEED_ADVISORIES = [
  {
    cve: "CVE-2026-88771",
    component: "Citrix NetScaler ADC / Gateway",
    vector: "Unauthenticated RCE (Input Validation)",
    cvss: 9.5,
    severity: "CRITICAL" as const,
    status: "ACTIVE EXPLOIT" as const,
    summary: "Improper input validation allowing unauthenticated remote code execution in default configs.",
    linkedPostSlugs: ["citrix-netscaler-cve-2026-88771-88772"],
    publishedAt: new Date("2026-09-27T00:00:00.000Z"),
  },
  {
    cve: "CVE-2026-88772",
    component: "Citrix NetScaler ADC / Gateway (DTLS)",
    vector: "Out-of-Bounds Memory Corruption / RCE",
    cvss: 9.5,
    severity: "CRITICAL" as const,
    status: "ACTIVE EXPLOIT" as const,
    summary: "Memory buffer restriction flaw leading to RCE or DoS via DTLS components.",
    linkedPostSlugs: ["citrix-netscaler-cve-2026-88771-88772"],
    publishedAt: new Date("2026-09-27T00:00:00.000Z"),
  },
  {
    cve: "CVE-2026-111357",
    component: "Ivanti Connect Secure",
    vector: "Local Privilege Escalation to Root",
    cvss: 8.8,
    severity: "HIGH" as const,
    status: "PATCHED" as const,
    summary: "Post-auth LPE chained with CVE-2026-104935 in CISA KEV campaigns.",
    linkedPostSlugs: ["ivanti-connect-secure-chain-cve-2026-104935"],
    publishedAt: new Date("2026-10-30T00:00:00.000Z"),
  },
  {
    cve: "CVE-2026-104935",
    component: "Ivanti Connect Secure",
    vector: "Authentication Bypass (CWE-290)",
    cvss: 8.6,
    severity: "HIGH" as const,
    status: "ACTIVE EXPLOIT" as const,
    summary: "Header/path spoofing auth bypass enabling remote command execution.",
    linkedPostSlugs: ["ivanti-connect-secure-chain-cve-2026-104935"],
    publishedAt: new Date("2026-10-13T00:00:00.000Z"),
  },
  {
    cve: "CVE-2026-123039",
    component: "Check Point Quantum Gateways (Gaia OS)",
    vector: "Local Root Escalation (CWE-732)",
    cvss: 7.8,
    severity: "HIGH" as const,
    status: "PATCHED" as const,
    summary: "DynamicCLI root daemon exposed on world-writable /tmp/dynamic_socket without auth.",
    linkedPostSlugs: ["checkpoint-gaia-dynamiccli-cve-2026-123039"],
    publishedAt: new Date("2026-11-13T00:00:00.000Z"),
  },
];

async function runSeed(): Promise<void> {
  const authorEmail = (
    process.env["SEED_AUTHOR_EMAIL"] ?? DEFAULT_AUTHOR_EMAIL
  )
    .trim()
    .toLowerCase();

  await connectDatabase(env.MONGODB_URI);

  try {
    const topicStore = createMongoTopicStore();
    const topicCount = await seedTopics(topicStore);
    console.log(`[seed] upserted ${topicCount} topics`);

    const db = mongoose.connection.getClient().db();
    const author = await db
      .collection<RawUserDoc>("user")
      .findOne({ email: authorEmail });

    if (!author) {
      throw new Error(
        `Seed author account not found for email "${authorEmail}". Register first or set SEED_AUTHOR_EMAIL.`,
      );
    }

    const authorId = String(author._id);
    const authorName =
      typeof author.name === "string" && author.name.trim()
        ? author.name.trim()
        : "CyberLog Author";
    const authorHandle =
      typeof author.handle === "string" && author.handle.trim()
        ? author.handle.trim()
        : null;

    let contentCount = 0;
    for (const entry of SEED_CONTENTS) {
      await ContentModel.updateOne(
        { slug: entry.slug },
        {
          $set: {
            schemaVersion: 1,
            type: entry.type,
            status: "published",
            title: entry.title,
            summary: entry.summary,
            bodyMarkdown: entry.bodyMarkdown,
            coverImageUrl: null,
            readTimeMinutes: estimateReadTimeMinutes(entry.bodyMarkdown),
            authorId,
            authorName,
            authorHandle,
            topic: entry.topic,
            tags: entry.tags,
            difficulty: entry.difficulty,
            meta: entry.meta,
            featured: entry.featured === true,
            reviewNote: null,
            publishedAt: new Date(entry.publishedAt),
          },
          $setOnInsert: {
            slug: entry.slug,
            stats: { views: 0, bookmarks: 0, reactions: 0, comments: 0 },
          },
        },
        { upsert: true },
      );
      contentCount++;
    }
    console.log(`[seed] upserted ${contentCount} published entries for ${authorEmail}`);

    let advisoryCount = 0;
    for (const adv of SEED_ADVISORIES) {
      await AdvisoryModel.updateOne(
        { cve: adv.cve },
        {
          $set: {
            schemaVersion: 1,
            component: adv.component,
            vector: adv.vector,
            cvss: adv.cvss,
            severity: adv.severity,
            status: adv.status,
            summary: adv.summary,
            linkedPostSlugs: adv.linkedPostSlugs,
            publishedAt: adv.publishedAt,
          },
          $setOnInsert: { cve: adv.cve },
        },
        { upsert: true },
      );
      advisoryCount++;
    }
    console.log(`[seed] upserted ${advisoryCount} threat advisories`);
  } finally {
    await disconnectDatabase();
  }
}

runSeed().catch((err: unknown) => {
  console.error("[seed] failed:", err);
  process.exit(1);
});
