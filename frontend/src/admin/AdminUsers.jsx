import { getUsers, setAdmin } from '../api/admin.js'
import ActionNote from '../components/ActionNote.jsx'
import Pages from '../components/Pages.jsx'
import { Empty, Loaded } from '../components/States.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { formatDate } from '../lib/format.js'
import { useAction } from '../lib/useAction.js'
import { useLoad } from '../lib/useLoad.js'
import { useSearch } from '../lib/useSearch.js'

export default function AdminUsers() {
  const { user: me } = useAuth()
  const { text, setText, search, page, setPage } = useSearch()
  const users = useLoad((signal) => getUsers({ search, pageNumber: page }, signal), [search, page])
  const action = useAction()

  async function toggle(user) {
    const question = user.isAdmin ? `Забрать права администратора у ${user.email}?` : `Сделать ${user.email} администратором?`
    if (!window.confirm(question)) return
    const isDone = await action.run(() => setAdmin(user.id, !user.isAdmin),
      `Роль ${user.email} изменена. Она начнёт действовать, когда человек войдёт заново.`)
    if (isDone) users.reload()
  }

  return (
    <>
      <div className="admin-tools">
        <input type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder="Имя или email" aria-label="Поиск пользователя" />
      </div>
      <ActionNote action={action} />
      <Loaded state={users}>
        {({ data, totalPages }) => data.length === 0 ? <Empty>Никого не нашли.</Empty> : (
          <>
            <div className="admin-table">
              <table>
                <thead><tr><th>Имя</th><th>Email</th><th>Регистрация</th><th>Подписка</th><th>Билеты</th><th>Роль</th></tr></thead>
                <tbody>
                  {data.map((user) => (
                    <tr key={user.id}>
                      <td>{user.fullName}</td>
                      <td>{user.email}</td>
                      <td>{formatDate(user.createdAt)}</td>
                      <td>{user.hasSubscription ? 'Есть' : 'Нет'}</td>
                      <td>{user.ticketsCount}</td>
                      <td className="admin-table__actions">
                        <span>{user.isAdmin ? 'Админ' : 'Зритель'}</span>
                        {user.id !== me.id && (
                          <button className="link" disabled={action.isBusy} onClick={() => toggle(user)}>{user.isAdmin ? 'Забрать права' : 'Сделать админом'}</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pages page={page} total={totalPages} onChange={setPage} />
          </>
        )}
      </Loaded>
    </>
  )
}
