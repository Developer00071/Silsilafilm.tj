const toSeconds = (clock) => clock.trim().split(':').reduce((sum, part) => sum * 60 + Number(part.replace(',', '.')), 0)

/** Разбирает WebVTT: [{ from, to, text }] */
export function parseVtt(source) {
  return source.replaceAll('\r', '').split(/\n{2,}/).flatMap((block) => {
    const lines = block.split('\n')
    const at = lines.findIndex((line) => line.includes('-->'))
    if (at < 0) return []
    const [from, to] = lines[at].split('-->').map((part) => toSeconds(part.trim().split(/\s/)[0]))
    const text = lines.slice(at + 1).join('\n').replace(/<[^>]+>/g, '').replaceAll('&nbsp;', ' ').replaceAll('&amp;', '&').trim()
    return text ? [{ from, to, text }] : []
  })
}

export async function loadSubtitles(url, signal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Субтитры не загрузились: ${response.status}`)
  return parseVtt(await response.text())
}

export const subtitleAt = (cues, time) => cues.filter((cue) => time >= cue.from && time < cue.to).map((cue) => cue.text).join('\n')
