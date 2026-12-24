import { Component } from 'react'
import { ErrorMessage } from './States.jsx'

/** Ошибка на одной странице не должна оставлять белый экран вместо всего сайта. */
export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })

  render() {
    if (!this.state.failed) return this.props.children
    return <ErrorMessage error={{ message: 'Страница сломалась. Обновите её.' }} onRetry={() => location.reload()} />
  }
}
