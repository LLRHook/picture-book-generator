import { LIMIT } from './book.js'

// Check the dimensions before handing a compressed file to the browser decoder.
export function dimensions(data, type) {
  const u16 = offset => data.getUint16(offset)
  if (type === 'image/png' && data.byteLength >= 24 &&
      data.getUint32(0) === 0x89504e47 && data.getUint32(4) === 0x0d0a1a0a &&
      data.getUint32(8) === 13 && data.getUint32(12) === 0x49484452) {
    return [data.getUint32(16), data.getUint32(20)]
  }
  if (type === 'image/jpeg' && data.byteLength >= 2 && u16(0) === 0xffd8) {
    let pos = 2
    while (pos + 4 <= data.byteLength && data.getUint8(pos) === 0xff) {
      const marker = data.getUint8(pos + 1)
      if (marker === 0xff) { pos++; continue }
      if (marker === 0xda || marker === 0xd9) break
      const length = u16(pos + 2)
      if (length < 2 || pos + 2 + length > data.byteLength) break
      if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8) {
        return [u16(pos + 7), u16(pos + 5)]
      }
      pos += 2 + length
    }
  }
  throw new Error('Choose a valid PNG or JPEG image.')
}

export async function prepareImage(file) {
  if (!file.size || file.size > LIMIT.file) throw new Error('Choose an image up to 8 MB.')
  const [w, h] = dimensions(new DataView(await file.arrayBuffer()), file.type)
  if (!w || !h || w * h > LIMIT.pixels || Math.max(w, h) > 16384) {
    throw new Error('Use a smaller image, up to 16 megapixels and 16,384 pixels per side.')
  }

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('This picture could not be opened. Try another PNG or JPEG.')
  })
  const canvas = document.createElement('canvas')
  try {
    const scale = Math.min(1, LIMIT.edge / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return await encodePicture(canvas, file.type === 'image/jpeg')
  } finally {
    bitmap.close()
    canvas.width = canvas.height = 0
  }
}

export async function encodePicture(canvas, photo = false) {
  const encode = type => new Promise(resolve => canvas.toBlob(resolve, type, 0.85))
  // Some browsers return PNG when no WebP encoder is available.
  let blob = await encode('image/webp')
  if (photo && blob?.type === 'image/png') blob = await encode('image/jpeg')
  if (!blob || blob.size === 0 || blob.size > LIMIT.image) {
    throw new Error('Could not fit this picture into 1 MB. Try a simpler image.')
  }
  return blob
}
