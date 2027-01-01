import { validBook } from './book.js'

// A copy for readers. Text is inserted into DOM nodes and image data
// comes only from the book. The resulting HTML has no JavaScript.
const style = `
* { box-sizing: border-box }
body { background: #f4f0e9; font: 16px/1.45 system-ui,sans-serif; color: #302843; margin: 0 }
nav { margin: 16px auto; max-width: 940px; display: flex; justify-content: center; flex-wrap: wrap; gap: 4px }
a { min-width: 44px; padding: 10px; text-align: center; color: #54348e; background: white; border-radius: 14px }
main { margin: 24px auto; padding-inline: 14px; max-width: 990px }
.Lilac { --tint: #e8defb; --ink: #67469e }
.Peach { --tint: #ffd8cb; --ink: #92422e }
.Butter { --tint: #ffe9a9; --ink: #805516 }
.Mint { --tint: #c8ebdc; --ink: #236853 }
.Sky { --tint: #cde6ff; --ink: #275d98 }
article { display: flex; margin: 0 auto 30px; min-height: 420px; border-radius: 16px; overflow: hidden;
  background: #fffefa; box-shadow: 0 6px 18px #39284311; font-family: Georgia,serif; scroll-margin: 24px }
.cover { flex-direction: column; align-items: center; justify-content: center; background: var(--tint);
  text-align: center; padding: 32px; gap: 12px }
h1,p { margin: 0; overflow-wrap: anywhere; max-width: 100% }
h1 { font-size: clamp(2rem, 5vw, 3.5rem); line-height: 1.05 }
.cover p { font-size: 1.4rem }
.cover img { width: 88%; height: 265px; object-fit: contain }
figure, section { position: relative; flex: 1; margin: 0; min-width: 0 }
figure { background: var(--tint) }
figure img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain }
section { display: grid; place-items: center; padding: 42px 34px; grid-template-columns: minmax(0,1fr) }
section p { white-space: pre-wrap; font-size: clamp(1.1rem, 2.65vw, 1.7rem); tab-size: 2 }
small { position: absolute; bottom: 12px; font: .9rem system-ui,sans-serif; color: #625974 }
.right { flex-direction: row-reverse }
@media screen and (max-width: 620px) {
  article { flex-direction: column; min-height: 0 }
  .right { flex-direction: column-reverse }
  figure { flex: none; height: 240px }
  section p { font-size: 1.25rem }
  .cover img { width: 100%; height: 200px }
  .cover,section { padding-inline: 20px }
}
@page { size: landscape; margin: 12mm }
@media print {
  nav { display: none }
  body { background: white }
  main { margin: 0; padding: 0; max-width: none }
  article { height: 174mm; min-height: 0; break-inside: avoid; margin: 0; box-shadow: none; print-color-adjust: exact }
  article + article { break-before: page }
  section { padding: 8mm 9mm 14mm }
  section p { font-size: 15pt; line-height: 1.3 }
  section p.compact { font-size: 10.5pt }
  .cover { padding: 4mm; gap: 4mm }
  .cover img { height: 86mm }
  .cover p { font-size: 14pt }
  h1 { font-size: 24pt }
}
`

function imageURL(image) {
  if (!image) return null
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(image)
  })
}

export async function readingCopy(book) {
  if (!validBook(book)) throw new Error('Check the book before exporting.')
  const title = book.title.trim() || 'Untitled book'
  const doc = document.implementation.createHTMLDocument(title)
  doc.documentElement.lang = 'en'
  function add(parent, tag, props = {}, text) {
    const el = doc.createElement(tag)
    for (const [key, value] of Object.entries(props)) el.setAttribute(key, value)
    if (text != null) el.textContent = text
    parent.append(el)
    return el
  }
  const charset = add(doc.head, 'meta', { charset: 'utf-8' })
  doc.head.prepend(charset)
  add(doc.head, 'meta', { name: 'viewport', content: 'width=device-width,initial-scale=1' })
  add(doc.head, 'meta', { 'http-equiv': 'Content-Security-Policy',
    content: "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" })
  const nav = add(doc.body, 'nav', { 'aria-label': 'Jump to a page' })
  add(nav, 'a', { href: '#cover' }, 'Cover')
  const main = add(doc.body, 'main')
  const cover = add(main, 'article', { id: 'cover', class: 'cover ' + book.pages[0].color })
  add(cover, 'h1', { dir: 'auto' }, title)
  for (const [index, page] of book.pages.entries()) {
    const src = await imageURL(page.image)
    const alt = page.alt
    if (!index) {
      if (src) add(cover, 'img', { src, alt })
      if (book.author.trim()) add(cover, 'p', { dir: 'auto' }, 'by ' + book.author)
    }
    const label = 'Page ' + (index + 1)
    const id = 'page-' + (index + 1)
    add(nav, 'a', { href: '#' + id, 'aria-label': label }, index + 1)
    const article = add(main, 'article', { id, class: page.right ? 'right' : '', 'aria-label': label })
    const art = add(article, 'figure', { class: page.color })
    if (src) add(art, 'img', { src, alt })
    const paper = add(article, 'section')
    const compact = page.text.length > 180 || page.text.split('\n').length > 5
    add(paper, 'p', { dir: 'auto', class: compact ? 'compact' : '' }, page.text)
    add(paper, 'small', {}, index + 1)
  }
  // Keep the reading stylesheet out of the editor's live style policy.
  const html = doc.documentElement.outerHTML.replace('</head>', () => '<style>' + style + '</style></head>')
  return new Blob(['<!doctype html>\n', html], { type: 'text/html;charset=UTF-8' })
}
