const KEY = 'sw3_session_user'

export type SessionUser = {
  email: string
  name: string
  at: number
}

export function readSessionUser(): SessionUser | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<SessionUser>
    if (typeof v.email !== 'string' || typeof v.name !== 'string') return null
    return { email: v.email, name: v.name, at: typeof v.at === 'number' ? v.at : Date.now() }
  } catch {
    return null
  }
}

export function persistSessionUser(user: SessionUser) {
  sessionStorage.setItem(KEY, JSON.stringify(user))
}

export function clearSessionUser() {
  sessionStorage.removeItem(KEY)
}
