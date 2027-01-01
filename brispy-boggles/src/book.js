export const LIMIT = {
  pages: 12, title: 60, author: 48, text: 320, breaks: 8, alt: 140,
  file: 8 * 1024 * 1024, pixels: 16_000_000, edge: 1200, image: 1024 * 1024,
}

export const imageTypes = ['image/webp', 'image/png', 'image/jpeg']

export const colors = ['Lilac', 'Peach', 'Butter', 'Mint', 'Sky']

function blankPage() {
  return { id: crypto.randomUUID(), text: '', alt: '', color: colors[0], right: false, image: null }
}

export function newBook() {
  return { title: '', author: '', pages: [blankPage()] }
}

export function editPage(book, id, changes) {
  return { ...book, pages: book.pages.map(p => p.id === id ? { ...p, ...changes } : p) }
}

export function insertPage(book, index) {
  if (book.pages.length >= LIMIT.pages) return book
  const pages = book.pages.slice()
  pages.splice(index + 1, 0, blankPage())
  return { ...book, pages }
}

export function movePage(book, index, offset) {
  const pages = book.pages.slice()
  if (!pages[index] || !pages[index + offset]) return book
  pages.splice(index + offset, 0, ...pages.splice(index, 1))
  return { ...book, pages }
}

export function removePage(book, id) {
  if (book.pages.length <= 1) return book
  return { ...book, pages: book.pages.filter(p => p.id !== id) }
}

export function fitsLines(value) {
  return value.split('\n').length <= LIMIT.breaks + 1
}

export function validBook(book) {
  const field = (obj, key) => typeof obj?.[key] === 'string' && obj[key].length <= LIMIT[key]
  return field(book, 'title') && field(book, 'author') &&
    Array.isArray(book.pages) && book.pages.length > 0 && book.pages.length <= LIMIT.pages &&
    book.pages.every(p => field(p, 'text') && fitsLines(p.text) && field(p, 'alt') &&
      typeof p.id === 'string' && /^[a-f0-9-]{36}$/.test(p.id) && typeof p.right === 'boolean' && colors.includes(p.color) &&
      (p.image === null || (p.image instanceof Blob && imageTypes.includes(p.image.type) &&
        p.image.size > 0 && p.image.size <= LIMIT.image))) &&
    new Set(book.pages.map(p => p.id)).size === book.pages.length
}
