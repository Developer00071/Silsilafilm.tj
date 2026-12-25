import { useEffect, useRef } from 'react'

export default function Modal({ title, onClose, children }) {
  const dialog = useRef(null)
  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  return (
    <dialog className="modal" ref={dialog} onClose={onClose} aria-label={title}>
      <header><h2>{title}</h2><button className="link" onClick={() => dialog.current.close()}>Закрыть</button></header>
      {children}
    </dialog>
  )
}
