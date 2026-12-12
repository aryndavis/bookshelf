import { useState } from 'react'

/**
 * The busy flag and error message every save button needs. `run` clears the old error, marks the form busy while
 * the action runs, and shows the action's error message if it fails (the result is then undefined).
 *
 * Pass `keepBusy` when success replaces the form (signing in, checking a book out or back in, giving a borrowed book
 * back): the button stays disabled, showing its "…ing" label, until the new view takes over, so it can't be pressed
 * twice. Without it, the form is ready again as soon as the action finishes.
 */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run<T>(action: () => Promise<T>, { keepBusy = false } = {}): Promise<T | undefined> {
    setBusy(true)
    setError(null)
    try {
      const result = await action()
      if (!keepBusy) setBusy(false)
      return result
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
      return undefined
    }
  }

  return { busy, error, setError, run }
}
