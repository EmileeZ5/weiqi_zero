import { expect, test } from 'vitest'
import { buildPine } from './trees.js'

test('a pine is a solid shape about one unit tall, the same every time', () => {
  const tree = buildPine(3)
  const at = tree.attributes.position
  expect(at.array.every(Number.isFinite)).toBe(true)
  tree.computeBoundingBox()
  const { min, max } = tree.boundingBox
  expect(max.y).toBeGreaterThan(0.9)
  expect(max.y).toBeLessThan(1.25)
  expect(max.z - min.z).toBeGreaterThan(0.3) // it has depth, not one flat sheet
  expect(Array.from(buildPine(3).attributes.position.array)).toEqual(Array.from(at.array))
})

test('far trees use far fewer triangles than near ones', () => {
  expect(buildPine(1, 0.25).attributes.position.count).toBeLessThan(buildPine(1).attributes.position.count / 2.5)
})
