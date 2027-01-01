import test from 'node:test'
import assert from 'node:assert/strict'
import { archive, maxBytes, restore } from '../src/archive.js'
import { newBook, insertPage, LIMIT, colors } from '../src/book.js'
import { encodePicture } from '../src/image.js'

test('archive preserves page order and formatting with fresh page identities', async () => {
  let book = newBook()
  while (book.pages.length < LIMIT.pages) book = insertPage(book, book.pages.length - 1)
  book.title = '日光 ☀'
  book.author = '<A & B>'
  book.pages.forEach((p, i) => {
    p.text = 'Once upon a time 🌻\n' + i
    p.right = i % 2 === 0
    p.color = colors[i % colors.length]
  })
  const packed = archive(book)
  const other = await restore(packed)
  assert.notEqual(book.pages[0].id, other.pages[0].id)
  assert.equal(await archive(other).text(), await packed.text())
  assert.ok(!Object.hasOwn(other, 'revision'))
})

test('a picture is copied as bytes without invoking a decoder or base64 conversion', async () => {
  const book = newBook()
  book.pages[0].image = new Blob([new Uint8Array(LIMIT.image).fill(37)], { type: 'image/webp' })
  const file = archive(book)
  assert.ok(file.size < LIMIT.image + 300)
  assert.deepEqual(new Uint8Array(await file.slice(-10).arrayBuffer()), new Uint8Array(10).fill(37))
  await assert.rejects(restore(file))
})

test('incomplete, unrecognized and oversized files fail before replacement', async () => {
  const data = archive(newBook())
  const extra = new Blob([data, 'tail'])
  for (const file of [new Blob(), extra, data.slice(0, data.size - 1), new Blob(['bad', data]),
    { size: maxBytes + 1 }, new Blob([data.slice(0, 4), new Uint8Array(4).fill(255), data])]) {
    await assert.rejects(restore(file), /complete/)
  }
  const book = newBook()
  book.pages[0].text = 'a'.repeat(LIMIT.text + 1)
  assert.throws(() => archive(book))
})

test('invalid fields and false picture lengths cannot replace a book', async () => {
  const file = archive(newBook())
  const header = file.slice(0, 8)
  const text = await file.slice(8).text()
  for (const [a, b] of [['"right":false', '"right":12345'], ['"bytes":0', '"bytes":1'],
    ['Lilac', 'Pearl'], ['"alt"', '"xyz"']]) {
    assert.ok(text.includes(a))
    await assert.rejects(restore(new Blob([header, text.replace(a, b)])), /complete/)
  }
})

test('a browser without WebP export keeps PNG transparency and can encode a JPEG photo', async () => {
  const fallback = { toBlob: (callback, type) => callback(new Blob(['image'], {
    type: type === 'image/webp' ? 'image/png' : type,
  })) }
  assert.equal((await encodePicture(fallback)).type, 'image/png')
  assert.equal((await encodePicture(fallback, true)).type, 'image/jpeg')
  await assert.rejects(encodePicture({ toBlob: callback => callback(null) }))
})
