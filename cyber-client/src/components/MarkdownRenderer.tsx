import { useState, type ReactNode } from 'react'
import { safeUrl } from '../types/content'
import { CheckIcon, CopyIcon } from './Icons'

interface MarkdownRendererProps {
  content: string
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="md-code-wrap">
      <div className="md-code-bar">
        <span className="mono">{language || 'text'}</span>
        <button type="button" className="md-copy-btn" onClick={() => void handleCopy()}>
          {copied ? <CheckIcon size={12} className="text-red" /> : <CopyIcon size={12} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="code-block md-code-pre">
        <code>{code}</code>
      </pre>
    </div>
  )
}

/**
 * Pure-React inline parser. Never uses dangerouslySetInnerHTML, so raw HTML
 * like <script> or <img onerror=...> is always escaped by React as text.
 * Links only allow http:, https:, or relative / paths.
 */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const pattern =
    /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)\s]+\))/g
  const nodes: ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  let tokenIndex = 0

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }

    const token = match[0]
    const key = `${keyPrefix}-${tokenIndex++}`

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={key} className="inline-code">
          {token.slice(1, -1)}
        </code>,
      )
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>)
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token)
      if (linkMatch) {
        const label = linkMatch[1]
        const href = safeUrl(linkMatch[2])
        if (href) {
          const isExternal = href.startsWith('http://') || href.startsWith('https://')
          nodes.push(
            <a
              key={key}
              href={href}
              className="md-link"
              {...(isExternal
                ? { target: '_blank', rel: 'noopener noreferrer' }
                : {})}
            >
              {label}
            </a>,
          )
        } else {
          // Block unsafe protocols (e.g., javascript:, data:) and render plain label
          nodes.push(<span key={key}>{label}</span>)
        }
      } else {
        nodes.push(token)
      }
    }

    lastIndex = match.index + token.length
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }

  return nodes
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  let blockKey = 0

  while (i < lines.length) {
    const line = lines[i] ?? ''

    // Fenced code block
    const fence = /^```([a-zA-Z0-9._+-]*)\s*$/.exec(line)
    if (fence) {
      const language = fence[1] ?? ''
      const codeLines: string[] = []
      i++
      while (i < lines.length && !(lines[i] ?? '').startsWith('```')) {
        codeLines.push(lines[i] ?? '')
        i++
      }
      i++ // skip closing fence
      blocks.push(
        <CodeBlock
          key={`b-${blockKey++}`}
          language={language}
          code={codeLines.join('\n')}
        />,
      )
      continue
    }

    // Blank line
    if (!line.trim()) {
      i++
      continue
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      blocks.push(<hr key={`b-${blockKey++}`} className="md-hr" />)
      i++
      continue
    }

    // Headings (# through ####)
    const heading = /^(#{1,4})\s+(.*)$/.exec(line)
    if (heading) {
      const level = heading[1]?.length ?? 2
      const text = heading[2] ?? ''
      const key = `b-${blockKey++}`
      const inline = renderInline(text, key)
      if (level === 1) {
        blocks.push(<h1 key={key} className="md-h1">{inline}</h1>)
      } else if (level === 2) {
        blocks.push(<h2 key={key} className="md-h2">{inline}</h2>)
      } else if (level === 3) {
        blocks.push(<h3 key={key} className="md-h3">{inline}</h3>)
      } else {
        blocks.push(<h4 key={key} className="md-h4">{inline}</h4>)
      }
      i++
      continue
    }

    // Blockquote
    if (line.startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && (lines[i] ?? '').startsWith('>')) {
        quoteLines.push((lines[i] ?? '').replace(/^>\s?/, ''))
        i++
      }
      const key = `b-${blockKey++}`
      blocks.push(
        <blockquote key={key} className="md-blockquote">
          {renderInline(quoteLines.join(' '), key)}
        </blockquote>,
      )
      continue
    }

    // Unordered list
    if (/^[-*+]\s+/.test(line)) {
      const items: ReactNode[] = []
      const listKey = `b-${blockKey++}`
      let idx = 0
      while (i < lines.length && /^[-*+]\s+/.test(lines[i] ?? '')) {
        const text = (lines[i] ?? '').replace(/^[-*+]\s+/, '')
        items.push(<li key={`${listKey}-${idx}`}>{renderInline(text, `${listKey}-${idx}`)}</li>)
        idx++
        i++
      }
      blocks.push(<ul key={listKey} className="md-ul">{items}</ul>)
      continue
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items: ReactNode[] = []
      const listKey = `b-${blockKey++}`
      let idx = 0
      while (i < lines.length && /^\d+\.\s+/.test(lines[i] ?? '')) {
        const text = (lines[i] ?? '').replace(/^\d+\.\s+/, '')
        items.push(<li key={`${listKey}-${idx}`}>{renderInline(text, `${listKey}-${idx}`)}</li>)
        idx++
        i++
      }
      blocks.push(<ol key={listKey} className="md-ol">{items}</ol>)
      continue
    }

    // Paragraph (collect consecutive text lines)
    const paraLines: string[] = []
    while (
      i < lines.length &&
      (lines[i] ?? '').trim() &&
      !(lines[i] ?? '').startsWith('```') &&
      !(lines[i] ?? '').startsWith('#') &&
      !(lines[i] ?? '').startsWith('>') &&
      !/^[-*+]\s+/.test(lines[i] ?? '') &&
      !/^\d+\.\s+/.test(lines[i] ?? '')
    ) {
      paraLines.push(lines[i] ?? '')
      i++
    }
    const pKey = `b-${blockKey++}`
    blocks.push(
      <p key={pKey} className="md-p">
        {renderInline(paraLines.join(' '), pKey)}
      </p>,
    )
  }

  return <div className="md-prose">{blocks}</div>
}
