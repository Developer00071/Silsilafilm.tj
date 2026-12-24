// Звук миров «Войти в фильм»: ветер, сверчки, гул. Всё создаётся кодом, без файлов.
const VOLUME = 0.5

const TONES = { space: [55, 82.4, 110.6, 164.8], castle: [49, 73.4], forest: [], sakura: [146.8, 220, 293.7] }

/** Создавать прямо в обработчике нажатия: иначе браузер не даст звук. */
export function createWorldSound() {
  const context = new AudioContext()
  const master = new GainNode(context, { gain: 0 })
  master.connect(context.destination)
  let sources = []

  function wind(low, high, volume, pace) {
    const buffer = context.createBuffer(1, context.sampleRate * 6, context.sampleRate)
    const data = buffer.getChannelData(0)
    let last = 0
    for (let i = 0; i < data.length; i++) data[i] = (last = last * 0.97 + (Math.random() * 2 - 1) * 0.03) * 9
    // Склеиваем конец с началом, чтобы не было щелчка.
    for (let i = 0; i < 4000; i++) data[i] = data[i] * (i / 4000) + data[data.length - 4000 + i] * (1 - i / 4000)
    const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopEnd: 6 - 4000 / context.sampleRate })
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: (low + high) / 2, Q: 0.9 })
    const sweep = new OscillatorNode(context, { frequency: pace })
    sweep.connect(new GainNode(context, { gain: (high - low) / 2 })).connect(filter.frequency)
    source.connect(filter).connect(new GainNode(context, { gain: volume })).connect(master)
    sources.push(source, sweep)
  }
  function drone(frequency, volume) {
    const tone = new OscillatorNode(context, { type: 'sine', frequency, detune: Math.random() * 8 - 4 })
    const level = new GainNode(context, { gain: volume })
    const breath = new OscillatorNode(context, { frequency: 0.04 + Math.random() * 0.07 })
    breath.connect(new GainNode(context, { gain: volume * 0.6 })).connect(level.gain)
    tone.connect(level).connect(master)
    sources.push(tone, breath)
  }
  function cricket(frequency, pace, pan) {
    const tone = new OscillatorNode(context, { frequency })
    const level = new GainNode(context, { gain: 0 })
    const chirp = new OscillatorNode(context, { type: 'square', frequency: pace })
    const trill = new OscillatorNode(context, { frequency: 34 })
    const gate = new GainNode(context, { gain: 0 })
    chirp.connect(new GainNode(context, { gain: 0.5 })).connect(gate.gain)
    trill.connect(gate).connect(new GainNode(context, { gain: 0.012 })).connect(level.gain)
    tone.connect(level).connect(new StereoPannerNode(context, { pan })).connect(master)
    sources.push(tone, chirp, trill)
  }

  function play(kind, isMuted) {
    sources.forEach((source) => { source.stop(); source.disconnect() })
    sources = []
    if (kind === 'space') wind(60, 150, 0.35, 0.03)
    if (kind === 'castle') { wind(280, 900, 0.75, 0.11); wind(90, 260, 0.6, 0.07) }
    if (kind === 'forest' || kind === 'sakura') {
      wind(240, 620, 0.32, 0.08)
      cricket(4300, 0.7, -0.6)
      cricket(4750, 0.53, 0.7)
    }
    TONES[kind].forEach((frequency) => drone(frequency, kind === 'sakura' ? 0.018 : 0.06))
    sources.forEach((source) => source.start())
    context.resume()
    master.gain.setTargetAtTime(isMuted ? 0 : VOLUME, context.currentTime, 0.9)
  }
  return {
    play,
    close() {
      master.gain.setTargetAtTime(0, context.currentTime, 0.12)
      setTimeout(() => context.close(), 500)
    },
  }
}
