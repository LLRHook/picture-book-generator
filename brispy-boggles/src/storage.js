import { LIMIT, newBook, validBook } from './book.js'

export function imageChanges(previous, next) {
  const changes = new Map()
  for (const page of previous.pages) {
    if (page.image && !next.pages.some(p => p.id === page.id)) changes.set(page.id, null)
  }
  for (const page of next.pages) {
    if (page.image !== (previous.pages.find(p => p.id === page.id)?.image ?? null)) {
      changes.set(page.id, page.image)
    }
  }
  return changes
}

// Keep small edits independent of image size. Metadata and changed blobs commit together.
export async function openDraft() {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('brispy-boggles', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('draft')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Storage busy'))
  })
  db.onversionchange = () => db.close()
  const initial = await new Promise((resolve, reject) => {
    const tx = db.transaction('draft')
    const store = tx.objectStore('draft')
    // One manifest, at most one image per page, and one slot to detect overflow.
    const keys = store.getAllKeys(null, LIMIT.pages + 2)
    const values = store.getAll(null, LIMIT.pages + 2)
    tx.oncomplete = () => resolve(new Map(keys.result.map((k, i) => [k, values.result[i]])))
    tx.onabort = () => reject(tx.error)
  })
  const meta = initial.get('book')
  let saved = newBook()
  if (initial.size) {
    if (meta?.version !== 1 || !Number.isSafeInteger(meta.revision) ||
        !Array.isArray(meta.pages) || meta.pages.length > LIMIT.pages ||
        !meta.pages.every(p => typeof p?.image === 'boolean') ||
        initial.size !== 1 + meta.pages.filter(p => p.image).length) {
      throw new Error('Unreadable draft')
    }
    saved = { title: meta.title, author: meta.author, pages: meta.pages.map(p => ({
      ...p, image: p.image ? initial.get(p.id) : null,
    })) }
    if (!validBook(saved)) throw new Error('Unreadable draft')
  }
  initial.clear()
  let revision = meta?.revision ?? 0

  function save(book) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('draft', 'readwrite')
      const store = tx.objectStore('draft')
      const current = store.get('book')
      let conflict = false
      current.onsuccess = () => {
        if ((current.result?.revision ?? 0) !== revision) {
          conflict = true
          tx.abort()
          return
        }
        for (const [key, image] of imageChanges(saved, book)) {
          if (image) store.put(image, key)
          else store.delete(key)
        }
        store.put({
          ...book, version: 1, revision: revision + 1,
          pages: book.pages.map(p => ({ ...p, image: !!p.image })),
        }, 'book')
      }
      tx.oncomplete = () => {
        saved = book
        revision++
        resolve()
      }
      tx.onabort = () => reject(conflict ? new Error('Conflict') : tx.error)
    })
  }
  return { book: saved, save }
}
