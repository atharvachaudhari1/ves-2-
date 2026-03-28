import { useEffect, useMemo, useState } from 'react'
import './App.css'

import { AreaSpark } from './components/charts/AreaSpark'
import { DonutChart } from './components/charts/DonutChart'
import { LineChart } from './components/charts/LineChart'
import { AnalyzeImageCard } from './components/cards/AnalyzeImageCard'
import { AnalyzeMessageCard } from './components/cards/AnalyzeMessageCard'
import { IconBell, IconBox, IconChart, IconGear, IconGlobe, IconHome, IconPrivacy, IconReport, IconScan, IconShield, IconUsers } from './components/icons/SidebarIcons'
import { SidebarItem } from './components/navigation/SidebarItem'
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
import { ReportPage } from './pages/ReportPage'
import type { AlertItem } from './types/sw3'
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

function App() {
  const [inApp, setInApp] = useState<boolean>(() => readInApp())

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
    return <LandingPage onEnterApp={enterApp} onEnterReport={enterAppWithReport} />
  }

  return (
    <div className="aa-root">
      <AlertOverlay
        enabled={overlayEnabled}
        alerts={alerts}
        onDismiss={(id) => setAlerts((prev) => prev.filter((x) => x.id !== id))}
        onClearAll={() => setAlerts([])}
      />
      <aside className="aa-sidebar" aria-label="Sidebar navigation">
        <div className="aa-brand">
          <div className="aa-brand-badge" aria-hidden>
            S
          </div>
          <div className="aa-brand-title">
            Sentinel
            <div className="aa-brand-sub">v1.0</div>
          </div>
        </div>

        <nav className="aa-menu">
          <SidebarItem active={section === 'overview'} label="Overview" icon={<IconHome />} onClick={() => setSection('overview')} />
          <SidebarItem active={section === 'report'} label="Report" icon={<IconReport />} onClick={() => setSection('report')} />
          <SidebarItem active={section === 'protection'} label="Protection" icon={<IconShield />} onClick={() => setSection('protection')} />
          <SidebarItem active={section === 'scan'} label="Scan" icon={<IconScan />} onClick={() => setSection('scan')} />
          <SidebarItem active={section === 'quarantine'} label="Quarantine" icon={<IconBox />} onClick={() => setSection('quarantine')} />
          <SidebarItem active={section === 'safeBrowsing'} label="Safe Browsing" icon={<IconGlobe />} onClick={() => setSection('safeBrowsing')} />
          <SidebarItem active={section === 'privacy'} label="Privacy audit" icon={<IconPrivacy />} onClick={() => setSection('privacy')} />
          <SidebarItem active={section === 'updates'} label="Updates" icon={<IconChart />} onClick={() => setSection('updates')} />
          <SidebarItem active={section === 'alerts'} label="Alerts" icon={<IconBell />} onClick={() => setSection('alerts')} />
          <SidebarItem active={section === 'analytics'} label="Analytics" icon={<IconChart />} onClick={() => setSection('analytics')} />
          <SidebarItem active={section === 'customers'} label="Customers" icon={<IconUsers />} onClick={() => setSection('customers')} />
          <SidebarItem active={section === 'settings'} label="Settings" icon={<IconGear />} onClick={() => setSection('settings')} />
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
          <button className="aa-ghost-btn" type="button" onClick={exitToLanding} style={{ marginTop: 10, width: '100%' }}>
            Landing page
          </button>
        </div>
      </aside>

      <main className="aa-main">
        <header className="aa-topbar">
          <div className="aa-topbar-left">
            <div className="aa-topbar-kicker">
              {section === 'overview'
                ? 'Threat Analytics Overview'
                : section === 'settings'
                  ? 'Settings'
                  : section === 'report'
                    ? 'Incident reporting'
                    : section === 'protection'
                    ? 'Protection'
                    : section === 'scan'
                      ? 'Surface & file analysis'
                      : section === 'quarantine'
                        ? 'Quarantine'
                        : section === 'safeBrowsing'
                          ? 'Safe Browsing'
                          : section === 'privacy'
                            ? 'Privacy audit'
                            : section === 'updates'
                              ? 'Updates'
                              : 'Dashboard'}
            </div>
            <h1 className="aa-topbar-title">
              {section === 'overview'
                ? 'Real-time scam detection dashboard'
                : section === 'settings'
                  ? 'Preferences & system status'
                  : section === 'report'
                    ? 'Structured fraud reports & helplines'
                    : section === 'protection'
                    ? 'Real-time shields & controls'
                    : section === 'scan'
                      ? 'Multi-stage scans with detailed findings'
                      : section === 'quarantine'
                        ? 'Isolated suspicious items'
                        : section === 'safeBrowsing'
                          ? 'Check links for phishing risk'
                          : section === 'privacy'
                            ? 'Browser privacy posture & data exposure'
                            : section === 'updates'
                              ? 'Definitions & activity'
                              : 'Security dashboard'}
            </h1>
          </div>

          <div className="aa-topbar-right">
            {showHelpline ? (
              <a className="aa-helpline-chip" href="tel:1930" title="I4C Cyber Crime Helpline">
                <span className="aa-helpline-ico" aria-hidden>
                  📞
                </span>
                1930
              </a>
            ) : null}
            <div className="aa-chip aa-chip--good">
              <span className="aa-chip-dot" aria-hidden />
              Threats detected: <strong>{metrics.threatsDetected}</strong>
            </div>
            <div className="aa-chip aa-chip--good">
              <span className="aa-chip-dot" aria-hidden />
              Resolved: <strong>{metrics.resolved}</strong>
            </div>
            <div className="aa-topbar-search" role="search">
              <input aria-label="Search" placeholder="Search threats, users, scripts..." />
            </div>
          </div>
        </header>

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

            <div className="aa-rightcol">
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

              <AnalyzeMessageCard onAlert={pushAlert} />
              <AnalyzeImageCard onAlert={pushAlert} />

              <div className="aa-card aa-card--side">
                <div className="aa-card-head">
                  <div>
                    <div className="aa-card-tag">Threat Activity</div>
                    <div className="aa-side-title">Recent detections</div>
                  </div>
                </div>

                <div className="aa-list">
                  {metrics.recent.map((row) => (
                    <div key={row.title} className="aa-list-row">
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
          </section>
        )}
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
