import { useEffect, useRef, useState } from 'react'
import { playIntro } from '../immersion/intro.js'

/** Титр перед фильмом для плеера и зала. canvas кладут поверх видео или на экран 3D-зала. */
export function useIntro(movie) {
  const canvas = useRef(null)
  const stop = useRef(null)
  const finish = useRef(null)
  const [isIntro, setIsIntro] = useState(false)
  const isRunning = useRef(false)

  function end() {
    stop.current?.()
    stop.current = null
    if (!isRunning.current) return
    isRunning.current = false
    setIsIntro(false)
    finish.current?.()
  }
  function start(onEnd) {
    if (isRunning.current) return
    isRunning.current = true
    finish.current = onEnd
    setIsIntro(true)
    stop.current = playIntro(canvas.current, movie, end)
  }
  function cancel() {
    finish.current = null
    end()
  }
  useEffect(() => () => {
    isRunning.current = false
    stop.current?.()
  }, [])
  return { canvas, isIntro, isRunning, start, skip: end, cancel }
}
