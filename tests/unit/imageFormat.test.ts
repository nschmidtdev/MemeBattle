import { describe, expect, it } from 'vitest'
import { detectImageFormat } from '../../src/lib/imageFormat'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
const GIF87A = Buffer.from('GIF87a', 'ascii')
const GIF89A = Buffer.from('GIF89a', 'ascii')
const WEBP = Buffer.concat([Buffer.from('RIFF', 'ascii'), Buffer.from([0x00, 0x00, 0x00, 0x00]), Buffer.from('WEBP', 'ascii')])

describe('detectImageFormat', () => {
  it('detects PNG from its 8-byte signature', () => {
    expect(detectImageFormat(PNG)).toEqual({ ext: '.png', contentType: 'image/png' })
  })

  it('detects JPEG from the FF D8 FF prefix', () => {
    expect(detectImageFormat(JPEG)).toEqual({ ext: '.jpg', contentType: 'image/jpeg' })
  })

  it('detects GIF87a', () => {
    expect(detectImageFormat(GIF87A)).toEqual({ ext: '.gif', contentType: 'image/gif' })
  })

  it('detects GIF89a', () => {
    expect(detectImageFormat(GIF89A)).toEqual({ ext: '.gif', contentType: 'image/gif' })
  })

  it('detects WebP from RIFF....WEBP', () => {
    expect(detectImageFormat(WEBP)).toEqual({ ext: '.webp', contentType: 'image/webp' })
  })

  it('returns null for empty input', () => {
    expect(detectImageFormat(Buffer.alloc(0))).toBeNull()
  })

  it('returns null for arbitrary non-image bytes', () => {
    expect(detectImageFormat(Buffer.from('hello world', 'utf8'))).toBeNull()
  })

  it('returns null for a truncated PNG signature', () => {
    expect(detectImageFormat(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a]))).toBeNull()
  })

  it('returns null when a JPEG prefix is cut short', () => {
    expect(detectImageFormat(Buffer.from([0xff, 0xd8]))).toBeNull()
  })

  it('returns null when the WebP chunk marker is absent', () => {
    const notWebp = Buffer.concat([
      Buffer.from('RIFF', 'ascii'),
      Buffer.from([0x00, 0x00, 0x00, 0x00]),
      Buffer.from('WAVE', 'ascii'),
    ])
    expect(detectImageFormat(notWebp)).toBeNull()
  })
})
