import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// Кинозал в метрах. Экран в стороне -z, ряд 1 у экрана.
const SEAT = 1.02
const ROW = 2.05
const RISE = 0.42
const AISLE = 1.9
const FIRST_ROW_Z = 0
const SCREEN = { width: 9.6, height: 5.4, y: 3.5, z: -6.4 }

export const SEAT_COLORS = {
  free: new THREE.Color('#5a1216'), taken: new THREE.Color('#120d0e'), hover: new THREE.Color('#a83236'), chosen: new THREE.Color('#ffab1f'),
}

function noiseField(size, cells, seed) {
  // Ячейки Вороного с повтором по краям: рисунок натуральной кожи.
  let s = seed
  const random = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const points = Array.from({ length: cells * cells }, () => [random(), random()])
  const field = new Float32Array(size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cells
      const v = (y / size) * cells
      let near = 9
      let next = 9
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const cx = Math.floor(u) + i
        const cy = Math.floor(v) + j
        const p = points[((cy + cells) % cells) * cells + ((cx + cells) % cells)]
        const d = Math.hypot(cx + p[0] - u, cy + p[1] - v)
        if (d < near) { next = near; near = d } else if (d < next) next = d
      }
      field[y * size + x] = Math.min(1, (next - near) * 2.4)
    }
  }
  return field
}

function normalMap(field, size, strength) {
  const data = new Uint8Array(size * size * 4)
  const at = (x, y) => field[((y + size) % size) * size + ((x + size) % size)]
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength
    const ny = (at(x, y - 1) - at(x, y + 1)) * strength
    const length = Math.hypot(nx, ny, 1)
    data.set([(nx / length * 0.5 + 0.5) * 255, (ny / length * 0.5 + 0.5) * 255, (1 / length * 0.5 + 0.5) * 255, 255], (y * size + x) * 4)
  }
  const texture = new THREE.DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

function fabricTexture(base, spread, streak) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(256, 256)
  for (let i = 0; i < 256 * 256; i++) {
    const weave = streak ? ((i % 256) % 3 === 0 ? -spread * 0.6 : 0) : 0
    const n = (Math.random() - 0.5) * spread + weave
    image.data.set([base[0] + n, base[1] + n, base[2] + n, 255], i * 4)
  }
  ctx.putImageData(image, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** Набивная подушка: скруглённый короб, выпуклый к зрителю, со складками у швов. */
function pad({ size: [w, h, d], at: [x, y, z], radius = 0.05, bulge = 0.03, crease = 0, tilt = 0, detail = 10, shade = 1 }) {
  const geometry = new THREE.BoxGeometry(2, 2, 2, detail, detail, 5)
  const position = geometry.attributes.position
  const half = new THREE.Vector3(w, h, d).multiplyScalar(0.5)
  const r = Math.min(radius, half.x * 0.98, half.y * 0.98, half.z * 0.98)
  const p = new THREE.Vector3()
  const core = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    const unit = p.clone()
    // Сгущаем сетку к краям, чтобы скругление было гладким.
    p.set(Math.sin(p.x * Math.PI / 2), Math.sin(p.y * Math.PI / 2), Math.sin(p.z * Math.PI / 2)).multiply(half)
    core.copy(p).clamp(half.clone().subScalar(r).negate(), half.clone().subScalar(r))
    p.sub(core)
    if (p.lengthSq() > 0) p.normalize().multiplyScalar(r)
    p.add(core)
    const dome = Math.cos(unit.x * 1.45) * Math.cos(unit.y * 1.45)
    p.z += Math.sign(unit.z) * Math.abs(unit.z) * bulge * dome
    p.y += Math.sign(unit.y) * Math.abs(unit.y) * bulge * 0.35 * Math.cos(unit.x * 1.45) * Math.cos(unit.z * 1.45)
    if (crease) p.z += -Math.abs(Math.sin(p.x * 33 + Math.sin(p.x * 11) * 1.4)) * crease * Math.abs(unit.y) ** 5 * Math.abs(unit.z)
    position.setXYZ(i, p.x, p.y, p.z)
  }
  // Общие вершины сглаживаются, UV берём по направлению грани.
  geometry.deleteAttribute('uv')
  geometry.deleteAttribute('normal')
  const smooth = weld(geometry)
  smooth.rotateX(tilt)
  smooth.translate(x, y, z)
  smooth.computeVertexNormals()
  return finish(smooth, shade)
}

function weld(geometry) {
  const { position } = geometry.attributes
  const seen = new Map()
  const vertices = []
  const remap = []
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e5)).join()
    if (!seen.has(key)) {
      seen.set(key, vertices.length / 3)
      vertices.push(position.getX(i), position.getY(i), position.getZ(i))
    }
    remap.push(seen.get(key))
  }
  const result = new THREE.BufferGeometry()
  result.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  result.setIndex([...geometry.index.array].map((i) => remap[i]))
  return result
}

function finish(indexed, shade) {
  const geometry = indexed.toNonIndexed()
  const { position, normal } = geometry.attributes
  const uv = new Float32Array(position.count * 2)
  const color = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i += 3) {
    const n = [0, 0, 0]
    for (let k = 0; k < 3; k++) {
      n[0] += Math.abs(normal.getX(i + k)); n[1] += Math.abs(normal.getY(i + k)); n[2] += Math.abs(normal.getZ(i + k))
    }
    const axis = n.indexOf(Math.max(...n))
    for (let k = i; k < i + 3; k++) {
      const p = [position.getX(k), position.getY(k), position.getZ(k)]
      uv.set(axis === 0 ? [p[2], p[1]] : axis === 1 ? [p[0], p[2]] : [p[0], p[1]], k * 2)
      // Простая тень в вершинах: чем ниже и глубже, тем темнее.
      const ao = shade * (0.42 + 0.58 * THREE.MathUtils.smoothstep(p[1], 0.05, 0.75))
      color.set([ao, ao, ao], k * 3)
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3))
  return geometry
}

function reclinerGeometry() {
  const lean = 0.2
  const back = (y, h, d = 0.17) => pad({ size: [0.66, h, d], at: [0, y, 0.3 + (y - 0.6) * lean], tilt: lean * 0.95, radius: 0.06, bulge: 0.042, crease: 0.014 })
  return mergeGeometries([
    back(0.68, 0.22), back(0.885, 0.21), back(1.085, 0.21), back(1.29, 0.23, 0.2),
    // задняя панель, которую видит следующий ряд
    pad({ size: [0.72, 1.0, 0.1], at: [0, 0.86, 0.42], tilt: lean, radius: 0.045, bulge: 0.02, crease: 0.006 }),
    pad({ size: [0.67, 0.2, 0.62], at: [0, 0.47, -0.04], radius: 0.075, bulge: 0.02, detail: 12 }),
    pad({ size: [0.65, 0.16, 0.13], at: [0, 0.34, -0.37], radius: 0.055, bulge: 0.03, crease: 0.01 }),
    pad({ size: [0.65, 0.17, 0.12], at: [0, 0.185, -0.36], radius: 0.05, bulge: 0.03, crease: 0.01 }),
  ])
}

function frameGeometry() {
  const parts = []
  for (const side of [-1, 1]) {
    parts.push(pad({ size: [0.17, 0.56, 0.8], at: [side * 0.425, 0.32, 0.02], radius: 0.03, bulge: 0.004, detail: 6 }))
    parts.push(pad({ size: [0.185, 0.07, 0.82], at: [side * 0.425, 0.63, 0], radius: 0.034, bulge: 0.004, detail: 6 }))
  }
  parts.push(pad({ size: [0.7, 0.14, 0.6], at: [0, 0.09, 0], radius: 0.02, bulge: 0, detail: 3 }))
  return mergeGeometries(parts)
}

const glowVertex = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
// Свет бра на стене: два конуса, вверх и вниз.
const sconceFragment = /* glsl */ `
  uniform float uHouse; uniform vec3 uWarm; varying vec2 vUv;
  float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(2.4, 5.0);
    float v = max(abs(p.y) - 0.16, 0.0);
    float cone = 0.07 + v * 0.52 - v * v * 0.035;
    float edge = smoothstep(cone, cone * 0.52, abs(p.x));
    float light = step(0.16, abs(p.y)) * edge * exp(-v * 1.25) * 1.5;
    light += 0.10 * exp(-length(p * vec2(1.2, 0.75)) * 1.7);
    light *= smoothstep(0.5, 0.36, abs(vUv.y - 0.5)) * smoothstep(0.5, 0.4, abs(vUv.x - 0.5));
    light *= 0.93 + 0.14 * grain(floor(vUv * vec2(180.0, 380.0)));
    gl_FragColor = vec4(uWarm * vec3(1.0, 0.77, 0.52) * light * uHouse, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
// Пятна от потолочных светильников на стене у экрана.
const scallopFragment = /* glsl */ `
  uniform float uHouse; uniform vec3 uWarm; varying vec2 vUv;
  void main() {
    vec2 p = vec2((vUv.x - 0.5) * 2.0, 1.0 - vUv.y);
    float light = smoothstep(0.1 + p.y * 0.9, 0.0, abs(p.x)) * exp(-p.y * 2.7) * smoothstep(0.0, 0.03, p.y) * smoothstep(1.0, 0.6, p.y);
    gl_FragColor = vec4(uWarm * vec3(1.0, 0.8, 0.58) * light * 0.34 * uHouse, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

/** Строит зал. Рендерер нужен для отражений окружения. */
export function createHall(renderer, { rows, seatsPerRow }) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.95
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#060405')
  const disposables = []
  const keep = (item) => (disposables.push(item), item)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = keep(pmrem.fromScene(room, 0.05)).texture
  room.dispose()
  pmrem.dispose()

  const blockWidth = seatsPerRow * SEAT
  const width = Math.max(blockWidth + AISLE * 2, SCREEN.width + 2.6)
  const back = FIRST_ROW_Z + (rows - 1) * ROW + 2.6
  const front = SCREEN.z - 0.25
  const length = back - front
  const height = Math.max(8, (rows - 1) * RISE + 4.4)
  const middle = (back + front) / 2

  const house = { value: 1 }
  // Оттенок ламп: его задаёт жанр фильма.
  const warm = { value: new THREE.Color('#fff') }
  const box = keep(new THREE.BoxGeometry(1, 1, 1))
  const plane = keep(new THREE.PlaneGeometry(1, 1))
  const add = (geometry, material, position, scale, rotationY = 0) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(...position)
    mesh.scale.set(...scale)
    mesh.rotation.y = rotationY
    scene.add(mesh)
    return mesh
  }
  const tiled = (texture, x, y) => {
    const copy = keep(texture.clone())
    copy.repeat.set(x, y)
    return copy
  }

  // Пол, ступени и подсветка краёв
  const carpet = keep(fabricTexture([40, 34, 33], 30, false))
  const carpetMaterial = keep(new THREE.MeshStandardMaterial({ map: tiled(carpet, 16, 3), roughness: 1, envMapIntensity: 0.25 }))
  const edgeMaterial = keep(new THREE.MeshBasicMaterial({ color: '#d7b48a' }))
  const floor = add(box, carpetMaterial, [0, -0.5, (front + FIRST_ROW_Z - ROW / 2) / 2], [width, 1, FIRST_ROW_Z - ROW / 2 - front])
  floor.receiveShadow = true
  for (let row = 0; row < rows; row++) {
    const z = FIRST_ROW_Z + row * ROW
    const depth = row === rows - 1 ? ROW / 2 + 2.6 : ROW
    const top = row * RISE
    add(box, carpetMaterial, [0, top - 0.5 - 0.0005 * row, z - ROW / 2 + depth / 2], [width, 1, depth]).receiveShadow = true
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - (width - blockWidth) / 4)
      const aisle = (width - blockWidth) / 2 - 0.12
      if (row) {
        // промежуточная ступень в проходе
        add(box, carpetMaterial, [x, top - RISE / 2 - 0.25, z - ROW / 2 - 0.22], [aisle, 0.5, 0.45]).receiveShadow = true
        add(box, edgeMaterial, [x, top - RISE / 2 + 0.004, z - ROW / 2 - 0.44], [aisle, 0.012, 0.018])
        add(box, edgeMaterial, [x, top + 0.004, z - ROW / 2 + 0.005], [aisle, 0.012, 0.018])
      }
    }
  }

  // Стены: тканевые панели, бронзовые рейки, бра
  const wallCloth = keep(fabricTexture([74, 62, 55], 18, true))
  const wallMaterial = keep(new THREE.MeshStandardMaterial({ map: tiled(wallCloth, length * 1.6, height * 1.6), roughness: 0.96, envMapIntensity: 0.16 }))
  const bronze = keep(new THREE.MeshStandardMaterial({ color: '#8d6844', metalness: 0.9, roughness: 0.34, envMapIntensity: 0.8 }))
  const darkMetal = keep(new THREE.MeshStandardMaterial({ color: '#1b1513', metalness: 0.8, roughness: 0.4 }))
  const lampMaterial = keep(new THREE.MeshBasicMaterial({ color: '#ffe2b8' }))
  const additive = { uniforms: { uHouse: house, uWarm: warm }, vertexShader: glowVertex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }
  const sconceMaterial = keep(new THREE.ShaderMaterial({ ...additive, fragmentShader: sconceFragment }))
  const scallopMaterial = keep(new THREE.ShaderMaterial({ ...additive, fragmentShader: scallopFragment }))
  const cylinder = keep(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 24))
  const disc = keep(new THREE.CircleGeometry(0.058, 24))
  const panels = Math.max(4, Math.round(length / 3))
  for (const side of [-1, 1]) {
    const x = (side * width) / 2
    const turn = (-side * Math.PI) / 2
    add(plane, wallMaterial, [x, height / 2 - 0.5, middle], [length, height + 1, 1], turn)
    for (let i = 0; i < panels; i++) {
      const z = front + ((i + 0.5) * length) / panels
      const ground = Math.max(0, Math.floor((z - FIRST_ROW_Z) / ROW + 0.5)) * RISE
      const y = ground + 2.55
      add(box, bronze, [x - side * 0.02, height / 2, z + length / panels / 2], [0.04, height, 0.035])
      // Наклонные рейки, как лучи
      const slat = add(box, bronze, [x - side * 0.02, height / 2, z + length / panels / 2 - 0.55], [0.03, height * 1.03, 0.02])
      slat.rotation.x = side * 0.0 + 0.13
      add(plane, sconceMaterial, [x - side * 0.05, y, z], [2.4, 5, 1], turn)
      const lamp = add(cylinder, bronze, [x - side * 0.13, y, z], [1, 1, 1])
      lamp.castShadow = false
      for (const up of [-1, 1]) {
        const light = add(disc, lampMaterial, [x - side * 0.13, y + up * 0.151, z], [1, 1, 1])
        light.rotation.x = (-up * Math.PI) / 2
      }
    }
  }
  const darkCloth = keep(new THREE.MeshStandardMaterial({ color: '#171213', roughness: 1, envMapIntensity: 0.12 }))
  add(plane, wallMaterial, [0, height / 2, back], [width, height + 1, 1], Math.PI)
  add(plane, darkCloth, [0, height / 2, front], [width, height + 1, 1])
  const ceiling = add(plane, keep(new THREE.MeshBasicMaterial({ color: '#0b0808' })), [0, height, middle], [width, length, 1])
  ceiling.rotation.x = Math.PI / 2
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * (width / 4.4)
    add(plane, scallopMaterial, [x, height - 1.6, front + 0.02], [3.4, 3.2, 1])
    add(plane, scallopMaterial, [x, height - 1.6, back - 0.02], [3.4, 3.2, 1], Math.PI)
    for (const z of [front + 0.4, front + length * 0.33, front + length * 0.66, back - 0.4]) {
      add(disc, lampMaterial, [x, height - 0.01, z], [1.1, 1.1, 1]).rotation.x = Math.PI / 2
    }
  }

  // Экран
  add(box, darkMetal, [0, SCREEN.y, SCREEN.z - 0.08], [SCREEN.width + 0.22, SCREEN.height + 0.22, 0.1])
  const screenMaterial = keep(new THREE.MeshBasicMaterial({ color: '#cfc6ba', toneMapped: false }))
  // Старые фильмы почти квадратные, новые очень широкие: вписываем кадр, вокруг оставляем чёрное.
  const screenFit = new THREE.Vector2(1, 1)
  screenMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uFit = { value: screenFit }
    shader.fragmentShader = `uniform vec2 uFit;\n${shader.fragmentShader}`.replace('#include <map_fragment>', `
      #ifdef USE_MAP
      vec2 fitUv = (vMapUv - 0.5) * uFit + 0.5;
      ${THREE.ShaderChunk.map_fragment.replace('vMapUv', 'fitUv')}
      diffuseColor.rgb *= step(abs(fitUv.x - 0.5), 0.5) * step(abs(fitUv.y - 0.5), 0.5);
      #endif`)
  }
  const fitScreen = (aspect) => {
    const ratio = SCREEN.width / SCREEN.height / aspect
    screenFit.set(Math.max(1, ratio), Math.max(1, 1 / ratio))
  }
  add(plane, screenMaterial, [0, SCREEN.y, SCREEN.z], [SCREEN.width, SCREEN.height, 1])

  // Кресла
  const leatherField = noiseField(256, 26, 7)
  const leatherNormal = keep(normalMap(leatherField, 256, 1.5))
  leatherNormal.repeat.set(3.4, 3.4)
  const leather = keep(new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.4, normalMap: leatherNormal, normalScale: new THREE.Vector2(0.32, 0.32),
    clearcoat: 0.28, clearcoatRoughness: 0.38, envMapIntensity: 0.42,
  }))
  const plastic = keep(new THREE.MeshStandardMaterial({ color: '#100d0e', vertexColors: true, roughness: 0.55, envMapIntensity: 0.4 }))
  const count = rows * seatsPerRow
  const cushions = keep(new THREE.InstancedMesh(keep(reclinerGeometry()), leather, count))
  const frames = keep(new THREE.InstancedMesh(keep(frameGeometry()), plastic, count))
  const cups = keep(new THREE.InstancedMesh(keep(new THREE.TorusGeometry(0.045, 0.007, 8, 24).rotateX(Math.PI / 2).translate(0.425, 0.667, -0.27)), bronze, count))
  const matrix = new THREE.Matrix4()
  const seatPosition = (row, seat) =>
    new THREE.Vector3((seat - (seatsPerRow + 1) / 2) * SEAT, (row - 1) * RISE, FIRST_ROW_Z + (row - 1) * ROW)
  const indexOf = (row, seat) => (row - 1) * seatsPerRow + seat - 1
  for (let row = 1; row <= rows; row++) for (let seat = 1; seat <= seatsPerRow; seat++) {
    const p = seatPosition(row, seat)
    matrix.makeTranslation(p.x, p.y, p.z)
    const i = indexOf(row, seat)
    for (const mesh of [cushions, frames, cups]) mesh.setMatrixAt(i, matrix)
    cushions.setColorAt(i, SEAT_COLORS.free)
  }
  for (const mesh of [cushions, frames]) mesh.castShadow = mesh.receiveShadow = true
  scene.add(cushions, frames, cups)

  // Свет
  const hemisphere = new THREE.HemisphereLight('#ffe0c0', '#1c0e0a', 0.16)
  scene.add(hemisphere)
  const key = new THREE.SpotLight('#ffdcb4', 130, 0, 0.92, 0.7, 1.7)
  key.position.set(width * 0.16, height - 0.3, FIRST_ROW_Z - 2.6)
  key.target.position.set(0, rows * RISE * 0.4, FIRST_ROW_Z + rows * ROW * 0.45)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.025
  key.shadow.radius = 4
  key.shadow.camera.near = 1
  const sides = [-1, 1].map((side) => {
    const light = new THREE.PointLight('#ffc48c', 9, 0, 1.6)
    light.position.set(side * (width / 2 - 0.8), rows * RISE * 0.5 + 3, FIRST_ROW_Z + rows * ROW * 0.5)
    return light
  })
  // Отсвет экрана на креслах
  const screenLight = new THREE.PointLight('#ffffff', 0, 0, 1.5)
  screenLight.position.set(0, SCREEN.y, SCREEN.z + 1.6)
  scene.add(key, key.target, ...sides, screenLight)
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true

  /** 1 - свет горит, 0 - темно, как во время сеанса. */
  function setHouse(value) {
    house.value = 0.13 + value * 0.87
    const k = 0.015 + value * 0.985
    hemisphere.intensity = 0.16 * k
    key.intensity = 130 * k
    sides.forEach((light) => { light.intensity = 9 * (0.05 + 0.95 * k) })
    scene.environmentIntensity = 0.05 + 0.5 * value
    lampMaterial.color.set('#ffe2b8').multiply(warm.value).multiplyScalar(0.25 + 0.75 * value)
    edgeMaterial.color.set('#d7b48a').multiply(warm.value).multiplyScalar(0.3 + 0.5 * value)
  }
  setHouse(1)
  function setTint(color) {
    warm.value.set(color)
    for (const [light, base] of [[hemisphere, '#ffe0c0'], [key, '#ffdcb4'], ...sides.map((side) => [side, '#ffc48c'])]) light.color.set(base).multiply(warm.value)
    setHouse(1)
  }

  return {
    scene, seatPosition, screenLight, screenMaterial, fitScreen, setHouse, setTint, rise: RISE / ROW, size: { width, height, length, front, back }, screen: SCREEN,
    pickable: cushions,
    seatAt: (index) => ({ row: Math.floor(index / seatsPerRow) + 1, seat: (index % seatsPerRow) + 1 }),
    eyeAt: (row, seat) => seatPosition(row, seat).add(new THREE.Vector3(0, 1.36, 0.02)),
    paintSeat(row, seat, color) {
      cushions.setColorAt(indexOf(row, seat), color)
      cushions.instanceColor.needsUpdate = true
    },
    dispose: () => disposables.forEach((item) => item.dispose()),
  }
}
