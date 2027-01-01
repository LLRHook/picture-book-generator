import { imageTypes, LIMIT, validBook } from './book.js'
import { dimensions } from './image.js'

// Four-byte magic, little-endian JSON length, UTF-8 manifest, then the
// original image blobs in page order. No conversion to base64 on save.
const header = 8
const maxManifest = 64 * 1024
export const maxBytes = header + maxManifest + LIMIT.pages * LIMIT.image
const magic = 0x42424b31 // BBK1

function check(condition) {
  if (!condition) throw new Error('Choose a complete Brispy Boggles book (.bbk).')
}

export function archive(book) {
  check(validBook(book))
  const images = []
  const pages = book.pages.map(({ text, alt, right, color, image }) => {
    if (image) images.push(image)
    return { text, alt, right, color, type: image?.type ?? '', bytes: image?.size ?? 0 }
  })
  const description = { title: book.title, author: book.author, pages }
  const meta = new TextEncoder().encode(JSON.stringify(description))
  check(meta.length <= maxManifest)
  const prefix = new DataView(new ArrayBuffer(header))
  prefix.setUint32(0, magic)
  prefix.setUint32(4, meta.length, true)
  return new Blob([prefix, meta, ...images], { type: 'application/octet-stream' })
}

function webpSize(data) {
  check(data.byteLength >= 25 && data.getUint32(0) === 0x52494646 &&
    data.getUint32(8) === 0x57454250 && data.getUint32(4, true) + 8 === data.byteLength)
  const u16 = pos => data.getUint16(pos, true)
  const u24 = pos => u16(pos) + 65536 * data.getUint8(pos + 2)
  const tag = data.getUint32(12)
  if (tag === 0x5650384c) { // VP8L
    check(data.getUint8(20) === 0x2f)
    const packed = data.getUint32(21, true)
    return [1 + (packed & 16383), 1 + ((packed >>> 14) & 16383)]
  }
  check(data.byteLength >= 30)
  if (tag === 0x56503858) { // VP8X, static pictures only
    check(!(data.getUint8(20) & 2))
    return [1 + u24(24), 1 + u24(27)]
  }
  check(tag === 0x56503820) // VP8
  return [u16(26) & 16383, u16(28) & 16383]
}

async function verifyImage(image, buffer) {
  const data = new DataView(buffer)
  const [w, h] = image.type === 'image/webp' ? webpSize(data) : dimensions(data, image.type)
  check(w && h && Math.max(w, h) <= LIMIT.edge)
  const bitmap = await createImageBitmap(image)
  try {
    check(bitmap.width === w && bitmap.height === h)
  } finally {
    bitmap.close()
  }
}

export async function restore(file) {
  check(file.size > header && file.size <= maxBytes)
  const prefix = new DataView(await file.slice(0, header).arrayBuffer())
  check(prefix.getUint32(0) === magic)
  const length = prefix.getUint32(4, true)
  check(length > 0 && length <= maxManifest && header + length <= file.size)
  let meta
  try {
    const bytes = await file.slice(header, header + length).arrayBuffer()
    meta = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    check(false)
  }
  check(Array.isArray(meta?.pages) && meta.pages.length <= LIMIT.pages)
  let cursor = header + length
  const pages = meta.pages.map(page => {
    check(page && Number.isSafeInteger(page.bytes) && page.bytes >= 0 && page.bytes <= LIMIT.image)
    const { text, alt, right, color, bytes, type } = page
    check((bytes ? imageTypes.includes(type) : type === '') && cursor + bytes <= file.size)
    const image = bytes ? file.slice(cursor, cursor + bytes, type) : null
    cursor += bytes
    return { id: crypto.randomUUID(), text, alt, right, color, image }
  })
  const book = { title: meta.title, author: meta.author, pages }
  check(cursor === file.size && validBook(book))

  // Decode in sequence so opening a full book needs one temporary bitmap.
  for (const page of pages) {
    if (page.image) {
      // Detach bytes from the chosen file. Overwriting a backup elsewhere
      // must never invalidate the editor's live object URLs.
      const bytes = await page.image.arrayBuffer()
      page.image = new Blob([bytes], { type: page.image.type })
      await verifyImage(page.image, bytes)
    }
  }
  return book
}
