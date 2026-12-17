import { portraitFields, type PortraitField } from './persona-portrait'

export const portraitMaxBytes = 20 * 1024 * 1024

export async function inspectPortrait(blob: Blob, path: string, field: PortraitField) {
  if (blob.size > portraitMaxBytes) throw new Error('Portre dosyası en fazla 20 MiB olabilir.')
  const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer())
  const marker = new TextDecoder().decode(bytes)
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)
  const webp = marker.startsWith('RIFF') && marker.slice(8) === 'WEBP'
  if (!(path.toLowerCase().endsWith('.png') ? png : webp)) {
    throw new Error('Dosya biçimi uzantısıyla eşleşmiyor. PNG veya WebP kullan.')
  }

  const image = await createImageBitmap(blob).catch(() => { throw new Error('Görsel açılamadı.') })
  try {
    const { ratio: [width, height] } = portraitFields[field]
    if (image.width * image.height > 16_000_000) throw new Error('Portre en fazla 16 megapiksel olabilir.')
    if (Math.abs(image.width * height / width - image.height) > 1) {
      throw new Error(`Görsel ${image.width} × ${image.height}. Beklenen oran ${width}:${height}.`)
    }
    return image
  } catch (error) {
    image.close()
    throw error
  }
}

export function portraitCanvas(image: ImageBitmap, maxWidth: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.min(image.width, maxWidth)
  canvas.height = Math.round(image.height * canvas.width / image.width)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Görsel işlenemedi.')
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return { canvas, context }
}

export function hasTransparentBackground(image: ImageBitmap) {
  const { canvas, context } = portraitCanvas(image, image.width)
  const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data
  for (let index = 3; index < rgba.length; index += 4) {
    if (rgba[index] === 0) return true
  }
  return false
}

export async function encodePortrait(image: ImageBitmap, width: number, budget: number) {
  const { canvas } = portraitCanvas(image, width)
  for (const quality of [0.92, 0.88, 0.84, 0.80]) {
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', quality))
    if (!blob || blob.type !== 'image/webp') throw new Error('Tarayıcı WebP üretimini desteklemiyor.')
    if (blob.size <= budget || quality === 0.80) return blob
  }
  throw new Error('WebP üretilemedi.')
}

export const portraitEncoding = {
  kimlik_portresi_url: { width: 1024, budget: 250_000 },
  portal_portresi_url: { width: 1600, budget: 800_000 },
  tam_boy_portre_url: { width: 1600, budget: 1_200_000 },
} satisfies Record<PortraitField, { width: number; budget: number }>
