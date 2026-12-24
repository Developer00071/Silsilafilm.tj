import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { createCastleWorld } from './worlds/castle.js'
import { createForest } from './worlds/forest.js'
import { createSpace } from './worlds/space.js'

const WORLDS = {
  forest: createForest,
  sakura: (options) => createForest({ ...options, sakura: true }),
  space: createSpace,
  castle: createCastleWorld,
}
const EYES = 1.65
const PORTAL = { width: 4.8, height: 2.7, z: 3.4 }

/** Экран, через который вошли: по ту сторону видны кресла зала. */
function createPortal(hallView) {
  const group = new THREE.Group()
  const texture = new THREE.CanvasTexture(hallView)
  texture.colorSpace = THREE.SRGBColorSpace
  // Снимок зала может быть любой формы, вписываем его с обрезкой.
  const ratio = hallView.width / hallView.height / (PORTAL.width / PORTAL.height)
  texture.repeat.set(Math.min(1, 1 / ratio), Math.min(1, ratio))
  texture.offset.set((1 - texture.repeat.x) / 2, (1 - texture.repeat.y) / 2)
  const view = new THREE.Mesh(new THREE.PlaneGeometry(PORTAL.width, PORTAL.height), new THREE.MeshBasicMaterial({ map: texture, fog: false, side: THREE.DoubleSide, color: new THREE.Color(1.5, 1.4, 1.3) }))
  const gold = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb84a').multiplyScalar(2.2), fog: false })
  const bar = (width, height, x, y) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.07), gold)
    mesh.position.set(x, y, 0)
    group.add(mesh)
  }
  bar(PORTAL.width + 0.14, 0.07, 0, PORTAL.height / 2)
  bar(PORTAL.width + 0.14, 0.07, 0, -PORTAL.height / 2)
  bar(0.07, PORTAL.height, PORTAL.width / 2, 0)
  bar(0.07, PORTAL.height, -PORTAL.width / 2, 0)
  const light = new THREE.PointLight('#ffb066', 9, 9, 1.8)
  light.position.z = -0.8
  group.add(view, light)
  return group
}

/**
 * Мир фильма: по нему можно ходить и осматриваться.
 * kind - forest, sakura, space или castle. hallView - canvas со снимком зала. onExit - зритель вернулся через экран.
 */
export function createWorldScene(container, { kind, hallView, calm, onExit, onReady }) {
  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  container.append(renderer.domElement)
  const canvas = renderer.domElement
  const uniforms = { uTime: { value: 0 }, uScale: { value: 700 } }
  const world = WORLDS[kind]({ uniforms })
  const { scene, height } = world
  const camera = new THREE.PerspectiveCamera(62, 1, 0.08, 420)

  const portal = createPortal(hallView)
  portal.position.set(0, height(0, PORTAL.z) + PORTAL.height / 2 + 0.35, PORTAL.z)
  scene.add(portal)

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), world.bloom, 0.65, 0.82)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  // На слабом компьютере сначала снижаем чёткость, потом убираем свечение.
  let quality = 2
  function resize() {
    const { clientWidth: width, clientHeight } = container
    if (!width || !clientHeight) return
    const ratio = Math.min(devicePixelRatio, [0.75, 1, 1.6][quality])
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, clientHeight)
    composer.setPixelRatio(ratio)
    composer.setSize(width, clientHeight)
    bloom.enabled = quality > 0
    camera.aspect = width / clientHeight
    camera.fov = camera.aspect < 1 ? 78 : 62
    camera.updateProjectionMatrix()
    uniforms.uScale.value = clientHeight * ratio
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()

  const place = { x: 0, z: PORTAL.z - 1.1, lift: 0, fall: 0 }
  const look = { yaw: 0, pitch: 0.05, toYaw: 0, toPitch: 0.05 }
  const speed = new THREE.Vector2()
  const goal = new THREE.Vector2()
  const keys = new Set()
  let drag = null
  let steps = 0
  const handlers = {
    pointerdown(event) {
      drag = { x: event.clientX, y: event.clientY }
      canvas.setPointerCapture(event.pointerId)
    },
    pointermove(event) {
      if (!drag) return
      look.toYaw += (event.clientX - drag.x) * 0.0042
      look.toPitch = THREE.MathUtils.clamp(look.toPitch + (event.clientY - drag.y) * 0.0036, -1.2, 1.35)
      drag = { x: event.clientX, y: event.clientY }
    },
    pointerup() { drag = null },
    pointercancel() { drag = null },
  }
  for (const [name, handler] of Object.entries(handlers)) canvas.addEventListener(name, handler)

  function walk(delta) {
    const has = (name) => (keys.has(name) ? 1 : 0)
    goal.set(has('right') - has('left'), has('forward') - has('back'))
    if (goal.lengthSq() > 1) goal.normalize()
    speed.lerp(goal.multiplyScalar(has('run') ? 6.5 : 3.4), 1 - Math.exp(-delta * 7))
    const [sin, cos] = [Math.sin(look.yaw), Math.cos(look.yaw)]
    const x = place.x + (speed.x * cos - speed.y * sin) * delta
    const z = place.z + (-speed.x * sin - speed.y * cos) * delta
    // Упёрлись в воду или край мира - скользим вдоль.
    const free = (nx, nz) => Math.hypot(nx, nz) < world.radius && world.canWalk(nx, nz)
    if (free(x, z)) Object.assign(place, { x, z })
    else if (free(x, place.z)) place.x = x
    else if (free(place.x, z)) place.z = z
    if (Math.abs(place.x) < PORTAL.width / 2 && place.z > PORTAL.z - 0.35 && place.z < PORTAL.z + 0.6) {
      place.z = PORTAL.z - 1.1
      onExit()
    }
    if (keys.has('jump') && place.lift === 0) place.fall = world.gravity < 5 ? 4.4 : 4.8
    place.fall -= world.gravity * delta
    place.lift = Math.max(0, place.lift + place.fall * delta)
    if (place.lift === 0) place.fall = 0
    if (!calm && place.lift === 0) steps += speed.length() * delta
  }

  const clock = new THREE.Timer()
  let ground = height(place.x, place.z)
  let slow = 0
  let frames = 0
  let isReady = false
  renderer.setAnimationLoop((ms) => {
    clock.update(ms)
    const real = THREE.MathUtils.clamp(clock.getDelta(), 0, 0.5)
    const delta = Math.min(real, 0.05)
    uniforms.uTime.value += calm ? delta * 0.35 : delta
    if (++frames > 40) {
      slow += (real - slow) * 0.04
      if (slow > 0.034 && quality > 0) {
        quality -= 1
        slow = 0
        frames = 0
        resize()
      }
    }
    const k = 1 - Math.exp(-delta * 11)
    look.yaw += (look.toYaw - look.yaw) * k
    look.pitch += (look.toPitch - look.pitch) * k
    walk(delta)
    ground += (height(place.x, place.z) - ground) * (1 - Math.exp(-delta * 9))
    camera.position.set(place.x, ground + EYES + place.lift + Math.sin(steps * 3.6) * 0.035, place.z)
    camera.rotation.set(look.pitch, look.yaw, 0, 'YXZ')
    world.update?.(uniforms.uTime.value, delta, calm)
    composer.render(delta)
    if (!isReady) {
      isReady = true
      onReady?.()
    }
  })

  return {
    /** name: forward, back, left, right, run, jump */
    press(name, isDown) {
      if (isDown) keys.add(name)
      else keys.delete(name)
    },
    release: () => keys.clear(),
    destroy() {
      renderer.setAnimationLoop(null)
      observer.disconnect()
      scene.traverse((object) => {
        object.geometry?.dispose()
        object.material?.map?.dispose()
        object.material?.dispose()
        if (object.isInstancedMesh) object.dispose()
      })
      composer.passes.forEach((pass) => pass.dispose?.())
      composer.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
