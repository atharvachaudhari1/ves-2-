import { useEffect, useMemo, useState } from 'react'
import './App.css'

import { BrandLogo } from './components/BrandLogo'
import { AreaSpark } from './components/charts/AreaSpark'
import { DonutChart } from './components/charts/DonutChart'
import { LineChart } from './components/charts/LineChart'
import { AnalyzeImageCard } from './components/cards/AnalyzeImageCard'
import { AnalyzeMessageCard } from './components/cards/AnalyzeMessageCard'
import { IconBell, IconBox, IconChart, IconGear, IconGlobe, IconHome, IconPrivacy, IconReport, IconScan, IconShield, IconUsers } from './components/icons/SidebarIcons'
import { SidebarItem } from './components/navigation/SidebarItem'
import { SidebarSection } from './components/navigation/SidebarSection'
import { MiniStat } from './components/stats/MiniStat'
import { AlertOverlay } from './components/overlay/AlertOverlay'
import { ScamScanner } from './components/ScamScanner'
import { SettingsPage } from './pages/SettingsPage'
import { ProtectionPage } from './pages/ProtectionPage'
import { QuarantinePage } from './pages/QuarantinePage'
import { SafeBrowsingPage } from './pages/SafeBrowsingPage'
import { ScanPage } from './pages/ScanPage'
import { UpdatesPage } from './pages/UpdatesPage'
import { PrivacyAuditPage } from './pages/PrivacyAuditPage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { ReportPage } from './pages/ReportPage'
import type { AlertItem } from './types/sw3'
import { clearSessionUser, readSessionUser, type SessionUser } from './lib/authSession'
import { computeDashboardMetrics } from './lib/dashboardAnalytics'
import { addActivity, readActivity } from './lib/activity'

const SW3_IN_APP = 'sw3_in_app'

function readInApp(): boolean {
  try {
    if (typeof window === 'undefined') return false
    const params = new URLSearchParams(window.location.search)
    if (params.get('app') === '1') return true
    return sessionStorage.getItem(SW3_IN_APP) === '1'
  } catch {
    return false
  }
}

type Section =
  | 'overview'
  | 'report'
  | 'protection'
  | 'scan'
  | 'quarantine'
  | 'safeBrowsing'
  | 'privacy'
  | 'updates'
  | 'alerts'
  | 'analytics'
  | 'customers'
  | 'settings'

const SECTION_HEAD: Record<Section, { kicker: string; title: string }> = {
  overview: { kicker: 'Threat Analytics Overview', title: 'Real-time scam detection dashboard' },
  report: { kicker: 'Incident reporting', title: 'Structured fraud reports & helplines' },
  protection: { kicker: 'Protection', title: 'Real-time shields & controls' },
  scan: { kicker: 'Surface & file analysis', title: 'Multi-stage scans with detailed findings' },
  quarantine: { kicker: 'Quarantine', title: 'Isolated suspicious items' },
  safeBrowsing: { kicker: 'Safe Browsing', title: 'Check links for phishing risk' },
  privacy: { kicker: 'Privacy audit', title: 'Browser privacy posture & data exposure' },
  updates: { kicker: 'Updates', title: 'Definitions & activity' },
  alerts: { kicker: 'Alerts', title: 'Notifications & escalations' },
  analytics: { kicker: 'Analytics', title: 'Security metrics & trends' },
  customers: { kicker: 'Customers', title: 'People & channels' },
  settings: { kicker: 'Settings', title: 'Preferences & system status' },
}

function App() {
  const [inApp, setInApp] = useState<boolean>(() => readInApp())
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(() => readSessionUser())
  const [loginFromLanding, setLoginFromLanding] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('app') === '1') {
      sessionStorage.setItem(SW3_IN_APP, '1')
    }
  }, [])

  useEffect(() => {
    if (!inApp) return
    try {
      const s = sessionStorage.getItem('sw3_initial_section')
      if (s === 'report') {
        setSection('report')
        sessionStorage.removeItem('sw3_initial_section')
      }
    } catch {
      /* ignore */
    }
  }, [inApp])

  function enterApp() {
    sessionStorage.setItem(SW3_IN_APP, '1')
    setInApp(true)
  }

  function enterAppWithReport() {
    sessionStorage.setItem('sw3_initial_section', 'report')
    enterApp()
  }

  function exitToLanding() {
    sessionStorage.removeItem(SW3_IN_APP)
    setInApp(false)
    setLoginFromLanding(false)
  }

  function signOut() {
    clearSessionUser()
    setSessionUser(null)
    exitToLanding()
  }

  function onLoginSuccess(user: SessionUser) {
    setSessionUser(user)
    setLoginFromLanding(false)
    enterApp()
  }

  const [section, setSection] = useState<Section>('overview')
  const [showHelpline, setShowHelpline] = useState<boolean>(() => {
    const v = localStorage.getItem('sw3_show_helpline')
    return v ? v === '1' : true
  })
  const [overlayEnabled, setOverlayEnabled] = useState<boolean>(() => {
    const v = localStorage.getItem('sw3_overlay_enabled')
    return v ? v === '1' : true
  })
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const [activityTick, setActivityTick] = useState(0)
  const [showScannerModal, setShowScannerModal] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  function selectSection(next: Section) {
    setSection(next)
    setMobileNavOpen(false)
  }

  useEffect(() => {
    if (!mobileNavOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false)
    }
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [mobileNavOpen])

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const onChange = () => {
      if (mq.matches) setMobileNavOpen(false)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    localStorage.setItem('sw3_show_helpline', showHelpline ? '1' : '0')
  }, [showHelpline])

  useEffect(() => {
    localStorage.setItem('sw3_overlay_enabled', overlayEnabled ? '1' : '0')
  }, [overlayEnabled])

  useEffect(() => {
    const t = window.setInterval(() => setActivityTick((x) => x + 1), 1500)
    return () => window.clearInterval(t)
  }, [])

  function pushAlert(a: AlertItem) {
    setAlerts((prev) => [a, ...prev].slice(0, 8))
  }

  const metrics = useMemo(() => computeDashboardMetrics(), [activityTick])

  if (!inApp) {
    if (loginFromLanding) {
      return (
        <LoginPage
          onSuccess={onLoginSuccess}
          onBack={() => {
            setLoginFromLanding(false)
          }}
        />
      )
    }
    return (
      <LandingPage
        onEnterApp={() => {
          if (sessionUser) enterApp()
          else setLoginFromLanding(true)
        }}
        onEnterReport={() => {
          if (sessionUser) enterAppWithReport()
          else {
            sessionStorage.setItem('sw3_initial_section', 'report')
            setLoginFromLanding(true)
          }
        }}
      />
    )
  }

  if (!sessionUser) {
    return (
      <LoginPage
        onSuccess={onLoginSuccess}
        onBack={() => {
          exitToLanding()
        }}
      />
    )
  }

  return (
    <div className="aa-root">
      <AlertOverlay
        enabled={overlayEnabled}
        alerts={alerts}
        onDismiss={(id) => setAlerts((prev) => prev.filter((x) => x.id !== id))}
        onClearAll={() => setAlerts([])}
      />
      {mobileNavOpen ? (
        <button
          type="button"
          className="aa-nav-backdrop"
          aria-label="Close menu"
          onClick={() => setMobileNavOpen(false)}
        />
      ) : null}
      <aside
        className={`aa-sidebar ${mobileNavOpen ? 'aa-sidebar--open' : ''}`}
        aria-label="Sidebar navigation"
        id="aa-dashboard-nav"
      >
        <div className="aa-brand">
          <div className="aa-brand-badge aa-brand-badge--image" aria-hidden>
            <BrandLogo className="aa-brand-badge-img" width={36} height={36} />
          </div>
          <div className="aa-brand-title">
            VerifEye
            <div className="aa-brand-sub">v1.0</div>
          </div>
        </div>

        <nav className="aa-sidebar-nav" aria-label="Primary navigation">
          <div className="aa-menu aa-menu--grouped">
            <SidebarSection title="Home">
              <SidebarItem active={section === 'overview'} label="Overview" icon={<IconHome />} onClick={() => selectSection('overview')} />
            </SidebarSection>
            <SidebarSection title="Safety">
              <SidebarItem active={section === 'report'} label="Report" icon={<IconReport />} onClick={() => selectSection('report')} />
              <SidebarItem active={section === 'protection'} label="Protection" icon={<IconShield />} onClick={() => selectSection('protection')} />
              <SidebarItem active={section === 'scan'} label="Scan" icon={<IconScan />} onClick={() => selectSection('scan')} />
              <SidebarItem active={section === 'quarantine'} label="Quarantine" icon={<IconBox />} onClick={() => selectSection('quarantine')} />
              <SidebarItem active={section === 'safeBrowsing'} label="Safe Browsing" icon={<IconGlobe />} onClick={() => selectSection('safeBrowsing')} />
              <SidebarItem active={section === 'privacy'} label="Privacy audit" icon={<IconPrivacy />} onClick={() => selectSection('privacy')} />
            </SidebarSection>
            <SidebarSection title="Insights">
              <SidebarItem active={section === 'updates'} label="Updates" icon={<IconChart />} onClick={() => selectSection('updates')} />
              <SidebarItem active={section === 'alerts'} label="Alerts" icon={<IconBell />} onClick={() => selectSection('alerts')} />
              <SidebarItem active={section === 'analytics'} label="Analytics" icon={<IconChart />} onClick={() => selectSection('analytics')} />
              <SidebarItem active={section === 'customers'} label="Customers" icon={<IconUsers />} onClick={() => selectSection('customers')} />
            </SidebarSection>
            <SidebarSection title="System">
              <SidebarItem active={section === 'settings'} label="Settings" icon={<IconGear />} onClick={() => selectSection('settings')} />
            </SidebarSection>
          </div>
        </nav>

        <div className="aa-sidebar-cta">
          <div className="aa-sidebar-cta-title">Security Status</div>
          <div className="aa-sidebar-cta-row">
            <span className="aa-pulse" aria-hidden />
            Online monitoring
          </div>
          <button className="aa-cta-btn" type="button">
            Connect channels
          </button>
          <div className="aa-sidebar-cta-actions">
            <button
              className="aa-ghost-btn"
              type="button"
              onClick={() => {
                setMobileNavOpen(false)
                exitToLanding()
              }}
            >
              Landing page
            </button>
            <button
              className="aa-ghost-btn"
              type="button"
              onClick={() => {
                setMobileNavOpen(false)
                signOut()
              }}
            >
              Sign out
            </button>
            <a
              className="aa-ghost-btn aa-apk-download"
              href={
                import.meta.env.VITE_APK_URL?.trim() ||
                `${String(import.meta.env.BASE_URL || '/').replace(/\/$/, '')}/base.apk`
              }
              download={import.meta.env.VITE_APK_URL?.trim() ? undefined : 'VerifEye.apk'}
              target="_blank"
              rel="noopener noreferrer"
            >
              Download Android app (APK)
            </a>
          </div>
        </div>
      </aside>

      <main className="aa-main">
        <header className="aa-topbar">
          <div className="aa-topbar-left">
            <button
              type="button"
              className="aa-menu-toggle"
              aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={mobileNavOpen}
              aria-controls="aa-dashboard-nav"
              onClick={() => setMobileNavOpen((o) => !o)}
            >
              <span className="aa-menu-toggle-bars" aria-hidden />
            </button>
            <div className="aa-topbar-titles">
              <div className="aa-topbar-kicker">{SECTION_HEAD[section].kicker}</div>
              <h1 className="aa-topbar-title">{SECTION_HEAD[section].title}</h1>
            </div>
          </div>
          <div className="aa-topbar-chips" aria-label="Session metrics">
            <div className="aa-chip aa-chip--good">
              <span className="aa-chip-dot" aria-hidden />
              Threats: <strong>{metrics.threatsDetected}</strong>
            </div>
            <div className="aa-chip aa-chip--good">
              <span className="aa-chip-dot" aria-hidden />
              Resolved: <strong>{metrics.resolved}</strong>
            </div>
          </div>
          <div className="aa-topbar-toolbar">
            {showHelpline ? (
              <a className="aa-helpline-chip" href="tel:1930" title="I4C Cyber Crime Helpline">
                <span className="aa-helpline-ico" aria-hidden>
                  📞
                </span>
                1930
              </a>
            ) : null}
            <div className="aa-topbar-user" title={sessionUser.email}>
              <span className="aa-topbar-user-name">{sessionUser.name}</span>
              <span className="aa-topbar-user-email">{sessionUser.email}</span>
            </div>
            <div className="aa-topbar-search" role="search">
              <input aria-label="Search" placeholder="Search threats, scripts…" />
            </div>
          </div>
        </header>

        <div className="aa-page-shell">
        {section === 'settings' ? (
          <SettingsPage showHelpline={showHelpline} onToggleHelpline={setShowHelpline} />
        ) : section === 'report' ? (
          <ReportPage />
        ) : section === 'protection' ? (
          <ProtectionPage />
        ) : section === 'scan' ? (
          <ScanPage />
        ) : section === 'quarantine' ? (
          <QuarantinePage />
        ) : section === 'safeBrowsing' ? (
          <SafeBrowsingPage />
        ) : section === 'privacy' ? (
          <PrivacyAuditPage />
        ) : section === 'updates' ? (
          <UpdatesPage />
        ) : (
          <section className="aa-grid">
            <div className="aa-grid-primary">
              <p className="aa-section-eyebrow">Analytics</p>
              <div className="aa-card aa-card--hero">
              <div className="aa-hero-head">
                <div>
                  <div className="aa-card-tag">Live</div>
                  <div className="aa-hero-title">Dashboard Summary</div>
                  <div className="aa-hero-sub">Signals aggregated from chat + call + SMS patterns</div>
                </div>
                <div className="aa-hero-actions">
                  <button className="aa-pill-btn" type="button" onClick={() => setOverlayEnabled((v) => !v)}>
                    {overlayEnabled ? 'Overlay enabled' : 'Enable overlay'}
                  </button>
                  <button className="aa-pill-btn aa-pill-btn--ghost" type="button">
                    Export report
                  </button>
                </div>
              </div>

              <div className="aa-hero-stats">
                <MiniStat label="Total threats" value={String(metrics.totalThreats)} tone="neutral" />
                <MiniStat label="Most detected" value={metrics.mostDetected} tone="good" />
                <MiniStat
                  label="Avg response"
                  value={metrics.avgResponseSeconds == null ? '—' : `${Math.round(metrics.avgResponseSeconds)}s`}
                  tone="good"
                />
                <MiniStat label="Blocked now" value={String(metrics.blockedNow)} tone="neutral" />
              </div>

              <div className="aa-hero-charts">
                <div className="aa-tile">
                  <div className="aa-tile-title">Threat Type Distribution</div>
                  <div className="aa-tile-sub">Last 24 hours</div>
                  <div className="aa-donut-row">
                    <DonutChart
                      segments={metrics.donut}
                    />
                    <div className="aa-legend">
                      {metrics.donut.map((l) => (
                        <div key={l.label} className="aa-legend-row">
                          <span className="aa-legend-dot" style={{ background: l.color }} aria-hidden />
                          <span className="aa-legend-label">{l.label}</span>
                          <span className="aa-legend-value">{l.value}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="aa-tile aa-tile--wide">
                  <div className="aa-tile-title">Event Over Time</div>
                  <div className="aa-tile-sub">Threats vs blocks (last 10 hours)</div>
                  <LineChart
                    pointsA={metrics.seriesThreats}
                    pointsB={metrics.seriesBlocks}
                    labels={metrics.labels}
                  />
                </div>
              </div>
              </div>
            </div>

            <div className="aa-rightcol">
              <div className="aa-stack-block">
                <p className="aa-stack-heading">Risk snapshot</p>
                <div className="aa-card aa-card--side">
                <div className="aa-card-head">
                  <div>
                    <div className="aa-card-tag aa-card-tag--good">Security</div>
                    <div className="aa-side-title">Threat Trend Over Time</div>
                  </div>
                  <button className="aa-ghost-btn" type="button">
                    View details
                  </button>
                </div>

                <div className="aa-mini-chart">
                  <AreaSpark
                    topColor="#4ade80"
                    bottomColor="#4ade80"
                    strokeColor="#000000"
                    values={[5, 6, 4, 8, 9, 7, 10, 11, 8, 7, 9]}
                  />
                </div>

                <div className="aa-scores">
                  <div className="aa-score">
                    <div className="aa-score-label">Device Vulnerability Score</div>
                    <div className="aa-score-value">
                      {metrics.deviceVulnerabilityScore} <span className="aa-score-unit">/ 100</span>
                    </div>
                    <div className="aa-bar">
                      <div className="aa-bar-fill" style={{ width: `${metrics.deviceVulnerabilityScore}%` }} />
                    </div>
                  </div>
                  <div className="aa-score aa-score--alt">
                    <div className="aa-score-label">Trust Score</div>
                    <div className="aa-score-value">
                      {metrics.trustScore} <span className="aa-score-unit">/ 100</span>
                    </div>
                    <div className="aa-bar">
                      <div className="aa-bar-fill aa-bar-fill--blue" style={{ width: `${metrics.trustScore}%` }} />
                    </div>
                  </div>
                </div>
                </div>
              </div>

              <div className="aa-stack-block">
                <p className="aa-stack-heading">Analyze content</p>
                <AnalyzeMessageCard onAlert={pushAlert} />
                <AnalyzeImageCard onAlert={pushAlert} />
              </div>

              <div className="aa-stack-block">
                <p className="aa-stack-heading">Recent activity</p>
                <div className="aa-card aa-card--side">
                <div className="aa-card-head">
                  <div>
                    <div className="aa-card-tag">Threat Activity</div>
                    <div className="aa-side-title">Recent detections</div>
                  </div>
                </div>

                <div className="aa-list">
                  {metrics.recent.map((row) => (
                    <div key={row.id} className="aa-list-row">
                      <span className={`aa-badge aa-badge--${row.tone}`} aria-hidden />
                      <div className="aa-list-body">
                        <div className="aa-list-title">{row.title}</div>
                        <div className="aa-list-detail">{row.detail}</div>
                      </div>
                      <div className="aa-list-time">{row.time}</div>
                    </div>
                  ))}
                </div>

                <div className="aa-side-footer">
                  <button
                    className="aa-ghost-btn"
                    type="button"
                    onClick={() => {
                      addActivity({ type: 'resolved', title: 'Marked as reviewed', tone: 'good' })
                      setActivityTick((x) => x + 1)
                    }}
                  >
                    Mark as reviewed
                  </button>
                  <button
                    className="aa-ghost-btn aa-ghost-btn--primary"
                    type="button"
                    onClick={() => {
                      const last = readActivity()[0]
                      addActivity({ type: 'block', title: 'Blocked sender', detail: last?.detail || '', tone: 'warn' })
                      setActivityTick((x) => x + 1)
                    }}
                  >
                    Block sender
                  </button>
                </div>
              </div>
              </div>
            </div>
          </section>
        )}
        </div>
      </main>

      {showHelpline ? (
        <a className="aa-helpline-fab" href="tel:1930" aria-label="Call I4C cyber crime helpline 1930">
          <span className="aa-helpline-fab-ico" aria-hidden>
            📞
          </span>
          Call 1930
        </a>
      ) : null}

      <button className="aa-scan-fab" type="button" onClick={() => setShowScannerModal(true)}>
        Scan
      </button>

      {showScannerModal ? <ScamScanner onClose={() => setShowScannerModal(false)} /> : null}
    </div>
  )
}

export default App
