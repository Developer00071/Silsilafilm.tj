const range = (count) => Array.from({ length: count }, (_, i) => i + 1)
export const isSame = (a) => (b) => a.row === b.row && a.seat === b.seat

export default function SeatMap({ hall, chosen, onToggle, hasLegend = true }) {
  return (
    <div className="seats" style={{ '--seats': hall.seatsPerRow }}>
      <p className="seats__screen">Экран</p>
      {range(hall.rows).map((row) => (
        <div className="seats__row" key={row} role="group" aria-label={`Ряд ${row}`}>
          <span aria-hidden="true">{row}</span>
          {range(hall.seatsPerRow).map((seat) => {
            const place = { row, seat }
            const isTaken = hall.takenSeats.some(isSame(place))
            return (
              <button key={seat} disabled={isTaken} aria-pressed={chosen.some(isSame(place))}
                aria-label={`Ряд ${row}, место ${seat}${isTaken ? ', занято' : ''}`} onClick={() => onToggle(place)}>
                {seat}
              </button>
            )
          })}
        </div>
      ))}
      {hasLegend && <ul className="seats__legend">
        <li className="is-free">Свободно</li><li className="is-chosen">Ваше место</li><li className="is-taken">Занято</li>
      </ul>}
    </div>
  )
}
