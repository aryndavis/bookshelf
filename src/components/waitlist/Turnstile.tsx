// Cloudflare Turnstile: a check, usually invisible, that the waitlist form is being filled in by a person. It's only
// on when the site is built with VITE_TURNSTILE_SITE_KEY (see "Turning on the spam check" in the README).
import { useEffect, useRef } from 'react'

export const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? ''
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

interface TurnstileApi {
  render(element: HTMLElement, options: Record<string, unknown>): string
  reset(id: string): void
  remove(id: string): void
}
declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let loading: Promise<TurnstileApi> | null = null
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile didn’t load')))
    script.onerror = () => {
      loading = null
      reject(new Error('Turnstile didn’t load'))
    }
    document.head.appendChild(script)
  })
  return loading
}

/**
 * The check itself. `onToken` gets a token once it passes (and null when it expires or fails). Change `resetKey`
 * to start a fresh check, since each token only works once.
 */
export default function Turnstile({ onToken, onError, resetKey }: { onToken: (token: string | null) => void; onError: (message: string) => void; resetKey: number }) {
  const box = useRef<HTMLDivElement>(null)
  const widget = useRef<string | null>(null)
  const callbacks = useRef({ onToken, onError })
  useEffect(() => {
    callbacks.current = { onToken, onError }
  })

  useEffect(() => {
    let gone = false
    loadTurnstile().then(
      (api) => {
        if (gone || !box.current) return
        widget.current = api.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: 'light',
          callback: (token: string) => callbacks.current.onToken(token),
          'expired-callback': () => callbacks.current.onToken(null),
          'error-callback': () => {
            callbacks.current.onToken(null)
            callbacks.current.onError('The spam check couldn’t load. Refresh the page and try again.')
          },
        })
      },
      () => callbacks.current.onError('The spam check couldn’t load. Check your connection, or turn off a content blocker, and refresh.'),
    )
    return () => {
      gone = true
      if (widget.current) window.turnstile?.remove(widget.current)
      widget.current = null
    }
  }, [])

  useEffect(() => {
    if (resetKey && widget.current) {
      callbacks.current.onToken(null)
      window.turnstile?.reset(widget.current)
    }
  }, [resetKey])

  return <div ref={box} className="turnstile" />
}
