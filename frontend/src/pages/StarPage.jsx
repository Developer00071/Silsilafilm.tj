import { useEffect, useRef, useState } from 'react'
import { GENRES, drawStarPoster } from '../lib/starPoster.js'
import { useTitle } from '../lib/useTitle.js'

const START = { zoom: 1, x: 0, y: 0, mirror: false }
const pick = (list, except) => {
  const rest = list.filter((item) => item !== except)
  return rest[Math.floor(Math.random() * rest.length)]
}
const CAMERA_ERRORS = {
  NotAllowedError: 'Браузер не дал доступ к камере. Разрешите его в настройках сайта или выберите готовое фото.',
  NotFoundError: 'Камера не найдена. Выберите готовое фото.',
  NotReadableError: 'Камера занята другой программой. Закройте её или выберите готовое фото.',
}

/** «Вы на афише»: снимок остаётся в браузере и никуда не отправляется. */
export default function StarPage() {
  useTitle('Вы на афише')
  const canvas = useRef(null)
  const video = useRef(null)
  const stream = useRef(null)
  const [photo, setPhoto] = useState(null)
  const [view, setView] = useState(START)
  const [genre, setGenre] = useState('drama')
  const [title, setTitle] = useState(GENRES.drama.titles[0])
  const [name, setName] = useState('')
  const [isCamera, setIsCamera] = useState(false)
  const [count, setCount] = useState(0)
  const [error, setError] = useState(null)
  const [areFontsReady, setAreFontsReady] = useState(false)
  const drag = useRef(null)

  useEffect(() => {
    const fonts = ['900 80px "Unbounded Variable"', '700 80px "Unbounded Variable"', '500 40px "Golos Text Variable"', '600 40px "Golos Text Variable"']
    Promise.all(fonts.map((font) => document.fonts.load(font, 'Жя'))).finally(() => setAreFontsReady(true))
  }, [])
  useEffect(() => {
    // Ползунки двигаются быстро: рисуем не чаще одного раза за кадр.
    const frame = requestAnimationFrame(() => drawStarPoster(canvas.current, { photo, view, genre, title, name }))
    return () => cancelAnimationFrame(frame)
  }, [photo, view, genre, title, name, areFontsReady])

  function stopCamera() {
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
    setIsCamera(false)
    setCount(0)
  }
  useEffect(() => () => stream.current?.getTracks().forEach((track) => track.stop()), [])

  async function openCamera() {
    setError(null)
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } } })
      setIsCamera(true)
    } catch (failure) {
      setError(CAMERA_ERRORS[failure.name] ?? 'Камера не включилась. Выберите готовое фото.')
    }
  }
  useEffect(() => {
    if (!isCamera) return
    video.current.srcObject = stream.current
    video.current.play().catch(() => {})
  }, [isCamera])
  useEffect(() => {
    if (!count) return
    const timer = setTimeout(() => (count > 1 ? setCount(count - 1) : shoot()), 1000)
    return () => clearTimeout(timer)
  }, [count])

  function shoot() {
    const element = video.current
    if (!element?.videoWidth) return stopCamera()
    const shot = document.createElement('canvas')
    shot.width = element.videoWidth
    shot.height = element.videoHeight
    shot.getContext('2d').drawImage(element, 0, 0)
    stopCamera()
    setPhoto(shot)
    // С камеры зритель привык видеть себя как в зеркале.
    setView({ ...START, mirror: true })
  }
  async function choose(file) {
    if (!file) return
    setError(null)
    stopCamera()
    try {
      const image = await createImageBitmap(file, { imageOrientation: 'from-image' })
      setPhoto(image)
      setView(START)
    } catch {
      setError('Не получилось открыть этот файл. Выберите фото JPG, PNG или WEBP.')
    }
  }
  function changeGenre(next) {
    // Своё название не трогаем, готовое меняем вместе с жанром.
    if (GENRES[genre].titles.includes(title)) setTitle(pick(GENRES[next].titles))
    setGenre(next)
  }
  function download() {
    canvas.current.toBlob((blob) => {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'silsilafilm-afisha.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    }, 'image/png')
  }

  const clamp = (value) => Math.min(1, Math.max(-1, value))
  const move = {
    onPointerDown(event) {
      if (!photo) return
      drag.current = { x: event.clientX, y: event.clientY }
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    onPointerMove(event) {
      if (!drag.current) return
      const box = event.currentTarget.getBoundingClientRect()
      const [dx, dy] = [(event.clientX - drag.current.x) / box.width, (event.clientY - drag.current.y) / box.height]
      drag.current = { x: event.clientX, y: event.clientY }
      setView((old) => ({ ...old, x: clamp(old.x + dx * 3 * (old.mirror ? -1 : 1)), y: clamp(old.y + dy * 3) }))
    },
    onPointerUp() { drag.current = null },
    onPointerCancel() { drag.current = null },
  }

  return (
    <section className="section star">
      <div className="star__poster">
        <canvas ref={canvas} className={photo ? 'is-movable' : ''} role="img" aria-label={`Афиша: ${title}, в главной роли ${name || 'вы'}`} {...move} />
        {isCamera && (
          <div className="star__camera">
            <video ref={video} muted playsInline />
            {count > 0 && <b aria-live="assertive">{count}</b>}
          </div>
        )}
      </div>
      <div className="star__form">
        <h1>Вы на афише</h1>
        <p className="lead">Сфотографируйтесь, выберите жанр, и вы станете звездой фильма. Снимок остаётся на вашем компьютере и никуда не отправляется.</p>
        <div className="actions">
          {isCamera ? (
            <>
              <button className="button" onClick={() => setCount(3)} disabled={count > 0}>Снять через 3 секунды</button>
              <button className="button button--quiet" onClick={stopCamera}>Выключить камеру</button>
            </>
          ) : (
            <>
              <button className={photo ? 'button button--quiet' : 'button'} onClick={openCamera}>{photo ? 'Снять ещё раз' : 'Сфотографироваться'}</button>
              <label className="button button--quiet star__file">Выбрать фото
                <input type="file" accept="image/*" onChange={(event) => { choose(event.target.files[0]); event.target.value = '' }} />
              </label>
            </>
          )}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div>
          <h2 id="star-genre">Жанр</h2>
          <div className="chips" role="group" aria-labelledby="star-genre">
            {Object.entries(GENRES).map(([value, { label }]) => <button key={value} aria-pressed={value === genre} onClick={() => changeGenre(value)}>{label}</button>)}
          </div>
        </div>
        <label>Ваше имя
          <input value={name} maxLength={28} placeholder="Имя и фамилия" autoComplete="off" onChange={(event) => setName(event.target.value)} />
        </label>
        <label>Название фильма
          <input value={title} maxLength={40} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <button className="link" onClick={() => setTitle(pick(GENRES[genre].titles, title))}>Придумать другое название</button>
        {photo && (
          <label>Приблизить лицо
            <input type="range" min="1" max="3" step="0.02" value={view.zoom} onChange={(event) => setView({ ...view, zoom: Number(event.target.value) })} />
            <span className="hint">Снимок можно двигать прямо на афише</span>
          </label>
        )}
        <button className="button" onClick={download} disabled={!photo}>Скачать афишу</button>
      </div>
    </section>
  )
}
