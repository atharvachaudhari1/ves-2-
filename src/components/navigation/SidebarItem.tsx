import type React from 'react'

export function SidebarItem({
  label,
  icon,
  active,
  onClick,
}: {
  label: string
  icon: React.ReactNode
  active?: boolean
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      className={`aa-menu-item ${active ? 'aa-menu-item--active' : ''}`}
      aria-label={label}
      onClick={onClick}
    >
      <span className="aa-menu-icon" aria-hidden>
        {icon}
      </span>
      <span className="aa-menu-label">{label}</span>
    </button>
  )
}

