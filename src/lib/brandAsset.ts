/** Public folder logo (favicon + in-app brand). */
export function brandLogoUrl(): string {
  return `${String(import.meta.env.BASE_URL || '/').replace(/\/$/, '')}/logo.png`
}
