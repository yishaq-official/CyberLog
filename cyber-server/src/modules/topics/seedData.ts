import type { TopicIcon } from "./model.js";

export interface TopicDto {
  slug: string;
  name: string;
  description: string;
  order: number;
  icon: TopicIcon;
}

export interface TopicStore {
  listSorted(): Promise<TopicDto[]>;
  upsert(topic: TopicDto): Promise<void>;
}

export const DEFAULT_TOPICS: readonly TopicDto[] = [
  {
    slug: "offensive",
    name: "Offensive & Red Team",
    description:
      "Kernel auditing, privilege escalation chains, exploit root-cause breakdowns, and adversarial emulation notes.",
    order: 1,
    icon: "crosshair",
  },
  {
    slug: "malware-lab",
    name: "Reverse Engineering",
    description:
      "Binary teardowns, stripped loader deobfuscation, firmware extraction, and custom YARA signature craft.",
    order: 2,
    icon: "cpu",
  },
  {
    slug: "cloud-sec",
    name: "Cloud & Zero Trust",
    description:
      "Workload identity hardening, Kubernetes escape vectors, CI/CD supply-chain defense, and IAM architecture.",
    order: 3,
    icon: "cloud",
  },
  {
    slug: "dfir",
    name: "Detection & DFIR",
    description:
      "High-signal telemetry engineering, live intrusion containment playbooks, and attacker behavior analytics.",
    order: 4,
    icon: "shield",
  },
  {
    slug: "cryptography",
    name: "Applied Cryptography",
    description:
      "Post-quantum TLS migrations, protocol audits, key management hygiene, and real-world cryptographic pitfalls.",
    order: 5,
    icon: "lock",
  },
  {
    slug: "appsec",
    name: "AppSec & Web",
    description:
      "API authorization reviews, browser security, injection mechanics, and secure architecture patterns.",
    order: 6,
    icon: "globe",
  },
];

export async function seedTopics(store: TopicStore): Promise<number> {
  for (const topic of DEFAULT_TOPICS) {
    await store.upsert(topic);
  }
  return DEFAULT_TOPICS.length;
}
