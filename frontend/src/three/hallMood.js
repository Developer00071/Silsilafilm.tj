import * as THREE from 'three'

// Настроение зала по жанру: цвет ламп и то, что летает в воздухе. Побеждает первый подходящий жанр.
const MOODS = [
  { genres: ['ужасы'], tint: '#6f9bd8', kind: 'fog' },
  { genres: ['аниме'], tint: '#ffb9d2', kind: 'petals' },
  { genres: ['фантастика'], tint: '#93b4ff', kind: 'stars' },
  { genres: ['фэнтези'], tint: '#ffd3a0', kind: 'fireflies' },
  { genres: ['комедия'], tint: '#ffcf8f', kind: 'garland' },
]
const KINDS = { petals: 0, stars: 1, fireflies: 2, garland: 3 }
const COUNTS = { petals: 170, stars: 620, fireflies: 130, garland: 88 }

const dotVertex = /* glsl */ `
  uniform float uTime, uScale, uShow; uniform vec3 uRoom;
  attribute vec4 seed; varying float vAlpha; varying vec4 vSeed; varying float vTurn;
  void main() {
    vec3 p = position; float size = 0.03; float a = 1.0;
    vSeed = seed; vTurn = seed.x * 6.28;
    #if KIND == 0
      p.y = mod(p.y - uTime * (0.22 + seed.y * 0.25), uRoom.y);
      p.x += sin(uTime * (0.5 + seed.z) + seed.x * 6.28) * 0.5;
      p.z += cos(uTime * 0.4 + seed.w * 6.28) * 0.4;
      vTurn += uTime * (0.6 + seed.z);
      size = 0.085 + seed.w * 0.06;
      a = smoothstep(0.0, 0.8, p.y) * smoothstep(uRoom.y, uRoom.y - 1.2, p.y);
    #elif KIND == 1
      size = 0.025 + pow(seed.x, 6.0) * 0.09;
      a = 0.45 + 0.55 * sin(uTime * (0.6 + seed.y * 1.6) + seed.z * 6.28);
    #elif KIND == 2
      p += vec3(sin(uTime * 0.31 + seed.x * 6.28), sin(uTime * 0.43 + seed.y * 6.28) * 0.6, cos(uTime * 0.27 + seed.z * 6.28)) * 0.9;
      size = 0.09;
      a = pow(0.5 + 0.5 * sin(uTime * (0.8 + seed.w) + seed.x * 20.0), 2.0);
    #else
      size = 0.2;
      a = 0.72 + 0.28 * sin(uTime * 1.8 + seed.x * 6.28);
    #endif
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vAlpha = a * uShow * smoothstep(0.4, 1.4, -mv.z);
    gl_PointSize = min(size * uScale / -mv.z, 90.0);
    gl_Position = projectionMatrix * mv;
  }`
const dotFragment = /* glsl */ `
  varying float vAlpha; varying vec4 vSeed; varying float vTurn;
  void main() {
    vec2 p = gl_PointCoord - 0.5; vec3 c; float a;
    #if KIND == 0
      p = mat2(cos(vTurn), -sin(vTurn), sin(vTurn), cos(vTurn)) * p;
      float leaf = length(p * vec2(1.0, 1.9 + 0.5 * sin(vTurn * 0.7))) + p.x * 0.12;
      a = smoothstep(0.46, 0.4, leaf);
      c = mix(vec3(1.0, 0.42, 0.58), vec3(1.0, 0.78, 0.84), smoothstep(-0.4, 0.4, p.x + vSeed.z * 0.3));
    #else
      float d = length(p);
      a = exp(-d * d * 42.0) + smoothstep(0.14, 0.06, d) * 0.8;
      a *= smoothstep(0.5, 0.3, d);
      #if KIND == 1
        c = mix(vec3(0.62, 0.76, 1.0), vec3(1.0, 0.86, 0.66), step(0.75, vSeed.w));
      #elif KIND == 2
        c = vec3(1.0, 0.78, 0.26);
      #else
        c = vSeed.y < 0.25 ? vec3(1.0, 0.24, 0.2) : vSeed.y < 0.5 ? vec3(1.0, 0.7, 0.16) : vSeed.y < 0.75 ? vec3(0.2, 0.86, 0.66) : vec3(1.0, 0.92, 0.72);
      #endif
    #endif
    gl_FragColor = vec4(c, a * vAlpha);
    #include <colorspace_fragment>
  }`
const fogFragment = /* glsl */ `
  uniform float uTime, uShow; varying vec2 vUv; varying vec3 vWorld;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
  void main() {
    #ifdef UPRIGHT
      // Клубы поднимаются от пола и гуще всего внизу.
      vec2 p = vec2(vWorld.x + vWorld.z * 0.7, vWorld.y * 1.5);
      float puff = fbm(p * 0.5 + vec2(uTime * 0.07, -uTime * 0.035) + fbm(p * 0.8 - uTime * 0.05) * 1.4);
      float low = smoothstep(1.0, 0.05, vUv.y) * smoothstep(0.0, 0.08, vUv.y);
      gl_FragColor = vec4(vec3(0.3, 0.4, 0.52), smoothstep(0.3, 0.85, puff) * low * 0.62 * uShow);
      #include <colorspace_fragment>
      return;
    #endif
    float n = fbm(vWorld.xz * 0.55 + vec2(uTime * 0.09, uTime * 0.05)) * fbm(vWorld.xz * 1.3 - uTime * 0.07) * 2.6;
    float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
    gl_FragColor = vec4(vec3(0.34, 0.44, 0.58), clamp(n, 0.0, 1.0) * edge * 0.42 * uShow);
    #include <colorspace_fragment>
  }`

export function createHallMood(hall, genres = []) {
  const names = genres.map((genre) => genre.toLowerCase())
  const mood = MOODS.find((item) => item.genres.some((genre) => names.includes(genre)))
  if (!mood) return { update() {}, dispose() {} }
  hall.setTint(mood.tint)
  const { size, rise } = hall
  const uniforms = { uTime: { value: 0 }, uScale: { value: 700 }, uShow: { value: 1 }, uRoom: { value: new THREE.Vector3(size.width, size.height, size.length) } }
  const objects = []
  const add = (object) => {
    object.frustumCulled = false
    object.renderOrder = 3
    objects.push(object)
    hall.scene.add(object)
    return object
  }

  if (mood.kind === 'fog') {
    // Туман стелется по ступеням в три слоя.
    for (const lift of [0.2, 0.42, 0.7]) {
      const layer = add(new THREE.Mesh(new THREE.PlaneGeometry(size.width - 0.2, size.length), new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, fragmentShader: fogFragment,
        vertexShader: 'varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz + position.z; gl_Position = projectionMatrix * viewMatrix * w; }',
      })))
      layer.rotation.x = -Math.PI / 2 - Math.atan(rise)
      const middle = (size.front + size.back) / 2
      layer.position.set(0, Math.max(0, middle) * rise + lift, middle)
    }
    // С кресла пол не виден, поэтому туман поднимается и перед экраном, и вдоль стен.
    const upright = new THREE.ShaderMaterial({
      uniforms, defines: { UPRIGHT: 1 }, transparent: true, depthWrite: false, side: THREE.DoubleSide, fragmentShader: fogFragment,
      vertexShader: 'varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    })
    for (const [ahead, height] of [[0.7, 3.4], [1.9, 3], [3.2, 2.8]]) {
      add(new THREE.Mesh(new THREE.PlaneGeometry(size.width, height), upright)).position.set(0, height / 2, size.front + ahead)
    }
    for (const side of [-1, 1]) {
      const wall = add(new THREE.Mesh(new THREE.PlaneGeometry(size.length, 5), upright))
      wall.rotation.y = Math.PI / 2
      wall.position.set(side * (size.width / 2 - 0.5), 2.5, (size.front + size.back) / 2)
    }
  } else {
    const count = COUNTS[mood.kind]
    const positions = new Float32Array(count * 3)
    const seeds = new Float32Array(count * 4).map(() => Math.random())
    const spread = (span) => (Math.random() - 0.5) * span
    for (let i = 0; i < count; i++) {
      let place
      if (mood.kind === 'stars') place = [spread(size.width), size.height - 0.06, size.front + Math.random() * size.length]
      else if (mood.kind === 'garland') {
        const side = i % 2 ? 1 : -1
        const along = Math.floor(i / 2) / (count / 2 - 1)
        // Провод провисает между креплениями.
        place = [side * (size.width / 2 - 0.12), size.height - 1.5 - Math.abs(Math.sin(along * Math.PI * 5)) * 0.55, size.front + 0.3 + along * (size.length - 0.6)]
      } else {
        // Ближе к стенам гуще, чтобы не закрывать экран.
        const x = Math.sign(spread(1)) * (1 - Math.random() ** 1.7 * 0.92) * (size.width / 2 - 0.4)
        place = [x, 0.4 + Math.random() * (size.height - 1), size.front + 1 + Math.random() * (size.length - 1.5)]
      }
      positions.set(place, i * 3)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4))
    add(new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms, defines: { KIND: KINDS[mood.kind] }, vertexShader: dotVertex, fragmentShader: dotFragment,
      transparent: true, depthWrite: false, blending: mood.kind === 'petals' ? THREE.NormalBlending : THREE.AdditiveBlending,
    })))
  }

  return {
    /** light: 1 - свет горит, 0 - идёт фильм, и украшения почти не видны. Туман остаётся. */
    update(delta, light, height, calm) {
      if (!calm) uniforms.uTime.value += delta
      uniforms.uScale.value = height
      uniforms.uShow.value = mood.kind === 'fog' ? 1 : 0.3 + 0.7 * light
    },
    dispose() {
      for (const object of objects) {
        object.geometry.dispose()
        object.material.dispose()
      }
    },
  }
}
