import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getMySubscription, getPlans, subscribe } from '../api/subscription.js'
import { Loaded } from '../components/States.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { formatDate, formatPrice } from '../lib/format.js'
import { useLoad } from '../lib/useLoad.js'
import { useTitle } from '../lib/useTitle.js'

const BENEFITS = ['Все онлайн-фильмы целиком, в 3D-зале или крупным планом', 'Скачивание, чтобы смотреть без интернета', 'Просмотр с того места, где вы остановились']

/** Сколько выходит за месяц: так тарифы легко сравнить. */
const perMonth = (plan) => formatPrice(Math.round(plan.price / plan.months))

export default function SubscriptionPage() {
  useTitle('Подписка')
  const { user } = useAuth()
  const navigate = useNavigate()
  // Фильм, с которого пришли: после оформления вернёмся к нему.
  const back = useLocation().state?.back
  const plans = useLoad(getPlans, [])
  const mine = useLoad(getMySubscription, [user?.id])
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState(null)

  async function buy(planId) {
    if (!user) return navigate('/login', { state: { from: '/subscription', back } })
    setBusyId(planId)
    setError(null)
    try {
      await subscribe(planId)
      if (back) return navigate(back, { replace: true })
    } catch (failure) {
      setError(failure.message)
    }
    setBusyId(null)
    mine.reload()
  }

  return (
    <section className="section section--page">
      <h1>Подписка</h1>
      <Loaded state={mine}>
        {(subscription) => subscription.isActive ? (
          <>
            <p className="notice" role="status">Тариф «{subscription.planTitle}». Подписка действует до {formatDate(subscription.endsAt)}</p>
            <ul className="benefits">{BENEFITS.map((text) => <li key={text}>{text}</li>)}</ul>
            <div className="actions">
              <Link className="button" to="/movies?online=1">Смотреть фильмы</Link>
            </div>
          </>
        ) : (
          <>
            <ul className="benefits">{BENEFITS.map((text) => <li key={text}>{text}</li>)}</ul>
            <Loaded state={plans}>
              {(items) => (
                <div className="plans">
                  {items.map((plan) => (
                    <article className="plan" key={plan.id}>
                      <h2>{plan.title}</h2>
                      <p className="plan__price">{formatPrice(plan.price)}</p>
                      <p className="hint">{plan.months > 1 ? `Выходит ${perMonth(plan)} в месяц` : 'Чтобы попробовать'}</p>
                      <button className="button" disabled={busyId !== null} onClick={() => buy(plan.id)}>
                        {busyId === plan.id ? 'Оформляем' : user ? 'Оформить' : 'Войти и оформить'}
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </Loaded>
            {error && <p className="form-error" role="alert">{error}</p>}
            <p className="hint">Сейчас оплата тестовая: деньги не списываются, карта не нужна. Автопродления нет.</p>
          </>
        )}
      </Loaded>
      <p className="hint">Новинки проката идут только в кино: у них есть трейлер и билеты в зал.</p>
    </section>
  )
}
