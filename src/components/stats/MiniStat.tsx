export function MiniStat({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: 'good' | 'neutral'
}) {
  return (
    <div className="aa-ministat">
      <div className="aa-ministat-label">{label}</div>
      <div className={`aa-ministat-value ${tone === 'good' ? 'aa-ministat-value--good' : ''}`}>{value}</div>
    </div>
  )
}

