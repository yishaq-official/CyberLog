import { useState, type FormEvent } from 'react'
import { ArrowRightIcon, CheckIcon } from './Icons'

export function SubscribeSection() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = email.trim()
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)

    if (!valid) {
      setError('Enter a valid email address to receive the weekly brief.')
      return
    }

    setError('')
    setSubmitted(true)
  }

  return (
    <section id="subscribe" className="section" aria-labelledby="subscribe-heading">
      <div className="container">
        <div className="subscribe-box bracket-frame">
          <div>
            <div className="section-eyebrow">Sunday Dispatch</div>
            <h2 id="subscribe-heading" className="subscribe-title">
              Get The Weekly <span className="text-red">Threat Brief.</span>
            </h2>
            <p className="subscribe-desc">
              One concise signal every Sunday: root-cause breakdowns, curated CVE
              deltas, fresh YARA rules, and zero vendor fluff.
            </p>
          </div>

          <form className="subscribe-form" onSubmit={handleSubmit} noValidate>
            {submitted ? (
              <div className="subscribe-feedback" role="status">
                <CheckIcon size={16} className="text-red" />
                <span>
                  Channel confirmed for <strong>{email.trim()}</strong>. Watch your
                  inbox Sunday.
                </span>
              </div>
            ) : (
              <>
                <div className="subscribe-row">
                  <label htmlFor="newsletter-email" className="sr-only">
                    Email address
                  </label>
                  <input
                    id="newsletter-email"
                    type="email"
                    className="subscribe-input"
                    placeholder="operator@domain.tld"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (error) setError('')
                    }}
                    autoComplete="email"
                  />
                  <button type="submit" className="btn btn-primary">
                    <span>Join Brief</span>
                    <ArrowRightIcon size={15} />
                  </button>
                </div>
                {error && (
                  <p className="subscribe-error" role="alert">
                    {error}
                  </p>
                )}
              </>
            )}

            <p className="subscribe-note">
              // Encrypted delivery · No tracking pixels · Unsubscribe in one click.
            </p>
          </form>
        </div>
      </div>
    </section>
  )
}
