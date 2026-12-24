import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { COLORS } from './ikat.js'
import { drawPoster } from './poster.js'

const [WIDTH, HEIGHT] = [1.5, 2.25]
const LINK = 0.2 // шаг звеньев

/** Раскладка: фильмы отталкиваются, связанные притягиваются. Всегда одинаковая. */
function layout(count, links) {
  const points = Array.from({ length: count }, (_, i) => {
    const y = 1 - ((i + 0.5) / count) * 2
    const angle = i * 2.39996
    return new THREE.Vector3(Math.cos(angle) * Math.sqrt(1 - y * y), y * 0.6, Math.sin(angle) * Math.sqrt(1 - y * y)).multiplyScalar(6)
  })
  const delta = new THREE.Vector3()
  for (let round = 0; round < 260; round++) {
    const heat = 1 - round / 260
    const forces = points.map((point) => point.clone().multiplyScalar(-0.012))
    for (let i = 0; i < count; i++) for (let k = i + 1; k < count; k++) {
      delta.subVectors(points[i], points[k])
      const distance = Math.max(0.5, delta.length())
      delta.multiplyScalar(5.5 / distance ** 3)
      forces[i].add(delta)
      forces[k].sub(delta)
    }
    for (const { a, b } of links) {
      delta.subVectors(points[b], points[a])
      delta.multiplyScalar((delta.length() - 4) * 0.035 / Math.max(0.5, delta.length()))
      forces[a].add(delta)
      forces[b].sub(delta)
    }
    points.forEach((point, i) => point.add(forces[i].clampLength(0, 0.6 * heat + 0.05)))
  }
  return points
}

/**
 * Цепь фильмов: афиши висят в пространстве, между ними золотые звенья.
 * @param {(index: number) => void} options.onPick
 */
export function createChainScene(container, { movies, links, start, calm, onPick }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  container.append(renderer.domElement)
  const canvas = renderer.domElement
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(COLORS.ground)
  scene.fog = new THREE.Fog(COLORS.ground, 9, 26)
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 80)
  const disposables = []
  const keep = (item) => (disposables.push(item), item)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = keep(pmrem.fromScene(room, 0.04)).texture
  scene.environmentIntensity = 0.7
  room.dispose()
  pmrem.dispose()

  const points = layout(movies.length, links)
  const plane = keep(new THREE.PlaneGeometry(WIDTH, HEIGHT))
  const rim = keep(new THREE.BoxGeometry(WIDTH + 0.09, HEIGHT + 0.09, 0.05))
  const gold = keep(new THREE.MeshStandardMaterial({ color: '#d99a2b', metalness: 1, roughness: 0.28 }))
  const cards = movies.map((movie, index) => {
    const art = drawPoster(movie)
    const texture = keep(new THREE.CanvasTexture(art))
    if (movie.frameUrl) {
      const frame = new Image()
      frame.crossOrigin = 'anonymous'
      frame.onload = () => {
        const height = art.width * 1.02
        const scale = height / frame.naturalHeight
        art.getContext('2d').drawImage(frame, (art.width - frame.naturalWidth * scale) / 2, 0, frame.naturalWidth * scale, height)
        texture.needsUpdate = true
      }
      frame.src = movie.frameUrl
    }
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    const face = new THREE.Mesh(plane, keep(new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })))
    face.position.z = 0.03
    face.userData.index = index
    const card = new THREE.Group()
    card.add(new THREE.Mesh(rim, gold), face)
    card.position.copy(points[index])
    scene.add(card)
    return card
  })
  const faces = cards.map((card) => card.children[1])

  // Все звенья в одном InstancedMesh; звено помнит, какой связи принадлежит.
  const spots = []
  const axis = new THREE.Vector3(1, 0, 0)
  const curves = links.map(({ a, b }) => {
    const middle = points[a].clone().lerp(points[b], 0.5)
    middle.y -= points[a].distanceTo(points[b]) * 0.13
    return new THREE.QuadraticBezierCurve3(points[a], middle, points[b])
  })
  curves.forEach((curve, link) => {
    const count = Math.max(4, Math.round(curve.getLength() / LINK))
    const { a, b } = links[link]
    for (let i = 1; i < count; i++) {
      const point = curve.getPointAt(i / count)
      // Звенья начинаются у края афиши и не закрывают её.
      if (Math.min(point.distanceTo(points[a]), point.distanceTo(points[b])) < 1.15) continue
      spots.push({ link, t: i / count, point, tangent: curve.getTangentAt(i / count), twist: i % 2 })
    }
  })
  const ring = keep(new THREE.TorusGeometry(0.075, 0.021, 8, 20).scale(1.75, 1, 1))
  const chain = keep(new THREE.InstancedMesh(ring, keep(new THREE.MeshStandardMaterial({ color: '#fff', metalness: 1, roughness: 0.25 })), Math.max(1, spots.length)))
  chain.frustumCulled = false
  const dummy = new THREE.Object3D()
  const turn = new THREE.Quaternion()
  spots.forEach((spot, i) => {
    dummy.position.copy(spot.point)
    dummy.quaternion.setFromUnitVectors(axis, spot.tangent).multiply(turn.setFromAxisAngle(axis, spot.twist * Math.PI / 2))
    dummy.updateMatrix()
    chain.setMatrixAt(i, dummy.matrix)
    chain.setColorAt(i, new THREE.Color('#d99a2b'))
  })
  if (!spots.length) chain.visible = false
  scene.add(chain)

  const dustGeometry = keep(new THREE.BufferGeometry())
  dustGeometry.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 1200 }, () => (Math.random() - 0.5) * 40), 3))
  scene.add(new THREE.Points(dustGeometry, keep(new THREE.PointsMaterial({ color: COLORS.saffron, size: 0.03, transparent: true, opacity: 0.6, depthWrite: false }))))

  let current = start
  let flight = null
  const focus = points[start].clone()
  // Выбираем сторону, с которой соседи видны по бокам и позади выбранного фильма.
  function bestYaw(index) {
    const near = links.flatMap(({ a, b }) => (a === index ? [points[b]] : b === index ? [points[a]] : []))
    let best = 0
    let bestScore = -Infinity
    for (let i = 0; i < 36; i++) {
      const yaw = (i / 36) * Math.PI * 2
      let score = 0
      for (const point of near) {
        const [x, z] = [point.x - points[index].x, point.z - points[index].z]
        const behind = -(x * Math.sin(yaw) + z * Math.cos(yaw))
        const aside = Math.abs(x * Math.cos(yaw) - z * Math.sin(yaw))
        score += Math.min(aside, 3) - Math.max(0, aside - 3.6) * 2 - Math.max(0, -behind) * 2.5
      }
      if (score > bestScore) [best, bestScore] = [yaw, score]
    }
    return best
  }
  const view = { yaw: bestYaw(start), pitch: 0.08 }
  const aim = { ...view }
  let distance = 6
  const face = (index) => {
    const goal = bestYaw(index)
    aim.yaw += THREE.MathUtils.euclideanModulo(goal - aim.yaw + Math.PI, Math.PI * 2) - Math.PI
    aim.pitch = 0.08
  }
  function flyTo(index) {
    if (index === current) return
    const link = links.findIndex(({ a, b }) => (a === current && b === index) || (b === current && a === index))
    const from = focus.clone()
    // По связи камера летит вдоль цепи, иначе напрямую.
    const isForward = link >= 0 && links[link].a === current
    const path = link >= 0 ? (t) => curves[link].getPointAt(isForward ? t : 1 - t) : (t) => from.clone().lerp(points[index], t)
    flight = { path, from, time: 0, duration: calm ? 0.001 : 1.9 }
    current = index
    face(index)
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = container
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(width, height)
    camera.aspect = width / height
    distance = 7.4 * Math.max(1, 0.9 / camera.aspect)
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  let drag = null
  let moved = false
  let hovered = null
  const pick = (event) => {
    const area = canvas.getBoundingClientRect()
    pointer.set(((event.clientX - area.left) / area.width) * 2 - 1, 1 - ((event.clientY - area.top) / area.height) * 2)
    raycaster.setFromCamera(pointer, camera)
    return raycaster.intersectObjects(faces)[0]?.object.userData.index ?? null
  }
  const handlers = {
    pointerdown(event) {
      drag = { x: event.clientX, y: event.clientY }
      moved = false
      canvas.setPointerCapture(event.pointerId)
    },
    pointermove(event) {
      if (!drag) {
        hovered = event.pointerType === 'mouse' ? pick(event) : null
        canvas.style.cursor = hovered === null ? 'grab' : 'pointer'
        return
      }
      const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y]
      if (Math.abs(dx) + Math.abs(dy) > 5) moved = true
      if (!moved) return
      aim.yaw -= dx * 0.006
      aim.pitch = THREE.MathUtils.clamp(aim.pitch + dy * 0.004, -0.9, 0.9)
      drag = { x: event.clientX, y: event.clientY }
    },
    pointerup(event) {
      drag = null
      const index = moved ? null : pick(event)
      if (index !== null) onPick(index)
    },
    pointercancel() { drag = null },
    pointerleave() { hovered = null },
  }
  for (const [name, handler] of Object.entries(handlers)) canvas.addEventListener(name, handler)

  const clock = new THREE.Timer()
  const colour = new THREE.Color()
  const [dim, bright, spark] = [new THREE.Color('#6d4a22'), new THREE.Color('#ffb520'), new THREE.Color('#fff6dc')]
  let time = 0
  renderer.setAnimationLoop((ms) => {
    clock.update(ms)
    const delta = THREE.MathUtils.clamp(clock.getDelta(), 0, 0.05)
    if (!calm) time += delta
    let lift = 0
    if (flight) {
      flight.time += delta
      const t = Math.min(1, flight.time / flight.duration)
      const s = THREE.MathUtils.smootherstep(t, 0, 1)
      focus.copy(flight.path(s))
      // Начало пути совпадает с тем, где была камера, даже если полёт прервали.
      if (t < 0.3) focus.lerp(flight.from, 1 - t / 0.3)
      lift = Math.sin(t * Math.PI)
      if (t >= 1) flight = null
    }
    const k = 1 - Math.exp(-delta * 3.4)
    view.yaw += (aim.yaw - view.yaw) * k
    view.pitch += (aim.pitch - view.pitch) * k
    const sway = calm ? 0 : Math.sin(time * 0.35) * 0.09
    const radius = distance + lift * 2.4
    camera.position.set(
      focus.x + Math.sin(view.yaw + sway) * Math.cos(view.pitch) * radius,
      focus.y + Math.sin(view.pitch) * radius,
      focus.z + Math.cos(view.yaw + sway) * Math.cos(view.pitch) * radius)
    camera.lookAt(focus)

    cards.forEach((card, i) => {
      card.quaternion.slerp(camera.quaternion, 1 - Math.exp(-delta * 5))
      const goal = i === current ? 1.12 : i === hovered ? 1.08 : 0.86
      card.scale.setScalar(card.scale.x + (goal - card.scale.x) * (1 - Math.exp(-delta * 7)))
      card.position.y = points[i].y + (calm ? 0 : Math.sin(time * 0.8 + i * 1.7) * 0.05)
    })
    // От выбранного фильма по цепи бегут огоньки.
    spots.forEach((spot, i) => {
      const { a, b } = links[spot.link]
      const isActive = a === current || b === current
      colour.copy(isActive ? bright : dim)
      if (isActive && !calm) {
        const along = b === current ? 1 - spot.t : spot.t
        colour.lerp(spark, Math.max(0, 1 - Math.abs(along - (time * 0.42) % 1.3) * 9)).multiplyScalar(1 + 1.5 * Math.max(0, 1 - Math.abs(along - (time * 0.42) % 1.3) * 9))
      }
      chain.setColorAt(i, colour)
    })
    if (chain.instanceColor) chain.instanceColor.needsUpdate = true
    renderer.render(scene, camera)
  })

  return {
    flyTo,
    destroy() {
      renderer.setAnimationLoop(null)
      observer.disconnect()
      disposables.forEach((item) => item.dispose())
      renderer.dispose()
      canvas.remove()
    },
  }
}
