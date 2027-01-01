import React, { useEffect, useState } from 'react'

export function Picture({ page }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    const src = URL.createObjectURL(page.image)
    setUrl(src)
    return () => URL.revokeObjectURL(src)
  }, [page.image])
  return url && <img src={url} alt={page.alt} />
}

export function Reader({ book, preview }) {
  const first = book.pages[0]
  return <section className={preview ? 'reader' : 'reader print-only'} aria-label="Book preview">
    <article className={'cover ' + first.color}>
      <h1 dir="auto">{book.title.trim() || 'Untitled book'}</h1>
      {first.image && <Picture page={first} />}
      {book.author.trim() && <p dir="auto">by {book.author}</p>}
    </article>
    {book.pages.map((page, i) =>
      <article key={page.id} className={'spread ' + (page.right ? 'reverse' : '')}>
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
    )}
  </section>
}
