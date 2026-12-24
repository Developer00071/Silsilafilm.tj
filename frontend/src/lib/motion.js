export const prefersCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Наклон карточки за курсором. Углы уходят в CSS-переменные --rx и --ry. */
export const tilt = {
  onPointerMove(event) {
    if (event.pointerType !== 'mouse' || prefersCalm()) return
    const box = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--ry', `${((event.clientX - box.left) / box.width - 0.5) * 18}deg`)
    event.currentTarget.style.setProperty('--rx', `${(0.5 - (event.clientY - box.top) / box.height) * 14}deg`)
  },
  onPointerLeave(event) {
    event.currentTarget.style.setProperty('--ry', '0deg')
    event.currentTarget.style.setProperty('--rx', '0deg')
  },
}
