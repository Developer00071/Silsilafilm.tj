import * as THREE from 'three'

const output = /* glsl */ `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>`
const noise = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }`

const waterVertex = /* glsl */ `
  uniform float uTime, uPower;
  varying vec3 vWorld; varying float vCrest;
  ${noise}
  float wave(vec2 p) {
    return sin(p.y * 0.9 + uTime * 1.5 + sin(p.x * 0.5)) * 0.13 + sin(p.x * 1.1 - uTime * 1.1 + p.y * 0.6) * 0.07
      + (noise(p * 0.9 + uTime * 0.7) - 0.5) * 0.3 + (noise(p * 2.6 - uTime * 0.9) - 0.5) * 0.09;
  }
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    float h = wave(world.xz) * uPower;
    world.y += h;
    vCrest = h;
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`
// Вода отражает сам фильм: луч от зрителя отскакивает от волны и попадает на экран.
const waterFragment = /* glsl */ `
  uniform float uTime, uPower, uHasFilm, uFlash; uniform sampler2D uFilm; uniform vec4 uScreen; uniform float uScreenZ; uniform vec3 uTint;
  varying vec3 vWorld; varying float vCrest;
  ${noise}
  void main() {
    vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    n = n.y < 0.0 ? -n : n;
    vec2 q = vWorld.xz;
    n = normalize(n + vec3(noise(q * 6.0 + uTime) - 0.5, 0.0, noise(q * 6.0 - uTime + 30.0) - 0.5) * 0.28);
    vec3 eye = normalize(vWorld - cameraPosition);
    vec3 r = reflect(eye, n);
    float fresnel = 0.06 + 0.94 * pow(1.0 - max(dot(-eye, n), 0.0), 4.0);
    float t = (uScreenZ - vWorld.z) / min(r.z, -0.001);
    vec2 uv = ((vWorld + r * t).xy - uScreen.xy) / uScreen.zw + 0.5;
    vec2 inside = smoothstep(vec2(-0.04), vec2(0.04), uv) * smoothstep(vec2(-0.04), vec2(0.04), 1.0 - uv);
    vec3 film = pow(texture2D(uFilm, clamp(uv, 0.0, 1.0)).rgb, vec3(2.2)) * uHasFilm;
    float near = exp(-(vWorld.z - uScreenZ) * 0.13);
    vec3 color = vec3(0.004, 0.045, 0.06) + vec3(0.01, 0.16, 0.18) * smoothstep(-0.1, 0.3, vCrest) * (0.35 + near);
    color += uTint * (0.05 + 0.22 * near) * (0.4 + max(dot(n, normalize(vec3(0.0, 0.5, -1.0))), 0.0));
    color = mix(color, film * 1.6 + uTint * 0.06, fresnel * inside.x * inside.y * step(r.z, 0.0));
    float churn = fbm(q * 3.4 + vec2(0.0, uTime * 0.8)) * 0.6 + fbm(q * 13.0 - vec2(uTime * 0.6, 0.0)) * 0.42;
    float foam = smoothstep(0.09, 0.26, vCrest + (churn - 0.5) * 0.34) * smoothstep(0.42, 0.62, churn);
    color += foam * (vec3(0.42, 0.55, 0.56) * (0.16 + near * 0.6) + uTint * 0.2) + uFlash * 0.25;
    gl_FragColor = vec4(color, smoothstep(0.0, 0.08, uPower) * 0.94);
    ${output}
  }`

const rainVertex = /* glsl */ `
  uniform float uTime, uAmount; uniform vec3 uEye;
  attribute vec4 seed; varying float vAlpha;
  void main() {
    float fall = fract(seed.y + uTime * (0.9 + seed.w * 0.4));
    vec3 p = vec3((seed.x - 0.5) * 12.0, 4.0 - fall * 8.0, -seed.z * 9.0 + 0.6);
    p.y -= position.y * 0.34; p.x += position.y * 0.05;
    p += uEye;
    vAlpha = uAmount * (1.0 - position.y) * 0.5 * step(seed.w, uAmount + 0.05);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`
const rainFragment = /* glsl */ `
  uniform vec3 uTint; uniform float uFlash; varying float vAlpha;
  void main() { gl_FragColor = vec4((vec3(0.34, 0.42, 0.52) + uTint * 0.5 + uFlash * 2.0) * vAlpha, 1.0); ${output} }`

const sparkVertex = /* glsl */ `
  uniform float uTime, uSince, uBattle, uFire, uScale; uniform vec3 uOrigin, uEye;
  attribute vec4 seed; varying vec4 vColor;
  void main() {
    vec3 p; float size;
    if (position.x < 0.5) {           // осколки взрыва летят из экрана в зал
      float t = uSince * (0.7 + seed.w * 0.6);
      float turn = seed.x * 6.2832, reach = sqrt(seed.y) * 5.0 * (0.4 + seed.w);
      vec3 v = vec3(cos(turn) * reach, sin(turn) * reach + 1.2, 2.0 + seed.z * 12.0);
      p = uOrigin + v * t * exp(-t * 0.35) - vec3(0.0, 2.6 * t * t, 0.0);
      size = 0.02 + seed.w * seed.w * 0.075;
      vColor = vec4(mix(vec3(1.0, 0.82, 0.45), vec3(1.0, 0.25, 0.04), min(t, 1.0)), uBattle * smoothstep(1.7, 0.5, t));
    } else {                          // угли плавают вокруг зрителя
      float life = fract(uTime * (0.05 + seed.w * 0.08) + seed.y);
      p = uEye + vec3((seed.x - 0.5) * 11.0 + sin(uTime + seed.y * 20.0) * 0.4, life * 6.0 - 3.2, -seed.z * 9.0 + 0.8);
      size = 0.012 + seed.w * seed.w * 0.04;
      float amount = max(uFire, uBattle * 0.4);
      vColor = vec4(1.0, 0.32 + seed.w * 0.2, 0.05, amount * smoothstep(0.0, 0.1, life) * smoothstep(1.0, 0.6, life) * (0.6 + 0.4 * sin(uTime * 8.0 + seed.y * 50.0)));
    }
    vec4 view = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = vColor.a < 0.01 ? 0.0 : clamp(size * uScale / max(-view.z, 0.2), 1.0, 60.0);
  }`
const sparkFragment = /* glsl */ `
  varying vec4 vColor;
  void main() {
    float d = max(1.0 - length(gl_PointCoord - 0.5) * 2.0, 0.0);
    gl_FragColor = vec4(vColor.rgb * vColor.a * (d * d * 2.5 + pow(d, 6.0) * 4.0), 1.0);
    ${output}
  }`

const plainVertex = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const flameFragment = /* glsl */ `
  uniform float uTime, uFire, uSeed, uWide; varying vec2 vUv;
  ${noise}
  void main() {
    vec2 p = vec2(vUv.x * uWide + uSeed, vUv.y);
    float body = fbm(vec2(p.x * 1.5, p.y * 2.6 - uTime * 1.25)) + 0.5 * fbm(vec2(p.x * 4.0, p.y * 5.5 - uTime * 2.4));
    float height = uFire * (0.3 + 0.75 * noise(vec2(p.x * 0.8, uTime * 0.5)));
    float flame = clamp((height * body * 1.35 - vUv.y) * 2.6, 0.0, 1.0) * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.3, vUv.y);
    vec3 color = mix(vec3(0.42, 0.02, 0.0), vec3(0.85, 0.17, 0.01), smoothstep(0.1, 0.55, flame));
    color = mix(color, vec3(0.95, 0.42, 0.07), smoothstep(0.6, 1.0, flame));
    gl_FragColor = vec4(color * flame * 0.62, 1.0);
    ${output}
  }`

const smokeFragment = /* glsl */ `
  uniform float uTime, uBattle, uSince, uSeed; uniform vec3 uTint; varying vec2 vUv;
  ${noise}
  void main() {
    vec2 p = vec2(vUv.x * 5.0 + uSeed, vUv.y * 2.4 - uTime * 0.16);
    float puff = fbm(p + fbm(p * 0.9 + uTime * 0.12) * 1.5);
    float alpha = smoothstep(0.36, 0.8, puff) * smoothstep(1.0, 0.25, vUv.y) * smoothstep(0.0, 0.1, vUv.y) * uBattle;
    float glow = exp(-uSince * 3.2);
    vec3 color = vec3(0.03, 0.022, 0.02) + vec3(0.5, 0.13, 0.02) * (0.16 + glow * 1.5) * puff + uTint * 0.05;
    gl_FragColor = vec4(color, alpha * 0.8);
    ${output}
  }`

/** Стихии в самом зале: вода между рядами, дождь, осколки, пламя у экрана. */
export function createHallEffects(hall, film) {
  const { scene, size, screen } = hall
  const shared = {
    uTime: { value: 0 }, uFlash: { value: 0 }, uTint: { value: hall.screenLight.color }, uEye: { value: new THREE.Vector3() },
    uFire: { value: 0 }, uBattle: { value: 0 }, uAmount: { value: 0 }, uPower: { value: 0 }, uHasFilm: { value: 0 },
    uSince: { value: 9 }, uOrigin: { value: new THREE.Vector3(0, screen.y, screen.z) }, uScale: { value: 700 },
    uFilm: { value: film }, uScreenZ: { value: screen.z }, uScreen: { value: new THREE.Vector4(0, screen.y, screen.width, screen.height) },
  }
  const disposables = []
  const make = (Type, geometry, options) => {
    const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...options, uniforms: { ...shared, ...options.uniforms } })
    const object = new Type(geometry, material)
    object.frustumCulled = false
    object.visible = false
    disposables.push(geometry, material)
    scene.add(object)
    return object
  }
  const seeds = (count, per = 1) => {
    const data = new Float32Array(count * per * 4)
    for (let i = 0; i < count; i++) {
      const seed = [Math.random(), Math.random(), Math.random(), Math.random()]
      for (let k = 0; k < per; k++) data.set(seed, (i * per + k) * 4)
    }
    return new THREE.BufferAttribute(data, 4)
  }
  const add = { blending: THREE.AdditiveBlending }

  const sea = new THREE.PlaneGeometry(size.width, size.length, 110, 170).rotateX(-Math.PI / 2)
  const water = make(THREE.Mesh, sea, { vertexShader: waterVertex, fragmentShader: waterFragment, side: THREE.DoubleSide, depthWrite: true })
  water.position.z = (size.front + size.back) / 2

  const DROPS = 1500
  const drops = new THREE.BufferGeometry()
  drops.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: DROPS * 6 }, (_, i) => (i % 6 === 4 ? 1 : 0)), 3))
  drops.setAttribute('seed', seeds(DROPS, 2))
  const rain = make(THREE.LineSegments, drops, { ...add, vertexShader: rainVertex, fragmentShader: rainFragment })

  const [SHARDS, EMBERS] = [900, 420]
  const dots = new THREE.BufferGeometry()
  dots.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: (SHARDS + EMBERS) * 3 }, (_, i) => (i >= SHARDS * 3 ? 1 : 0)), 3))
  dots.setAttribute('seed', seeds(SHARDS + EMBERS))
  const sparks = make(THREE.Points, dots, { ...add, vertexShader: sparkVertex, fragmentShader: sparkFragment })

  const flames = []
  const flame = (width, height, position, turn) => {
    const mesh = make(THREE.Mesh, new THREE.PlaneGeometry(width, height), {
      ...add, side: THREE.DoubleSide, vertexShader: plainVertex, fragmentShader: flameFragment,
      uniforms: { uSeed: { value: Math.random() * 40 }, uWide: { value: width } },
    })
    mesh.position.set(...position)
    mesh.rotation.y = turn
    flames.push(mesh)
  }
  flame(size.width, 3.4, [0, 1.7, screen.z + 0.5], 0)
  flame(size.width, 2.4, [0, 1.2, screen.z + 1.5], 0)
  for (const side of [-1, 1]) {
    flame(size.length, 5.5, [side * (size.width / 2 - 0.25), 2.75, (size.front + size.back) / 2], (-side * Math.PI) / 2)
    flame(2.6, 6.5, [side * (screen.width / 2 + 0.7), 3.25, screen.z + 0.25], 0)
  }

  const smokes = [[0.8, 4.2], [2.6, 3.4], [4.4, 2.6]].map(([z, height]) => {
    const mesh = make(THREE.Mesh, new THREE.PlaneGeometry(size.width, height), {
      vertexShader: plainVertex, fragmentShader: smokeFragment, uniforms: { uSeed: { value: z * 9 } },
    })
    mesh.position.set(0, height / 2 - 0.1, screen.z + z)
    return mesh
  })

  const blast = new THREE.PointLight('#ff7a2a', 0, 0, 1.5)
  blast.position.set(0, screen.y, screen.z + 2.5)
  const sky = new THREE.HemisphereLight('#b9ccff', '#26304a', 0)
  scene.add(blast, sky)

  return {
    /** state приходит от режиссёра (director.js). Возвращает сдвиг и наклон камеры. */
    update(state, delta, camera, height, hasFilm) {
      const { storm, flood, battle, fire } = state.weights
      if (state.isPlaying || state.strongest) shared.uTime.value += delta
      const time = shared.uTime.value
      shared.uEye.value.copy(camera.position)
      shared.uHasFilm.value = hasFilm ? 1 : 0
      shared.uFlash.value = state.flash
      shared.uFire.value = fire
      shared.uBattle.value = battle
      shared.uAmount.value = Math.max(storm, flood * 0.35)
      shared.uPower.value = flood
      shared.uScale.value = height
      shared.uSince.value += delta
      if (state.isHit) {
        shared.uSince.value = 0
        shared.uOrigin.value.set((Math.random() - 0.5) * screen.width * 0.7, screen.y + (Math.random() - 0.5) * 2, screen.z + 0.2)
        blast.position.copy(shared.uOrigin.value).setZ(screen.z + 2.2)
      }
      // Вода поднимается от пола почти до глаз зрителя.
      water.position.y = THREE.MathUtils.lerp(-0.5, camera.position.y - 0.62 + Math.sin(time * 0.6) * 0.14, flood)
      water.visible = flood > 0.004
      rain.visible = shared.uAmount.value > 0.01
      sparks.visible = battle > 0.01 || fire > 0.01
      for (const mesh of smokes) mesh.visible = battle > 0.01
      for (const mesh of flames) mesh.visible = fire > 0.01
      const flicker = 0.8 + 0.2 * Math.sin(time * 9) * Math.sin(time * 5.3)
      blast.intensity = battle * 420 * Math.exp(-shared.uSince.value * 4) * (state.calm ? 0.3 : 1) + fire * 26 * flicker
      sky.intensity = state.flash * 3.2

      if (state.calm) return { x: 0, y: 0, roll: 0 }
      const shake = state.quake * (battle + storm * 0.5) * 0.05 + battle * (0.002 + state.bass * 0.007)
      const fast = time * 34
      return {
        x: Math.sin(fast * 1.1) * shake + Math.sin(time * 0.8) * flood * 0.07,
        y: Math.sin(fast * 0.93 + 2) * shake + Math.sin(time * 1.2) * flood * 0.09,
        roll: Math.sin(fast * 0.7) * shake * 0.12 + Math.sin(time * 0.75) * flood * 0.035,
      }
    },
    dispose: () => disposables.forEach((item) => item.dispose()),
  }
}
