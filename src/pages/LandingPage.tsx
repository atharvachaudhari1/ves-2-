import { BrandLogo } from '../components/BrandLogo'
import './LandingPage.css'

type LandingPageProps = {
  onEnterApp: () => void
  onEnterReport?: () => void
}

export function LandingPage({ onEnterApp, onEnterReport }: LandingPageProps) {
  return (
    <div className="lp">
      <div className="lp-inner">
        <header className="lp-nav">
          <div className="lp-brand">
            <div className="lp-brand-badge lp-brand-badge--image" aria-hidden>
              <BrandLogo className="lp-brand-badge-img" width={40} height={40} />
            </div>
            <div>
              <div className="lp-brand-text">VerifEye</div>
              <div className="lp-brand-sub">Personal scam protection</div>
            </div>
          </div>
          <div className="lp-nav-actions">
            <a className="lp-btn lp-btn--ghost" href="#how-it-works">
              How it works
            </a>
            <a className="lp-btn lp-btn--ghost" href="#emergency-contacts">
              Helplines
            </a>
            {onEnterReport ? (
              <button className="lp-btn lp-btn--ghost" type="button" onClick={onEnterReport}>
                Create report
              </button>
            ) : null}
            <button className="lp-btn lp-btn--primary" type="button" onClick={onEnterApp}>
              Open dashboard
            </button>
          </div>
        </header>

        <section className="lp-hero" aria-labelledby="lp-hero-title">
          <div>
            <div className="lp-kicker">
              <span className="lp-kicker-dot" aria-hidden />
              Real-time · India-focused
            </div>
            <h1 id="lp-hero-title" className="lp-title">
              Catch digital arrest scams before you pay.
            </h1>
            <p className="lp-lead">
              VerifEye analyzes suspicious messages and images as you use the app—highlighting coercion, impersonation,
              and payment pressure so you can pause and verify through official channels.
            </p>
            <div className="lp-hero-ctas">
              <button className="lp-btn lp-btn--primary" type="button" onClick={onEnterApp}>
                Enter app
              </button>
              {onEnterReport ? (
                <button className="lp-btn lp-btn--ghost" type="button" onClick={onEnterReport}>
                  Create incident report
                </button>
              ) : null}
              <a className="lp-btn lp-btn--ghost" href="#features">
                Explore features
              </a>
            </div>
            <p className="lp-micro">
              In an emergency, call the national cyber helpline{' '}
              <a href="tel:1930">1930</a> (India).
            </p>
          </div>

          <div className="lp-hero-card" aria-label="Example risk preview">
            <div className="lp-hero-card-head">
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1rem', marginBottom: 4 }}>
                  Live scan preview
                </div>
                <div style={{ fontSize: 13, color: 'var(--nb-muted)', fontWeight: 700 }}>Demo — not a real message</div>
              </div>
              <span className="lp-hero-card-tag">High risk</span>
            </div>
            <div className="lp-risk-bar" aria-hidden>
              <div className="lp-risk-fill" />
            </div>
            <div className="lp-chat-preview">
              “This is Cyber Cell. Your Aadhaar is linked to a <strong>money laundering</strong> case. Pay ₹48,000 via UPI
              within 30 minutes or an <strong>arrest warrant</strong> will be issued. Do not tell your family.”
            </div>
          </div>
        </section>

        <section id="features" className="lp-section" aria-labelledby="lp-features-title">
          <h2 id="lp-features-title" className="lp-section-title">
            Built for how scams actually arrive
          </h2>
          <p className="lp-section-lead">
            The dashboard brings together text analysis, image checks, browsing helpers, and privacy signals—so you get a
            clearer picture before you act.
          </p>
          <div className="lp-grid lp-grid--auto">
            <article className="lp-card">
              <span className="lp-card-ico" aria-hidden>
                💬
              </span>
              <h3 className="lp-card-title">Message analysis</h3>
              <p className="lp-card-text">
                Paste or type suspicious chats; get a risk score, summary, and flags for agency names, legal threats, and
                payment pressure.
              </p>
            </article>
            <article className="lp-card">
              <span className="lp-card-ico" aria-hidden>
                🖼️
              </span>
              <h3 className="lp-card-title">Image & document hints</h3>
              <p className="lp-card-text">
                Upload screenshots or PDF pages when the backend supports vision—useful for fake notices and phishing
                captures.
              </p>
            </article>
            <article className="lp-card">
              <span className="lp-card-ico" aria-hidden>
                🌐
              </span>
              <h3 className="lp-card-title">Safe browsing & privacy</h3>
              <p className="lp-card-text">
                Check links, review quarantine-style items, and run a privacy audit checklist to spot common exposure
                patterns.
              </p>
            </article>
            <article className="lp-card">
              <span className="lp-card-ico" aria-hidden>
                📋
              </span>
              <h3 className="lp-card-title">Incident report builder</h3>
              <p className="lp-card-text">
                Choose a fraud type, fill structured fields, and export a plain-text report—with the right helplines for
                that case—no Word or Google Docs.
              </p>
              {onEnterReport ? (
                <button className="lp-btn lp-btn--ghost" type="button" onClick={onEnterReport} style={{ marginTop: 8, alignSelf: 'flex-start' }}>
                  Open report tool
                </button>
              ) : null}
            </article>
          </div>
        </section>

        <section id="how-it-works" className="lp-section" aria-labelledby="lp-how-title">
          <h2 id="lp-how-title" className="lp-section-title">
            How it works
          </h2>
          <p className="lp-section-lead">
            Three steps from paste to a calmer decision—no account required for local demos.
          </p>
          <div className="lp-steps">
            <div className="lp-step">
              <h3>Open the dashboard</h3>
              <p>Launch the app locally and land on Overview to see threat analytics and quick actions.</p>
            </div>
            <div className="lp-step">
              <h3>Run a scan</h3>
              <p>Use Chat or Image cards to submit content; the API blends pattern rules with optional AI when configured.</p>
            </div>
            <div className="lp-step">
              <h3>Verify officially</h3>
              <p>If something feels wrong, stop—contact your bank or police through known numbers, not links in the chat.</p>
            </div>
          </div>
        </section>

        <div className="lp-strip" role="note">
          <span>
            <strong>Education &amp; demo scope:</strong> this MVP does not replace law enforcement or bank fraud teams.
          </span>
        </div>

        <div className="lp-cta-block">
          <h2>Ready to try the dashboard?</h2>
          <p>Jump in to explore protection toggles, scans, and the full VerifEye workspace.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
            <button className="lp-btn lp-btn--primary" type="button" onClick={onEnterApp}>
              Open dashboard
            </button>
            {onEnterReport ? (
              <button className="lp-btn lp-btn--ghost" type="button" onClick={onEnterReport}>
                Create incident report
              </button>
            ) : null}
          </div>
        </div>

        <section
          id="emergency-contacts"
          className="lp-section lp-contacts-section"
          aria-labelledby="lp-contacts-title"
        >
          <h2 id="lp-contacts-title" className="lp-section-title">
            Emergency &amp; official contacts
          </h2>
          <p className="lp-section-lead lp-contacts-disclaimer">
            If you are in immediate danger, call your local emergency number. In India, use{' '}
            <a href="tel:112">112</a> (ERSS) or <a href="tel:100">100</a> where available. Below are common official
            channels for <strong>online fraud</strong>, <strong>cybercrime</strong>, <strong>bullying / harassment</strong>,
            and related help—always cross-check current numbers on government or NGO websites before you act.
          </p>

          <div className="lp-contact-grid">
            <article className="lp-contact-card">
              <h3 className="lp-contact-card-title">Cyber fraud &amp; online scams</h3>
              <p className="lp-contact-card-desc">
                Financial fraud, phishing, impersonation, loan apps, trading scams, UPI abuse.
              </p>
              <a className="lp-contact-tel" href="tel:1930">
                Call 1930
              </a>
              <div className="lp-contact-links">
                <a href="https://www.cybercrime.gov.in/" target="_blank" rel="noopener noreferrer">
                  National Cyber Crime Reporting Portal →
                </a>
              </div>
            </article>

            <article className="lp-contact-card">
              <h3 className="lp-contact-card-title">Police / urgent help (India)</h3>
              <p className="lp-contact-card-desc">Physical risk, threats, or when you need officers on the ground.</p>
              <div className="lp-contact-tel-row">
                <a className="lp-contact-tel" href="tel:112">
                  112
                </a>
                <a className="lp-contact-tel lp-contact-tel--secondary" href="tel:100">
                  100
                </a>
              </div>
              <p className="lp-contact-note">112 is the all-in-one emergency line in many states; 100 is police in several areas.</p>
            </article>

            <article className="lp-contact-card">
              <h3 className="lp-contact-card-title">Women — cyber harassment &amp; violence</h3>
              <p className="lp-contact-card-desc">
                Online stalking, intimate image abuse, threats, domestic or gender-based violence linked to digital abuse.
              </p>
              <a className="lp-contact-tel" href="tel:181">
                181
              </a>
              <div className="lp-contact-links">
                <a className="lp-contact-tel-inline" href="tel:+917827170170">
                  NCW helpline: 7827-170-170
                </a>
                <a href="https://ncw.nic.in/" target="_blank" rel="noopener noreferrer">
                  National Commission for Women →
                </a>
              </div>
            </article>

            <article className="lp-contact-card">
              <h3 className="lp-contact-card-title">Children &amp; teens — bullying, grooming, CSAM</h3>
              <p className="lp-contact-card-desc">
                School or social-media bullying, suspicious adults online, child sexual abuse material—report and get
                support.
              </p>
              <a className="lp-contact-tel" href="tel:1098">
                Childline 1098
              </a>
              <div className="lp-contact-links">
                <a href="https://www.cybercrime.gov.in/" target="_blank" rel="noopener noreferrer">
                  File report (Cyber Crime Portal) →
                </a>
                <a href="https://childlineindia.org.in/" target="_blank" rel="noopener noreferrer">
                  Childline India →
                </a>
              </div>
            </article>

            <article className="lp-contact-card">
              <h3 className="lp-contact-card-title">Mental health &amp; distress</h3>
              <p className="lp-contact-card-desc">
                Anxiety, crisis, or suicidal thoughts after fraud, bullying, or harassment—free, confidential support.
              </p>
              <a className="lp-contact-tel" href="tel:9152987821">
                KIRAN: 91529 87821
              </a>
              <p className="lp-contact-note">24×7 toll-free mental health helpline (Government of India).</p>
            </article>

            <article className="lp-contact-card">
              <h3 className="lp-contact-card-title">Incident reporting &amp; secure India</h3>
              <p className="lp-contact-card-desc">Large-scale intrusions, government or sector-critical cyber incidents.</p>
              <div className="lp-contact-links lp-contact-links--block">
                <a href="https://www.cert-in.org.in/" target="_blank" rel="noopener noreferrer">
                  CERT-In (Indian CERT) →
                </a>
                <a href="https://www.meity.gov.in/" target="_blank" rel="noopener noreferrer">
                  Ministry of Electronics &amp; IT →
                </a>
              </div>
            </article>
          </div>

          <p className="lp-contacts-footnote">
            VerifEye does not operate these lines—we only list public resources. If you are outside India, contact your
            country&apos;s police emergency number and your national cybercrime or consumer-protection agency.
          </p>
        </section>

        <footer className="lp-footer">
          VerifEye — local prototype UI. For production use you would host the API separately and configure
          keys in <code>server/.env</code>. Always verify urgent requests through independent, trusted channels.
        </footer>
      </div>
    </div>
  )
}
