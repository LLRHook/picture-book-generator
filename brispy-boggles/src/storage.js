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
  let buffered = false
  function readImage(id) {
    const value = initial.get(id)
    if (value instanceof Blob) return value
    if (!(value?.bytes instanceof ArrayBuffer) || value.bytes.byteLength > LIMIT.image ||
        typeof value.type !== 'string') throw new Error('Unreadable picture')
    buffered = true
    return new Blob([value.bytes], { type: value.type })
  }
  let saved = newBook()
  if (initial.size) {
    if (meta?.version !== 1 || !Number.isSafeInteger(meta.revision) ||
        !Array.isArray(meta.pages) || meta.pages.length > LIMIT.pages ||
        !meta.pages.every(p => typeof p?.image === 'boolean') ||
        initial.size !== 1 + meta.pages.filter(p => p.image).length) {
      throw new Error('Unreadable draft')
    }
    saved = { title: meta.title, author: meta.author, pages: meta.pages.map(p => ({
      ...p, image: p.image ? readImage(p.id) : null,
    })) }
    if (!validBook(saved)) throw new Error('Unreadable draft')
  }
  initial.clear()
  let revision = meta?.revision ?? 0

  function commit(book, changes) {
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
        for (const [key, image] of changes) {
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
  async function write(book) {
    const changes = imageChanges(saved, book)
    if (!buffered) {
      try {
        return await commit(book, changes)
      } catch (error) {
        // Some local WebKit pages can store bytes but cannot persist Blobs.
        // Only retry a failed image transaction, never a stale revision.
        if (error?.name !== 'UnknownError' || ![...changes.values()].some(Boolean)) throw error
        buffered = true
      }
    }
    // Await byte conversion before starting the transaction. Metadata-only
    // edits continue to leave every picture untouched.
    for (const [key, image] of changes) {
      if (image) changes.set(key, { type: image.type, bytes: await image.arrayBuffer() })
    }
    return commit(book, changes)
  }

  let tail = Promise.resolve()
  function save(book) {
    const current = tail.then(() => write(book))
    tail = current.catch(() => {})
    return current
  }
  return { book: saved, save }
}
