import { useEffect, useState } from 'react'
import { getHealth } from '../lib/api'
import type { Health } from '../types/sw3'

export function SettingsPage({
  showHelpline,
  onToggleHelpline,
}: {
  showHelpline: boolean
  onToggleHelpline: (v: boolean) => void
}) {
  const [health, setHealth] = useState<Health | null>(null)
  const [healthErr, setHealthErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function refresh() {
    setLoading(true)
    setHealthErr(null)
    try {
      const data = await getHealth({ force: true })
      setHealth(data)
    } catch (e) {
      setHealth(null)
      setHealthErr(e instanceof Error ? e.message : 'Failed to reach backend')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  return (
    <section className="aa-settings">
      <div className="aa-card aa-card--side">
        <div className="aa-card-head">
          <div>
            <div className="aa-card-tag aa-card-tag--good">General</div>
            <div className="aa-side-title">Quick actions</div>
          </div>
        </div>

        <div className="aa-setting-row">
          <div className="aa-setting-text">
            <div className="aa-setting-title">1930 helpline quick dial</div>
            <div className="aa-setting-sub">Show/hide the 1930 chip and floating quick dial button.</div>
          </div>
          <label className="aa-switch">
            <input type="checkbox" checked={showHelpline} onChange={(e) => onToggleHelpline(e.target.checked)} />
            <span className="aa-switch-ui" aria-hidden />
          </label>
        </div>
      </div>

      <div className="aa-card aa-card--side">
        <div className="aa-card-head">
          <div>
            <div className="aa-card-tag">System</div>
            <div className="aa-side-title">Backend status</div>
          </div>
          <button className="aa-ghost-btn" type="button" onClick={refresh} disabled={loading}>
            {loading ? 'Checking…' : 'Refresh'}
          </button>
        </div>

        {healthErr ? <div className="aa-error">{healthErr}</div> : null}

        <div className="aa-kv">
          <div className="aa-kv-row">
            <div className="aa-kv-key">API</div>
            <div className="aa-kv-val">{health?.ok ? 'Connected' : 'Unavailable'}</div>
          </div>
          <div className="aa-kv-row">
            <div className="aa-kv-key">Backend mode</div>
            <div className="aa-kv-val">{health?.messagesApiOnly ? 'Text analyze only' : 'Full APIs'}</div>
          </div>
          <div className="aa-kv-row">
            <div className="aa-kv-key">Gemini</div>
            <div className="aa-kv-val">
              {health?.geminiEnabled
                ? `Enabled (${health?.geminiKeyCount ?? '—'} key${(health?.geminiKeyCount ?? 0) === 1 ? '' : 's'})`
                : 'Regex-only'}
            </div>
          </div>
          <div className="aa-kv-row">
            <div className="aa-kv-key">Model</div>
            <div className="aa-kv-val">{health?.model || '—'}</div>
          </div>
        </div>
      </div>
    </section>
  )
}

