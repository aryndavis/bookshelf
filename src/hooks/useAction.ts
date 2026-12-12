import { useState } from 'react'

/**
 * The busy flag and error message every save button needs. `run` clears the old error, marks the form busy while
 * the action runs, and shows the action's error message if it fails (the result is then undefined).
 */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
    setBusy(true)
    setError(null)
    try {
      return await action()
    } catch (e) {
      setError((e as Error).message)
      return undefined
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, setError, run }
}
