import { useEffect, useState } from 'react'

export function useRetryWait(retryAt: number | undefined) {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (!retryAt) return
    function tick() {
      const current = Date.now()
      setNow(current)
      if (retryAt && current < retryAt) timer = window.setTimeout(tick, Math.min(1000, retryAt - current))
    }
    let timer = window.setTimeout(tick, 0)
    return () => window.clearTimeout(timer)
  }, [retryAt])

  return retryAt ? Math.max(0, Math.ceil((retryAt - now) / 1000)) : 0
}
