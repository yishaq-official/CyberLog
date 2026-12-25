import { useEffect, useRef, useState, type FormEvent } from 'react'
import { DISPATCHES, THREAT_LOG, TOPICS } from '../data/dispatches'
import { TerminalIcon } from './Icons'

interface TermLine {
  id: number
  text: string
  tone?: 'cmd' | 'accent' | 'muted' | 'normal'
}

const QUICK_COMMANDS = ['help', 'status', 'latest', 'cve --top', 'topics', 'whoami', 'clear']

const INITIAL_LINES: TermLine[] = [
  { id: 1, text: 'CYBERLOG // SIGNAL SHELL v2.6 — READ-ONLY INDEX', tone: 'accent' },
  { id: 2, text: 'Type a command or click a shortcut below. Try "help" or "latest".', tone: 'muted' },
]

export function SignalTerminal() {
  const [lines, setLines] = useState<TermLine[]>(INITIAL_LINES)
  const [input, setInput] = useState('')
  const nextId = useRef(3)
  const outputRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight
    }
  }, [lines])

  const appendLines = (entries: Array<{ text: string; tone?: TermLine['tone'] }>) => {
    setLines((prev) => [
      ...prev,
      ...entries.map((entry) => ({
        id: nextId.current++,
        text: entry.text,
        tone: entry.tone ?? 'normal',
      })),
    ])
  }

  const runCommand = (raw: string) => {
    const cmd = raw.trim().toLowerCase()
    if (!cmd) return

    if (cmd === 'clear') {
      setLines(INITIAL_LINES)
      return
    }

    appendLines([{ text: `guest@cyberlog:~$ ${raw.trim()}`, tone: 'cmd' }])

    if (cmd === 'help') {
      appendLines([
        {
          text: [
            'Available commands:',
            '  status      — feed health, issue counter, archive stats',
            '  latest      — list the 3 newest research dispatches',
            '  topics      — display core publication tracks',
            '  cve --top   — show critical advisories from the threat log',
            '  whoami      — about CyberLog editorial ethos',
            '  clear       — reset terminal buffer',
          ].join('\n'),
        },
      ])
    } else if (cmd === 'status') {
      appendLines([
        { text: 'FEED      : LIVE  [ISSUE #042]', tone: 'accent' },
        {
          text: `ARCHIVE   : ${DISPATCHES.length} featured reports indexed (140+ total)\nSIGNALS   : ${THREAT_LOG.length} active CVE advisories tracked\nMODE      : Independent · Ad-free · Open Research`,
        },
      ])
    } else if (cmd === 'latest') {
      appendLines(
        DISPATCHES.slice(0, 3).map((d) => ({
          text: `[${d.code}] ${d.severity.padEnd(8)} | ${d.title}`,
        })),
      )
    } else if (cmd === 'topics') {
      appendLines(
        TOPICS.map((t) => ({
          text: `${t.index} // ${t.title.padEnd(24)} (${t.count} reports)`,
        })),
      )
    } else if (cmd === 'cve --top' || cmd === 'cve') {
      appendLines(
        THREAT_LOG.slice(0, 3).map((c) => ({
          text: `${c.cve} | CVSS ${c.cvss.toFixed(1)} | ${c.status.padEnd(14)} | ${c.component}`,
          tone: c.status === 'ACTIVE EXPLOIT' ? 'accent' : 'normal',
        })),
      )
    } else if (cmd === 'whoami') {
      appendLines([
        {
          text: 'CyberLog is an independent security research journal focused on high-signal offensive breakdowns, malware reversing, and practical defense engineering.',
        },
      ])
    } else {
      appendLines([
        {
          text: `command not found: ${raw.trim()} — run "help" to list valid commands.`,
          tone: 'muted',
        },
      ])
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    runCommand(input)
    setInput('')
  }

  return (
    <section id="terminal" className="section" aria-labelledby="terminal-heading">
      <div className="container">
        <div className="terminal-grid">
          <div className="terminal-intro">
            <div className="section-eyebrow">Interactive Node</div>
            <h2 id="terminal-heading" className="section-title">
              Query The Signal Shell
            </h2>
            <p className="section-subtitle">
              Skip the menu clutter. Inspect CyberLog&apos;s latest dispatches,
              active CVEs, and research tracks directly from a lightweight browser
              terminal.
            </p>

            <div className="terminal-quick-cmds" aria-label="Quick terminal commands">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  className="cmd-pill"
                  onClick={() => runCommand(cmd)}
                >
                  $ {cmd}
                </button>
              ))}
            </div>
          </div>

          <div className="terminal-window bracket-frame">
            <div className="terminal-bar">
              <div className="terminal-dots" aria-hidden="true">
                <span className="terminal-dot active" />
                <span className="terminal-dot" />
                <span className="terminal-dot" />
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <TerminalIcon size={13} />
                guest@cyberlog: ~
              </span>
              <span className="text-red">TLS 1.3</span>
            </div>

            <div ref={outputRef} className="terminal-output" aria-live="polite">
              {lines.map((line) => (
                <div
                  key={line.id}
                  className={`term-line${line.tone && line.tone !== 'normal' ? ` ${line.tone}` : ''}`}
                >
                  {line.text}
                </div>
              ))}
            </div>

            <form className="terminal-input-row" onSubmit={handleSubmit}>
              <label htmlFor="signal-cli-input" className="sr-only">
                Terminal command input
              </label>
              <span className="terminal-prompt" aria-hidden="true">
                guest@cyberlog:~$
              </span>
              <input
                id="signal-cli-input"
                type="text"
                className="terminal-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="type 'help' and press enter..."
                autoComplete="off"
                spellCheck={false}
              />
            </form>
          </div>
        </div>
      </div>
    </section>
  )
}
