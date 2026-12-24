import { useCallback, useEffect, useRef, useState } from 'react'

/** Загружает данные и повторяет при смене deps. Возвращает три состояния: loading, error, data. */
export function useLoad(load, deps) {
  const [state, setState] = useState({ loading: true, error: null, data: null })
  const [attempt, setAttempt] = useState(0)
  const latest = useRef(load)
  latest.current = load

  useEffect(() => {
    const controller = new AbortController()
    setState((previous) => ({ ...previous, loading: true, error: null }))
    latest.current(controller.signal).then(
      (data) => !controller.signal.aborted && setState({ loading: false, error: null, data }),
      (error) => !controller.signal.aborted && setState({ loading: false, error, data: null }),
    )
    return () => controller.abort()
  }, [...deps, attempt])

  return { ...state, reload: useCallback(() => setAttempt((n) => n + 1), []) }
}
