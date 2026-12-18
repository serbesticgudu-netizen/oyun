// Compile src/lib/identity to a scratch directory, then pass that directory.
import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const compiled = path.resolve(process.argv[2])
const { default: { archetypes, archetypeIds, families } } = await import(pathToFileURL(path.join(compiled, 'catalog.js')).href)
const { default: { resonanceMatrices, scoreArchetypes, scoreElements } } = await import(pathToFileURL(path.join(compiled, 'resonance.js')).href)

const input = {
  calling: 'idrak', objects: ['ancient-lantern', 'bronze-sword'],
  encounters: { 'forgotten-temple': 'decipher', 'crownless-kingdom': 'govern', 'broken-statue': 'restore',
    'festival-of-masks': 'entertain', 'silent-oracle': 'research', 'last-bridge': 'protect' },
}
const total = object => Object.values(object).reduce((a, b) => a + b, 0)
const result = scoreArchetypes('1.1-candidate', input)
assert.equal(total(result.scores), 51)
assert.deepEqual(result, scoreArchetypes('1.1-candidate', input))
assert.deepEqual(result, scoreArchetypes('1.1-candidate', { ...input, objects: [...input.objects].reverse() }))
assert.throws(() => scoreArchetypes('1.1-candidate', { ...input, objects: [input.objects[0], input.objects[0]] }))
assert.throws(() => scoreArchetypes('1.1-candidate', { ...input, calling: 'constructor' }))
assert.throws(() => scoreArchetypes('1.1-candidate', { ...input, objects: ['invalid', input.objects[0]] }))
assert.throws(() => scoreArchetypes('1.1-candidate', { ...input, encounters: {} }))
assert.throws(() => scoreArchetypes('1.1-candidate', { ...input, encounters: { ...input.encounters, 'silent-oracle': 'invalid' } }))
const elements = scoreElements({ yasamak: 'gaia', yaratmak: 'gaia', yenidenKesfetmek: 'phos' })
assert.equal(total(elements.scores), 8)
assert.equal(elements.scores.gaia, 5)
assert.equal(elements.interpretation.phos, 'Belirgin')
assert.throws(() => scoreElements({ yasamak: 'gaia' }))
assert.throws(() => scoreElements({ yasamak: 'gaia', yaratmak: 'skia', yenidenKesfetmek: 'invalid' }))

const index = new Map(archetypeIds.map((id, i) => [id, i]))
const zeros = () => Array(12).fill(0)
const add = (a, b) => a.map((value, i) => value + b[i])
const vector = triple => {
  const scores = zeros()
  triple.forEach((id, i) => { scores[index.get(id)] += 3 - i })
  return scores
}

for (const [version, matrix] of Object.entries(resonanceMatrices)) {
  const objectVectors = Object.values(matrix.objects).map(vector)
  const encounterIds = Object.keys(matrix.encounters)
  const encounterChoices = Object.values(matrix.encounters).map(Object.entries)
  let encounters = [{ scores: zeros(), answers: {} }]
  encounterChoices.forEach((selections, i) => {
    encounters = encounters.flatMap(e => selections.map(([choice, weights]) => ({
      scores: add(e.scores, vector(weights)), answers: { ...e.answers, [encounterIds[i]]: choice },
    })))
  })
  const representation = Array.from({ length: 12 }, () => [0, 0, 0])
  for (const weights of [...Object.values(matrix.objects), ...Object.values(matrix.encounters).flatMap(Object.values)]) {
    weights.forEach((id, rank) => { representation[index.get(id)][rank]++ })
  }
  const totals = zeros(), highs = zeros(), sole = zeros(), joint = zeros(), weighted = zeros()
  const score = zeros()
  const units = 27720  // Least common multiple of possible tie sizes 1 through 12.
  let combinations = 0, ties = 0, tieInput
  for (const calling of Object.keys(families)) {
    const call = archetypeIds.map(id => Number(archetypes[id][1] === calling))
    for (let a = 0; a < objectVectors.length; a++) {
      for (let b = a + 1; b < objectVectors.length; b++) {
        const base = add(add(call, objectVectors[a]), objectVectors[b])
        for (const encounter of encounters) {
          let high = 0, winners = 0, sum = 0
          for (let i = 0; i < 12; i++) {
            const points = base[i] + encounter.scores[i]
            sum += points
            score[i] = points
            totals[i] += points
            highs[i] = Math.max(highs[i], points)
            if (points > high) { high = points; winners = 0 }
            if (points === high) winners++
          }
          assert.equal(sum, 51)
          combinations++
          if (winners > 1) {
            ties++
            tieInput ??= { calling, objects: [Object.keys(matrix.objects)[a], Object.keys(matrix.objects)[b]], encounters: encounter.answers }
          }
          for (let i = 0; i < 12; i++) {
            if (score[i] !== high) continue
            if (winners === 1) sole[i]++
            else joint[i]++
            weighted[i] += units / winners
          }
        }
      }
    }
  }
  assert.equal(combinations, 1081344)
  assert.equal(total(weighted), combinations * units)
  const tie = scoreArchetypes(version, tieInput)
  assert.equal(tie.gap, 0)
  assert.ok(tie.leaders.length > 1)
  assert.deepEqual(tie, scoreArchetypes(version, tieInput))
  console.log(JSON.stringify({ version, combinations, ties, tieRate: ties / combinations,
    archetypes: archetypeIds.map((id, i) => ({ id, representation: representation[i], maximum: highs[i],
      average: totals[i] / combinations, sole: sole[i], joint: joint[i], winShare: weighted[i] / units / combinations })) }))
}
