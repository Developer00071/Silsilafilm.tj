import * as THREE from 'three'

// Общие детали для миров «Войти в фильм»: шум, небо, земля, точки света.

export function createRandom(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

const hash = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}
export function noise(x, y) {
  const [ix, iy] = [Math.floor(x), Math.floor(y)]
  const fx = (x - ix) ** 2 * (3 - 2 * (x - ix))
  const fy = (y - iy) ** 2 * (3 - 2 * (y - iy))
  const top = hash(ix, iy) * (1 - fx) + hash(ix + 1, iy) * fx
  const low = hash(ix, iy + 1) * (1 - fx) + hash(ix + 1, iy + 1) * fx
  return top * (1 - fy) + low * fy
}
export function fbm(x, y, octaves = 4) {
  let sum = 0
  let power = 0.5
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, y) * power
    x = x * 2.03 + 17
    y = y * 2.03 + 9
    power /= 2
  }
  return sum
}
export const smooth = THREE.MathUtils.smoothstep

export const noiseGlsl = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.0; a *= 0.5; } return v; }
  float stars(vec3 d, float scale, float rare) {
    vec3 p = d * scale, i = floor(p), f = fract(p) - 0.5;
    float h = hash(i);
    vec3 shift = (vec3(hash(i + 3.0), hash(i + 5.0), hash(i + 7.0)) - 0.5) * 0.6;
    return step(rare, h) * smoothstep(0.16, 0.0, length(f - shift)) * (0.35 + 0.65 * hash(i + 11.0));
  }
  // Луна: x - яркость диска, y - сияние вокруг.
  vec2 moon(vec3 d, vec3 at, float size) {
    vec3 side = normalize(cross(at, vec3(0, 1, 0))), up = cross(side, at);
    vec2 p = vec2(dot(d, side), dot(d, up)) / size;
    float front = step(0.0, dot(d, at)), r = length(p);
    float seas = smoothstep(0.35, 0.7, fbm(vec3(p * 1.7 + 4.0, 1.0)));
    float spots = fbm(vec3(p * 6.0, 7.0));
    float disk = smoothstep(1.0, 0.975, r) * (0.72 + 0.28 * sqrt(max(0.0, 1.0 - r * r))) * (1.0 - 0.42 * seas) * (0.8 + 0.4 * spots);
    return vec2(disk, exp(-max(0.0, r - 1.0) * 1.1) * smoothstep(0.96, 1.0, r)) * front;
  }
`

/** skyGlsl объявляет vec3 sky(vec3 d) и может брать uTime. */
export function createSky(skyGlsl, uniforms) {
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform float uTime; varying vec3 vDir; ${noiseGlsl} ${skyGlsl} void main() { gl_FragColor = vec4(sky(normalize(vDir)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), material)
  mesh.frustumCulled = false
  mesh.renderOrder = -20
  return mesh
}

/** Земля: height(x, z) - высота, paint(color, x, z, h, slope) - цвет точки. */
export function createGround({ size = 170, segments = 220, height, paint, roughness = 1 }) {
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments).rotateX(-Math.PI / 2)
  const { position } = geometry.attributes
  // Рядом со зрителем сетка гуще.
  const spread = (value) => Math.sign(value) * (Math.abs(value) / (size / 2)) ** 1.6 * (size / 2)
  for (let i = 0; i < position.count; i++) {
    const x = spread(position.getX(i))
    const z = spread(position.getZ(i))
    position.setXYZ(i, x, height(x, z), z)
  }
  geometry.computeVertexNormals()
  const colors = new Float32Array(position.count * 3)
  const color = new THREE.Color()
  for (let i = 0; i < position.count; i++) {
    paint(color, position.getX(i), position.getZ(i), position.getY(i), 1 - geometry.attributes.normal.getY(i))
    color.toArray(colors, i * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0 })
  // Мелкие камешки и неровности, на которые не хватает сетки.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec3 vLand;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = position;')
    shader.fragmentShader = `varying vec3 vLand;\n${noiseGlsl}\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
        float far = length(vViewPosition), near = smoothstep(22.0, 3.0, far);
        float grain = fbm(vLand * 5.0) * 0.7 + noise(vLand * 38.0) * 0.3 * near;
        diffuseColor.rgb *= 0.45 + grain * 1.25;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 e = vec2(0.03, 0.0); vec3 q = vLand * 7.0; float h0 = fbm(q);
        vec3 bump = vec3(fbm(q + e.xyy * 7.0) - h0, 0.0, fbm(q + e.yyx * 7.0) - h0) / e.x;
        normal = normalize(normal - (viewMatrix * vec4(bump, 0.0)).xyz * 0.11 * smoothstep(30.0, 4.0, far));`)
  }
  return new THREE.Mesh(geometry, material)
}

/** Красит всю геометрию в один цвет, чтобы потом склеить разные детали в одну модель. */
export function painted(geometry, color) {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry
  const { r, g, b } = new THREE.Color(color)
  const data = new Float32Array(plain.attributes.position.count * 3)
  for (let i = 0; i < data.length; i += 3) data.set([r, g, b], i)
  plain.setAttribute('color', new THREE.BufferAttribute(data, 3))
  plain.deleteAttribute('uv')
  return plain
}

/** Много копий одной модели. places: [{ x, y, z, turn, size, lean }] */
export function createCopies(geometry, material, places) {
  const mesh = new THREE.InstancedMesh(geometry, material, places.length)
  const helper = new THREE.Object3D()
  places.forEach(({ x, y, z, turn = 0, size = 1, tall = 1, lean = 0 }, i) => {
    helper.position.set(x, y, z)
    helper.rotation.set(lean, turn, lean * 0.6)
    helper.scale.set(size, size * tall, size)
    helper.updateMatrix()
    mesh.setMatrixAt(i, helper.matrix)
  })
  mesh.frustumCulled = false
  return mesh
}

/** Светящиеся точки. move - GLSL, который двигает p по uTime и seed и меняет glow. */
export function createLights(positions, { uniforms, color, size, move = '', shape = '' }) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(positions.flat()), 3))
  geometry.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: positions.length * 4 }, Math.random), 4))
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uColor: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false,
    blending: shape ? THREE.NormalBlending : THREE.AdditiveBlending,
    vertexShader: `uniform float uTime, uScale; attribute vec4 seed; varying float vGlow; varying vec4 vSeed;
      void main() { vec3 p = position; float glow = 1.0; float size = ${size.toFixed(3)}; vSeed = seed; ${move}
        vec4 mv = modelViewMatrix * vec4(p, 1.0); vGlow = glow * smoothstep(0.3, 1.2, -mv.z);
        gl_PointSize = min(size * uScale / -mv.z, 120.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uTime; varying float vGlow; varying vec4 vSeed;
      void main() { vec2 p = gl_PointCoord - 0.5; float d = length(p); vec3 c = uColor; float a = (exp(-d * d * 40.0) * 0.7 + smoothstep(0.12, 0.03, d) * 2.2) * smoothstep(0.5, 0.25, d); ${shape}
        gl_FragColor = vec4(c, a * vGlow);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }))
  points.frustumCulled = false
  return points
}

/** Туман клубами: листы, которые всегда повёрнуты к зрителю. */
export function createMist(places, { uniforms, color, strength }) {
  const geometry = new THREE.PlaneGeometry(1, 1)
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uColor: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vUv; varying float vNear; varying float vSeed;
      void main() { vUv = uv; vSeed = instanceMatrix[3].x * 3.7 + instanceMatrix[3].z; vec4 mv = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
        mv.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y); vNear = smoothstep(1.5, 7.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec2 vUv; varying float vNear; varying float vSeed; ${noiseGlsl}
      void main() { float n = fbm(vec3(vUv * vec2(4.0, 1.8) + vec2(uTime * 0.05 + vSeed, 0.0), uTime * 0.04 + vSeed));
        vec2 e = smoothstep(0.0, 0.35, vUv) * smoothstep(1.0, 0.55, vUv);
        gl_FragColor = vec4(uColor, smoothstep(0.32, 0.8, n) * e.x * e.y * vNear * ${strength.toFixed(2)});\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }), places.length)
  const matrix = new THREE.Matrix4()
  places.forEach(({ x, y, z, width, height }, i) => mesh.setMatrixAt(i, matrix.makeScale(width, height, 1).setPosition(x, y, z)))
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  return mesh
}

/** Точки вокруг зрителя; allow отбрасывает неподходящие (тропа, вода). */
export function scatter(count, random, { from = 3, to = 60, allow = () => true }) {
  const places = []
  for (let tries = 0; places.length < count && tries < count * 20; tries++) {
    const angle = random() * Math.PI * 2
    const radius = Math.sqrt(from * from + random() * (to * to - from * from))
    const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius]
    if (allow(x, z)) places.push({ x, z, turn: random() * Math.PI * 2 })
  }
  return places
}
