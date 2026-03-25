import { useEffect, useState } from 'react'
import { addActivity } from '../lib/activity'

type ProtectionState = {
  realtime: boolean
  webShield: boolean
  phishing: boolean
  ransomware: boolean
  removableScan: boolean
}

const KEY = 'sw3_protection'

function readState(): ProtectionState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) {
      return { realtime: true, webShield: true, phishing: true, ransomware: true, removableScan: false }
    }
    const v = JSON.parse(raw) as Partial<ProtectionState>
    return {
      realtime: Boolean(v.realtime ?? true),
      webShield: Boolean(v.webShield ?? true),
      phishing: Boolean(v.phishing ?? true),
      ransomware: Boolean(v.ransomware ?? true),
      removableScan: Boolean(v.removableScan ?? false),
    }
  } catch {
    return { realtime: true, webShield: true, phishing: true, ransomware: true, removableScan: false }
  }
}

export function ProtectionPage() {
  const [state, setState] = useState<ProtectionState>(() => readState())

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state))
  }, [state])

  function toggle<K extends keyof ProtectionState>(k: K, label: string) {
    setState((prev) => {
      const next = { ...prev, [k]: !prev[k] }
      addActivity({
        type: 'protection',
        title: `${label}: ${next[k] ? 'Enabled' : 'Disabled'}`,
        tone: next[k] ? 'good' : 'warn',
      })
      return next
    })
  }

  return (
    <section className="aa-page">
      <div className="aa-page-grid">
        <div className="aa-card aa-card--side">
          <div className="aa-card-head">
            <div>
              <div className="aa-card-tag aa-card-tag--good">Protection</div>
              <div className="aa-side-title">Real-time shields</div>
            </div>
          </div>

          <div className="aa-setting-row">
            <div className="aa-setting-text">
              <div className="aa-setting-title">Real-time protection</div>
              <div className="aa-setting-sub">Monitors suspicious activity inside the app (demo).</div>
            </div>
            <label className="aa-switch">
              <input type="checkbox" checked={state.realtime} onChange={() => toggle('realtime', 'Real-time protection')} />
              <span className="aa-switch-ui" aria-hidden />
            </label>
          </div>

          <div className="aa-setting-row">
            <div className="aa-setting-text">
              <div className="aa-setting-title">Web Shield</div>
              <div className="aa-setting-sub">Flags risky URLs in Safe Browsing.</div>
            </div>
            <label className="aa-switch">
              <input type="checkbox" checked={state.webShield} onChange={() => toggle('webShield', 'Web Shield')} />
              <span className="aa-switch-ui" aria-hidden />
            </label>
          </div>

          <div className="aa-setting-row">
            <div className="aa-setting-text">
              <div className="aa-setting-title">Anti-phishing</div>
              <div className="aa-setting-sub">Extra detection for login/OTP bait patterns.</div>
            </div>
            <label className="aa-switch">
              <input type="checkbox" checked={state.phishing} onChange={() => toggle('phishing', 'Anti-phishing')} />
              <span className="aa-switch-ui" aria-hidden />
            </label>
          </div>

          <div className="aa-setting-row">
            <div className="aa-setting-text">
              <div className="aa-setting-title">Ransomware protection</div>
              <div className="aa-setting-sub">Simulates guarding against destructive actions.</div>
            </div>
            <label className="aa-switch">
              <input type="checkbox" checked={state.ransomware} onChange={() => toggle('ransomware', 'Ransomware protection')} />
              <span className="aa-switch-ui" aria-hidden />
            </label>
          </div>
        </div>

        <div className="aa-card aa-card--side">
          <div className="aa-card-head">
            <div>
              <div className="aa-card-tag">Device</div>
              <div className="aa-side-title">Bonus controls</div>
            </div>
          </div>

          <div className="aa-setting-row">
            <div className="aa-setting-text">
              <div className="aa-setting-title">Scan removable media (demo)</div>
              <div className="aa-setting-sub">Web apps can’t access USB devices; this is UI-only.</div>
            </div>
            <label className="aa-switch">
              <input
                type="checkbox"
                checked={state.removableScan}
                onChange={() => toggle('removableScan', 'Scan removable media')}
              />
              <span className="aa-switch-ui" aria-hidden />
            </label>
          </div>

          <div className="aa-note">
            This “antivirus” bonus pack is implemented as a <strong>safe web demo</strong>. It does not claim OS-level scanning.
          </div>
        </div>
      </div>
    </section>
  )
}

