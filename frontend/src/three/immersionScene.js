import * as THREE from 'three'
import { NAMES, createDirector } from '../immersion/director.js'

const SPARKS = 340
const EMBERS = 240
const BUBBLES = 160
const PARTICLES = SPARKS + EMBERS + BUBBLES

const screenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`

// Цвета здесь сразу в sRGB: кадр видео проходит без преобразований.
const screenFragment = /* glsl */ `
  uniform float uTime, uStorm, uFlood, uBattle, uFire, uFlash, uHasVideo, uAspect;
  uniform vec4 uRect;   // центр и половина размера кадра
  uniform vec4 uShock;  // x, y, радиус, сила
  uniform sampler2D uVideo;
  varying vec2 vUv;

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
    return v;
  }
  // Капли на «стекле» между зрителем и фильмом: xy - наклон, z - маска.
  vec3 drops(vec2 p, float scale, float amount) {
    vec2 g = p * vec2(scale, scale * 0.55);
    float column = hash(vec2(floor(g.x), 3.0));
    g.y += uTime * (0.18 + column * 0.5) + column * 9.0;
    vec2 id = floor(g), f = fract(g) - 0.5;
    float seed = hash(id);
    if (seed > amount) return vec3(0.0);
    f -= (vec2(hash(id + 7.0), hash(id + 13.0)) - 0.5) * 0.5;
    f.y *= f.y > 0.0 ? 0.55 : 1.0;
    float radius = 0.07 + seed * 0.2;
    float mask = smoothstep(radius, radius * 0.75, length(f));
    return vec3(f / radius, 1.0) * mask;
  }
  float surface(float x, float shift) {
    float amp = 0.008 + 0.03 * uFlood;
    float surge = 0.07 * uFlood * sin(uTime * 0.55 + shift);
    return uFlood * 0.56 - 0.06 + surge
      + amp * sin(x * 5.0 + uTime * 1.7 + shift * 3.0)
      + amp * 0.6 * sin(x * 11.0 - uTime * 2.4 + shift)
      + amp * 1.6 * (noise(vec2(x * 3.2 - uTime * 0.8, uTime * 0.35 + shift)) - 0.5);
  }
  void over(inout vec4 dst, vec3 color, float a) { dst = vec4(color * a, a) + dst * (1.0 - a); }

  void main() {
    vec2 p = vec2(vUv.x * uAspect, vUv.y);
    vec4 result = vec4(0.0);
    vec2 bend = vec2(0.0);

    // Вода
    float level = surface(p.x, 0.0);
    float depth = level - vUv.y;
    float under = uFlood > 0.01 ? smoothstep(0.0, 0.004, depth) : 0.0;
    vec2 ripple = vec2(noise(p * 7.0 + uTime * 0.9), noise(p * 7.0 - uTime * 0.8 + 40.0)) - 0.5;
    bend += under * ripple * 0.045;

    // Капли от дождя и брызг
    float wet = max(uStorm * 0.42, uFlood * 0.3);
    vec3 drop = vec3(0.0);
    if (wet > 0.01) {
      drop = drops(p, 13.0, wet) + drops(p + 4.7, 24.0, wet * 0.8);
      drop *= 1.0 - under;
      bend -= drop.xy * 0.035;
    }

    // Ударная волна и жар
    vec2 away = p - vec2(uShock.x * uAspect, uShock.y);
    float ring = exp(-pow((length(away) - uShock.z) * 11.0, 2.0)) * uShock.w;
    bend += normalize(away + 1e-4) * ring * 0.06;
    float heat = uFire * smoothstep(0.85, 0.0, vUv.y);
    bend += heat * 0.012 * (vec2(noise(p * vec2(12.0, 6.0) - vec2(0.0, uTime * 3.0)), 0.5) - 0.5);

    // Преломлённый кадр рисуем только там, где он искажён
    if (uHasVideo > 0.5) {
      vec2 q = (vUv + bend - uRect.xy) / (uRect.zw * 2.0) + 0.5;
      vec2 edge = smoothstep(vec2(0.0), vec2(0.006), q) * smoothstep(vec2(0.0), vec2(0.006), 1.0 - q);
      over(result, texture2D(uVideo, clamp(q, 0.0, 1.0)).rgb, edge.x * edge.y * clamp(length(bend) * 420.0, 0.0, 1.0));
    }

    // Дождь
    if (uStorm > 0.01) {
      float rain = 0.0;
      for (float i = 1.0; i < 4.0; i++) {
        vec2 r = vec2(p.x + p.y * 0.16, p.y) * vec2(34.0, 1.5) * (0.6 + i * 0.4);
        r.y += uTime * (5.5 + i);
        float cell = hash(floor(r) + i * 9.0);
        rain += step(0.83, cell) * smoothstep(0.1, 0.0, abs(fract(r.x) - 0.5)) * smoothstep(0.0, 0.5, fract(r.y)) * smoothstep(1.0, 0.7, fract(r.y));
      }
      over(result, vec3(0.03, 0.05, 0.12), uStorm * 0.28 * (0.4 + 0.6 * smoothstep(0.3, 0.9, length(vUv - 0.5) * 1.3)));
      result.rgb += vec3(0.62, 0.74, 0.92) * rain * uStorm * 0.26;
    }
    result.rgb += drop.z * (0.05 + 0.3 * pow(clamp(dot(drop.xy, normalize(vec2(-0.6, 0.8))), 0.0, 1.0), 5.0));

    // Толща воды: задняя волна, цвет глубины, блики, пена
    if (uFlood > 0.01) {
      float back = smoothstep(0.0, 0.01, surface(p.x * 0.8 + 3.0, 1.8) + 0.035 - vUv.y) * (1.0 - under);
      over(result, vec3(0.05, 0.36, 0.43), back * 0.5);
      vec3 sea = mix(vec3(0.09, 0.56, 0.60), vec3(0.01, 0.12, 0.21), clamp(depth * 1.7, 0.0, 1.0));
      over(result, sea, under * mix(0.34, 0.8, clamp(depth * 1.5, 0.0, 1.0)));
      vec2 c = p * 5.0 + ripple * 1.6;
      float web = 1.0 - abs(noise(c + uTime * 0.5) - noise(c * 1.2 - uTime * 0.4 + 9.0)) * 3.2;
      result.rgb += under * vec3(0.5, 0.95, 0.9) * pow(clamp(web, 0.0, 1.0), 7.0) * 0.24 * exp(-depth * 2.2);
      float churn = fbm(vec2(p.x * 13.0 - uTime * 1.6, vUv.y * 28.0 + uTime));
      float foam = under * smoothstep(0.05 * churn + 0.004, 0.0, depth) + under * smoothstep(0.14, 0.0, depth) * smoothstep(0.52, 0.75, churn) * 0.6;
      over(result, vec3(0.93, 0.98, 0.96), clamp(foam, 0.0, 1.0) * 0.85);
    }

    // Бой: дым по краям и отсвет взрыва с той стороны, откуда ударило
    float border = smoothstep(0.32, 0.95, length((vUv - 0.5) * vec2(1.25, 1.35)));
    if (uBattle > 0.01) {
      float smoke = fbm(p * 2.4 + vec2(uTime * 0.13, -uTime * 0.2)) * fbm(p * 1.3 - uTime * 0.07 + 5.0) * 3.0;
      over(result, vec3(0.075, 0.055, 0.06), clamp(smoke * (border * 1.4 + 0.08), 0.0, 1.0) * uBattle * 0.8);
      float blast = exp(-length(away) * 2.1) * uShock.w;
      result.rgb += vec3(1.0, 0.45, 0.12) * uBattle * (blast * 0.55 + border * 0.12 * (0.5 + 0.5 * noise(vec2(uTime * 4.0))));
    }

    // Пламя поднимается от нижнего края и вдоль боков
    if (uFire > 0.01) {
      float side = pow(abs(vUv.x - 0.5) * 2.0, 3.0);
      float height = (0.13 + 0.33 * side) * uFire;
      float tongues = fbm(vec2(p.x * 5.5, vUv.y * 3.2 - uTime * 1.5)) + 0.45 * fbm(vec2(p.x * 13.0, vUv.y * 6.0 - uTime * 2.7));
      float flame = clamp((height * tongues * 2.1 - vUv.y) / max(height, 0.01) * 1.5, 0.0, 1.0);
      vec3 hot = mix(vec3(0.72, 0.09, 0.03), vec3(1.0, 0.52, 0.08), smoothstep(0.05, 0.5, flame));
      hot = mix(hot, vec3(1.0, 0.92, 0.62), smoothstep(0.55, 1.0, flame));
      over(result, hot, smoothstep(0.0, 0.3, flame) * 0.88);
      result.rgb += vec3(1.0, 0.36, 0.08) * uFire * 0.2 * exp(-vUv.y * 2.6);
    }

    result.rgb += vec3(0.72, 0.8, 1.0) * uFlash;
    gl_FragColor = vec4(result.rgb, clamp(result.a, 0.0, 1.0));
  }
`

const particleVertex = /* glsl */ `
  uniform float uTime, uFlood, uBattle, uFire, uAspect, uScale;
  uniform vec4 uShock;
  attribute vec4 seed;   // три случайных числа и вид частицы
  varying vec4 vColor;
  void main() {
    vec2 at; float size; float alpha;
    if (seed.w < 0.5) {            // искры летят из кадра на зрителя
      float life = fract(uTime * (0.32 + seed.x * 0.5) + seed.y);
      float angle = seed.z * 6.2832;
      float r = 0.05 + life * life * life * 1.9;
      at = vec2(cos(angle) / uAspect * 1.5, sin(angle)) * r + vec2(uShock.x, uShock.y) * 2.0 - 1.0;
      at.y -= life * life * 0.25;
      size = (1.5 + seed.x * 3.0) * (0.4 + life * life * 7.0);
      alpha = uBattle * smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.75, life) * (0.35 + 0.65 * uShock.w) * step(seed.x * 0.5, uBattle);
      vColor = vec4(mix(vec3(1.0, 0.86, 0.5), vec3(1.0, 0.36, 0.08), life), alpha);
    } else if (seed.w < 1.5) {     // угли поднимаются с воздухом
      float life = fract(uTime * (0.07 + seed.x * 0.12) + seed.y);
      at = vec2(seed.z * 2.0 - 1.0 + sin(uTime * (0.6 + seed.x) + seed.y * 20.0) * 0.07, life * 2.4 - 1.2);
      size = 1.5 + seed.x * seed.x * 9.0;
      alpha = max(uFire, uBattle * 0.45) * smoothstep(1.0, 0.3, life) * (0.5 + 0.5 * sin(uTime * 7.0 + seed.y * 60.0));
      vColor = vec4(1.0, 0.42 + seed.x * 0.3, 0.1, alpha);
    } else {                       // пузыри
      float life = fract(uTime * (0.08 + seed.x * 0.16) + seed.y);
      float top = uFlood * 1.02 - 1.1;
      at = vec2(seed.z * 2.0 - 1.0 + sin(uTime * 2.0 + seed.y * 30.0) * 0.015, mix(-1.1, top, life));
      size = 2.0 + seed.x * 11.0;
      alpha = uFlood * 0.42 * smoothstep(0.0, 0.1, life) * smoothstep(1.0, 0.92, life);
      vColor = vec4(0.72, 1.0, 0.97, -alpha);   // минус: рисуем ободок
    }
    gl_Position = vec4(at, 0.0, 1.0);
    gl_PointSize = abs(alpha) < 0.01 ? 0.0 : size * uScale;
  }
`
const particleFragment = /* glsl */ `
  varying vec4 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float shape = vColor.a < 0.0
      ? smoothstep(1.0, 0.85, d) * smoothstep(0.55, 0.9, d) + smoothstep(0.22, 0.0, length(gl_PointCoord - vec2(0.34)))
      : pow(max(1.0 - d, 0.0), 1.6);
    gl_FragColor = vec4(vColor.rgb * abs(vColor.a) * shape, 0.0);
  }
`

/**
 * Режим погружения. Canvas лежит поверх всей сцены, а кадр растёт и дрожит через CSS.
 * @param {object} o
 * @param {HTMLElement} o.stage     вся область просмотра
 * @param {HTMLElement} o.frame     рамка с видео
 * @param {HTMLCanvasElement} o.glow  подсветка вокруг кадра
 * @param {boolean} o.canRead       можно ли читать пиксели и звук (тот же сервер или CORS)
 * @param {() => { strength: number, effect: string | null | undefined, calm: boolean }} o.getState
 *        effect: undefined - определить по кадру
 */
export function createImmersion({ stage, frame, video, glow, canRead, getState, onEffect }) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, premultipliedAlpha: true })
  renderer.autoClear = false
  renderer.setClearColor(0, 0)
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace // шейдеры уже пишут sRGB
  renderer.domElement.className = 'cinema__effects'
  renderer.domElement.setAttribute('aria-hidden', 'true')
  frame.after(renderer.domElement)

  const videoTexture = canRead ? new THREE.VideoTexture(video) : null
  const shock = new THREE.Vector4(0.5, 0.5, 9, 0)
  const uniforms = {
    uTime: { value: 0 }, uStorm: { value: 0 }, uFlood: { value: 0 }, uBattle: { value: 0 }, uFire: { value: 0 },
    uFlash: { value: 0 }, uHasVideo: { value: 0 }, uAspect: { value: 1 }, uScale: { value: 1 },
    uRect: { value: new THREE.Vector4(0.5, 0.5, 0.5, 0.5) }, uShock: { value: shock }, uVideo: { value: videoTexture },
  }
  const premultiplied = {
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }
  const scene = new THREE.Scene()
  const camera = new THREE.Camera()
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ ...premultiplied, vertexShader: screenVertex, fragmentShader: screenFragment }))
  const seeds = new Float32Array(PARTICLES * 4)
  for (let i = 0; i < PARTICLES; i++) {
    seeds.set([Math.random(), Math.random(), Math.random(), i < SPARKS ? 0 : i < SPARKS + EMBERS ? 1 : 2], i * 4)
  }
  const pointsGeometry = new THREE.BufferGeometry()
  pointsGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PARTICLES * 3), 3))
  pointsGeometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4))
  const points = new THREE.Points(pointsGeometry,
    new THREE.ShaderMaterial({ ...premultiplied, vertexShader: particleVertex, fragmentShader: particleFragment }))
  points.renderOrder = 1
  quad.frustumCulled = points.frustumCulled = false
  scene.add(quad, points)

  const box = { width: 1, height: 1, x: 0.5, y: 0.5, w: 1, h: 1, grow: 1 }
  function resize() {
    box.width = stage.clientWidth
    box.height = stage.clientHeight
    box.w = frame.offsetWidth
    box.h = frame.offsetHeight
    if (!box.width || !box.w) return
    box.x = (frame.offsetLeft + box.w / 2) / box.width
    box.y = 1 - (frame.offsetTop + box.h / 2) / box.height
    // Во сколько раз увеличить кадр, чтобы он вышел за края экрана.
    box.grow = Math.min(Math.max(box.width / box.w, box.height / box.h) * 1.03, 2.4)
    // Эффекты мягкие, поэтому им хватает меньшего разрешения, чем видео.
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25))
    renderer.setSize(box.width, box.height, false)
    uniforms.uAspect.value = box.width / box.height
    uniforms.uScale.value = (box.height / 700) * renderer.getPixelRatio()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  observer.observe(frame)

  const director = createDirector({ video, canRead, getState, onEffect })
  const glowContext = glow.getContext('2d')
  const clock = new THREE.Timer()
  let pull = 0
  let hasPicture = false

  renderer.setAnimationLoop((ms) => {
    clock.update(ms)
    const delta = THREE.MathUtils.clamp(clock.getDelta(), 0, 0.05)
    const now = ms / 1000
    const { weights, strongest, bass, flash, quake, isHit, isPlaying, calm } = director.update(delta, now)
    for (const name of NAMES) uniforms[`u${name[0].toUpperCase()}${name.slice(1)}`].value = weights[name]
    uniforms.uFlash.value = flash
    if (isHit) shock.set(0.15 + Math.random() * 0.7, 0.25 + Math.random() * 0.5, 0, 1)
    shock.z += delta * 1.5
    shock.w *= Math.exp(-delta * 2.6)
    if (isPlaying || strongest) uniforms.uTime.value += delta
    // Рисовать чужое видео на canvas можно всегда, нельзя только читать пиксели.
    if (video.readyState >= 2) glowContext.drawImage(video, 0, 0, glow.width, glow.height)

    // Кадр растёт, и границы экрана исчезают: зритель входит в сцену.
    pull += ((calm ? 0 : Math.min(1, strongest * 1.15)) - pull) * (1 - Math.exp(-delta * 1.5))
    const power = calm ? 0 : quake * (weights.battle + weights.storm * 0.5) * 15 + weights.battle * (1 + bass * 3)
    const time = now * 34
    const dx = (Math.sin(time * 1.1) + Math.sin(time * 0.63 + 1)) * 0.5 * power
    const dy = (Math.sin(time * 0.93 + 2) + Math.sin(time * 1.31)) * 0.5 * power
    const roll = calm ? 0 : Math.sin(now * 0.7) * weights.flood * 0.4 + Math.sin(time * 0.7) * power * 0.03
    const scale = 1 + (box.grow - 1) * pull
    frame.style.transform = `translate(${dx}px, ${dy}px) rotate(${roll}deg) scale(${scale})`
    stage.style.setProperty('--pull', pull.toFixed(3))
    uniforms.uRect.value.set(
      box.x + dx / box.width, box.y - dy / box.height,
      (box.w * scale) / box.width / 2, (box.h * scale) / box.height / 2)

    hasPicture ||= Boolean(videoTexture) && video.readyState >= 2 && video.videoWidth > 0
    // При наклоне кадра преломление смещалось бы, поэтому наклон малый.
    uniforms.uHasVideo.value = hasPicture ? 1 : 0
    renderer.clear()
    if (strongest > 0.003 || uniforms.uFlash.value > 0.003) renderer.render(scene, camera)
  })

  return {
    startAudio: director.startAudio,
    tick: director.tick,
    destroy() {
      renderer.setAnimationLoop(null)
      observer.disconnect()
      videoTexture?.dispose()
      for (const item of [quad, points]) {
        item.geometry.dispose()
        item.material.dispose()
      }
      renderer.dispose()
      renderer.domElement.remove()
      frame.style.transform = ''
    },
  }
}
