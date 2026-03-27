declare module '../../hooks/useScamDetect' {
  export function useScamDetect(): {
    scanMessage: (text: string) => Promise<any>
    scanMessageDebounced: (text: string) => Promise<any>
    scanBatch: (texts: string[]) => Promise<any>
    loading: boolean
    error: string | null
    result: any
    isApiOnline: boolean
    checkHealth: () => Promise<boolean>
  }
}

declare module '../ThreatAlert' {
  import type { FC } from 'react'
  export const ThreatAlert: FC<{ result: any; onDismiss?: () => void }>
}

declare module './components/ScamScanner' {
  import type { FC } from 'react'
  export const ScamScanner: FC<{ onClose: () => void }>
}
