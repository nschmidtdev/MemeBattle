/**
 * Shared magic-byte detection for the raster formats the app accepts
 * (PNG, JPEG, GIF, WebP). The client-supplied filename and MIME type are
 * deliberately ignored: an HTML/SVG file renamed to "x.png" must not be
 * stored and served as an image.
 */

export interface ImageFormat {
  /** Lower-case extension including the leading dot, e.g. ".png". */
  ext: string
  contentType: string
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** Sniff the real image type from magic bytes, or null when unknown. */
export function detectImageFormat(buffer: Buffer): ImageFormat | null {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return { ext: '.png', contentType: 'image/png' }
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', contentType: 'image/jpeg' }
  }
  if (buffer.length >= 6) {
    const gif = buffer.subarray(0, 6).toString('ascii')
    if (gif === 'GIF87a' || gif === 'GIF89a') {
      return { ext: '.gif', contentType: 'image/gif' }
    }
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', contentType: 'image/webp' }
  }
  return null
}
