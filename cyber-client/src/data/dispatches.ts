import zeroDayImg from '../assets/article-zero-day.jpg'
import kernelImg from '../assets/article-kernel.jpg'
import cloudImg from '../assets/article-cloud.jpg'

export type DispatchCategory =
  | 'All'
  | 'Offensive'
  | 'Malware Lab'
  | 'Cloud Sec'
  | 'Cryptography'
  | 'Incident Response'

export type SeverityLevel = 'CRITICAL' | 'HIGH' | 'RESEARCH' | 'ADVISORY'

export interface Dispatch {
  id: string
  code: string
  title: string
  category: Exclude<DispatchCategory, 'All'>
  severity: SeverityLevel
  date: string
  readTime: string
  author: string
  authorRole: string
  authorInitials: string
  image: string
  summary: string
  tags: string[]
  featured?: boolean
  body: string[]
  takeaways: string[]
  snippet?: {
    label: string
    code: string
  }
}

export interface ThreatAdvisory {
  cve: string
  component: string
  vector: string
  cvss: number
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM'
  status: 'PATCHED' | 'ACTIVE EXPLOIT' | 'MITIGATED'
  published: string
}

export interface TopicPillar {
  index: string
  title: string
  category: Exclude<DispatchCategory, 'All'>
  description: string
  count: number
  icon: 'crosshair' | 'cpu' | 'cloud' | 'shield'
}

export const CATEGORIES: DispatchCategory[] = [
  'All',
  'Offensive',
  'Malware Lab',
  'Cloud Sec',
  'Cryptography',
  'Incident Response',
]

export const DISPATCHES: Dispatch[] = [
  {
    id: 'ebpf-verifier-escape',
    code: 'CL-042',
    title: 'Breaking the Boundary: Root-Cause Analysis of a Linux eBPF Verifier Bounds Bug',
    category: 'Offensive',
    severity: 'CRITICAL',
    date: 'DEC 22, 2026',
    readTime: '14 MIN READ',
    author: 'k.vex',
    authorRole: 'Kernel Research Lead',
    authorInitials: 'KV',
    image: zeroDayImg,
    featured: true,
    summary:
      'Tracing how a subtle 32-bit sign-extension mismatch in scalar range tracking enabled unprivileged arbitrary kernel read/write — and the two-line verifier invariant that closes it.',
    tags: ['kernel', 'ebpf', 'lpe', 'cve-2026-4108'],
    body: [
      'During a targeted audit of ALU32 range propagation inside the Linux eBPF verifier, we isolated a divergence between 64-bit unsigned bounds and their truncated 32-bit counterparts after consecutive shift-and-mask sequences.',
      'Under specific branch refinements, the verifier pruned a runtime bounds check that remained reachable on real hardware. That gap allowed a crafted packet filter to skew a map pointer offset beyond its allocated slab boundary without tripping the safety net.',
      'Rather than focusing purely on exploitation mechanics, this report maps the exact register state transitions in GDB, demonstrates how to detect anomalous BPF program shapes with auditd and Falco rules, and walks through the upstream tightening patch.',
    ],
    takeaways: [
      'Always synchronize 32-bit and 64-bit scalar intervals after every bitwise narrowing operation.',
      'Restrict unprivileged BPF loading (`kernel.unprivileged_bpf_disabled=2`) across production fleets.',
      'Monitor `SYS_BPF` calls originating from non-system cgroups using immutable audit rules.',
    ],
    snippet: {
      label: 'audit/hardening-ebpf.sh',
      code: `# Verify unprivileged eBPF restriction status
sysctl kernel.unprivileged_bpf_disabled

# Enforce hard lockdown (survives reboot)
echo "kernel.unprivileged_bpf_disabled = 2" | sudo tee /etc/sysctl.d/99-cyberlog-bpf.conf
sudo sysctl --system

# Inspect currently loaded BPF programs
sudo bpftool prog list --pretty | jq '.[].name'`,
    },
  },
  {
    id: 'memory-only-loaders',
    code: 'CL-041',
    title: 'Dissecting Fileless Rust Loaders Using Reflective Syscall Stubs',
    category: 'Malware Lab',
    severity: 'HIGH',
    date: 'DEC 18, 2026',
    readTime: '11 MIN READ',
    author: 'r.sable',
    authorRole: 'Reverse Engineer',
    authorInitials: 'RS',
    image: kernelImg,
    summary:
      'A static and dynamic teardown of a stripped Rust implant relying on indirect syscall trampolines and compile-time string encryption to bypass user-mode EDR hooks.',
    tags: ['rust', 'edr-evasion', 'reversing', 'syscalls'],
    body: [
      'Modern threat operators increasingly favor memory-safe systems languages for loader stages, complicating legacy signature heuristics while producing bloated control-flow graphs in disassemblers.',
      'In this teardown, we recover the XOR-rotating string table, rebuild symbol names inside Ghidra via headless scripting, and expose the indirect syscall stub resolver that targets clean `ntdll` gadgets.',
      'Telemetry collected during emulation highlights reliable detection pivots: anomalous RWX-to-RX memory transitions, direct stack-frame spoofing signatures, and orphaned thread start addresses.',
    ],
    takeaways: [
      'Correlate kernel ETW-TI memory allocation events instead of trusting user-land API hooks alone.',
      'Flag unbacked executable memory regions calling sensitive process-injection syscalls.',
      'Automate Rust panic-string normalization to cluster loader families faster.',
    ],
    snippet: {
      label: 'yara/rust_indirect_stub.yar',
      code: `rule CyberLog_IndirectSyscall_Loader {
  meta:
    author = "r.sable // CyberLog"
    severity = "HIGH"
  strings:
    $ssn_mov = { 4C 8B D1 B8 ?? ?? 00 00 0F 05 }
    $jmp_r11 = { 41 FF E3 90 90 }
  condition:
    uint16(0) == 0x5A4D and all of them
}`,
    },
  },
  {
    id: 'k8s-federation-pivot',
    code: 'CL-040',
    title: 'Zero-Trust Gaps: Lateral Pivoting Through Misconfigured OIDC Cloud Roles',
    category: 'Cloud Sec',
    severity: 'HIGH',
    date: 'DEC 12, 2026',
    readTime: '9 MIN READ',
    author: 'm.kora',
    authorRole: 'Cloud Security Architect',
    authorInitials: 'MK',
    image: cloudImg,
    summary:
      'Why wildcard `sub` claims in workload identity federation silently turn ephemeral CI runners into cluster-wide privilege escalation paths.',
    tags: ['kubernetes', 'oidc', 'iam', 'supply-chain'],
    body: [
      'Short-lived tokens eliminated static cloud keys — yet overly permissive trust policies recreate the exact blast radius teams fought to remove. A single wildcard in a repository branch subject claim lets any fork assume production deployment roles.',
      'We audit three real-world federation patterns across multi-account clusters and show how immutable commit SHA pinning combined with short TTL session policies shrinks the exposure window dramatically.',
    ],
    takeaways: [
      'Never use trailing wildcards on OIDC `sub` or `aud` trust policy conditions.',
      'Require environment-gated approval claims before issuing production deploy credentials.',
      'Audit STS `AssumeRoleWithWebIdentity` logs for unexpected branch or ref patterns.',
    ],
    snippet: {
      label: 'iam/strict-oidc-condition.json',
      code: `{
  "StringEquals": {
    "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
    "token.actions.githubusercontent.com:sub":
      "repo:org/cyberlog-infra:environment:production"
  }
}`,
    },
  },
  {
    id: 'post-quantum-tls-bench',
    code: 'CL-039',
    title: 'Hybrid ML-KEM in Production TLS 1.3: Latency, MTU & Middlebox Traps',
    category: 'Cryptography',
    severity: 'RESEARCH',
    date: 'DEC 06, 2026',
    readTime: '12 MIN READ',
    author: 'a.solis',
    authorRole: 'Applied Cryptographer',
    authorInitials: 'AS',
    image: cloudImg,
    summary:
      'Field benchmarks from rolling out `X25519MLKEM768` across edge proxies: packet fragmentation edge cases, CPU overhead, and fallback strategies that avoid silent downgrades.',
    tags: ['tls-1.3', 'ml-kem', 'pqc', 'networking'],
    body: [
      'Deploying post-quantum key encapsulation is rarely blocked by math — it is blocked by decade-old middleboxes dropping oversized ClientHello frames.',
      'After instrumenting handshake captures across 14 global regions, we publish concrete latency percentiles, MTU clamping rules, and monitoring metrics to catch broken TLS inspection appliances before customers do.',
    ],
    takeaways: [
      'Benchmark ClientHello fragmentation behavior on legacy corporate firewalls prior to cutover.',
      'Log negotiated key share groups to detect silent downgrade loops in real time.',
      'Pin minimum TLS 1.3 cipher policies alongside hybrid KEM rollout.',
    ],
  },
  {
    id: 'ransomware-triage-20m',
    code: 'CL-038',
    title: 'First Twenty Minutes: High-Signal Triage Playbook for Active Intrusion',
    category: 'Incident Response',
    severity: 'ADVISORY',
    date: 'NOV 29, 2026',
    readTime: '8 MIN READ',
    author: 'd.chen',
    authorRole: 'DFIR Commander',
    authorInitials: 'DC',
    image: zeroDayImg,
    summary:
      'A crisp containment checklist for responders facing live domain-admin compromise: identity revocation order, volatile artifact capture, and clean out-of-band comms.',
    tags: ['dfir', 'containment', 'active-directory', 'playbook'],
    body: [
      'In the opening twenty minutes of an active intrusion, panic-rebooting compromised hosts destroys forensic memory and rarely evicts persistent identity backdoors.',
      'This playbook sequences containment actions by blast-radius reduction per minute: isolating egress relays, rotating KRBTGT twice with replication verification, and staging clean jump infrastructure.',
    ],
    takeaways: [
      'Sever attacker C2 egress and suspend abused service accounts before touching host memory.',
      'Preserve LSASS-free triage bundles, firewall states, and identity audit logs immediately.',
      'Pre-stage an out-of-band command channel completely independent of corporate SSO.',
    ],
  },
  {
    id: 'firmware-uart-extraction',
    code: 'CL-037',
    title: 'Hardware Bench Notes: Extracting Encrypted Bootloaders via Voltage Glitching',
    category: 'Malware Lab',
    severity: 'RESEARCH',
    date: 'NOV 21, 2026',
    readTime: '15 MIN READ',
    author: 'k.vex',
    authorRole: 'Kernel Research Lead',
    authorInitials: 'KV',
    image: kernelImg,
    summary:
      'Mapping fault-injection timing windows on embedded ARM SoCs, dumping secure boot fuses, and hardening PCB debug pads against physical extraction.',
    tags: ['hardware', 'firmware', 'glitching', 'arm'],
    body: [
      'Physical access changes every threat model. Using a low-cost FPGA pulse shaper and differential power trace triggers, we examine how unshielded boot-ROM signature checks behave under targeted brownout pulses.',
      'We conclude with practical hardware mitigation guidance: double-check signature verification branches, add random jitter, and lock debug interfaces before enclosure sealing.',
    ],
    takeaways: [
      'Use redundant inverted branch checks around cryptographic boot verification.',
      'Couple voltage glitch detectors directly to secure-enclave key zeroization.',
      'Depopulate and fuse-lock JTAG/SWD headers on production hardware revisions.',
    ],
  },
]

export const THREAT_LOG: ThreatAdvisory[] = [
  {
    cve: 'CVE-2026-4108',
    component: 'Linux Kernel (eBPF Verifier)',
    vector: 'Local Privilege Escalation',
    cvss: 8.8,
    severity: 'CRITICAL',
    status: 'PATCHED',
    published: 'DEC 22',
  },
  {
    cve: 'CVE-2026-3981',
    component: 'EdgeGate HTTP/3 Proxy',
    vector: 'Remote Memory Corruption',
    cvss: 9.4,
    severity: 'CRITICAL',
    status: 'ACTIVE EXPLOIT',
    published: 'DEC 19',
  },
  {
    cve: 'CVE-2026-3712',
    component: 'Containerd Shim Runtime',
    vector: 'Namespace Isolation Escape',
    cvss: 7.9,
    severity: 'HIGH',
    status: 'PATCHED',
    published: 'DEC 14',
  },
  {
    cve: 'CVE-2026-3540',
    component: 'OpenSSL QUIC Handshake',
    vector: 'Denial of Service / Crash',
    cvss: 7.2,
    severity: 'HIGH',
    status: 'MITIGATED',
    published: 'DEC 08',
  },
  {
    cve: 'CVE-2026-3319',
    component: 'CloudMesh OIDC Broker',
    vector: 'Token Audience Confusion',
    cvss: 6.5,
    severity: 'MEDIUM',
    status: 'PATCHED',
    published: 'DEC 01',
  },
]

export const TOPICS: TopicPillar[] = [
  {
    index: '01',
    title: 'Offensive & Red Team',
    category: 'Offensive',
    description:
      'Kernel auditing, privilege escalation chains, exploit root-cause breakdowns, and adversarial emulation notes.',
    count: 42,
    icon: 'crosshair',
  },
  {
    index: '02',
    title: 'Reverse Engineering',
    category: 'Malware Lab',
    description:
      'Binary teardowns, stripped loader deobfuscation, firmware extraction, and custom YARA signature craft.',
    count: 36,
    icon: 'cpu',
  },
  {
    index: '03',
    title: 'Cloud & Zero Trust',
    category: 'Cloud Sec',
    description:
      'Workload identity hardening, Kubernetes escape vectors, CI/CD supply-chain defense, and IAM architecture.',
    count: 29,
    icon: 'cloud',
  },
  {
    index: '04',
    title: 'Detection & DFIR',
    category: 'Incident Response',
    description:
      'High-signal telemetry engineering, live intrusion containment playbooks, and attacker behavior analytics.',
    count: 33,
    icon: 'shield',
  },
]
