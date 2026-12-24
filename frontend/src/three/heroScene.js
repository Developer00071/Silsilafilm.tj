import * as THREE from 'three'
import { COLORS, ikatGlsl } from './ikat.js'
import { drawPoster } from './poster.js'

// Лента идёт по неподвижной спирали, а кадры скользят вдоль неё.
const RADIUS = 3.1
const PITCH = 3.5          // высота одного витка
const TURNS = 3.2
const FLARE = 0.05         // к концам спираль раскрывается и уходит за край экрана
const BAND = 1.75          // ширина ленты
const FRAME_WIDTH = 2.05
const FRAME_HEIGHT = 1.24
const FRAME_GAP = 0.14
const HALF_LENGTH = Math.PI * TURNS * RADIUS
const STEP = FRAME_WIDTH + FRAME_GAP
const FRAME_COUNT = Math.floor((HALF_LENGTH * 2) / STEP)
const LOOP = FRAME_COUNT * STEP

const helixGlsl = /* glsl */ `
  uniform float uTime;
  vec3 helix(float s, float across, float lift, out vec3 normalOut) {
    float a = s / ${RADIUS.toFixed(3)};
    float r = ${RADIUS.toFixed(3)} + ${FLARE.toFixed(3)} * a * a + lift;
    float wave = sin(s * 0.55 + uTime * 0.7) * 0.07;
    vec3 outward = vec3(sin(a), 0.0, cos(a));
    float lean = sin(s * 0.3 - uTime * 0.5) * 0.12;
    vec3 up = normalize(vec3(0.0, 1.0, 0.0) + outward * lean);
    normalOut = normalize(outward - vec3(0.0, lean, 0.0));
    return outward * (r + wave) + vec3(0.0, a * ${(PITCH / (2 * Math.PI)).toFixed(4)}, 0.0) + up * across;
  }
`

const fogGlsl = /* glsl */ `
  uniform float uFar; // насколько камера дальше обычного (узкий экран)
  vec3 ground = vec3(0.0110, 0.0040, 0.0160);
  vec3 fade(vec3 c, float depth) { return mix(c, ground, smoothstep(9.0, 17.5, depth - uFar) * 0.86); }
`

/** Та же формула, что в helixGlsl, но без волны: нужна для попадания мышью. */
function helixPoint(s, across, target) {
  const a = s / RADIUS
  const r = RADIUS + FLARE * a * a
  return target.set(Math.sin(a) * r, (a * PITCH) / (2 * Math.PI) + across, Math.cos(a) * r)
}

function wordTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 420
  const ctx = canvas.getContext('2d')
  let size = 380
  do ctx.font = `900 ${size -= 6}px "Unbounded Variable", sans-serif`
  while (ctx.measureText('SILSILA').width > 1980)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.fillText('SILSILA', 1024, 222)
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 8
  return texture
}

const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const clamp01 = (t) => Math.min(1, Math.max(0, t))

/**
 * @param {object} options
 * @param {boolean} options.intro   показать занавес
 * @param {boolean} options.calm    пользователь просил меньше движения
 * @param {(movie|null) => void} options.onHover
 * @param {(movie) => void} options.onPick
 */
export function createHeroScene(container, { movies, intro, calm, onHover, onPick, onOpen }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(COLORS.ground)
  container.append(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60)
  const world = new THREE.Group()
  // Полвитка поворота: спереди в центре остаётся просвет для слова.
  world.rotation.set(0, Math.PI, -0.13)
  scene.add(world)

  const time = { value: 0 }
  const far = { value: 0 }
  const disposables = []
  const keep = (item) => (disposables.push(item), item)

  // Плёнка: снаружи тёмная с перфорацией, изнутри - шёлк.
  const filmGeometry = keep(new THREE.PlaneGeometry(1, 1, 420, 6))
  const flow = { value: 0 }
  const film = new THREE.Mesh(filmGeometry, keep(new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: time, uFlow: flow, uFar: far },
    vertexShader: /* glsl */ `
      ${helixGlsl}
      varying vec2 vBand; varying vec3 vNormal2; varying vec3 vView;
      void main() {
        float s = position.x * ${(HALF_LENGTH * 2).toFixed(3)};
        vec3 n;
        vec3 p = helix(s, position.y * ${BAND.toFixed(3)}, 0.0, n);
        vBand = vec2(s, position.y);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vNormal2 = normalMatrix * n; vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFlow;
      varying vec2 vBand; varying vec3 vNormal2; varying vec3 vView;
      ${ikatGlsl} ${fogGlsl}
      void main() {
        float s = vBand.x - uFlow;
        vec2 hole = abs(vec2(fract(s / 0.27) - 0.5, (abs(vBand.y) - 0.43) * 6.4));
        if (hole.x < 0.24 && hole.y < 0.24) discard;
        vec3 view = normalize(vView);
        float facing = dot(normalize(vNormal2), view);
        float rim = pow(1.0 - abs(facing), 3.0);
        vec3 c;
        if (facing > 0.0) {
          c = vec3(0.030, 0.012, 0.034) + rim * vec3(1.0, 0.46, 0.014) * 0.5;
          c += pow(max(facing, 0.0), 24.0) * vec3(0.06, 0.03, 0.05);
        } else {
          c = ikat(vec2(s * 0.62, vBand.y * 1.08 + 0.5)) * (0.2 + 0.55 * abs(facing));
          c += rim * vec3(1.0, 0.7, 0.4) * 0.25;
        }
        gl_FragColor = vec4(fade(c, length(vView)), 1.0);
        #include <colorspace_fragment>
      }`,
  })))
  film.frustumCulled = false
  world.add(film)

  // Кадры: сначала нарисованная афиша, затем настоящий постер, если сервер картинок разрешает.
  const textures = movies.map((movie) => {
    const texture = keep(new THREE.CanvasTexture(drawPoster(movie)))
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    return texture
  })
  // У афиши название внизу, у настоящего постера интереснее середина.
  const shifts = movies.map(() => ({ value: 0 }))
  const frameGeometry = keep(new THREE.PlaneGeometry(FRAME_WIDTH, FRAME_HEIGHT, 24, 1))
  const frames = Array.from({ length: FRAME_COUNT }, (_, index) => {
    const movieIndex = index % movies.length
    const uniforms = {
      uTime: time, uMap: { value: textures[movieIndex] }, uOffset: { value: 0 }, uActive: { value: 0 }, uShift: shifts[movieIndex], uFar: far,
    }
    const mesh = new THREE.Mesh(frameGeometry, keep(new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        ${helixGlsl}
        uniform float uOffset, uActive;
        varying vec2 vUv; varying vec3 vNormal2; varying vec3 vView;
        void main() {
          vec3 n;
          float grow = 1.0 + uActive * 0.13;
          vec3 p = helix(uOffset + position.x * grow, position.y * grow, 0.015 + uActive * 0.3, n);
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vNormal2 = normalMatrix * n; vView = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform float uActive, uShift;
        varying vec2 vUv; varying vec3 vNormal2; varying vec3 vView;
        ${fogGlsl}
        void main() {
          // Постер вертикальный, кадр горизонтальный: видна только полоса постера.
          vec2 uv = vec2(vUv.x, vUv.y * ${(FRAME_HEIGHT / FRAME_WIDTH * (400 / 600)).toFixed(4)} + uShift);
          vec3 c = texture2D(uMap, uv).rgb;
          float facing = max(dot(normalize(vNormal2), normalize(vView)), 0.0);
          c *= 0.36 + 0.72 * facing + uActive * 0.25;
          c += pow(facing, 40.0) * 0.05;
          gl_FragColor = vec4(fade(c, length(vView)), 1.0);
          #include <colorspace_fragment>
        }`,
    })))
    mesh.frustumCulled = false
    mesh.userData = { index, movie: movies[movieIndex], uniforms }
    world.add(mesh)
    return mesh
  })

  // Слово стоит на оси спирали: виток проходит и за ним, и перед ним.
  const wordMap = keep(wordTexture())
  const word = new THREE.Group()
  const wordGeometry = keep(new THREE.PlaneGeometry(6.2, 6.2 * (420 / 2048)))
  const LAYERS = 14
  for (let i = 0; i < LAYERS; i++) {
    const front = i === LAYERS - 1
    const layer = new THREE.Mesh(wordGeometry, keep(new THREE.MeshBasicMaterial({
      alphaMap: wordMap, alphaTest: 0.5, side: THREE.DoubleSide,
      color: front ? COLORS.cream : new THREE.Color(COLORS.crimson).lerp(new THREE.Color(COLORS.saffron), i / LAYERS),
    })))
    layer.position.z = (i - LAYERS) * 0.026
    word.add(layer)
  }
  word.position.set(0.12, -0.12, 0.4)
  word.rotation.z = -0.02
  scene.add(word)

  // Пыль в луче проектора.
  const DUST = 260
  const dustPositions = new Float32Array(DUST * 3).map((_, i) => (Math.random() - 0.5) * [18, 10, 12][i % 3])
  const dustGeometry = keep(new THREE.BufferGeometry())
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))
  const dust = new THREE.Points(dustGeometry, keep(new THREE.PointsMaterial({
    color: COLORS.saffron, size: 0.028, transparent: true, opacity: 0.55, depthWrite: false,
  })))
  scene.add(dust)

  // Занавес висит прямо перед камерой. После открытия складки остаются по краям сцены.
  const curtain = new THREE.Group()
  const open = { value: intro ? 0 : 1 }
  const curtainUniforms = { uTime: time, uOpen: open, uHalf: { value: 1 }, uHeight: { value: 1 } }
  const curtainGeometry = keep(new THREE.PlaneGeometry(1, 1, 260, 40))
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(curtainGeometry, keep(new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...curtainUniforms, uSide: { value: side } },
      vertexShader: /* glsl */ `
        uniform float uTime, uOpen, uSide, uHalf, uHeight;
        varying vec2 vCloth; varying float vSlope; varying float vFold;
        void main() {
          float u = position.x + 0.5;             // 0 - край сцены, 1 - середина
          float v = position.y + 0.5;
          // Низ ткани отстаёт от верха, пока занавес едет.
          float lag = (1.0 - v) * sin(uOpen * 3.14159) * 0.2;
          float o = clamp(uOpen - lag, 0.0, 1.0);
          float width = mix(1.04, 0.1, o);
          float depth = mix(0.035, 0.085, o);
          float phase = u * 62.0 + sin(v * 3.0 + uTime * 0.6) * 0.5;
          float fold = sin(phase) + 0.35 * sin(phase * 2.3 + 1.0);
          vSlope = cos(phase); vFold = fold;
          vCloth = vec2(u * 5.0, v * 5.0);
          vec3 p = vec3(uSide * uHalf * (1.0 - u * width), position.y * uHeight * 1.05, fold * depth);
          p.x += sin(v * 5.0 + uTime) * 0.01 * u;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uSide, uOpen;
        varying vec2 vCloth; varying float vSlope; varying float vFold;
        ${ikatGlsl}
        void main() {
          vec3 c = ikat(vCloth);
          float light = 0.40 + 0.34 * vSlope * -uSide + 0.26 * vFold;
          float silk = pow(clamp(0.5 + 0.5 * vFold, 0.0, 1.0), 6.0) * 0.18;
          c = c * max(light, 0.05) * 1.25 + silk * vec3(1.0, 0.8, 0.55);
          c *= mix(1.0, 0.5, uOpen) * (0.55 + 0.45 * smoothstep(0.0, 2.6, vCloth.y));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    })))
    panel.frustumCulled = false
    curtain.add(panel)
  }
  curtain.position.z = -2
  camera.add(curtain)
  scene.add(camera)

  const pointer = { x: 0, y: 0, inside: false, down: null, moved: false }
  let distance = 11
  let velocity = 0
  let scroll = 0

  function resize() {
    const { clientWidth: width, clientHeight: height } = container
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, width < 700 ? 1.75 : 2))
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    // Слово должно помещаться и на узком экране.
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    distance = Math.max(10.6, 7.3 / (2 * tan * camera.aspect))
    far.value = distance - 10.6
    curtainUniforms.uHalf.value = 2 * tan * camera.aspect * 1.02
    curtainUniforms.uHeight.value = 2 * 2 * tan
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()

  const corners = Array.from({ length: 4 }, () => new THREE.Vector3())
  function frameAtPointer() {
    if (!pointer.inside || open.value < 0.8) return null
    let best = null
    let bestDepth = Infinity
    for (const frame of frames) {
      const offset = frame.userData.uniforms.uOffset.value
      const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
      corners.forEach((corner, i) => {
        helixPoint(offset + (signs[i][0] * FRAME_WIDTH) / 2, (signs[i][1] * FRAME_HEIGHT) / 2, corner)
        corner.applyMatrix4(world.matrixWorld).project(camera)
      })
      // Обход против часовой стрелки означает лицевую сторону.
      const isInside = corners.every((a, i) => {
        const b = corners[(i + 1) % 4]
        return (b.x - a.x) * (pointer.y - a.y) - (b.y - a.y) * (pointer.x - a.x) > 0
      })
      if (isInside && corners[0].z < bestDepth && corners[0].z < 1) {
        best = frame
        bestDepth = corners[0].z
      }
    }
    return best
  }

  let hovered = null
  const canvas = renderer.domElement
  const locate = (event) => {
    const box = canvas.getBoundingClientRect()
    pointer.x = ((event.clientX - box.left) / box.width) * 2 - 1
    pointer.y = 1 - ((event.clientY - box.top) / box.height) * 2
    pointer.inside = true
  }
  const listeners = {
    pointermove(event) {
      locate(event)
      if (pointer.down === null) return
      const delta = event.clientX - pointer.down
      if (Math.abs(delta) > 4) pointer.moved = true
      velocity += delta * 0.012
      pointer.down = event.clientX
    },
    pointerdown(event) {
      locate(event)
      pointer.down = event.clientX
      pointer.moved = false
    },
    pointerup() { pointer.down = null },
    pointercancel() { pointer.down = null },
    pointerleave() { pointer.inside = false; pointer.down = null },
    click(event) {
      locate(event)
      const frame = !pointer.moved && frameAtPointer()
      if (frame) onPick(frame.userData.movie)
    },
  }
  for (const [name, handler] of Object.entries(listeners)) canvas.addEventListener(name, handler)
  const onScroll = () => { scroll = clamp01(window.scrollY / container.clientHeight) }
  addEventListener('scroll', onScroll, { passive: true })

  const cameraTarget = new THREE.Vector3()
  const clock = new THREE.Timer()
  let elapsed = 0
  let opened = !intro
  let visible = true

  function render(now) {
    clock.update(now)
    const delta = Math.min(clock.getDelta(), 0.05)
    elapsed += delta
    if (!calm) time.value += delta

    if (intro && open.value < 1) open.value = easeInOut(clamp01((elapsed - 0.9) / 2.6))
    if (!opened && open.value > 0.35) {
      opened = true
      onOpen?.()
    }

    velocity *= 0.92
    // При открытии лента проносится и постепенно замедляется.
    const rush = calm ? 0 : Math.max(0, 1 - Math.max(0, elapsed - 1.4) / 3.2) ** 2 * (intro ? 5 : 1.5)
    flow.value += delta * ((calm || hovered ? 0 : 0.32) + rush) + velocity * delta * 6
    for (const frame of frames) {
      const { index, uniforms } = frame.userData
      uniforms.uOffset.value = THREE.MathUtils.euclideanModulo(index * STEP + flow.value + LOOP / 2, LOOP) - LOOP / 2
      const isActive = frame === hovered ? 1 : 0
      uniforms.uActive.value += (isActive - uniforms.uActive.value) * Math.min(1, delta * 9)
    }

    const sway = calm ? 0 : 1
    const arrive = 1 - easeInOut(clamp01((elapsed - 0.9) / 3.2))
    cameraTarget.set(
      pointer.x * 1.1 * sway,
      0.35 + pointer.y * 0.6 * sway - scroll * 2.2,
      distance + (intro && !calm ? arrive * 5 : 0) - scroll * 3.5,
    )
    camera.position.lerp(cameraTarget, elapsed < 0.1 ? 1 : Math.min(1, delta * 3.2))
    camera.lookAt(0, -0.45 - scroll * 1.6, 0)
    word.rotation.y = calm ? 0 : pointer.x * 0.16 + Math.sin(time.value * 0.4) * 0.05
    word.rotation.x = calm ? 0 : -pointer.y * 0.08
    dust.rotation.y = time.value * 0.02
    scene.updateMatrixWorld()

    const next = pointer.down === null ? frameAtPointer() : null
    if (next !== hovered) {
      hovered = next
      canvas.style.cursor = hovered ? 'pointer' : 'grab'
      onHover(hovered?.userData.movie ?? null)
    }
    renderer.render(scene, camera)
  }
  // Не тратим батарею, когда сцена прокручена за экран.
  const visibility = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === visible) return
    visible = entry.isIntersecting
    renderer.setAnimationLoop(visible ? render : null)
  })
  visibility.observe(container)
  renderer.setAnimationLoop(render)

  let destroyed = false
  movies.forEach((movie, i) => {
    if (!movie.posterUrl) return
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => {
      if (destroyed) return
      textures[i].dispose()
      textures[i].image = image
      textures[i].needsUpdate = true
      shifts[i].value = 0.42
    }
    image.src = movie.posterUrl
  })

  return () => {
    destroyed = true
    renderer.setAnimationLoop(null)
    observer.disconnect()
    visibility.disconnect()
    removeEventListener('scroll', onScroll)
    disposables.forEach((item) => item.dispose())
    renderer.dispose()
    canvas.remove()
  }
}
