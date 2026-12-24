export function Loader({ label = 'Загружаем' }) {
  return (
    <div className="state" role="status">
      <span className="loader" aria-hidden="true"><i /><i /><i /></span>
      <p>{label}</p>
    </div>
  )
}

export function ErrorMessage({ error, onRetry }) {
  return (
    <div className="state" role="alert">
      <p>{error.message}</p>
      {onRetry && <button className="button button--quiet" onClick={onRetry}>Повторить</button>}
    </div>
  )
}

export function Empty({ children, action }) {
  return <div className="state"><p>{children}</p>{action}</div>
}

/** Показывает загрузку, ошибку или пустой результат, а при удаче - children(data). */
export function Loaded({ state, empty, label, children }) {
  if (state.error) return <ErrorMessage error={state.error} onRetry={state.reload} />
  if (state.loading && !state.data) return <Loader label={label} />
  const isEmpty = Array.isArray(state.data) && state.data.length === 0
  return isEmpty && empty ? empty : children(state.data)
}
