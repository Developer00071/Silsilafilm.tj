import * as THREE from 'three'
import { COLORS } from './ikat.js'
import { drawPoster } from './poster.js'

const SEAT_GAP = 0.78
const ROW_GAP = 1.15
const ROW_RISE = 0.34
const CURVE = 0.022
const SCREEN_Z = -4.6

const seatKey = (row, seat) => `${row}-${seat}`

/** Зал в 3D. Ряд 1 - у экрана. Камера умеет садиться на выбранное место. */
export function createHallScene(container, { rows, seatsPerRow, movie, calm, onSeat }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setClearColor('#12081a')
  container.append(renderer.domElement)
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog('#12081a', 12, 30)
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 60)
  const disposables = []
  const keep = (item) => (disposables.push(item), item)

  const screenWidth = Math.max(seatsPerRow * SEAT_GAP * 1.15, 7)
  const screenHeight = screenWidth * 0.5
  const screenY = 0.9 + screenHeight / 2

  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 600
  const ctx = canvas.getContext('2d')
  const texture = keep(new THREE.CanvasTexture(canvas))
  texture.colorSpace = THREE.SRGBColorSpace
  function paintScreen(image) {
    const scale = 1200 / image.width
    ctx.drawImage(image, 0, 600 - image.height * scale, 1200, image.height * scale)
    texture.needsUpdate = true
  }
  paintScreen(drawPoster(movie))

  const screen = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(screenWidth, screenHeight)),
    keep(new THREE.MeshBasicMaterial({ map: texture, fog: false })))
  screen.position.set(0, screenY, SCREEN_Z)
  scene.add(screen)

  scene.add(new THREE.HemisphereLight('#e9c9ff', '#3a1236', 1.5))
  const glow = new THREE.PointLight(COLORS.saffron, 90, 26, 1.7)
  glow.position.set(0, screenY, SCREEN_Z + 1.6)
  scene.add(glow)
  // Свет из-за спины зрителей: без него спинки кресел сливаются с полом.
  const fill = new THREE.DirectionalLight('#ffe2c4', 1.9)
  fill.position.set(3, 7, 14)
  scene.add(fill)

  // Ступени амфитеатра.
  const stepMaterial = keep(new THREE.MeshStandardMaterial({ color: '#2c1433', roughness: 0.95 }))
  const stepGeometry = keep(new THREE.BoxGeometry(seatsPerRow * SEAT_GAP + 3, 1, ROW_GAP))
  const seatPosition = (row, seat) => {
    const x = (seat - (seatsPerRow + 1) / 2) * SEAT_GAP
    return new THREE.Vector3(x, (row - 1) * ROW_RISE, (row - 1) * ROW_GAP - x * x * CURVE)
  }
  for (let row = 0; row <= rows + 1; row++) {
    const step = new THREE.Mesh(stepGeometry, stepMaterial)
    step.position.set(0, (row - 1) * ROW_RISE - 0.5, (row - 1) * ROW_GAP)
    scene.add(step)
  }

  const count = rows * seatsPerRow
  const seatMaterial = keep(new THREE.MeshStandardMaterial({ roughness: 0.7 }))
  const cushion = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.6, 0.2, 0.5)), seatMaterial, count)
  const back = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.6, 0.66, 0.13)), seatMaterial, count)
  const matrix = new THREE.Matrix4()
  const seats = []
  for (let row = 1; row <= rows; row++) {
    for (let seat = 1; seat <= seatsPerRow; seat++) {
      const index = seats.length
      const p = seatPosition(row, seat)
      cushion.setMatrixAt(index, matrix.makeTranslation(p.x, p.y + 0.36, p.z))
      back.setMatrixAt(index, matrix.makeTranslation(p.x, p.y + 0.68, p.z + 0.27))
      seats.push({ row, seat })
    }
  }
  scene.add(cushion, back)

  const palette = {
    free: new THREE.Color(COLORS.teal), taken: new THREE.Color('#4a3350'), chosen: new THREE.Color(COLORS.saffron),
  }
  let taken = new Set()
  function setSeats(takenSeats, chosenSeats) {
    taken = new Set(takenSeats.map((s) => seatKey(s.row, s.seat)))
    const chosen = new Set(chosenSeats.map((s) => seatKey(s.row, s.seat)))
    seats.forEach(({ row, seat }, i) => {
      const key = seatKey(row, seat)
      const color = chosen.has(key) ? palette.chosen : taken.has(key) ? palette.taken : palette.free
      cushion.setColorAt(i, color)
      back.setColorAt(i, color)
    })
    cushion.instanceColor.needsUpdate = back.instanceColor.needsUpdate = true
  }

  const depth = rows * ROW_GAP
  const overview = () => {
    const narrow = Math.max(1, 1.5 / camera.aspect)
    return {
      position: new THREE.Vector3(0, rows * ROW_RISE + 3.6 * narrow, depth + 3.2 * narrow),
      look: new THREE.Vector3(0, 1.1, -0.5),
    }
  }
  let seated = null
  const goal = { position: new THREE.Vector3(), look: new THREE.Vector3() }
  const look = new THREE.Vector3()
  const pointer = new THREE.Vector2(9, 9)
  const sway = new THREE.Vector2()

  /** null - общий вид зала. */
  function sitAt(place) {
    seated = place
    if (place) {
      goal.position.copy(seatPosition(place.row, place.seat)).add(new THREE.Vector3(0, 1.18, 0.1))
      goal.look.set(0, screenY, SCREEN_Z)
    } else Object.assign(goal, overview())
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = container
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    if (!seated) sitAt(null)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()
  camera.position.copy(goal.position)
  look.copy(goal.look)

  const raycaster = new THREE.Raycaster()
  const pick = () => {
    raycaster.setFromCamera(pointer, camera)
    const hit = raycaster.intersectObjects([cushion, back])[0]
    return hit && seats[hit.instanceId]
  }
  const locate = (event) => {
    const box = renderer.domElement.getBoundingClientRect()
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2)
  }
  const onMove = (event) => {
    locate(event)
    sway.copy(pointer)
    const place = pick()
    renderer.domElement.style.cursor = place && !taken.has(seatKey(place.row, place.seat)) ? 'pointer' : ''
  }
  const onClick = (event) => {
    locate(event)
    const place = pick()
    if (place && !taken.has(seatKey(place.row, place.seat))) onSeat(place)
  }
  renderer.domElement.addEventListener('pointermove', onMove)
  renderer.domElement.addEventListener('click', onClick)

  const clock = new THREE.Timer()
  const eye = new THREE.Vector3()
  renderer.setAnimationLoop((now) => {
    clock.update(now)
    const k = calm ? 1 : 1 - Math.exp(-Math.min(clock.getDelta(), 0.05) * 3.4)
    eye.copy(goal.position)
    if (!calm && !seated) eye.x += sway.x * 0.9
    camera.position.lerp(eye, k)
    look.lerp(goal.look, k)
    camera.lookAt(look)
    if (!calm) glow.intensity = 90 + Math.sin(now / 420) * 9 + Math.sin(now / 150) * 4
    renderer.render(scene, camera)
  })

  let destroyed = false
  if (movie.posterUrl) {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => {
      if (destroyed) return
      const scale = 1200 / image.width
      ctx.drawImage(image, 0, (600 - image.height * scale) * 0.3, 1200, image.height * scale)
      texture.needsUpdate = true
    }
    image.src = movie.posterUrl
  }

  return {
    setSeats,
    sitAt,
    destroy() {
      destroyed = true
      renderer.setAnimationLoop(null)
      observer.disconnect()
      cushion.dispose()
      back.dispose()
      disposables.forEach((item) => item.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
