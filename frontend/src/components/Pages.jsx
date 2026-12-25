export default function Pages({ page, total, onChange }) {
  return total > 1 && (
    <nav className="pages" aria-label="Страницы">
      <button className="button button--quiet" disabled={page <= 1} onClick={() => onChange(page - 1)}>Назад</button>
      <span>{page} из {total}</span>
      <button className="button button--quiet" disabled={page >= total} onClick={() => onChange(page + 1)}>Дальше</button>
    </nav>
  )
}
