export default function ActionNote({ action }) {
  if (action.error) return <p className="form-error" role="alert">{action.error}</p>
  return action.done && <p className="notice" role="status">{action.done}</p>
}
