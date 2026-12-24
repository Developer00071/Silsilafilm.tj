import { createDetector } from './detector.js'
import { createHallSound } from './hallSound.js'

export const NAMES = ['storm', 'flood', 'battle', 'fire']

// Порог взрыва. В демо-ролике удары 0,16-0,26, гроза и огонь до 0,11.
const HIT_ENERGY = 0.13

// Источник звука у элемента <video> можно создать только один раз, поэтому храним его рядом с элементом.
const audios = new WeakMap()

export function closeAudio(video) {
  audios.get(video)?.context.close()
  audios.delete(video)
}

/**
 * Решает, какой эффект сейчас идёт и насколько сильно, и ловит удары по звуку.
 * Рисованием занимаются immersionScene.js (крупный план) и hallEffects.js (зал).
 * getState: { strength: 0..1, effect: string | null | undefined, calm }, undefined - определить по кадру
 */
export function createDirector({ video, canRead, getState, onEffect }) {
  const detect = canRead ? createDetector(video) : () => null
  const weights = { storm: 0, flood: 0, battle: 0, fire: 0 }
  const state = { weights, strongest: 0, bass: 0, flash: 0, quake: 0, isHit: false, isBolt: false, isPlaying: false, calm: false }
  let guessed = null
  let shown = null
  let average = 0
  let punch = 0
  let lastPeak = 0
  let lastHit = 0
  let nextBolt = 0
  let nextSample = 0

  // Вызывать из обработчика нажатия: без него браузер не даст звук.
  function startAudio() {
    if (!canRead) return
    if (audios.has(video)) return audios.get(video).context.resume()
    const context = new AudioContext()
    const analyser = context.createAnalyser()
    analyser.fftSize = 1024
    analyser.smoothingTimeConstant = 0.35
    const source = context.createMediaElementSource(video)
    source.connect(analyser)
    audios.set(video, { context, analyser, sound: createHallSound(context, source), data: new Uint8Array(analyser.frequencyBinCount), levels: new Float32Array(analyser.frequencyBinCount) })
  }

  function listen() {
    const audio = audios.get(video)
    if (!audio || video.muted || !video.volume) return null
    if (video.paused) return { bass: 0, all: 0, energy: 0 }
    audio.analyser.getByteFrequencyData(audio.data)
    let bass = 0
    let all = 0
    audio.data.forEach((value, i) => { all += value; if (i < 5) bass += value })
    // Удар виден в энергии: в децибелах громкая сцена всегда у верхнего предела.
    audio.analyser.getFloatFrequencyData(audio.levels)
    let energy = 0
    for (let i = 0; i < 5; i++) energy += 10 ** (Math.max(-120, audio.levels[i]) / 20)
    return { bass: bass / 5 / 255, energy, all: Math.min(1, (all / audio.data.length / 255) * 2.4) }
  }

  function update(delta, now) {
    const { strength, effect, calm } = getState()
    const sound = listen()
    state.isPlaying = !video.paused
    state.calm = calm
    state.bass = sound?.bass ?? 0
    if (now > nextSample) {
      nextSample = now + 0.2
      guessed = strength && effect === undefined ? detect(sound?.all ?? 0, Math.min(1, punch)) : null
    }
    const active = effect === undefined ? guessed : effect
    if (active !== shown) onEffect(shown = active)

    state.strongest = 0
    for (const name of NAMES) {
      const goal = name === active ? strength : 0
      weights[name] += (goal - weights[name]) * (1 - Math.exp(-delta * (goal ? 1.3 : 2.2)))
      if (weights[name] < 0.004 && !goal) weights[name] = 0
      state.strongest = Math.max(state.strongest, weights[name])
    }

    // Удар: по всплеску баса, а без звука - через случайные промежутки.
    const energy = sound?.energy ?? 0
    const isPeak = sound ? energy > HIT_ENERGY && energy > average * 1.5 : Math.random() < delta * 0.8
    punch *= Math.exp(-delta / 3)
    if (sound && isPeak && now - lastPeak > 0.45) {
      lastPeak = now
      punch += 0.35
    }
    average += (energy - average) * Math.min(1, delta * 3)
    state.isHit = state.isPlaying && weights.battle > 0.2 && isPeak && now - lastHit > 0.7
    if (state.isHit) {
      lastHit = now
      state.quake = 1
      if (!calm && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(90)
    }

    // Молния мягкая и не чаще раза в 2,8 с: частые вспышки опасны при фотоэпилепсии.
    state.isBolt = state.isPlaying && !calm && weights.storm > 0.4 && now > nextBolt
    if (state.isBolt) {
      nextBolt = now + 2.8 + Math.random() * 3.5
      state.flash = 0.24 * weights.storm
      state.quake = Math.max(state.quake, 0.3)
    }
    state.flash *= Math.exp(-delta * 3.8)
    state.quake *= Math.exp(-delta * 4.5)
    return state
  }

  /** Звук зала появляется после startAudio; выключенный звук не озвучиваем. */
  const getSound = () => audios.get(video)?.sound

  return { startAudio, update, getSound }
}
