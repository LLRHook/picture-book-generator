import React, { useEffect, useState } from 'react'

const pictures = new WeakMap()

export const Picture = React.memo(function Picture({ page }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    const image = page.image
    if (!pictures.has(image)) pictures.set(image, { src: URL.createObjectURL(image), uses: 0 })
    const entry = pictures.get(image)
    entry.uses++
    setUrl(entry.src)
    return () => {
      if (--entry.uses === 0) {
        URL.revokeObjectURL(entry.src)
        pictures.delete(image)
      }
    }
  }, [page.image])
  return url && <img src={url} alt={page.alt} />
}, (a, b) => a.page.image === b.page.image && a.page.alt === b.page.alt)

export function Reader({ book, preview }) {
  const first = book.pages[0]
  return <section className={preview ? 'reader' : 'reader print-only'} aria-label="Book preview">
    <article className={'cover ' + first.color}>
      <h1 dir="auto">{book.title.trim() || 'Untitled book'}</h1>
      {first.image && <Picture page={first} />}
      {book.author.trim() && <p dir="auto">by {book.author}</p>}
    </article>
    {book.pages.map((page, i) =>
      <Spread key={page.id} page={page} i={i} />
    )}
  </section>
}

const Spread = React.memo(function Spread({ page, i }) {
  return <article className={'spread ' + (page.right ? 'reverse' : '')}>
    <div className={'art ' + page.color}>
      {page.image && <Picture page={page} />}
    </div>
    <div className="paper">
      <p className={page.text.length > 180 || page.text.split('\n').length > 5 ? 'compact' : ''} dir="auto">
        {page.text}
      </p>
      <span className="folio">{i + 1}</span>
    </div>
  </article>
})
