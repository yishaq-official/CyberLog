export type ContentType = 'blog' | 'tool' | 'course' | 'recommendation'
export type ContentStatus = 'draft' | 'pending_review' | 'published' | 'archived'
export type Difficulty = 'beginner' | 'intermediate' | 'advanced'

export interface ContentAuthor {
  id: string
  name: string
  handle: string | null
}

export interface ContentStats {
  views: number
  bookmarks: number
  reactions: number
  comments: number
}

export interface ContentItem {
  id: string
  type: ContentType
  status: ContentStatus
  slug: string
  title: string
  summary: string
  bodyMarkdown: string
  coverImageUrl: string | null
  readTimeMinutes: number
  author: ContentAuthor
  topic: string
  tags: string[]
  difficulty: Difficulty
  meta: Record<string, unknown>
  stats: ContentStats
  featured: boolean
  reviewNote: string | null
  publishedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface TopicItem {
  slug: string
  name: string
  description: string
  order: number
  icon: string
}

export const FALLBACK_TOPICS: TopicItem[] = [
  { slug: 'offensive', name: 'Offensive & Red Team', description: '', order: 1, icon: 'crosshair' },
  { slug: 'malware-lab', name: 'Reverse Engineering', description: '', order: 2, icon: 'cpu' },
  { slug: 'cloud-sec', name: 'Cloud & Zero Trust', description: '', order: 3, icon: 'cloud' },
  { slug: 'dfir', name: 'Detection & DFIR', description: '', order: 4, icon: 'shield' },
  { slug: 'cryptography', name: 'Applied Cryptography', description: '', order: 5, icon: 'lock' },
  { slug: 'appsec', name: 'AppSec & Web', description: '', order: 6, icon: 'globe' },
]

export function safeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

export function formatContentType(type: ContentType): string {
  switch (type) {
    case 'blog':
      return 'Blog'
    case 'tool':
      return 'Tool Guide'
    case 'course':
      return 'Course'
    case 'recommendation':
      return 'Recommendation'
  }
}
