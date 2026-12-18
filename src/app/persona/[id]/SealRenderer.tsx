
import { useId } from 'react'

import {
  sealMaterials,
  sealAccents,
  sealDescription,
  type SealComposition,
  type SealSymbol,
  type SealFrame,
  type SealCosmicMark,
} from '@/lib/identity/seal'

import {
  sealSymbolGeometry,
} from '@/lib/identity/seal-symbols'

type Props = {
  seal: SealComposition
  className?: string
  monochrome?: boolean
}

type SymbolProps = {
  symbol: SealSymbol
  x: number
  y: number
  size: number
  rotation?: number
  metal: string
  engraving: string
  highlight: string
}

function SymbolLayer({
  symbol,
  x,
  y,
  size,
  rotation = 0,
  metal,
  engraving,
  highlight,
}: SymbolProps) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotation})`}>
      <g transform={`translate(${-size / 2} ${-size / 2}) scale(${size / 100})`}>
        {sealSymbolGeometry[symbol].map((geometry, index) => (
          <path
            key={index}
            d={geometry.d}
            fill={geometry.fill ? metal : 'none'}
            stroke={
              geometry.fill
                ? highlight
                : engraving
            }
            strokeWidth={
              geometry.strokeWidth ??
              (geometry.fill ? 0.8 : 2)
            }
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={geometry.opacity ?? 1}
          />
        ))}
      </g>
    </g>
  )
}

function FrameLayer({
  frame,
  metal,
}: {
  frame: SealFrame
  metal: string
}) {
  const count =
    frame === 'orbit'
      ? 12
      : frame === 'solar'
        ? 36
        : 32

  return (
    <g fill="none" stroke={metal}>
      <circle cx="200" cy="200" r="181" strokeWidth="3" />
      <circle cx="200" cy="200" r="174" strokeWidth="1" />
      <circle cx="200" cy="200" r="147" strokeWidth="1.2" />
      <circle
        cx="200"
        cy="200"
        r="142"
        strokeWidth="0.6"
        opacity="0.5"
      />

      {Array.from({ length: count }, (_, index) => (
        <g
          key={index}
          transform={`rotate(${index * 360 / count} 200 200)`}
        >
          {frame === 'circle' && (
            <circle
              cx="200"
              cy="39"
              r="2.5"
              fill={metal}
              stroke="none"
            />
          )}

          {frame === 'laurel' && (
            <>
              <path
                d="M190 43 Q191 24 208 31 Q210 43 190 43Z"
                fill={metal}
                strokeWidth="0.7"
              />
              <path
                d="M190 43L205 33"
                strokeWidth="0.8"
              />
            </>
          )}

          {frame === 'spiral' && (
            <path
              d="M191 46 C181 35 194 25 203 30 C213 35 204 46 197 41 C192 37 198 33 201 37"
              strokeWidth="2"
              strokeLinecap="round"
            />
          )}

          {frame === 'meander' && (
            <path
              d="M188 46V30H211V43H196V36H205"
              strokeWidth="2"
              strokeLinejoin="miter"
            />
          )}

          {frame === 'solar' && (
            <path
              d={
                index % 2 === 0
                  ? 'M200 29V49'
                  : 'M200 34V45'
              }
              strokeWidth={index % 2 === 0 ? 3 : 1.5}
              strokeLinecap="round"
            />
          )}

          {frame === 'orbit' && (
            <>
              <path
                d="M200 28L203 37L212 40L203 43L200 52L197 43L188 40L197 37Z"
                fill={metal}
                strokeWidth="0.5"
              />
              <circle
                cx="242"
                cy="45"
                r="2"
                fill={metal}
                stroke="none"
              />
            </>
          )}
        </g>
      ))}
    </g>
  )
}

function CosmicLayer({
  mark,
  color,
}: {
  mark: SealCosmicMark
  color: string
}) {
  if (mark === 'none') return null

  return (
    <g fill={color} stroke={color}>
      {mark === 'stars' &&
        [
          [200, 78, 9],
          [164, 88, 5],
          [236, 88, 5],
          [200, 326, 6],
        ].map(([x, y, size], index) => (
          <path
            key={index}
            d={`M${x} ${y - size}
              L${x + size * 0.3} ${y - size * 0.3}
              L${x + size} ${y}
              L${x + size * 0.3} ${y + size * 0.3}
              L${x} ${y + size}
              L${x - size * 0.3} ${y + size * 0.3}
              L${x - size} ${y}
              L${x - size * 0.3} ${y - size * 0.3}Z`}
            strokeWidth="0.5"
          />
        ))}

      {mark === 'phases' && (
        <>
          <path
            d="M173 73 A11 11 0 1 0 173 93 A9 9 0 0 1 173 73Z"
            stroke="none"
          />
          <circle cx="200" cy="77" r="10" stroke="none" />
          <path
            d="M227 73 A11 11 0 1 1 227 93 A9 9 0 0 0 227 73Z"
            stroke="none"
          />
        </>
      )}

      {mark === 'rays' &&
        Array.from({ length: 7 }, (_, index) => (
          <path
            key={index}
            d="M200 64V83"
            strokeWidth="2"
            strokeLinecap="round"
            transform={`rotate(${(index - 3) * 12} 200 125)`}
          />
        ))}

      {mark === 'constellation' && (
        <>
          <path
            d="M153 94L177 73L201 87L228 70L247 94"
            fill="none"
            strokeWidth="1"
            opacity="0.65"
          />

          {[
            [153, 94],
            [177, 73],
            [201, 87],
            [228, 70],
            [247, 94],
          ].map(([x, y], index) => (
            <circle
              key={index}
              cx={x}
              cy={y}
              r={index === 2 ? 4 : 2.5}
              stroke="none"
            />
          ))}
        </>
      )}
    </g>
  )
}

export default function SealRenderer({
  seal,
  className,
  monochrome = false,
}: Props) {
  const id = useId()

  const material = sealMaterials[seal.material]

  const palette = monochrome
    ? {
        dark: '#222222',
        base: '#AAAAAA',
        light: '#EEEEEE',
      }
    : material

  const accent = monochrome
    ? '#EEEEEE'
    : sealAccents[seal.accent].color ?? palette.light

  const metalId = `${id}-metal`
  const surfaceId = `${id}-surface`
  const shadowId = `${id}-shadow`
  const titleId = `${id}-title`

  const metal = `url(#${metalId})`

  const hasCompanions = seal.companions.length > 0

  const companionPositions =
    seal.layout === 'symmetric'
      ? seal.companions.length === 1
        ? [{ x: 200, y: 292, size: 46, rotation: 0 }]
        : [
            { x: 112, y: 254, size: 58, rotation: -12 },
            { x: 288, y: 254, size: 58, rotation: 12 },
          ]
      : [
          { x: 103, y: 220, size: 65, rotation: -18 },
          { x: 274, y: 281, size: 47, rotation: 18 },
        ]

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 400 400"
      className={className}
      role="img"
      aria-labelledby={titleId}
      preserveAspectRatio="xMidYMid meet"
      style={{
        display: 'block',
        width: '100%',
        height: 'auto',
      }}
    >
      <title id={titleId}>
        {sealDescription(seal)}
      </title>

      <defs>
        <linearGradient
          id={metalId}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor={palette.light} />
          <stop offset="24%" stopColor={palette.base} />
          <stop offset="46%" stopColor={palette.dark} />
          <stop offset="64%" stopColor={palette.base} />
          <stop offset="82%" stopColor={palette.light} />
          <stop offset="100%" stopColor={palette.dark} />
        </linearGradient>

        <radialGradient id={surfaceId}>
          <stop offset="0%" stopColor="#303039" />
          <stop offset="65%" stopColor="#191B22" />
          <stop offset="100%" stopColor="#0B0D12" />
        </radialGradient>

        <filter
          id={shadowId}
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
        >
          <feDropShadow
            dx="0"
            dy="2"
            stdDeviation="2"
            floodColor="#000000"
            floodOpacity="0.7"
          />
        </filter>
      </defs>

      {/* Madalyon yüzeyi */}
      <circle
        cx="200"
        cy="200"
        r="188"
        fill={`url(#${surfaceId})`}
        stroke={palette.dark}
        strokeWidth="3"
      />

      <circle
        cx="200"
        cy="200"
        r="185"
        fill="none"
        stroke={palette.light}
        strokeWidth="0.8"
        opacity="0.6"
      />

      {/* İnce taş işçiliği halkaları */}
      {Array.from({ length: 8 }, (_, index) => (
        <circle
          key={index}
          cx="200"
          cy="200"
          r={105 + index * 5}
          fill="none"
          stroke={palette.base}
          strokeWidth="0.4"
          opacity={0.025 + index * 0.005}
        />
      ))}

      {/* Dış çerçeve */}
      <FrameLayer frame={seal.frame} metal={metal} />

      {/* Kozmik işaretler */}
      <CosmicLayer
        mark={seal.cosmicMark}
        color={accent}
      />

      {/* Merkez ve eşlikçi semboller */}
      <g filter={`url(#${shadowId})`}>
        <SymbolLayer
          symbol={seal.center}
          x={200}
          y={hasCompanions ? 181 : 200}
          size={hasCompanions ? 140 : 176}
          metal={metal}
          engraving={palette.light}
          highlight={palette.light}
        />

        {seal.companions.map((symbol, index) => {
          const position = companionPositions[index]

          return (
            <SymbolLayer
              key={`${index}-${symbol}`}
              symbol={symbol}
              {...position}
              metal={metal}
              engraving={palette.light}
              highlight={palette.light}
            />
          )
        })}
      </g>

      {/* İsteğe bağlı renk vurguları */}
      {seal.accent !== 'none' && (
        <g fill={accent}>
          {[0, 90, 180, 270].map(angle => (
            <path
              key={angle}
              d="M200 151L204 157L200 163L196 157Z"
              transform={`rotate(${angle} 200 200) translate(0 -101)`}
            />
          ))}
        </g>
      )}

      <circle
        cx="200"
        cy="200"
        r="177"
        fill="none"
        stroke={palette.light}
        strokeWidth="0.5"
        opacity="0.3"
      />
    </svg>
  )
}
