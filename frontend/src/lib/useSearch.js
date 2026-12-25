import { useEffect, useState } from 'react'

const DELAY_MS = 350

/** Поле поиска со страницами: запрос уходит, когда человек перестал печатать. */
export function useSearch() {
  const [text, setText] = useState('')
  const [query, setQuery] = useState({ search: '', page: 1 })

  useEffect(() => {
    const timer = setTimeout(() => {
      const search = text.trim()
      setQuery((previous) => (previous.search === search ? previous : { search, page: 1 }))
    }, DELAY_MS)
    return () => clearTimeout(timer)
  }, [text])

  return { text, setText, ...query, setPage: (page) => setQuery({ ...query, page }) }
}
