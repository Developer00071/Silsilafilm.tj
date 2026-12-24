import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { createCopies, createGround, createLights, createRandom, createSky, fbm, noiseGlsl, painted, scatter, smooth } from './kit.js'

const SUN = new THREE.Vector3(0.75, 0.42, 0.25).normalize()

const skyGlsl = /* glsl */ `
  vec3 sky(vec3 d) {
    vec3 c = vec3(0.002, 0.003, 0.009);
    float band = exp(-pow(dot(d, normalize(vec3(0.45, 0.75, 0.3))) * 2.6, 2.0));
    float dust = fbm(d * 3.2 + 3.0), fine = fbm(d * 9.0);
    c += (vec3(0.16, 0.1, 0.3) * dust + vec3(0.45, 0.34, 0.3) * pow(fine, 2.5) * 1.6) * band * smoothstep(0.3, 0.7, dust) * 0.75;
    float cloud = pow(max(0.0, fbm(d * 2.1 + vec3(7.0, 1.0, 3.0)) - 0.42), 1.4);
    c += mix(vec3(0.85, 0.1, 0.3), vec3(0.05, 0.5, 0.6), smoothstep(-0.5, 0.5, d.x)) * cloud * 0.55;
    float s = stars(d, 70.0, 0.985) * 2.2 + stars(d, 140.0, 0.984) * 1.1 + stars(d, 260.0, 0.98) * (0.3 + band);
    c += mix(vec3(0.7, 0.82, 1.0), vec3(1.0, 0.85, 0.65), step(0.55, noise(d * 60.0))) * s;
    // Падающая звезда раз в несколько секунд
    float t = uTime * 0.16, k = floor(t), f = fract(t) * 5.0;
    vec3 from = normalize(vec3(hash(vec3(k)) * 1.6 - 0.8, 0.45 + hash(vec3(k + 2.0)) * 0.35, -1.0)), way = normalize(vec3(hash(vec3(k + 4.0)) - 0.5, -0.35, 0.1));
    vec3 rel = d - from; float along = dot(rel, way), off = length(rel - way * along);
    c += vec3(0.9, 0.95, 1.0) * smoothstep(0.003, 0.0, off) * smoothstep(f * 0.6 - 0.22, f * 0.6, along) * step(along, f * 0.6) * step(f, 1.0) * 2.0;
    return c;
  }`

/** Планета с кольцами на небе. */
function createPlanet(uniforms) {
  const group = new THREE.Group()
  const shared = { ...uniforms, uSun: { value: SUN } }
  const RADIUS = 34
  const ball = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 96, 64), new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: 'varying vec3 vN, vP, vW; void main() { vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime; uniform vec3 uSun; varying vec3 vN, vP, vW; ${noiseGlsl}
      void main() {
        vec3 q = vP; float a = uTime * 0.006; q.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.xz;
        float warp = fbm(q * vec3(4.0, 9.0, 4.0)) * 0.5 + fbm(q * vec3(11.0, 26.0, 11.0)) * 0.16;
        float b = sin((q.y + warp * 0.16) * 27.0) * 0.5 + 0.5, w = fbm(vec3(q.y * 13.0 + warp, 1.0, 2.0));
        vec3 c = mix(vec3(0.62, 0.27, 0.13), vec3(0.95, 0.72, 0.45), b); c = mix(c, vec3(0.86, 0.42, 0.28), smoothstep(0.4, 0.7, w)); c = mix(c, vec3(0.98, 0.9, 0.76), smoothstep(0.62, 0.85, fbm(vec3(q.y * 21.0, 5.0, warp * 3.0))));
        vec3 view = normalize(cameraPosition - vW); float sun = dot(vN, uSun), day = smoothstep(-0.12, 0.5, sun);
        float rim = pow(1.0 - max(dot(vN, view), 0.0), 3.0);
        gl_FragColor = vec4(c * (day * 0.62 + 0.004) + vec3(1.0, 0.55, 0.32) * rim * (day * 0.8 + 0.02), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }))
  const ring = new THREE.Mesh(new THREE.RingGeometry(RADIUS * 1.3, RADIUS * 2.25, 160, 1), new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW, vC; varying float vR; void main() { vR = length(position.xy) / 34.0; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vC = modelMatrix[3].xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vW, vC; varying float vR; ${noiseGlsl}
      void main() {
        float t = (vR - 1.3) / 0.95, lines = 0.35 + 0.65 * noise(vec3(vR * 60.0, 1.0, 1.0)) * (0.6 + 0.4 * noise(vec3(vR * 260.0, 4.0, 1.0)));
        float gap = 1.0 - smoothstep(0.02, 0.0, abs(t - 0.62)) * 0.95;
        vec3 rel = vW - vC; float along = dot(rel, uSun); float shade = along < 0.0 ? smoothstep(32.0, 36.0, length(rel - uSun * along)) : 1.0;
        gl_FragColor = vec4(mix(vec3(0.95, 0.74, 0.52), vec3(0.62, 0.55, 0.6), t) * (0.03 + shade * 0.6), lines * gap * smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.9, t) * 0.85);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }))
  ring.rotation.x = Math.PI / 2 - 0.16
  group.add(ball, ring)
  group.rotation.z = 0.36
  group.position.set(-38, 40, -150)
  return group
}

function createRocket() {
  const profile = [[0, 9.2], [0.16, 8.7], [0.5, 7.7], [0.86, 6.4], [1.05, 4.9], [1.08, 3.4], [0.95, 2], [0.72, 1.2], [0, 1.2]].map(([x, y]) => new THREE.Vector2(x, y))
  const body = painted(new THREE.LatheGeometry(new THREE.SplineCurve(profile.slice(0, -1)).getPoints(40), 40), '#c9c3ba')
  const { position, color } = body.attributes
  for (let i = 0; i < position.count; i++) if (position.getY(i) > 7.6 || Math.abs(position.getY(i) - 2.4) < 0.3) color.setXYZ(i, 0.62, 0.02, 0.05)
  const parts = [body, painted(new THREE.CylinderGeometry(0.42, 0.66, 0.6, 24).translate(0, 0.95, 0), '#4a4650')]
  for (let i = 0; i < 3; i++) {
    const shape = new THREE.Shape([[0.75, 3.4], [1.9, 1.5], [2.15, 0], [1.75, 0], [0.7, 1.5]].map(([x, y]) => new THREE.Vector2(x, y)))
    parts.push(painted(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06).rotateY((i / 3) * Math.PI * 2 + 0.5), '#a3102c'))
  }
  const group = new THREE.Group()
  const rocket = new THREE.Mesh(mergeGeometries(parts.map((part) => { part.deleteAttribute('uv'); return part })), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.34, side: THREE.DoubleSide }))
  const glass = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf7a').multiplyScalar(2.4) })
  const rim = new THREE.MeshStandardMaterial({ color: '#8a8590', metalness: 0.8, roughness: 0.3 })
  group.add(rocket)
  for (const [y, size, out] of [[6, 0.27, 0.9], [4.7, 0.22, 1.05]]) {
    const window = new THREE.Mesh(new THREE.CircleGeometry(size, 24), glass)
    window.position.set(0, y, out + 0.05)
    const frame = new THREE.Mesh(new THREE.TorusGeometry(size, 0.055, 10, 30), rim)
    frame.position.copy(window.position)
    group.add(window, frame)
  }
  return group
}

/** Каменистый спутник рядом с планетой-гигантом. Прыжки здесь высокие и медленные. */
export function createSpace({ uniforms }) {
  const scene = new THREE.Scene()
  const random = createRandom(23)
  scene.add(createSky(skyGlsl, uniforms))
  scene.add(new THREE.HemisphereLight('#6f7fc0', '#3a2430', 0.42))
  const sun = new THREE.DirectionalLight('#ffe9cf', 2.7)
  sun.position.copy(SUN).multiplyScalar(60)
  const shine = new THREE.DirectionalLight('#ff9d6a', 0.7)
  shine.position.set(-38, 40, -150)
  scene.add(sun, shine)

  const planet = createPlanet(uniforms)
  scene.add(planet)
  const craters = scatter(46, random, { from: 6, to: 72 }).map((place) => ({ ...place, size: 1.4 + random() ** 2 * 8 }))
  const height = (x, z) => {
    let h = (fbm(x * 0.045 + 3, z * 0.045 + 8) - 0.45) * 7 * smooth(Math.hypot(x, z), 6, 40) + fbm(x * 0.7, z * 0.7) * 0.34
    for (const crater of craters) {
      const r = Math.hypot(x - crater.x, z - crater.z) / crater.size
      if (r < 1.6) h += (r < 1 ? r * r * 0.75 - 0.55 : 0.2 * (1 - (r - 1) / 0.6) ** 2) * crater.size * 0.34
    }
    return h + smooth(Math.hypot(x, z), 46, 82) * 9 * fbm(x * 0.06, z * 0.06)
  }
  scene.add(createGround({
    segments: 260, height,
    paint: (color, x, z, h, slope) => color.set('#8b7f86').lerp(new THREE.Color('#5b4a58'), fbm(x * 0.3, z * 0.3) * 1.1).multiplyScalar(0.62 + fbm(x * 2, z * 2) * 0.5 - slope * 0.3),
  }))

  const rock = (detail) => {
    const geometry = new THREE.IcosahedronGeometry(1, detail)
    const { position } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
      const k = 0.62 + fbm(x * 1.6 + 5 + z, y * 1.6 + z * 1.3 + 5, 3) * 0.85
      position.setXYZ(i, x * k, y * k, z * k)
    }
    geometry.computeVertexNormals()
    return geometry
  }
  const stone = new THREE.MeshStandardMaterial({ color: '#7d7078', roughness: 1, flatShading: true })
  scene.add(createCopies(rock(3), stone, scatter(230, random, { from: 2.5, to: 60, allow: (x) => Math.abs(x) > 1.3 })
    .map((p) => ({ ...p, y: height(p.x, p.z), size: 0.08 + random() ** 4 * 1.7, lean: random() * 3 }))))

  // Камни, которые медленно плывут над головой
  const belt = Array.from({ length: 90 }, () => ({ angle: random() * Math.PI * 2, radius: 24 + random() * 46, y: 9 + random() * 24, size: 0.3 + random() ** 3 * 2.6, spin: (random() - 0.5) * 0.5 }))
  const drift = createCopies(rock(2), stone, belt.map(() => ({ x: 0, y: 0, z: 0 })))
  scene.add(drift)

  const rocket = createRocket()
  const spot = { x: 6.5, z: -13 }
  rocket.position.set(spot.x, height(spot.x, spot.z) - 0.1, spot.z)
  rocket.rotation.set(0, -0.45, 0.03)
  scene.add(rocket)
  const base = new THREE.PointLight('#ffb56a', 9, 16, 1.7)
  base.position.set(spot.x - 0.8, rocket.position.y + 1.6, spot.z + 2.6)
  scene.add(base)
  // Маячки вокруг ракеты
  const beacons = Array.from({ length: 8 }, (_, i) => {
    const [x, z] = [spot.x + Math.cos((i / 8) * Math.PI * 2) * 4, spot.z + Math.sin((i / 8) * Math.PI * 2) * 4]
    return [x, height(x, z) + 0.12, z]
  })
  scene.add(createLights(beacons, { uniforms, color: '#ff3a4a', size: 0.55, move: 'glow = 0.35 + pow(0.5 + 0.5 * sin(uTime * 2.2), 4.0) * 1.4;' }))

  const helper = new THREE.Object3D()
  return {
    scene, height, canWalk: (x, z) => Math.hypot(x - spot.x, z - spot.z) > 2.2, radius: 38, gravity: 2.6, bloom: 0.35,
    update(time) {
      belt.forEach(({ angle, radius, y, size, spin }, i) => {
        const turn = angle + time * 0.012
        helper.position.set(Math.cos(turn) * radius, y + Math.sin(time * 0.2 + i) * 0.4, Math.sin(turn) * radius)
        helper.rotation.set(time * spin, i, time * spin * 0.7)
        helper.scale.setScalar(size)
        helper.updateMatrix()
        drift.setMatrixAt(i, helper.matrix)
      })
      drift.instanceMatrix.needsUpdate = true
    },
  }
}
