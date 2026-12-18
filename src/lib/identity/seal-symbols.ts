
import type { SealSymbol } from './seal'

export type SealGeometry = {
  d: string
  fill?: boolean
  strokeWidth?: number
  opacity?: number
}

export const sealSymbolViewBox = '0 0 100 100'

export const sealSymbolGeometry: Record<
  SealSymbol,
  readonly SealGeometry[]
> = {
  sun: [
    { d: 'M50 27 A23 23 0 1 1 50 73 A23 23 0 1 1 50 27Z', fill: true },
    { d: 'M50 5V19 M50 81V95 M5 50H19 M81 50H95', strokeWidth: 4 },
    { d: 'M18 18L28 28 M72 72L82 82 M18 82L28 72 M72 28L82 18', strokeWidth: 4 },
    { d: 'M33 9L38 21 M67 9L62 21 M9 33L21 38 M91 33L79 38 M9 67L21 62 M91 67L79 62 M33 91L38 79 M67 91L62 79', strokeWidth: 2 },
  ],

  crescent: [
    {
      d: 'M68 8 C30 2 9 25 9 50 C9 78 35 98 68 92 C46 81 35 67 35 50 C35 32 46 18 68 8Z',
      fill: true,
    },
    { d: 'M76 30L80 43L93 47L80 51L76 64L72 51L59 47L72 43Z', fill: true },
  ],

  star: [
    {
      d: 'M50 5L60 36L92 20L73 48L95 50L73 59L84 85L59 70L50 95L41 70L16 85L27 59L5 50L27 48L8 20L40 36Z',
      fill: true,
    },
    { d: 'M50 20V80 M20 50H80', opacity: 0.5 },
  ],

  eye: [
    { d: 'M5 50Q50 4 95 50Q50 96 5 50Z', strokeWidth: 4 },
    { d: 'M50 30A20 20 0 1 1 50 70A20 20 0 1 1 50 30Z', strokeWidth: 3 },
    { d: 'M50 40A10 10 0 1 1 50 60A10 10 0 1 1 50 40Z', fill: true },
    { d: 'M20 22Q50 3 80 22 M20 78Q50 97 80 78' },
  ],

  tree: [
    { d: 'M46 90L48 53L52 53L56 90Z', fill: true },
    { d: 'M50 58L25 32 M50 49L72 25 M50 35L50 12 M35 43L18 43 M65 34L83 36', strokeWidth: 4 },
    { d: 'M50 7C34 0 23 13 25 23C7 18 0 39 15 49C5 65 29 73 42 62C52 78 72 68 73 58C94 66 103 42 85 34C92 15 68 7 60 17Z', strokeWidth: 2.5 },
    { d: 'M50 85L28 94 M50 85L72 94 M50 85V97', strokeWidth: 3 },
  ],

  vine: [
    { d: 'M16 91C20 57 80 55 79 18C79 4 60 6 64 20C67 29 79 25 78 16', strokeWidth: 3 },
    { d: 'M47 52C13 58 7 35 14 20C37 18 49 32 47 52Z', fill: true },
    { d: 'M65 36C49 15 39 4 27 9C22 28 39 39 65 36Z', fill: true },
    { d: 'M18 27L47 52 M34 14L65 36', opacity: 0.5 },
    { d: 'M61 55A7 7 0 1 0 61 69A7 7 0 1 0 61 55Z M77 55A7 7 0 1 0 77 69A7 7 0 1 0 77 55Z M69 70A7 7 0 1 0 69 84A7 7 0 1 0 69 70Z M69 86A5 5 0 1 0 69 96A5 5 0 1 0 69 86Z', fill: true },
  ],

  flame: [
    { d: 'M50 5C55 29 81 36 82 61C84 82 69 96 50 96C29 96 15 82 17 63C18 49 27 38 32 29C31 47 43 49 47 36C51 25 49 15 50 5Z', fill: true },
    { d: 'M51 49C60 66 68 71 62 84C58 94 40 94 37 83C34 72 47 64 51 49Z', strokeWidth: 2, opacity: 0.7 },
  ],

  wave: [
    { d: 'M5 65C22 65 29 53 39 33C49 12 76 12 89 28C65 22 57 43 69 53C77 60 86 60 95 54C88 77 66 79 48 66C35 80 17 79 5 65Z', fill: true },
    { d: 'M5 85Q20 74 35 85T65 85T95 85', strokeWidth: 3 },
    { d: 'M5 95Q20 84 35 95T65 95T95 95', strokeWidth: 2 },
  ],

  mountain: [
    { d: 'M4 85L34 38L47 55L68 10L96 85Z', fill: true },
    { d: 'M53 41L68 10L80 42L69 35L61 43Z', strokeWidth: 2 },
    { d: 'M34 38L28 61L42 54 M10 94H90', strokeWidth: 2.5 },
  ],

  key: [
    { d: 'M50 7A22 22 0 1 1 50 51A22 22 0 1 1 50 7Z', strokeWidth: 6 },
    { d: 'M50 51V94H67V83H58V73H67V63H50', strokeWidth: 6 },
    { d: 'M40 29H60 M50 19V39', strokeWidth: 2 },
  ],

  staff: [
    { d: 'M48 95V30C48 9 67 2 77 15C86 29 71 41 61 30C55 22 64 16 70 22', strokeWidth: 5 },
    { d: 'M48 58C25 48 14 63 24 75C34 85 48 75 48 65', strokeWidth: 2.5 },
    { d: 'M48 47C63 40 77 49 71 60C66 70 54 64 48 59', strokeWidth: 2.5 },
    { d: 'M42 91H54 M42 85H54', strokeWidth: 2 },
  ],

  sword: [
    { d: 'M50 5L59 20L55 67H45L41 20Z', fill: true },
    { d: 'M50 13V61', opacity: 0.5 },
    { d: 'M27 68Q50 60 73 68L70 74H30Z', fill: true },
    { d: 'M45 73H55V89H45Z', fill: true },
    { d: 'M50 87A6 6 0 1 1 50 99A6 6 0 1 1 50 87Z', fill: true },
  ],

  shield: [
    { d: 'M50 6L86 19V49C86 70 68 87 50 96C32 87 14 70 14 49V19Z', fill: true },
    { d: 'M50 15L77 25V49C77 66 63 79 50 86C37 79 23 66 23 49V25Z', strokeWidth: 2 },
    { d: 'M50 30L55 43L68 48L55 53L50 66L45 53L32 48L45 43Z', strokeWidth: 2 },
  ],

  chalice: [
    { d: 'M15 12H85L79 35C74 52 64 59 50 59C36 59 26 52 21 35Z', fill: true },
    { d: 'M22 21H78 M28 30Q50 43 72 30', strokeWidth: 2 },
    { d: 'M50 58V85', strokeWidth: 7 },
    { d: 'M50 79L25 91V95H75V91Z', fill: true },
  ],

  mirror: [
    { d: 'M50 5A29 34 0 1 1 50 73A29 34 0 1 1 50 5Z', strokeWidth: 5 },
    { d: 'M50 14A20 25 0 1 1 50 64A20 25 0 1 1 50 14Z', strokeWidth: 2 },
    { d: 'M39 44L57 23 M47 50L64 31', strokeWidth: 2 },
    { d: 'M45 72H55L58 94Q50 99 42 94Z', fill: true },
  ],

  lantern: [
    { d: 'M38 16V11A12 8 0 0 1 62 11V16', strokeWidth: 3 },
    { d: 'M18 29L31 16H69L82 29Z', fill: true },
    { d: 'M25 29H75L70 82H30Z', strokeWidth: 4 },
    { d: 'M37 29L40 82 M63 29L60 82', strokeWidth: 2 },
    { d: 'M50 39C51 51 64 55 59 66C55 77 42 74 40 65C38 57 47 48 50 39Z', fill: true },
    { d: 'M24 82H76L81 94H19Z', fill: true },
  ],

  crown: [
    { d: 'M8 27L29 44L50 10L71 44L92 27L80 77H20Z', fill: true },
    { d: 'M20 77H80V90H20Z', fill: true },
    { d: 'M50 43L58 56L50 69L42 56Z', strokeWidth: 2 },
    { d: 'M25 83H75', opacity: 0.6 },
  ],

  mask: [
    { d: 'M13 15Q50 29 87 15L82 55C77 78 62 92 50 96C38 92 23 78 18 55Z', fill: true },
    { d: 'M25 39Q35 29 44 43Q33 50 25 39Z M56 43Q65 29 75 39Q67 50 56 43Z', strokeWidth: 3 },
    { d: 'M31 63Q50 84 69 63 M50 44L46 58H54', strokeWidth: 2.5 },
  ],

  owl: [
    { d: 'M23 12L37 22Q50 15 63 22L77 12L83 39C94 68 77 93 50 95C23 93 6 68 17 39Z', fill: true },
    { d: 'M36 27A14 14 0 1 1 36 55A14 14 0 1 1 36 27Z M64 27A14 14 0 1 1 64 55A14 14 0 1 1 64 27Z', strokeWidth: 3 },
    { d: 'M36 36V46 M64 36V46', strokeWidth: 4 },
    { d: 'M45 54L50 63L55 54Z', strokeWidth: 2 },
    { d: 'M22 60Q35 65 38 84 M78 60Q65 65 62 84 M43 72L50 79L57 72', strokeWidth: 2.5 },
  ],

  raven: [
    { d: 'M73 13C84 13 88 20 87 26L98 31L84 37C78 47 77 57 66 68L44 83L21 96L27 77L8 85L24 61C19 38 36 22 58 25C61 17 66 13 73 13Z', fill: true },
    { d: 'M31 58Q48 35 68 44Q56 68 31 77Z', strokeWidth: 2 },
    { d: 'M75 23H77', strokeWidth: 3 },
    { d: 'M53 78L50 92H63 M62 74L61 87H73', strokeWidth: 2.5 },
  ],

  butterfly: [
    { d: 'M46 48C35 14 6 4 6 29C6 46 19 56 37 59C9 62 11 88 30 91C42 92 48 73 50 61Z', fill: true },
    { d: 'M54 48C65 14 94 4 94 29C94 46 81 56 63 59C91 62 89 88 70 91C58 92 52 73 50 61Z', fill: true },
    { d: 'M50 37V81 M50 37Q44 15 35 12 M50 37Q56 15 65 12', strokeWidth: 3 },
    { d: 'M16 25L44 53 M84 25L56 53 M25 79L44 61 M75 79L56 61', opacity: 0.6 },
  ],

  feather: [
    { d: 'M15 94C23 68 43 45 85 6', strokeWidth: 3 },
    { d: 'M29 70C7 31 53 5 85 6C89 42 63 78 29 70Z', fill: true },
    { d: 'M35 63L29 40 M45 52L42 26 M55 41L57 17 M35 63L57 65 M45 52L69 51 M55 41L78 34', strokeWidth: 2 },
  ],

  lotus: [
    { d: 'M50 12C28 32 32 55 50 76C68 55 72 32 50 12Z', fill: true },
    { d: 'M50 76C18 75 8 43 13 27C36 32 48 50 50 76Z M50 76C82 75 92 43 87 27C64 32 52 50 50 76Z', fill: true },
    { d: 'M50 79C21 88 4 72 4 56C25 53 43 65 50 79Z M50 79C79 88 96 72 96 56C75 53 57 65 50 79Z', strokeWidth: 3 },
    { d: 'M22 91H78 M35 96H65', strokeWidth: 2 },
  ],

  labyrinth: [
    { d: 'M50 96V86H15V15H85V85H65V35H35V65H50V50', strokeWidth: 4 },
    { d: 'M40 96H5V5H95V95H55V45H45V55', strokeWidth: 2.5 },
    { d: 'M25 75V25H75V75', strokeWidth: 3 },
  ],
}
