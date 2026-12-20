
import sharp from 'sharp'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
)

const sourceRoot = path.join(
  root, 'assets-source', 'identity-ritual'
)

const targetRoot = path.join(
  root, 'public', 'theia', 'identity-ritual'
)

const groups = [
  { name: 'artifacts', width: 768, height: 768, quality: 88 },
  { name: 'realms', width: 1920, height: 1080, quality: 85 },
  { name: 'calls', width: 1200, height: 1600, quality: 85 },
  { name: 'encounters', width: 1920, height: 1080, quality: 85 },
  { name: 'compass', width: 1200, height: 1600, quality: 85 },
  { name: 'scenes', width: 1920, height: 1080, quality: 85 },
]

function mb(bytes) {
  return (bytes / 1024 / 1024).toFixed(2) + ' MB'
}

async function main() {
  let sourceBytes = 0
  let targetBytes = 0
  let count = 0

  const report = []

  for (const group of groups) {
    const sourceDir = path.join(sourceRoot, group.name)
    const targetDir = path.join(targetRoot, group.name)

    await fs.mkdir(targetDir, { recursive: true })

    let files

    try {
      files = await fs.readdir(sourceDir)
    } catch (error) {
      if (error.code === 'ENOENT') continue
      throw error
    }

    for (const file of files.sort()) {
      if (!/\.png$/i.test(file)) continue

      const input = path.join(sourceDir, file)

      const output = path.join(
        targetDir,
        file.replace(/\.png$/i, '.webp')
      )

      const metadata = await sharp(input).metadata()
      const original = await fs.stat(input)

      const result = await sharp(input)
        .rotate()
        .resize({
          width: group.width,
          height: group.height,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({
          quality: group.quality,
          alphaQuality: 100,
          effort: 6,
        })
        .toFile(output)

      sourceBytes += original.size
      targetBytes += result.size
      count++

      report.push({
        file: `${group.name}/${file}`,
        source: `${metadata.width}x${metadata.height}`,
        output: `${result.width}x${result.height}`,
        alpha: metadata.hasAlpha ? 'yes' : 'no',
        original: mb(original.size),
        optimized: mb(result.size),
        saved: (
          (1 - result.size / original.size) * 100
        ).toFixed(1) + '%',
      })
    }
  }

  console.table(report)

  console.log('\nRITUAL ASSET REPORT')
  console.log('Images:', count)
  console.log('Original:', mb(sourceBytes))
  console.log('Optimized:', mb(targetBytes))

  if (sourceBytes > 0) {
    console.log(
      'Reduction:',
      ((1 - targetBytes / sourceBytes) * 100).toFixed(2) + '%'
    )
  }

  console.log('\nSource PNG files preserved.')
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
