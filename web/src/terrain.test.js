import { expect, test } from 'vitest'
import { buildTerrain, heightAt } from './terrain.js'

test('the land is the same on every visit', () => {
  expect(heightAt(40, -100)).toBe(heightAt(40, -100))
})

test('a lake lies in front, with mountains behind and to the sides', () => {
  expect(heightAt(0, 20)).toBeLessThan(0)
  const highest = (z) => Math.max(...Array.from({ length: 100 }, (_, i) => heightAt(i * 5 - 250, z)))
  expect(highest(-200)).toBeGreaterThan(30)
})

test('some ground is in the sun and some in shadow', () => {
  const { heights, light } = buildTerrain(120, 100)
  expect(heights.every(Number.isFinite)).toBe(true)
  expect(light.every((v) => v >= 0 && v <= 1)).toBe(true)
  expect(light.filter((v) => v === 0).length).toBeGreaterThan(500)
  expect(light.filter((v) => v === 1).length).toBeGreaterThan(500)
})
