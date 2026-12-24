import { getData, session } from './client.js'

export const getPlans = (signal) => getData('/api/subscriptions/plans', { signal })
export const subscribe = (planId) => getData('/api/subscriptions', { method: 'POST', body: { planId } })

/** { isActive, planTitle, endsAt }. Гость - это пользователь без подписки. */
export const getMySubscription = async (signal) =>
  session.read() ? getData('/api/subscriptions/my', { signal }) : { isActive: false }
