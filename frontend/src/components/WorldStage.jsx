import { useEffect, useRef, useState } from 'react'
import { prefersCalm } from '../lib/motion.js'
import { WORLDS } from '../lib/worlds.js'

const KEYS = {
  ArrowUp: 'forward', KeyW: 'forward', ArrowDown: 'back', KeyS: 'back', ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right', ShiftLeft: 'run', ShiftRight: 'run', Space: 'jump',
}

/** Мир фильма поверх плеера. hallView - снимок зала, он виден в экране, через который вошли. */
export default function WorldStage({ kind, hallView, onChange, onExit, onFail }) {
  const root = useRef(null)
  const container = useRef(null)
  const scene = useRef(null)
  const latest = useRef(null)
  const [isReady, setIsReady] = useState(false)
  latest.current = { onExit, onFail }

  useEffect(() => {
    let isGone = false
    setIsReady(false)
    async function start() {
      const { createWorldScene } = await import('../three/worldScene.js')
      if (isGone) return
      scene.current = createWorldScene(container.current, {
        kind, hallView, calm: prefersCalm(), onExit: () => latest.current.onExit(), onReady: () => setIsReady(true),
      })
    }
    start().catch((error) => {
      console.warn('Мир не открылся', error)
      if (!isGone) latest.current.onFail()
    })
    return () => {
      isGone = true
      scene.current?.destroy()
      scene.current = null
    }
  }, [kind, hallView])

  useEffect(() => {
    root.current.focus({ preventScroll: true })
    const release = () => scene.current?.release()
    window.addEventListener('blur', release)
    return () => window.removeEventListener('blur', release)
  }, [])

  function onKey(event) {
    // Клавиши плеера (пауза, перемотка) здесь не нужны.
    event.stopPropagation()
    if (event.key === 'Escape' && event.type === 'keydown') return onExit()
    if (event.target.matches('button') && ['Space', 'Enter'].includes(event.code)) return
    const name = KEYS[event.code]
    if (!name || event.metaKey || event.ctrlKey) return
    event.preventDefault()
    scene.current?.press(name, event.type === 'keydown')
  }
  const hold = (name) => ({
    onPointerDown: () => scene.current?.press(name, true), onPointerUp: () => scene.current?.press(name, false),
    onPointerLeave: () => scene.current?.press(name, false), onPointerCancel: () => scene.current?.press(name, false),
    onContextMenu: (event) => event.preventDefault(),
  })

  return (
    <div className={`world ${isReady ? 'world--ready' : ''}`} ref={root} tabIndex={-1} role="group" aria-label={`Мир фильма: ${WORLDS[kind]}`}
      onKeyDown={onKey} onKeyUp={onKey}>
      <div className="world__canvas" ref={container} aria-hidden="true" />
      <div className="world__top">
        <div className="chips" role="group" aria-label="Выбрать мир">
          {Object.entries(WORLDS).map(([value, label]) => <button key={value} aria-pressed={value === kind} onClick={() => onChange(value)}>{label}</button>)}
        </div>
        <button className="button" onClick={onExit}>Вернуться в зал</button>
      </div>
      <div className="world__bottom">
        <p className="world__keys">Идите стрелками или W A S D, прыгайте пробелом, смотрите мышкой</p>
        <div className="world__touch">
          <button className="button button--quiet" {...hold('forward')}>Идти</button>
          <button className="button button--quiet" {...hold('jump')}>Прыгнуть</button>
        </div>
      </div>
    </div>
  )
}
