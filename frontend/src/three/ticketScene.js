import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { formatDateTime } from '../lib/format.js'
import { drawIkat } from './ikat.js'

const WIDTH = 4.4
const STUB = 1.15
const HEIGHT = 2
const SCALE = 300 // пикселей текстуры на единицу
const TEAR_X = WIDTH / 2 - STUB
const NOTCH = 0.045

const ease = (t) => 1 - (1 - t) ** 3
const clamp01 = (t) => Math.min(1, Math.max(0, t))

function drawTicket(ticket) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * SCALE
  canvas.height = HEIGHT * SCALE
  const ctx = canvas.getContext('2d')
  const tear = (WIDTH - STUB) * SCALE
  ctx.fillStyle = '#fff1d8'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const band = document.createElement('canvas')
  band.width = 130
  band.height = canvas.height
  drawIkat(band.getContext('2d'), band.width, band.height, { seed: ticket.id, cell: 130 })
  ctx.drawImage(band, 0, 0)

  ctx.fillStyle = '#2a1230'
  ctx.textBaseline = 'alphabetic'
  const left = 185
  const width = tear - left - 50
  ctx.font = '500 30px "Golos Text Variable", sans-serif'
  ctx.fillText('SilsilaFilm', left, 90)
  let size = 84
  let lines
  do {
    ctx.font = `800 ${size}px "Unbounded Variable", sans-serif`
    lines = ['']
    for (const word of ticket.movieTitle.split(' ')) {
      const line = `${lines.at(-1)} ${word}`.trim()
      if (ctx.measureText(line).width > width && lines.at(-1)) lines.push(word)
      else lines[lines.length - 1] = line
    }
    size -= 4
  } while (size > 30 && (lines.length > 2 || lines.some((line) => ctx.measureText(line).width > width)))
  lines.forEach((line, i) => ctx.fillText(line, left, 200 + i * size * 1.25))
  ctx.font = '600 40px "Golos Text Variable", sans-serif'
  ctx.fillText(formatDateTime(ticket.startsAt), left, 445)
  ctx.font = '500 34px "Golos Text Variable", sans-serif'
  ctx.fillText(ticket.hallName, left, 495)
  ctx.fillStyle = '#b30f33'
  ctx.font = '700 38px "Unbounded Variable", sans-serif'
  ctx.fillText(ticket.code.slice(0, 8), left, 555)

  const middle = tear + (STUB * SCALE) / 2
  ctx.textAlign = 'center'
  for (const [label, value, y] of [['Ряд', ticket.row, 130], ['Место', ticket.seat, 365]]) {
    ctx.fillStyle = '#2a1230'
    ctx.font = '500 36px "Golos Text Variable", sans-serif'
    ctx.fillText(label, middle, y)
    ctx.fillStyle = '#b30f33'
    ctx.font = '800 130px "Unbounded Variable", sans-serif'
    ctx.fillText(value, middle, y + 135)
  }
  return canvas
}

function drawBack(seed) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * 200
  canvas.height = HEIGHT * 200
  drawIkat(canvas.getContext('2d'), canvas.width, canvas.height, { seed, cell: 200 })
  return canvas
}

/** Полоска бумаги с зубцами перфорации на линии отрыва. */
function outline(from, to, tearsRight) {
  const shape = new THREE.Shape()
  const [low, high] = [-HEIGHT / 2, HEIGHT / 2]
  const radius = 0.12
  const teeth = Math.round(HEIGHT / (NOTCH * 4))
  const step = HEIGHT / teeth
  const teethLine = (x, up) => {
    for (let i = 0; i < teeth; i++) {
      const y = up ? low + (i + 0.5) * step : high - (i + 0.5) * step
      shape.lineTo(x, y + (up ? -NOTCH : NOTCH))
      shape.absarc(x, y, NOTCH, up ? -Math.PI / 2 : Math.PI / 2, up ? Math.PI / 2 : -Math.PI / 2, true)
    }
  }
  if (tearsRight) {
    shape.moveTo(from + radius, low)
    shape.lineTo(to, low)
    teethLine(to, true)
    shape.lineTo(to, high)
    shape.lineTo(from + radius, high)
    shape.absarc(from, high, radius, 0, -Math.PI / 2, true)
    shape.lineTo(from, low + radius)
    shape.absarc(from, low, radius, Math.PI / 2, 0, true)
  } else {
    shape.moveTo(from, low)
    shape.lineTo(to - radius, low)
    shape.absarc(to, low, radius, Math.PI, Math.PI / 2, true)
    shape.lineTo(to, high - radius)
    shape.absarc(to, high, radius, -Math.PI / 2, -Math.PI, true)
    shape.lineTo(from, high)
    teethLine(from, false)
    shape.lineTo(from, low)
  }
  return shape
}

/** Живой билет: печатается, блестит, поворачивается за мышью. tear() отрывает корешок. */
export function createTicketScene(container, { ticket, isNew, calm }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.localClippingEnabled = true
  container.append(renderer.domElement)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40)
  const disposables = []
  const keep = (item) => (disposables.push(item), item)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = keep(pmrem.fromScene(room, 0.03)).texture
  scene.environmentIntensity = 0.42
  room.dispose()
  pmrem.dispose()
  const lamp = new THREE.PointLight('#ffd9a0', 15)
  lamp.position.set(2, 2.5, 4)
  scene.add(lamp)

  const texture = (canvas) => {
    const map = keep(new THREE.CanvasTexture(canvas))
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    return map
  }
  // Пока билет печатается, его часть внутри щели не видна.
  const slotY = 1.62
  const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99)
  const paper = (map) => keep(new THREE.MeshPhysicalMaterial({
    map, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, iridescence: 0.55, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 520],
    specularIntensity: 1, clippingPlanes: [cut],
  }))
  const front = paper(texture(drawTicket(ticket)))
  const back = paper(texture(drawBack(ticket.id)))
  const edge = keep(new THREE.MeshStandardMaterial({ color: '#e8d3b0', roughness: 0.9, clippingPlanes: [cut] }))

  const group = new THREE.Group()
  scene.add(group)
  function piece(from, to, tearsRight) {
    const shape = outline(from, to, tearsRight)
    const body = keep(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 10 }))
    const face = keep(new THREE.ShapeGeometry(shape, 10))
    const uv = face.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / WIDTH + 0.5, uv.getY(i) / HEIGHT + 0.5)
    const part = new THREE.Group()
    const add = (geometry, material, z) => {
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.z = z
      part.add(mesh)
      return mesh
    }
    add(body, edge, -0.015)
    add(face, front, 0.0165)
    const reverse = keep(face.clone())
    reverse.setIndex([...reverse.index.array].reverse())
    reverse.setAttribute('normal', new THREE.BufferAttribute(reverse.attributes.normal.array.map((v) => -v), 3))
    add(reverse, back, -0.0165)
    group.add(part)
    return part
  }
  piece(-WIDTH / 2, TEAR_X, true)
  const stub = piece(TEAR_X, WIDTH / 2, false)

  const slot = new THREE.Group()
  const metal = keep(new THREE.MeshStandardMaterial({ color: '#4a2f55', metalness: 0.85, roughness: 0.32 }))
  const box = keep(new THREE.BoxGeometry(1, 1, 1))
  const bar = new THREE.Mesh(box, metal)
  bar.scale.set(WIDTH + 0.7, 0.34, 0.6)
  bar.position.y = slotY + 0.16
  const glow = new THREE.Mesh(box, keep(new THREE.MeshBasicMaterial({ color: '#ffb520' })))
  glow.scale.set(WIDTH + 0.2, 0.025, 0.12)
  glow.position.y = slotY - 0.012
  slot.add(bar, glow)
  scene.add(slot)

  function resize() {
    const { clientWidth: width, clientHeight: height } = container
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(width, height)
    camera.aspect = width / height
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    camera.position.set(0, 0, Math.max(4.4 / (2 * tan), (WIDTH + 1.1) / (2 * tan * camera.aspect)))
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()

  const aim = { x: 0, y: 0 }
  const onMove = (event) => {
    const area = container.getBoundingClientRect()
    aim.x = THREE.MathUtils.clamp(((event.clientX - area.left) / area.width) * 2 - 1, -1.2, 1.2)
    aim.y = THREE.MathUtils.clamp(((event.clientY - area.top) / area.height) * 2 - 1, -1.2, 1.2)
  }
  addEventListener('pointermove', onMove)

  const PRINT = isNew && !calm ? 2.6 : 0
  const clock = new THREE.Timer()
  let time = 0
  let torn = null
  let onTorn = null
  renderer.setAnimationLoop((ms) => {
    clock.update(ms)
    const delta = THREE.MathUtils.clamp(clock.getDelta(), 0, 0.05)
    time += delta
    // Принтер тянет бумагу рывками.
    const steps = 9
    const raw = PRINT ? clamp01((time - 0.3) / PRINT) : 1
    const printed = Math.min(1, (Math.floor(raw * steps) + ease(clamp01((raw * steps % 1) * 1.8))) / steps)
    const free = PRINT ? clamp01((time - 0.3 - PRINT) / 1.5) : 1
    group.position.y = (1 - printed) * (HEIGHT + 0.75) + (free < 1 ? (1 - ease(free)) * 0.55 : 0)
    cut.constant = free > 0 ? 99 : slotY
    slot.position.y = ease(free) * 3
    slot.visible = PRINT > 0 && free < 1
    group.scale.setScalar(1 + 0.24 * ease(free))
    const sway = calm ? 0 : 1
    const spin = PRINT ? (1 - ease(free)) * Math.PI * 2 * (free > 0 ? 1 : 0) : 0
    const k = 1 - Math.exp(-delta * 6)
    const goalY = free * sway * (aim.x * 0.5 + Math.sin(time * 0.7) * 0.09)
    const goalX = free * sway * (aim.y * 0.32 + Math.cos(time * 0.55) * 0.05)
    group.userData.y = (group.userData.y ?? 0) + (goalY - (group.userData.y ?? 0)) * k
    group.rotation.y = group.userData.y - spin
    group.rotation.x += (goalX - group.rotation.x) * k
    lamp.position.x = 2 + aim.x * 3

    if (torn !== null) {
      torn += delta
      const pull = clamp01(torn / 0.45)
      const fall = Math.max(0, torn - 0.4)
      stub.position.set(pull * 0.16 + fall * 1.1, -fall * fall * 3.4, fall * 0.8)
      stub.rotation.set(0, pull * 0.35, -pull * 0.12 - fall * 1.5)
      if (torn > 1.25 && onTorn) {
        onTorn()
        onTorn = null
      }
    }
    renderer.render(scene, camera)
  })

  return {
    tear: () => new Promise((resolve) => {
      if (calm) return resolve()
      onTorn = resolve
      torn ??= 0
    }),
    destroy() {
      renderer.setAnimationLoop(null)
      observer.disconnect()
      removeEventListener('pointermove', onMove)
      disposables.forEach((item) => item.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
