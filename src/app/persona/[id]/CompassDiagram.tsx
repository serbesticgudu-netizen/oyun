
import {
  compassAxes,
  compassAxisIds,
  compassLabel,
  compassRadius,
  compassPositions,
  isCompassComplete,
  type CompassValues,
} from '@/lib/identity/compass'

const CENTER = 180
const RADIUS = 115

function point(index: number, radius: number) {
  const angle = index * 2 * Math.PI / 7 - Math.PI / 2

  return {
    x: CENTER + Math.cos(angle) * radius,
    y: CENTER + Math.sin(angle) * radius,
  }
}

export default function CompassDiagram({
  values,
}: {
  values: CompassValues
}) {
  const complete = isCompassComplete(values)

  const polygon = complete
    ? values.map((value, index) => {
        const p = point(
          index,
          RADIUS * compassRadius(value!),
        )
        return `${p.x},${p.y}`
      }).join(' ')
    : ''

  return (
    <svg
      viewBox="0 0 360 360"
      className="atlas-compass-diagram"
      role="img"
      aria-label="Varoluş Pusulası"
    >
      <desc>
        {compassAxisIds.map((axis, index) =>
          `${compassAxes[axis].name}: ${
            compassLabel(axis, values[index])
          }`
        ).join('. ')}
      </desc>

      {compassPositions.map(position => (
        <circle
          key={position}
          cx={CENTER}
          cy={CENTER}
          r={RADIUS * compassRadius(position)}
          fill="none"
          stroke="#b08b52"
          strokeOpacity=".32"
          strokeWidth=".8"
        />
      ))}

      {compassAxisIds.map((axis, index) => {
        const end = point(index, RADIUS)
        const label = point(index, 145)

        return (
          <g key={axis}>
            <line
              x1={CENTER}
              y1={CENTER}
              x2={end.x}
              y2={end.y}
              stroke="#b08b52"
              strokeOpacity=".55"
              strokeWidth=".8"
            />

            {compassPositions.map(position => {
              const p = point(
                index,
                RADIUS * compassRadius(position),
              )

              return (
                <circle
                  key={position}
                  cx={p.x}
                  cy={p.y}
                  r="2"
                  fill="#b08b52"
                  opacity=".65"
                />
              )
            })}

            <text
              x={label.x}
              y={label.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#e8d7b8"
              fontSize="11"
            >
              {compassAxes[axis].name}
            </text>
          </g>
        )
      })}

      {complete && (
        <polygon
          points={polygon}
          fill="#9270b4"
          fillOpacity=".18"
          stroke="#b89ad7"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      )}

      {values.map((value, index) => {
        if (value === null) return null

        const p = point(
          index,
          RADIUS * compassRadius(value),
        )

        return (
          <g key={compassAxisIds[index]}>
            <title>
              {compassLabel(
                compassAxisIds[index],
                value,
              )}
            </title>
            <circle
              cx={p.x}
              cy={p.y}
              r="8"
              fill="#d9b36a"
              opacity=".12"
            />
            <circle
              cx={p.x}
              cy={p.y}
              r="4"
              fill="#d9b36a"
              stroke="#f4e6ca"
              strokeWidth=".8"
            />
          </g>
        )
      })}

      <circle
        cx={CENTER}
        cy={CENTER}
        r="3"
        fill="#b07d49"
      />
    </svg>
  )
}
