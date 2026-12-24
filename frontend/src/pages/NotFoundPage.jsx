import { Link } from 'react-router-dom'
import { useTitle } from '../lib/useTitle.js'

export default function NotFoundPage() {
  useTitle('Страница не найдена')
  return (
    <section className="section section--page">
      <h1>Такой страницы нет</h1>
      <p className="lead">Возможно, в адресе опечатка.</p>
      <Link className="button" to="/">На главную</Link>
    </section>
  )
}
