import test from 'node:test'
import assert from 'node:assert/strict'
import { editPage, insertPage, LIMIT, movePage, newBook, removePage, validBook } from '../src/book.js'
import { imageChanges } from '../src/storage.js'
import { dimensions, prepareImage } from '../src/image.js'

test('insert after selection, move and remove preserve the original page and its picture', () => {
  let book = newBook()
  const id = book.pages[0].id
  book = editPage(book, id, { text: 'A pause.', image: new Blob(['x'], { type: 'image/webp' }) })
  const next = movePage(insertPage(book, 0), 0, 1)
  assert.equal(next.pages[1], book.pages[0])
  assert.equal(next.pages[0].text, '')
  assert.equal(book.pages.length, 1)
  assert.equal(movePage(next, 1, 1), next)
  assert.deepEqual(removePage(next, next.pages[0].id), book)
  assert.equal(removePage(book, id), book)
})

test('full book edits write no unchanged image blobs, removal deletes only its own blob', () => {
  let book = newBook()
  for (let i = 0; i < 50; i++) book = insertPage(book, 0)
  assert.equal(book.pages.length, LIMIT.pages)
  for (const page of book.pages) {
    book = editPage(book, page.id, { image: new Blob(['test'], { type: 'image/webp' }) })
  }
  const id = book.pages[0].id
  assert.ok(validBook(book))
  for (let i = 0; i < 100; i++) {
    const edited = editPage(book, id, { text: 'X'.repeat(i) })
    assert.equal(imageChanges(book, edited).size, 0)
    book = edited
  }
  assert.equal(imageChanges(book, movePage(book, 0, 1)).size, 0)
  assert.deepEqual([...imageChanges(book, removePage(book, id))], [[id, null]])
  assert.equal(imageChanges(book, newBook()).size, LIMIT.pages)
})

test('reject inconsistent, unbounded or unknown draft content', () => {
  const book = newBook()
  const p = book.pages[0]
  assert.ok(validBook(book))
  assert.ok(!validBook({ ...book, pages: [] }))
  assert.ok(!validBook({ ...book, pages: [p, p] }))
  for (const changes of [{ image: undefined }, { image: 'remote' }, { color: 'unknown' },
    { text: 'x'.repeat(LIMIT.text + 1) }, { text: '\n'.repeat(LIMIT.breaks + 1) }]) {
    assert.ok(!validBook(editPage(book, p.id, changes)))
  }
})

test('reject invalid, oversized and high pixel-count pictures before decode', async () => {
  await assert.rejects(prepareImage({ size: LIMIT.file + 1 }), /8 MB/)
  await assert.rejects(prepareImage(new Blob(['x'], { type: 'image/png' })), /valid PNG/)
  const png = Buffer.from('89504e470d0a1a0a0000000d494844520000100000001000', 'hex')
  await assert.rejects(prepareImage(new Blob([png], { type: 'image/png' })), /megapixels/)
  const jpeg = Uint8Array.from([255,216,255,224,0,3,1,255,194,0,8,8,0,42,0,24,1])
  assert.deepEqual(dimensions(new DataView(jpeg.buffer), 'image/jpeg'), [24, 42])
})
