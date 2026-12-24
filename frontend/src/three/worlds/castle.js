import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { createCopies, createGround, createLights, createMist, createRandom, createSky, fbm, painted, scatter, smooth } from './kit.js'

const MOON = new THREE.Vector3(0.2, 0.34, -1).normalize()
const HILL = { x: 2, z: -46 }

const skyGlsl = /* glsl */ `
  uniform float uFlash;
  const vec3 MOON = vec3(${MOON.toArray().map((v) => v.toFixed(4)).join()});
  vec3 sky(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 c = mix(vec3(0.05, 0.08, 0.105), vec3(0.006, 0.011, 0.02), smoothstep(0.0, 0.6, h));
    vec2 m = moon(d, MOON, 0.15);
    c += vec3(0.6, 0.72, 0.85) * stars(d, 110.0, 0.991) * smoothstep(0.15, 0.5, h);
    c += vec3(0.3, 0.42, 0.5) * m.y * 0.22;
    c = mix(c, vec3(1.0, 0.93, 0.76) * 0.7, m.x);
    vec2 p = d.xz / (h + 0.18);
    float cloud = smoothstep(0.42, 0.78, fbm(vec3(p * 0.8 + vec2(uTime * 0.018, 0.0), uTime * 0.008)));
    vec3 dark = vec3(0.014, 0.019, 0.027) + vec3(0.17, 0.215, 0.24) * exp(-length(d - MOON) * 3.6) + vec3(0.5, 0.58, 0.75) * uFlash * smoothstep(0.75, -0.1, d.x);
    return mix(c, dark, cloud * 0.93 * smoothstep(0.0, 0.1, h));
  }`

function createCastle(random) {
  const stones = []
  const glass = []
  const roofs = '#1d2230'
  const wall = () => new THREE.Color('#59606a').multiplyScalar(0.8 + random() * 0.3)
  const tower = (x, z, radius, height, roof = radius * 2.7) => {
    stones.push(painted(new THREE.CylinderGeometry(radius * 0.94, radius * 1.08, height, 18).translate(x, height / 2, z), wall()))
    stones.push(painted(new THREE.CylinderGeometry(radius * 1.2, radius * 0.96, 0.7, 18).translate(x, height + 0.1, z), wall()))
    stones.push(painted(new THREE.ConeGeometry(radius * 1.32, roof, 18).translate(x, height + 0.4 + roof / 2, z), roofs))
    for (let level = 2.6; level < height - 0.8; level += 2.3) {
      if (random() < 0.42) continue
      const turn = (random() - 0.5) * 1.5
      const out = radius * (1.08 - 0.14 * (level / height)) + 0.02
      glass.push(new THREE.PlaneGeometry(0.3, 0.78).translate(0, 0, out).rotateY(turn).translate(x, level, z))
    }
  }
  const block = (x, z, width, height, depth, turn = 0) => {
    const parts = [new THREE.BoxGeometry(width, height, depth).translate(0, height / 2, 0)]
    // Зубцы по верху стены
    for (let i = -width / 2 + 0.3; i < width / 2; i += 0.95) parts.push(new THREE.BoxGeometry(0.5, 0.6, depth + 0.16).translate(i, height + 0.3, 0))
    parts.forEach((part) => stones.push(painted(part.rotateY(turn).translate(x, 0, z), wall())))
  }
  block(0, 0, 9, 8.5, 6)
  block(-9.5, 2.5, 10, 4.6, 1.2, 0.2)
  block(9.5, 2.5, 10, 4.6, 1.2, -0.2)
  tower(-4.6, 2.6, 1.6, 12.5)
  tower(4.8, 2.4, 1.35, 10)
  tower(0.8, -2.2, 2, 17.5)
  tower(-2.2, -2.4, 1, 14.2)
  tower(3.7, -2.6, 0.85, 15.3)
  tower(-14.4, 3.6, 1.6, 7.6)
  tower(14.4, 3.6, 1.6, 7)
  for (const x of [-2.6, -0.9, 0.9, 2.6]) for (const y of [4.4, 6.5]) if (random() < 0.8) glass.push(new THREE.PlaneGeometry(0.42, 1).translate(x, y, 3.03))
  // Ворота
  stones.push(painted(new THREE.BoxGeometry(2.6, 3, 0.4).translate(0, 1.5, 3.1), '#14121a'), painted(new THREE.CylinderGeometry(1.3, 1.3, 0.4, 20, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 3, 3.1), '#14121a'))
  const group = new THREE.Group()
  const body = mergeGeometries(stones)
  group.add(new THREE.Mesh(body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })))
  const windows = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff9a3c').multiplyScalar(2.2), fog: false })
  group.add(new THREE.Mesh(mergeGeometries(glass), windows))
  return { group, windows }
}

function deadTree(random) {
  const parts = []
  const grow = (from, direction, length, thick, depth) => {
    const bend = new THREE.Vector3(random() - 0.5, random() * 0.3, random() - 0.5).multiplyScalar(length * 0.5)
    const to = from.clone().addScaledVector(direction, length).add(bend.clone().multiplyScalar(0.4))
    const curve = new THREE.QuadraticBezierCurve3(from, from.clone().addScaledVector(direction, length / 2).add(bend), to)
    const tube = new THREE.TubeGeometry(curve, 5, thick, 6)
    // Ветка сужается к концу.
    const { position } = tube.attributes
    for (let i = 0; i < position.count; i++) {
      const t = Math.floor(i / 7) / 5
      const center = curve.getPointAt(t)
      position.setXYZ(i, ...new THREE.Vector3().fromBufferAttribute(position, i).sub(center).multiplyScalar(1 - t * 0.45).add(center))
    }
    parts.push(painted(tube, '#241f24'))
    if (depth === 0) return
    const count = depth > 2 ? 3 : 2 + Math.floor(random() * 2)
    for (let i = 0; i < count; i++) {
      const next = direction.clone().add(new THREE.Vector3((random() - 0.5) * 1.9, random() * 0.5 - 0.1, (random() - 0.5) * 1.9)).normalize()
      grow(curve.getPoint(0.62 + random() * 0.38), next, length * (0.55 + random() * 0.25), thick * 0.52, depth - 1)
    }
  }
  grow(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0.06, 1, 0), 2.4, 0.2, 4)
  const tree = mergeGeometries(parts)
  tree.computeVertexNormals()
  return tree
}

/** Замок на холме, старое кладбище и туман. */
export function createCastleWorld({ uniforms }) {
  const scene = new THREE.Scene()
  const random = createRandom(1922)
  uniforms.uFlash = { value: 0 }
  scene.fog = new THREE.FogExp2('#10181f', 0.0235)
  scene.add(createSky(skyGlsl, uniforms))
  const ambient = new THREE.HemisphereLight('#7d96ab', '#1a1c20', 0.85)
  const light = new THREE.DirectionalLight('#c3d7e6', 1.9)
  light.position.copy(MOON).multiplyScalar(60)
  scene.add(ambient, light)

  const path = (z) => Math.sin(z * 0.13) * 2.1 * smooth(-z, -2, 10) + (HILL.x * smooth(-z, 14, 40))
  const height = (x, z) => {
    const hill = smooth(36 - Math.hypot(x - HILL.x, (z - HILL.z) * 1.25), 0, 17) * 8.5
    const bumps = (fbm(x * 0.09 + 4, z * 0.09) - 0.45) * 2.6 * smooth(Math.hypot(x, z), 4, 20) * (1 - smooth(hill, 6, 8.4))
    return hill + bumps + fbm(x * 0.6, z * 0.6) * 0.2
  }
  const isPath = (x, z) => z < 6 && Math.abs(x - path(z)) < 1.2
  scene.add(createGround({
    height,
    paint(color, x, z) {
      color.set('#2f3a34').multiplyScalar(0.55 + fbm(x * 0.8, z * 0.8) * 0.9)
      if (z < 8) color.lerp(new THREE.Color('#5d574f'), smooth(1.5 - Math.abs(x - path(z)), 0, 0.8) * (0.55 + fbm(x * 3, z * 3) * 0.6))
    },
  }))

  const castle = createCastle(random)
  castle.group.position.set(HILL.x, height(HILL.x, HILL.z) - 0.8, HILL.z)
  castle.group.scale.setScalar(1.12)
  scene.add(castle.group)

  const put = (places, sink = 0) => places.map((p) => ({ ...p, y: height(p.x, p.z) - sink }))
  const bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
  const away = (x, z) => !isPath(x, z) && Math.abs(x - path(z)) > 2.4 && Math.hypot(x - HILL.x, z - HILL.z) > 26
  for (let kind = 0; kind < 3; kind++) scene.add(createCopies(deadTree(random), bark, put(scatter(20, random, { from: 5, to: 42, allow: away }).map((p) => ({ ...p, size: 0.9 + random() * 0.9 })), 0.1)))

  const slab = new THREE.Shape()
  slab.moveTo(-0.32, 0)
  slab.lineTo(-0.32, 0.62)
  slab.absarc(0, 0.62, 0.32, Math.PI, 0, true)
  slab.lineTo(0.32, 0)
  const stone = new THREE.MeshStandardMaterial({ color: '#737a7e', roughness: 1 })
  const graves = (count) => put(scatter(count, random, { from: 3, to: 20, allow: (x, z) => !isPath(x, z) && Math.abs(x - path(z)) > 1.7 })
    .map((p) => ({ ...p, turn: (random() - 0.5) * 0.7, lean: (random() - 0.5) * 0.3, size: 0.9 + random() * 0.6 })), 0.08)
  scene.add(createCopies(new THREE.ExtrudeGeometry(slab, { depth: 0.13, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 }), stone, graves(46)))
  const cross = mergeGeometries([new THREE.BoxGeometry(0.15, 1.25, 0.13).translate(0, 0.62, 0), new THREE.BoxGeometry(0.68, 0.15, 0.13).translate(0, 0.88, 0)])
  scene.add(createCopies(cross, stone, graves(20)))

  // Фонари у тропы
  const lampSpots = [1, -7, -15, -23].map((z, i) => ({ x: path(z) + (i % 2 ? 1.7 : -1.7), z }))
  const post = mergeGeometries([painted(new THREE.CylinderGeometry(0.035, 0.06, 2.1, 7).translate(0, 1.05, 0), '#17151b'), painted(new THREE.ConeGeometry(0.2, 0.18, 6).translate(0, 2.5, 0), '#17151b')])
  scene.add(createCopies(post, bark, put(lampSpots, 0.05)))
  scene.add(createCopies(new THREE.CylinderGeometry(0.12, 0.09, 0.28, 6).translate(0, 2.25, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff9440').multiplyScalar(3) }), put(lampSpots, 0.05)))
  const lamps = lampSpots.map(({ x, z }) => {
    const lamp = new THREE.PointLight('#ff8a3a', 10, 10, 1.7)
    lamp.position.set(x, height(x, z) + 2.2, z)
    scene.add(lamp)
    return lamp
  })

  // Летучие мыши: два крыла складываются по uTime.
  const wings = new THREE.BufferGeometry()
  wings.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -0.16, 0, 0, 0.16, 0.62, 0, -0.1, 0.62, 0, -0.1, 0, 0, 0.16, 0.36, 0, 0.17, 0, 0, 0.16, 0, 0, -0.16, -0.62, 0, -0.1, 0, 0, 0.16, -0.62, 0, -0.1, -0.36, 0, 0.17]), 3))
  const flock = Array.from({ length: 34 }, () => ({ x: 0, y: 0, z: 0, size: 0.5 + random() * 0.5 }))
  const bats = createCopies(wings, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `uniform float uTime; void main() { float id = float(gl_InstanceID); vec3 p = position; float flap = sin(uTime * (13.0 + mod(id, 5.0)) + id * 2.1);
      p.y += abs(p.x) * flap * 0.8; p.x *= 1.0 - abs(flap) * 0.18;
      float r = 7.0 + mod(id * 3.7, 15.0), s = (0.35 + mod(id, 7.0) * 0.045) * (mod(id, 2.0) * 2.0 - 1.0), a = uTime * s + id * 1.9;
      vec3 way = normalize(vec3(-sin(a), 0.0, cos(a)) * sign(s)), side = vec3(way.z, 0.0, -way.x);
      vec3 at = vec3(cos(a) * r, 9.0 + mod(id * 2.3, 9.0) + sin(uTime * 0.9 + id) * 1.2, -19.0 + sin(a) * r);
      gl_Position = projectionMatrix * viewMatrix * vec4(at + (side * p.x + vec3(0, 1, 0) * p.y + way * p.z) * 1.1, 1.0); }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.006, 0.006, 0.009, 1.0); }',
  }), flock)
  scene.add(bats)

  // Чьи-то глаза между деревьями. Моргают и гаснут, если подойти.
  const eyes = scatter(13, random, { from: 11, to: 25, allow: away }).flatMap(({ x, z }) => {
    const y = height(x, z) + 0.7 + random() * 1.1
    const [dx, dz] = [(-z / Math.hypot(x, z)) * 0.085, (x / Math.hypot(x, z)) * 0.085]
    return [[x - dx, y, z - dz], [x + dx, y, z + dz]]
  })
  scene.add(createLights(eyes, {
    uniforms, color: '#ff2a1a', size: 0.15,
    move: 'float id = floor(float(gl_VertexID) / 2.0); glow = step(0.05, fract(uTime * 0.17 + id * 0.37)) * smoothstep(0.25, 0.4, fract(uTime * 0.043 + id * 0.61)) * smoothstep(6.0, 9.0, distance(cameraPosition, p)) * 1.5;',
  }))
  scene.add(createMist([
    ...scatter(26, random, { from: 7, to: 30 }).map(({ x, z }) => ({ x, z, y: height(x, z) + 0.75, width: 15, height: 3.2 })),
    ...Array.from({ length: 7 }, (_, i) => ({ x: HILL.x - 24 + i * 8, z: HILL.z + 21 + (i % 2) * 3, y: 4.2, width: 26, height: 6 })),
  ], { uniforms, color: '#5f7480', strength: 0.55 }))

  let nextFlash = 5
  return {
    scene, height, canWalk: () => true, radius: 24, gravity: 14, bloom: 0.4,
    update(time, delta, calm) {
      lamps.forEach((lamp, i) => { lamp.intensity = 10 * (0.8 + 0.2 * Math.sin(time * 9 + i * 2) * Math.sin(time * 5.3 + i)) })
      castle.windows.color.set('#ff9a3c').multiplyScalar(2 + 0.25 * Math.sin(time * 3.1) * Math.sin(time * 1.7))
      // Зарница мягкая и редкая: частые вспышки опасны при фотоэпилепсии.
      if (!calm && time > nextFlash) {
        nextFlash = time + 9 + Math.random() * 8
        uniforms.uFlash.value = 0.55
      }
      uniforms.uFlash.value *= Math.exp(-delta * 2.2)
      ambient.intensity = 0.85 + uniforms.uFlash.value
    },
  }
}
