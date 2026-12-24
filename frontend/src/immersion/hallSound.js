// Звук кинозала: две колонки у экрана, эхо стен и удары с разных сторон.
// Слушатель сидит там же, где камера, поэтому на каждом месте и при каждом повороте головы слышно по-своему.
const SPEAKERS = [[-4.8, 3.5, -6.4], [4.8, 3.5, -6.4]]

function setPosition(node, [x, y, z]) {
  if (!node.positionX) return node.setPosition(x, y, z)
  node.positionX.value = x
  node.positionY.value = y
  node.positionZ.value = z
}

function noise(context, seconds, shape) {
  const length = Math.round(context.sampleRate * seconds)
  const buffer = context.createBuffer(2, length, context.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * shape(i / length)
  }
  return buffer
}

/** Подключает source к колонкам. Пока place() не вызвали, звук идёт напрямую. */
export function createHallSound(context, source) {
  const gain = (value) => new GainNode(context, { gain: value })
  const smooth = (param, value, time = 0.15) => param.setTargetAtTime(value, context.currentTime, time)
  // Одноканальный звук тоже должен идти из обеих колонок.
  const input = new GainNode(context, { channelCount: 2, channelCountMode: 'explicit' })
  const direct = gain(1)
  const room = gain(0)
  const wet = gain(0)
  const limiter = new DynamicsCompressorNode(context, { threshold: -5, ratio: 12, attack: 0.003, release: 0.2 })
  source.connect(input)
  input.connect(direct).connect(context.destination)
  limiter.connect(context.destination)
  room.connect(limiter)

  const panner = (position) => {
    const node = new PannerNode(context, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 6.5, rolloffFactor: 0.9 })
    setPosition(node, position)
    return node
  }
  const splitter = context.createChannelSplitter(2)
  input.connect(splitter)
  SPEAKERS.forEach((position, i) => {
    const speaker = panner(position)
    splitter.connect(speaker, i)
    speaker.connect(room)
  })
  const echo = new ConvolverNode(context, { buffer: noise(context, 1.3, (t) => (1 - t) ** 3.2) })
  input.connect(echo).connect(wet).connect(room)

  const rumble = noise(context, 2.4, (t) => Math.min(1, t * 40) * (1 - t) ** 2.4)
  let ears = null

  return {
    /** position и forward - THREE.Vector3; depth: 0 - первый ряд, 1 - последний. null - без зала. */
    place(position, forward, depth) {
      smooth(direct.gain, position ? 0 : 1)
      smooth(room.gain, position ? 1.6 : 0)
      // Сторону преувеличиваем: в настоящих пропорциях разницу мест почти не слышно.
      ears = position && [position.x * 2.2, position.y, position.z]
      if (!position) return
      setPosition(context.listener, ears)
      const { listener } = context
      if (listener.forwardX) {
        listener.forwardX.value = forward.x
        listener.forwardY.value = forward.y
        listener.forwardZ.value = forward.z
      } else listener.setOrientation(forward.x, forward.y, forward.z, 0, 1, 0)
      smooth(wet.gain, 0.04 + 0.2 * depth)
    },
    /** Гром или взрыв: каждый раз с другой стороны зала. */
    boom(kind) {
      if (!ears) return
      const isThunder = kind === 'thunder'
      const angle = Math.random() * Math.PI * 2
      const node = new AudioBufferSourceNode(context, { buffer: rumble, playbackRate: isThunder ? 0.7 + Math.random() * 0.3 : 2.2 })
      const low = new BiquadFilterNode(context, { type: 'lowpass', frequency: isThunder ? 260 : 170 })
      const from = panner([ears[0] + Math.cos(angle) * 6, ears[1] + 1.5, ears[2] + Math.sin(angle) * 6])
      node.connect(low).connect(gain(isThunder ? 0.75 : 0.9)).connect(from).connect(limiter)
      node.start()
    },
  }
}

/** Подсказка зрителю: как звучит фильм с этого места. */
export function describeSound({ row, seat }, { rows, seatsPerRow }) {
  const side = (seat - 0.5) / seatsPerRow
  const depth = (row - 1) / Math.max(1, rows - 1)
  const volume = depth < 0.3 ? 'звук громкий и близкий' : depth > 0.7 ? 'звук мягче, слышно эхо зала' : 'звук ровный'
  const lean = side < 0.3 ? 'он идёт справа' : side > 0.7 ? 'он идёт слева' : 'он идёт прямо от экрана'
  return `${volume}, ${lean}`
}
