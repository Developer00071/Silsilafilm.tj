import * as THREE from 'three'
import { SEAT_COLORS, createHall } from './cinemaHall.js'
import { createHallEffects } from './hallEffects.js'
import { createHallMood } from './hallMood.js'
import { createDirector } from '../immersion/director.js'
import { createFilmWindow } from './filmWindow.js'
import { drawPoster } from './poster.js'

const seatKey = (row, seat) => `${row}-${seat}`
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10)

function posterScreen(movie) {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 720
  const ctx = canvas.getContext('2d')
  const art = drawPoster(movie)
  const height = (art.height * 1280) / art.width
  ctx.drawImage(art, 0, 720 - height, 1280, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/**
 * Выбор места: камера смотрит на зал от экрана, пролетает к креслу, садится, и можно осмотреться.
 * video - элемент с роликом, который пойдёт на экране, когда погаснет свет.
 * introCanvas и isIntro - титр перед фильмом, см. immersion/intro.js.
 * trailerFrame - блок с плеером YouTube. Он заменяет video: такой трейлер нельзя рисовать в WebGL.
 * getState и onEffect - см. createDirector. canRead: false - кадры читать нельзя, см. filmWindow.js.
 */
export function createHallScene(container, { rows, seatsPerRow, movie, video, trailerFrame = null, canRead = true, calm, getState, onEffect, introCanvas, isIntro, onSeat, onHover = () => {}, onTap }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: !canRead, powerPreference: 'high-performance' })
  container.append(renderer.domElement)
  const hall = createHall(renderer, { rows, seatsPerRow })
  const { screen } = hall
  const camera = new THREE.PerspectiveCamera(46, 1, 0.08, 80)
  const canvas = renderer.domElement

  const poster = posterScreen(movie)
  const film = canRead ? new THREE.VideoTexture(video) : new THREE.Texture()
  const filmWindow = canRead ? null : createFilmWindow(hall, trailerFrame ?? video)
  film.colorSpace = THREE.SRGBColorSpace
  hall.screenMaterial.map = poster
  hall.screenMaterial.color.set('#ffffff')

  let introMap = null
  const mood = createHallMood(hall, movie.genres)

  const effects = createHallEffects(hall, film)
  const director = createDirector({ video, canRead, getState, onEffect })
  // Точка перед экраном, куда зрителя затягивает в сильной сцене.
  const inside = new THREE.Vector3(0, screen.y - 0.15, screen.z + 6)
  let pull = 0

  let taken = new Set()
  let chosen = new Set()
  let hovered = null
  const paint = ({ row, seat }) => {
    const key = seatKey(row, seat)
    const state = chosen.has(key) ? 'chosen' : taken.has(key) ? 'taken' : hovered && seatKey(hovered.row, hovered.seat) === key ? 'hover' : 'free'
    hall.paintSeat(row, seat, SEAT_COLORS[state])
  }
  function setSeats(takenSeats, chosenSeats) {
    taken = new Set(takenSeats.map((s) => seatKey(s.row, s.seat)))
    chosen = new Set(chosenSeats.map((s) => seatKey(s.row, s.seat)))
    for (let row = 1; row <= rows; row++) for (let seat = 1; seat <= seatsPerRow; seat++) paint({ row, seat })
  }
  function hover(place) {
    if (place?.row === hovered?.row && place?.seat === hovered?.seat) return
    const previous = hovered
    hovered = place
    if (previous) paint(previous)
    if (place) paint(place)
    onHover(place)
  }

  const helper = new THREE.Object3D()
  const facing = (from, to) => {
    // Камера смотрит вдоль -z, обычный объект - вдоль +z.
    helper.position.copy(from)
    helper.lookAt(from.clone().multiplyScalar(2).sub(to))
    return helper.quaternion.clone()
  }
  const screenPoint = new THREE.Vector3(0, screen.y - 0.35, screen.z)
  function overview() {
    const narrow = Math.max(1, 1.45 / camera.aspect)
    const from = new THREE.Vector3(0, Math.min(hall.size.height - 0.5, 6.1 + narrow * 0.5), hall.size.front + 1.1)
    const to = hall.seatPosition((rows + 1) / 2, (seatsPerRow + 1) / 2).add(new THREE.Vector3(0, 0.1, 0))
    camera.fov = Math.min(78, 50 * narrow)
    camera.updateProjectionMatrix()
    return { position: from, turn: facing(from, to) }
  }

  let seated = null
  let flight = null
  const look = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0 }
  const base = { position: new THREE.Vector3(), turn: new THREE.Quaternion() }

  /** null - общий вид. Первый раз камера облетает кресло, потом просто пересаживается. */
  function sitAt(place) {
    const from = { position: camera.position.clone(), turn: camera.quaternion.clone() }
    const wasSeated = Boolean(seated)
    seated = place
    look.toYaw = look.toPitch = look.yaw = look.pitch = 0
    if (!place) {
      const view = overview()
      flight = { stops: [from, view], time: 0, duration: 1.8 }
    } else {
      const eye = hall.eyeAt(place.row, place.seat)
      const end = { position: eye, turn: facing(eye, screenPoint) }
      const seat = hall.seatPosition(place.row, place.seat)
      if (wasSeated) flight = { stops: [from, end], time: 0, duration: Math.min(2.6, 1.1 + from.position.distanceTo(eye) * 0.12) }
      else {
        const near = seat.clone().add(new THREE.Vector3(0.35, 1.75, -2.5))
        const above = seat.clone().add(new THREE.Vector3(0.75, 2.0, -0.55))
        flight = {
          time: 0, duration: 3.4,
          stops: [from, { position: near, turn: facing(near, seat.clone().add(new THREE.Vector3(0, 0.75, 0.2))) },
            { position: above, turn: facing(above, seat.clone().add(new THREE.Vector3(-3, 1.3, 0.2))) }, end],
        }
      }
    }
    if (calm) flight.duration = 0.001
    const last = flight.stops.at(-1)
    base.position.copy(last.position)
    base.turn.copy(last.turn)
    flight.path = new THREE.CatmullRomCurve3(flight.stops.map((stop) => stop.position), false, 'centripetal')
  }

  /** Зритель встаёт и летит в экран. Место запоминается: sitAt вернёт его обратно. */
  function enterScreen() {
    const rise = camera.position.clone().add(new THREE.Vector3(0, 0.75, 0))
    const front = new THREE.Vector3(0, screen.y - 0.1, screen.z + 5)
    const end = new THREE.Vector3(0, screen.y, screen.z + 0.5)
    const ahead = new THREE.Vector3(0, screen.y, screen.z - 2)
    const stops = [{ position: camera.position.clone(), turn: camera.quaternion.clone() },
      ...[rise, front, end].map((position) => ({ position, turn: facing(position, ahead) }))]
    look.toYaw = look.toPitch = look.yaw = look.pitch = 0
    base.position.copy(end)
    base.turn.copy(stops.at(-1).turn)
    return new Promise((resolve) => {
      // На очень медленном компьютере не заставляем ждать, пока камера долетит.
      setTimeout(resolve, 5000)
      flight = {
        stops, time: 0, duration: calm ? 0.001 : 3.2, onEnd: resolve,
        path: new THREE.CatmullRomCurve3(stops.map((stop) => stop.position), false, 'centripetal'),
      }
    })
  }

  let isDark = false
  let houseLight = 1
  const setDark = (value) => { isDark = value }
  const lookingAt = new THREE.Vector3()

  function resize() {
    const { clientWidth: width, clientHeight: height } = container
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(width, height)
    camera.aspect = width / height
    const view = overview()
    if (!seated) {
      base.position.copy(view.position)
      base.turn.copy(view.turn)
      if (!flight) {
        camera.position.copy(base.position)
        camera.quaternion.copy(base.turn)
      }
    }
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2(9, 9)
  let drag = null
  let moved = false
  const locate = (event) => {
    const area = canvas.getBoundingClientRect()
    pointer.set(((event.clientX - area.left) / area.width) * 2 - 1, 1 - ((event.clientY - area.top) / area.height) * 2)
  }
  function pick() {
    if (flight) return null
    raycaster.setFromCamera(pointer, camera)
    const hit = raycaster.intersectObject(hall.pickable)[0]
    const place = hit && hall.seatAt(hit.instanceId)
    return place && !taken.has(seatKey(place.row, place.seat)) ? place : null
  }
  const handlers = {
    pointerdown(event) {
      drag = { x: event.clientX, y: event.clientY }
      moved = false
      canvas.setPointerCapture(event.pointerId)
    },
    pointermove(event) {
      locate(event)
      if (drag) {
        const dx = event.clientX - drag.x
        const dy = event.clientY - drag.y
        if (Math.abs(dx) + Math.abs(dy) > 5) moved = true
        if (moved && seated) {
          look.toYaw = THREE.MathUtils.clamp(look.toYaw + dx * 0.0052, -2.9, 2.9)
          look.toPitch = THREE.MathUtils.clamp(look.toPitch + dy * 0.0042, -0.8, 0.8)
        }
        if (moved) drag = { x: event.clientX, y: event.clientY }
      } else if (event.pointerType === 'mouse') {
        const place = seated ? null : pick()
        hover(place)
        canvas.style.cursor = place ? 'pointer' : seated ? 'grab' : ''
      }
    },
    pointerup(event) {
      locate(event)
      const place = !moved && !seated && pick()
      drag = null
      hover(null)
      if (place) onSeat(place)
      else if (!moved && seated) onTap?.()
    },
    pointercancel() { drag = null },
    pointerleave() { hover(null) },
  }
  for (const [name, handler] of Object.entries(handlers)) canvas.addEventListener(name, handler)

  // Средний цвет кадра окрашивает зал.
  const probe = document.createElement('canvas')
  probe.width = probe.height = 4
  const probeContext = probe.getContext('2d', { willReadFrequently: true })
  const tint = new THREE.Color('#fff')
  const goal = new THREE.Color('#fff')
  let nextProbe = 0
  function readScreen(source) {
    probeContext.drawImage(source, 0, 0, 4, 4)
    const { data } = probeContext.getImageData(0, 0, 4, 4)
    const sum = [0, 0, 0]
    for (let i = 0; i < data.length; i++) if (i % 4 < 3) sum[i % 4] += data[i] / 16 / 255
    goal.setRGB(...sum, THREE.SRGBColorSpace)
  }

  const clock = new THREE.Timer()
  const yawTurn = new THREE.Quaternion()
  const pitchTurn = new THREE.Quaternion()
  const [axisX, axisY] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)]
  function draw(ms) {
    clock.update(ms)
    // Метка первого кадра бывает раньше создания таймера, тогда разница отрицательная.
    const delta = THREE.MathUtils.clamp(clock.getDelta(), 0, 0.05)
    const state = director.update(delta, ms / 1000)
    if (flight) {
      flight.time += delta
      const t = Math.min(1, ease(Math.min(1, flight.time / flight.duration)))
      flight.path.getPoint(t, camera.position)
      const at = t * (flight.stops.length - 1)
      const i = Math.min(Math.floor(at), flight.stops.length - 2)
      camera.quaternion.slerpQuaternions(flight.stops[i].turn, flight.stops[i + 1].turn, THREE.MathUtils.smoothstep(at - i, 0, 1))
      if (flight.time >= flight.duration) {
        const { onEnd } = flight
        flight = null
        onEnd?.()
      }
    } else {
      const k = 1 - Math.exp(-delta * 9)
      look.yaw += (look.toYaw - look.yaw) * k
      look.pitch += (look.toPitch - look.pitch) * k
      yawTurn.setFromAxisAngle(axisY, look.yaw)
      pitchTurn.setFromAxisAngle(axisX, look.pitch)
      camera.quaternion.copy(yawTurn).multiply(base.turn).multiply(pitchTurn)
      camera.position.copy(base.position)
      if (!seated && !calm) {
        camera.position.x += Math.sin(ms / 4200) * 0.35
        camera.position.y += Math.sin(ms / 5600) * 0.08
      }
    }

    pull += ((seated && !state.calm ? Math.min(1, state.strongest * 1.15) : 0) - pull) * (1 - Math.exp(-delta * 1.1))
    const showsIntro = isIntro()
    // На паузе остаётся кадр фильма.
    const showsFilm = trailerFrame ? isDark : (isDark || video.currentTime > 1) && !showsIntro && video.readyState >= 2
    if (!flight) camera.position.lerp(inside, pull * 0.74)
    const push = effects.update(state, delta, camera, container.clientHeight, showsFilm && canRead)
    if (seated) {
      camera.position.x += push.x
      camera.position.y += push.y
      camera.rotateZ(push.roll)
    }

    const sound = director.getSound()
    if (sound) {
      if (seated) sound.place(camera.position, camera.getWorldDirection(lookingAt), (seated.row - 1) / Math.max(1, rows - 1))
      else sound.place(null)
      if (!video.muted && state.isBolt) sound.boom('thunder')
      if (!video.muted && state.isHit) sound.boom('blast')
    }

    houseLight += ((isDark ? 0 : 1) - houseLight) * (1 - Math.exp(-delta * 1.6))
    hall.setHouse(houseLight)
    if (showsIntro) {
      introMap ??= Object.assign(new THREE.CanvasTexture(introCanvas()), { colorSpace: THREE.SRGBColorSpace })
      introMap.needsUpdate = true
    }
    hall.fitScreen(showsFilm && !trailerFrame && !showsIntro && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9)
    const map = showsIntro ? introMap : showsFilm && canRead ? film : poster
    if (hall.screenMaterial.map !== map) {
      hall.screenMaterial.map = map
      hall.screenMaterial.needsUpdate = true
    }
    if (ms > nextProbe) {
      nextProbe = ms + 120
      if (showsFilm && !canRead) goal.set('#8a90a6')
      else readScreen(showsIntro ? introCanvas() : showsFilm ? video : poster.image)
    }
    tint.lerp(goal, 1 - Math.exp(-delta * 6))
    hall.screenLight.color.copy(tint)
    mood.update(delta, houseLight, container.clientHeight * renderer.getPixelRatio(), calm)
    hall.screenLight.intensity = 26 + 130 * (1 - houseLight)
    filmWindow?.update(showsFilm, camera, container)
    renderer.render(hall.scene, camera)
  }
  renderer.setAnimationLoop(draw)

  /** Кресла зала, как их видно с экрана: canvas-снимок для мира фильма. */
  function snapshot() {
    const kept = { position: camera.position.clone(), turn: camera.quaternion.clone(), fov: camera.fov }
    const view = overview()
    camera.position.copy(view.position)
    camera.quaternion.copy(view.turn)
    hall.setHouse(0.6)
    renderer.render(hall.scene, camera)
    const copy = document.createElement('canvas')
    copy.width = 1024
    copy.height = Math.round((1024 * canvas.height) / canvas.width)
    copy.getContext('2d').drawImage(canvas, 0, 0, copy.width, copy.height)
    camera.position.copy(kept.position)
    camera.quaternion.copy(kept.turn)
    camera.fov = kept.fov
    camera.updateProjectionMatrix()
    return copy
  }

  return {
    setSeats, sitAt, setDark, enterScreen, snapshot,
    /** Пока зритель в мире фильма, зал не рисуем. */
    setAsleep: (value) => renderer.setAnimationLoop(value ? null : draw), startAudio: director.startAudio,
    destroy() {
      director.getSound()?.place(null)
      renderer.setAnimationLoop(null)
      observer.disconnect()
      film.dispose()
      filmWindow?.dispose()
      poster.dispose()
      introMap?.dispose()
      mood.dispose()
      effects.dispose()
      hall.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
