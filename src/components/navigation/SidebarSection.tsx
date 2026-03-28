import { type ReactNode } from 'react'

export function SidebarSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="aa-menu-section">
      <div className="aa-menu-section-label">{title}</div>
      <div className="aa-menu-section-items">{children}</div>
    </div>
  )
}
