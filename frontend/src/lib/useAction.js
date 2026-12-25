import { useState } from 'react'

/** Действие по кнопке: пока идёт - кнопка занята, потом показываем успех или ошибку. */
export function useAction() {
  const [state, setState] = useState({ isBusy: false, error: null, done: null })

  async function run(action, done) {
    setState({ isBusy: true, error: null, done: null })
    try {
      const result = await action()
      setState({ isBusy: false, error: null, done: typeof done === 'function' ? done(result) : done })
      return true
    } catch (failure) {
      setState({ isBusy: false, error: failure.message, done: null })
      return false
    }
  }

  return { ...state, run }
}
