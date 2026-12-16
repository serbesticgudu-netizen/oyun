import { Cinzel, Cormorant_Garamond, Inter, Lora } from 'next/font/google'

const brand = Cinzel({ weight: '500', subsets: ['latin'], variable: '--theia-brand-face', display: 'swap', preload: false })
const headings = Cormorant_Garamond({ weight: '600', subsets: ['latin', 'latin-ext'], variable: '--theia-display-face', display: 'swap', preload: false })
const reading = Lora({ weight: '400', subsets: ['latin', 'latin-ext'], variable: '--theia-reading-face', display: 'swap', preload: false })
const interfaceFont = Inter({ weight: '400', subsets: ['latin', 'latin-ext'], variable: '--theia-ui-face', display: 'swap', preload: false })

export const portalFontClass = [brand.variable, headings.variable, reading.variable, interfaceFont.variable].join(' ')
