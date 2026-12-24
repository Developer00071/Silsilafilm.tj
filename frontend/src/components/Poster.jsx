import { useEffect, useState } from 'react'
import { posterDataUrl } from '../three/poster.js'

export default function Poster({ movie, alt = '' }) {
  const [src, setSrc] = useState(movie.posterUrl)
  const [fontReady, setFontReady] = useState(document.fonts.check('800 20px "Unbounded Variable"', 'Ж'))
  useEffect(() => {
    if (!fontReady) document.fonts.load('800 20px "Unbounded Variable"', 'Жw').then(() => setFontReady(true))
  }, [fontReady])

  if (!src && !fontReady) return <span className="poster" />
  return (
    <img className="poster" src={src ?? posterDataUrl(movie)} alt={alt} loading="lazy"
      width="400" height="600" referrerPolicy="no-referrer" onError={() => src && setSrc(null)} />
  )
}
