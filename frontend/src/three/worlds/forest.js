import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { createCopies, createGround, createLights, createMist, createRandom, createSky, fbm, noiseGlsl, painted, scatter, smooth } from './kit.js'

const MOON = new THREE.Vector3(-0.16, 0.3, -1).normalize()
const POND = { x: -2, z: -27, radius: 13, level: -0.55 }

const skyGlsl = /* glsl */ `
  const vec3 MOON = vec3(${MOON.toArray().map((v) => v.toFixed(4)).join()});
  vec3 sky(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 c = mix(vec3(0.075, 0.1, 0.23), vec3(0.006, 0.013, 0.055), smoothstep(0.0, 0.55, h));
    c += vec3(0.42, 0.2, 0.34) * exp(-h * 9.0) * 0.28;
    c += vec3(0.75, 0.85, 1.0) * (stars(d, 90.0, 0.988) + stars(d, 170.0, 0.992) * 0.6) * smoothstep(0.04, 0.3, h) * 1.6;
    float veil = fbm(vec3(d.xz / (h + 0.22) * 1.3 + uTime * 0.006, 2.0));
    vec2 m = moon(d, MOON, 0.115);
    c = mix(c, c * 0.6 + vec3(0.09, 0.115, 0.21) * (0.5 + m.y), smoothstep(0.48, 0.8, veil) * 0.55 * smoothstep(0.0, 0.15, h));
    c += vec3(0.38, 0.5, 0.85) * m.y * 0.16;
    return mix(c, vec3(1.0, 0.95, 0.82) * 0.82, m.x);
  }`

function pine(random) {
  const parts = [painted(new THREE.CylinderGeometry(0.1, 0.2, 2.4, 7).translate(0, 1.2, 0), '#2a1c1c')]
  const tiers = 7
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1)
    const cone = new THREE.ConeGeometry(1.75 - t * 1.35, 1.9 - t * 0.5, 13, 2, true)
    const { position } = cone.attributes
    // Нижний край каждого яруса рваный, как лапы ели.
    for (let v = 0; v < position.count; v++) {
      if (position.getY(v) > -0.4) continue
      const far = v % 2 ? 1.16 : 0.74
      position.setXYZ(v, position.getX(v) * far, position.getY(v) - (v % 2 ? 0.32 : 0) + (random() - 0.5) * 0.16, position.getZ(v) * far)
    }
    parts.push(painted(cone.translate(0, 1.7 + i * 0.92, 0).rotateY(random() * 6), new THREE.Color('#16382f').lerp(new THREE.Color('#2f6a55'), t)))
  }
  const tree = mergeGeometries(parts)
  tree.computeVertexNormals()
  return tree
}

function cherry(random) {
  const parts = []
  const petals = []
  const limb = (from, to, thick) => {
    const curve = new THREE.QuadraticBezierCurve3(from, from.clone().lerp(to, 0.5).add(new THREE.Vector3((random() - 0.5) * 0.7, 0.25, (random() - 0.5) * 0.7)), to)
    parts.push(painted(new THREE.TubeGeometry(curve, 7, thick, 6), '#3a2226'))
  }
  const fork = new THREE.Vector3(0.25, 1.9, 0)
  limb(new THREE.Vector3(0, -0.2, 0), fork, 0.17)
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + random() * 0.6
    const end = new THREE.Vector3(Math.cos(angle) * (1.2 + random() * 0.8), 3 + random() * 1.2, Math.sin(angle) * (1.2 + random() * 0.8))
    limb(fork, end, 0.075)
    for (let k = 0; k < 250; k++) {
      // Крона из лепестковых листочков, а не из шаров.
      const dir = new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.75, random() - 0.5).normalize().multiplyScalar(1.2 * Math.cbrt(random()))
      const leaf = new THREE.CircleGeometry(0.055 + random() * 0.06, 4).rotateX(random() * 6).rotateY(random() * 6).translate(...end.clone().add(dir))
      petals.push(painted(leaf, new THREE.Color('#e8558a').lerp(new THREE.Color('#ffd3e6'), THREE.MathUtils.clamp(random() * 0.6 + dir.y * 0.35 + 0.15, 0, 1))))
    }
  }
  return [mergeGeometries(parts), mergeGeometries(petals)]
}

/** Ночной лес у озера. sakura: цветущие вишни, лепестки и фонари вместо грибов. */
export function createForest({ uniforms, sakura }) {
  const scene = new THREE.Scene()
  const random = createRandom(sakura ? 77 : 41)
  scene.fog = new THREE.FogExp2(sakura ? '#23234a' : '#17233f', 0.026)
  scene.add(createSky(skyGlsl, uniforms))
  scene.add(new THREE.HemisphereLight('#7f9ae0', '#1c2a2a', 1.25))
  const light = new THREE.DirectionalLight('#b9ceff', 2.4)
  light.position.copy(MOON).multiplyScalar(40).setY(26)
  scene.add(light)

  const path = (z) => Math.sin(z * 0.16) * 1.6
  const toPond = (x, z) => Math.hypot(x - POND.x, (z - POND.z) * 1.15)
  const height = (x, z) => {
    const hills = (fbm(x * 0.05 + 9, z * 0.05) - 0.45) * 5 * smooth(Math.hypot(x, z), 5, 32)
    const bowl = smooth(toPond(x, z), POND.radius - 3.5, POND.radius + 5)
    return THREE.MathUtils.lerp(-1.7, hills + fbm(x * 0.5, z * 0.5) * 0.22, bowl)
  }
  const isPath = (x, z) => z > -18 && z < 12 && Math.abs(x - path(z)) < 1.1
  const isDry = (x, z) => height(x, z) > POND.level + 0.25
  const [soil, moss, sand] = ['#6a4c42', '#24483a', '#5a5a5e'].map((c) => new THREE.Color(c))
  scene.add(createGround({
    height,
    paint(color, x, z, h) {
      color.copy(moss).multiplyScalar(0.7 + fbm(x * 0.7, z * 0.7) * 0.8)
      if (z > -18) color.lerp(soil, smooth(1.5 - Math.abs(x - path(z)), 0, 0.9) * smooth(14 - z, 0, 3))
      color.lerp(sand, smooth(POND.level + 0.35 - h, 0, 0.35))
    },
  }))

  // Озеро отражает то же небо, что над головой.
  const water = new THREE.Mesh(new THREE.CircleGeometry(POND.radius + 4, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true,
    vertexShader: 'varying vec3 vPos; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime; varying vec3 vPos; ${noiseGlsl} ${skyGlsl}
      void main() { vec3 view = normalize(vPos - cameraPosition); vec3 q = vec3(vPos.xz * 1.5, uTime * 0.35);
        vec2 wave = vec2(noise(q) + noise(q * 2.7) * 0.5, noise(q + 31.0) + noise(q * 2.7 + 13.0) * 0.5) - 0.75;
        vec3 n = normalize(vec3(wave.x * 0.055, 1.0, wave.y * 0.12)); vec3 r = reflect(view, n); r.y = abs(r.y);
        float fresnel = 0.22 + 0.78 * pow(1.0 - max(dot(-view, n), 0.0), 3.0);
        gl_FragColor = vec4(mix(vec3(0.008, 0.03, 0.05), sky(r), fresnel), 0.96);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }))
  water.position.set(POND.x, POND.level, POND.z)
  scene.add(water)

  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })
  const settle = (places, sink = 0.1) => places.map((place) => ({ ...place, y: height(place.x, place.z) - sink }))
  const inWood = (x, z) => !isPath(x, z) && isDry(x, z) && toPond(x, z) > POND.radius + 1.5 && !(Math.abs(x) < 3.2 && z < 8 && z > -16)
  for (let kind = 0; kind < 2; kind++) {
    scene.add(createCopies(pine(random), wood, settle(scatter(sakura ? 90 : 170, random, { from: sakura ? 17 : 6, to: 58, allow: inWood })
      .map((p) => ({ ...p, size: 0.75 + random() * 0.75, tall: 0.95 + random() * 0.35 })))))
  }
  // Лепестки просвечивают, поэтому чуть светятся сами.
  const blossom = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })
  blossom.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.3;')
  }
  if (sakura) for (let kind = 0; kind < 2; kind++) {
    const row = [-1, 1].flatMap((side) => Array.from({ length: 4 }, (_, i) => ({ x: path(3 - i * 6 - kind * 3) + side * (3.1 + random()), z: 3 - i * 6 - kind * 3, turn: random() * 6, size: 1 + random() * 0.4 })))
    const spots = settle([...row.filter((p) => isDry(p.x, p.z)), ...scatter(9, random, { from: 7, to: 24, allow: inWood }).map((p) => ({ ...p, size: 0.9 + random() * 0.5 }))])
    const [bark, petals] = cherry(random)
    scene.add(createCopies(bark, wood, spots), createCopies(petals, blossom, spots))
  }

  // Трава качается на ветру.
  const blade = new THREE.BufferGeometry()
  blade.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.022, 0, 0, 0.022, 0, 0, -0.014, 0.5, 0.03, 0.014, 0.5, 0.03, 0, 1, 0.12]), 3))
  blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4])
  const lawn = settle(scatter(24000, random, { from: 0.6, to: 19, allow: (x, z) => !isPath(x, z) && isDry(x, z) }), 0.02)
  const grass = createCopies(blade, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uFog: { value: scene.fog.color } }, side: THREE.DoubleSide,
    vertexShader: `uniform float uTime; varying float vTip; varying float vFar; varying float vTone;
      void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vec3 root = instanceMatrix[3].xyz;
        float wind = sin(uTime * 1.3 + root.x * 0.6 + root.z * 0.4) * 0.6 + sin(uTime * 2.7 + root.x * 2.0) * 0.25;
        w.x += wind * 0.13 * position.y * position.y; vTip = position.y; vTone = fract(root.x * 7.3 + root.z * 3.1);
        vec4 mv = viewMatrix * w; vFar = 1.0 - exp(-pow(-mv.z * 0.03, 2.0)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uFog; varying float vTip; varying float vFar; varying float vTone;
      void main() { vec3 c = mix(vec3(0.004, 0.022, 0.018), mix(vec3(0.035, 0.12, 0.085), vec3(0.09, 0.19, 0.15), vTone), vTip * vTip);
        gl_FragColor = vec4(mix(c, uFog, vFar), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }), lawn.map((p) => ({ ...p, size: 0.22 + random() * 0.32 })))
  scene.add(grass)

  const above = (count, from, to, low, high) => scatter(count, random, { from, to }).map(({ x, z }) => [x, Math.max(height(x, z), POND.level) + low + random() * (high - low), z])
  scene.add(createLights(above(sakura ? 110 : 420, 1.5, 24, 0.3, 3.2), {
    uniforms, color: '#ffd05a', size: 0.24,
    move: `p += vec3(sin(uTime * 0.37 + seed.x * 6.28), sin(uTime * 0.53 + seed.y * 6.28) * 0.5, cos(uTime * 0.31 + seed.z * 6.28)) * 1.1;
      glow = pow(0.5 + 0.5 * sin(uTime * (0.7 + seed.w) + seed.x * 20.0), 2.0) * 1.3;`,
  }))
  if (sakura) {
    scene.add(createLights(above(520, 0.5, 22, 0, 7), {
      uniforms, color: '#ff9dbb', size: 0.1,
      move: `p.y = mod(p.y - uTime * (0.3 + seed.y * 0.3), 7.0); p.x += sin(uTime * (0.5 + seed.z) + seed.x * 6.28) * 0.8; p.z += cos(uTime * 0.4 + seed.w * 6.28) * 0.5; glow = smoothstep(0.0, 0.5, p.y) * smoothstep(7.0, 5.5, p.y);`,
      shape: `float t = vSeed.x * 6.28 + uTime * (0.6 + vSeed.z); p = mat2(cos(t), -sin(t), sin(t), cos(t)) * p;
        a = smoothstep(0.46, 0.38, length(p * vec2(1.0, 2.0 + 0.6 * sin(t)))); c = mix(vec3(0.85, 0.3, 0.45), vec3(1.0, 0.72, 0.8), vSeed.w) * 0.75;`,
    }))
    // Каменные фонари вдоль тропы
    const lamp = mergeGeometries([
      painted(new THREE.CylinderGeometry(0.09, 0.13, 0.8, 6).translate(0, 0.4, 0), '#7a7a88'), painted(new THREE.CylinderGeometry(0.24, 0.16, 0.12, 6).translate(0, 0.86, 0), '#8a8a98'),
      painted(new THREE.ConeGeometry(0.36, 0.26, 6).translate(0, 1.32, 0), '#6a6a78'),
    ])
    const lamps = [2, -4, -10, -15].map((z, i) => ({ x: path(z) + (i % 2 ? 1.5 : -1.5), z }))
    scene.add(createCopies(lamp, wood, settle(lamps)))
    scene.add(createCopies(new THREE.CylinderGeometry(0.15, 0.15, 0.26, 6).translate(0, 1.05, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb35c').multiplyScalar(3) }), settle(lamps)))
    lamps.forEach(({ x, z }) => {
      const glow = new THREE.PointLight('#ffb27a', 3.2, 7, 1.8)
      glow.position.set(x, height(x, z) + 1.3, z)
      scene.add(glow)
    })
  } else {
    const hat = new THREE.SphereGeometry(0.13, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 1).translate(0, 0.2, 0)
    const spots = settle(scatter(44, random, { from: 2.5, to: 17, allow: (x, z) => !isPath(x, z) && isDry(x, z) })
      .flatMap(({ x, z }) => Array.from({ length: 5 }, () => ({ x: x + (random() - 0.5) * 0.9, z: z + (random() - 0.5) * 0.9, size: 0.6 + random() * 1.3 }))), 0.02)
    scene.add(createCopies(new THREE.CylinderGeometry(0.025, 0.035, 0.22, 6).translate(0, 0.11, 0), new THREE.MeshStandardMaterial({ color: '#a9d8d0', emissive: '#1c6f68', emissiveIntensity: 0.7 }), spots))
    scene.add(createCopies(hat, new THREE.MeshStandardMaterial({ color: '#0f6f70', emissive: '#19d8c0', emissiveIntensity: 1.5, side: THREE.DoubleSide }), spots))
    for (const { x, y, z } of spots.filter((_, i) => i % 44 === 0)) {
      const glow = new THREE.PointLight('#2fe0c8', 4, 7, 1.8)
      glow.position.set(x, y + 0.5, z)
      scene.add(glow)
    }
  }
  scene.add(createMist(scatter(15, random, { from: 11, to: 34 }).map(({ x, z }) => ({ x, z, y: Math.max(height(x, z), POND.level) + 0.7, width: 15, height: 2.8 })), { uniforms, color: '#5f74ad', strength: 0.34 }))

  return { scene, height, canWalk: (x, z) => isDry(x, z), radius: 24, gravity: 14, bloom: 0.42 }
}
