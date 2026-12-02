import { describe, expect, it } from 'vitest'
import { normalizeFreeformLine } from '../../src/lib/meme'
import { LINE_BOUNDS, ROTATION_BOUNDS, TEXT_WIDTH_BOUNDS } from '../../src/lib/types'

describe('normalizeFreeformLine', () => {
  it('returns null for entries that are not a usable line', () => {
    for (const raw of [null, undefined, 42, 'text', true, [], {}, { text: 42 }, { text: null }]) {
      expect(normalizeFreeformLine(raw, 120)).toBeNull()
    }
  })

  it('applies the documented style defaults when fields are missing', () => {
    expect(normalizeFreeformLine({ text: 'hello' }, 120)).toMatchObject({
      color: '#ffffff',
      stroke: '#000000',
      font: 'Impact',
      align: 'center',
      whiteBackground: false,
    })
  })

  it('clamps x, y, w, fontSize and rotation into their bounds', () => {
    expect(
      normalizeFreeformLine({ text: 'x', x: 0, y: 1.5, w: 0.01, fontSize: 0.9, rotation: 180 }, 120),
    ).toMatchObject({
      x: LINE_BOUNDS.xMin,
      y: LINE_BOUNDS.yMax,
      w: TEXT_WIDTH_BOUNDS.min,
      fontSize: LINE_BOUNDS.fontSizeMax,
      rotation: ROTATION_BOUNDS.max,
    })
  })

  it('keeps values at the exact bounds', () => {
    expect(
      normalizeFreeformLine(
        {
          text: 'x',
          x: LINE_BOUNDS.xMax,
          y: LINE_BOUNDS.yMin,
          w: TEXT_WIDTH_BOUNDS.max,
          fontSize: LINE_BOUNDS.fontSizeMin,
          rotation: ROTATION_BOUNDS.min,
        },
        120,
      ),
    ).toMatchObject({
      x: LINE_BOUNDS.xMax,
      y: LINE_BOUNDS.yMin,
      w: TEXT_WIDTH_BOUNDS.max,
      fontSize: LINE_BOUNDS.fontSizeMin,
      rotation: ROTATION_BOUNDS.min,
    })
  })

  it('falls back to the lower bound for missing or non-finite numbers', () => {
    expect(normalizeFreeformLine({ text: 'x', x: Number.NaN, y: Number.POSITIVE_INFINITY }, 120)).toMatchObject({
      x: LINE_BOUNDS.xMin,
      y: LINE_BOUNDS.yMin,
    })

    expect(normalizeFreeformLine({ text: 'x' }, 120)).toMatchObject({
      x: LINE_BOUNDS.xMin,
      y: LINE_BOUNDS.yMin,
      w: TEXT_WIDTH_BOUNDS.min,
      fontSize: LINE_BOUNDS.fontSizeMin,
      rotation: ROTATION_BOUNDS.min,
    })
  })

  it('coerces numeric strings and booleans the same way the server does', () => {
    expect(
      normalizeFreeformLine({ text: 'x', x: '0.5', y: '0.3', w: '0.8', fontSize: '0.06', rotation: '45' }, 120),
    ).toMatchObject({ x: 0.5, y: 0.3, w: 0.8, fontSize: 0.06, rotation: 45 })
    expect(normalizeFreeformLine({ text: 'x', x: null }, 120)?.x).toBe(LINE_BOUNDS.xMin)
  })

  it('truncates the text to maxTextLen', () => {
    expect(normalizeFreeformLine({ text: 'abcdefghij' }, 4)?.text).toBe('abcd')
  })

  it('defaults invalid colours and truncates over-long ones', () => {
    expect(normalizeFreeformLine({ text: 'x', color: 42, stroke: null }, 120)).toMatchObject({
      color: '#ffffff',
      stroke: '#000000',
    })
    expect(normalizeFreeformLine({ text: 'x', color: '#ff0000' }, 120)?.color).toBe('#ff0000')
    expect(normalizeFreeformLine({ text: 'x', color: 'x'.repeat(40) }, 120)?.color).toBe('x'.repeat(20))
  })

  it('defaults an invalid font to Impact and truncates over-long fonts', () => {
    expect(normalizeFreeformLine({ text: 'x', font: 42 }, 120)?.font).toBe('Impact')
    expect(normalizeFreeformLine({ text: 'x', font: 'Comic Sans MS' }, 120)?.font).toBe('Comic Sans MS')
    expect(normalizeFreeformLine({ text: 'x', font: 'x'.repeat(80) }, 120)?.font).toBe('x'.repeat(40))
  })

  it('keeps left/right align and defaults everything else to center', () => {
    expect(normalizeFreeformLine({ text: 'x', align: 'left' }, 120)?.align).toBe('left')
    expect(normalizeFreeformLine({ text: 'x', align: 'right' }, 120)?.align).toBe('right')
    expect(normalizeFreeformLine({ text: 'x', align: 'center' }, 120)?.align).toBe('center')
    expect(normalizeFreeformLine({ text: 'x', align: 'middle' }, 120)?.align).toBe('center')
    expect(normalizeFreeformLine({ text: 'x', align: 'LEFT' }, 120)?.align).toBe('center')
    expect(normalizeFreeformLine({ text: 'x', align: 42 }, 120)?.align).toBe('center')
  })

  it('keeps a provided id and truncates it to 32 characters', () => {
    expect(normalizeFreeformLine({ text: 'x', id: 'line-a' }, 120)?.id).toBe('line-a')
    expect(normalizeFreeformLine({ text: 'x', id: 'x'.repeat(64) }, 120)?.id).toBe('x'.repeat(32))
  })

  it('derives a stable fallback id when the id is missing or empty', () => {
    const a = normalizeFreeformLine({ text: 'hello' }, 120)
    const b = normalizeFreeformLine({ text: 'hello' }, 120)
    const c = normalizeFreeformLine({ text: 'hello', id: '' }, 120)

    expect(a?.id).toMatch(/^line-[0-9a-f]{8}$/)
    expect(a?.id).toBe(b?.id)
    expect(a?.id).toBe(c?.id)
    expect(normalizeFreeformLine({ text: 'world' }, 120)?.id).not.toBe(a?.id)
  })

  it('assigns each missing id from the injected factory', () => {
    const ids: string[] = []
    const factory = () => {
      const id = `factory-${ids.length + 1}`
      ids.push(id)
      return id
    }
    const a = normalizeFreeformLine({ text: 'first' }, 120, factory)
    const b = normalizeFreeformLine({ text: 'second' }, 120, factory)

    expect(a?.id).toBe('factory-1')
    expect(b?.id).toBe('factory-2')
    expect(a?.id).not.toBe(b?.id)
  })

  it('does not call the id factory when an id is already present', () => {
    let calls = 0
    const factory = () => {
      calls += 1
      return 'generated'
    }
    expect(normalizeFreeformLine({ text: 'x', id: 'line-a' }, 120, factory)?.id).toBe('line-a')
    expect(calls).toBe(0)
  })

  it('sets whiteBackground only for a strict true', () => {
    expect(normalizeFreeformLine({ text: 'x', whiteBackground: true }, 120)?.whiteBackground).toBe(true)
    expect(normalizeFreeformLine({ text: 'x', whiteBackground: false }, 120)?.whiteBackground).toBe(false)
    expect(normalizeFreeformLine({ text: 'x', whiteBackground: 'true' }, 120)?.whiteBackground).toBe(false)
    expect(normalizeFreeformLine({ text: 'x' }, 120)?.whiteBackground).toBe(false)
  })
})
