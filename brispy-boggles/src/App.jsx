import React, { useEffect, useRef, useState } from 'react'
import { LIMIT, colors, editPage, fitsLines, insertPage, movePage, newBook, removePage } from './book.js'
import { prepareImage } from './image.js'
import { useDraft } from './useDraft.js'
import { Picture, Reader } from './Reader.jsx'
import { Files } from './Files.jsx'
import Sketch from './Sketch.jsx'
import Icon from './Icon.jsx'

function Tool({ name, label, ...props }) {
  return <button className="tool" aria-label={label} title={label} {...props}><Icon name={name} /></button>
}

function SaveStatus({ status, retry }) {
  if (status === 'Saving' || status === 'Saved') {
    return <span className="save" role="status">
      {status === 'Saved' && <Icon name="check" size={16} />}
      {status === 'Saved' ? 'Saved in this browser' : 'Saving…'}
    </span>
  }
  return <div className="notice" role="alert">
    {status === 'Unavailable' && 'Cannot open local storage. This session will not be saved. Use Files before closing.'}
    {status === 'Conflict' && 'Another tab changed this draft. Save an editable copy before reloading.'}
    {status === 'Failed' && <>Could not save. Use Files for a backup or free up space. <button onClick={retry}>Retry</button></>}
  </div>
}

function PageStrip({ book, index, select, add, busy }) {
  const current = useRef()
  useEffect(() => {
    const tab = current.current
    const strip = tab.parentElement
    strip.scrollLeft = tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2
  }, [index])
  const full = book.pages.length === LIMIT.pages
  return <nav className="strip" aria-label="Book pages">
    <strong>Pages <small>{book.pages.length} / {LIMIT.pages}</small></strong>
    <div className="tabs">
      {book.pages.map((page, i) =>
        <button key={page.id} ref={index === i ? current : null}
          aria-current={index === i ? 'page' : undefined} aria-label={'Page ' + (i + 1)}
          title={page.text.slice(0, 56) || 'Page ' + (i + 1)} onClick={() => select(i)}>
          <span className={'mini ' + page.color + (page.right ? ' reverse' : '')}>
            <span>{page.image && <Icon name="picture" size={14} />}</span>
            <span>{page.text && <i />}</span>
          </span>
          {i + 1}
        </button>
      )}
    </div>
    <button className="secondary" disabled={busy || full} onClick={add}>
      <Icon name="plus" />{full ? 'Book full' : 'Add page'}
    </button>
  </nav>
}

function Illustration({ page, attach, busy, change, draw }) {
  const input = useRef()
  return <div className={'art ' + page.color}>
    <input hidden ref={input} type="file" accept="image/jpeg,image/png" aria-label="Choose picture"
      onChange={event => {
        const file = event.target.files[0]
        event.target.value = ''
        if (file) attach(file)
      }} />
    {page.image ? <>
      <Picture page={page} />
      <div className="image-tools">
        <button disabled={busy} onClick={() => input.current.click()}>
          <Icon name="picture" />{busy ? 'Preparing…' : 'Replace'}
        </button>
        <button disabled={busy} onClick={draw}><Icon name="pencil" size={16} />Draw</button>
        <Tool name="close" label="Remove illustration" disabled={busy}
          onClick={() => change({ image: null, alt: '' })} />
      </div>
    </> :
      <div className="blank-art">
        <button className="choose" aria-label="Add illustration" aria-describedby="image-limits" disabled={busy} onClick={() => input.current.click()}>
          <span className="print-icon"><Icon name="picture" size={44} /></span>
          <span className="primary"><Icon name="plus" />{busy ? 'Preparing…' : 'Add illustration'}</span>
        </button>
        <div className="blank-options">
          <small id="image-limits">JPG or PNG · Up to 8 MB</small>
          <button className="secondary draw" onClick={draw} disabled={busy}><Icon name="pencil" size={16} />Draw a picture</button>
        </div>
      </div>}
  </div>
}

export default function App() {
  const { book, update, status, retry } = useDraft()
  const [index, setIndex] = useState(0)
  const [preview, setPreview] = useState(false)
  const [message, setMessage] = useState('')
  const [sketch, setSketch] = useState(false)
  const [busy, setBusy] = useState(false)
  const latest = useRef(book)
  latest.current = book
  if (!book) return <p role="status">Opening your book…</p>

  const page = book.pages[index]
  const change = changes => update(editPage(latest.current, page.id, changes))

  function select(i) {
    setMessage('')
    setIndex(i)
  }

  function move(offset) {
    update(movePage(book, index, offset))
    select(index + offset)
  }

  async function attach(file) {
    if (busy) return
    setMessage('')
    setBusy(true)
    try {
      const image = await prepareImage(file)
      change({ image, alt: '' })
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function print() {
    try {
      await Promise.all([...document.querySelectorAll('.reader img')].map(img => img.decode()))
      window.print()
    } catch {
      setMessage('A picture could not load. Replace it before printing.')
    }
  }

  return <>
    <header>
      <div className="brand"><span><Icon name="book" size={24} /></span> Brispy Boggles</div>
      <SaveStatus status={status} retry={retry} />
      <div className="actions">
        <Files book={book} busy={busy} setBusy={setBusy} replace={next => {
          update(next)
          select(0)
          setPreview(false)
          window.scrollTo(0, 0)
        }} />
        <button className="secondary" aria-pressed={preview}
          onClick={() => { setPreview(!preview); window.scrollTo(0, 0) }}>
          <Icon name={preview ? 'pencil' : 'eye'} />{preview ? 'Edit book' : 'Preview'}
        </button>
        <button className="primary" onClick={print} disabled={busy}>
          <Icon name="print" />Print book
        </button>
      </div>
    </header>
    <main>
      {message && <div role="alert" className="notice">{message}
        <Tool name="close" label="Dismiss" onClick={() => setMessage('')} />
      </div>}
      {!preview && <section aria-label="Book editor" className="editor">
        <div className="identity">
          <input aria-label="Book title" title="Edit book title" maxLength={LIMIT.title} value={book.title} dir="auto"
            placeholder="Untitled book" onChange={e => update({ ...book, title: e.target.value })} />
          <label>by <input aria-label="Author" placeholder="Your name" value={book.author}
            dir="auto" maxLength={LIMIT.author} onChange={e => update({ ...book, author: e.target.value })} /></label>
        </div>
        <div className="toolbar">
          <h1 aria-live="polite">Page {index + 1} <small>of {book.pages.length}</small></h1>
          <div className="palette" role="group" aria-label="Illustration background">
            {colors.map(color => <button className={color} key={color} title={color}
              aria-label={color} aria-pressed={color === page.color} onClick={() => change({ color })}>
              {color === page.color && <Icon name="check" size={16} />}
            </button>)}
          </div>
          <div className="tools">
            <button onClick={() => change({ right: !page.right })} aria-label="Swap sides" title="Swap sides">
              <Icon name="swap" /><span>Swap sides</span>
            </button>
            <Tool label="Move page earlier" name="earlier" disabled={!index} onClick={() => move(-1)} />
            <Tool label="Move page later" name="later" disabled={index === book.pages.length - 1} onClick={() => move(1)} />
            <Tool label="Delete page" name="delete" disabled={busy || book.pages.length === 1}
              onClick={() => {
                if (window.confirm('Delete page ' + (index + 1) + ' and its illustration?')) {
                  update(removePage(book, page.id))
                  select(Math.min(index, book.pages.length - 2))
                }
              }} />
          </div>
        </div>
        <div className={'spread ' + (page.right ? 'reverse' : '')}>
          <Illustration page={page} attach={attach} busy={busy} change={change} draw={() => setSketch(true)} />
          <div className="paper">
            <textarea key={page.id} aria-label="Story text" aria-describedby="count" dir="auto"
              placeholder="Once upon a time…" maxLength={LIMIT.text} value={page.text}
              onChange={event => {
                const text = event.target.value
                if (!fitsLines(text)) return setMessage('Use up to 8 line breaks. Add a page to keep writing.')
                setMessage('')
                change({ text })
              }} />
            <span className="folio">{index + 1}</span>
            <small id="count">{page.text.length} / {LIMIT.text}</small>
          </div>
        </div>
        {page.image && <label className="alt">Image description
          <input maxLength={LIMIT.alt} value={page.alt} placeholder="Describe this picture for screen readers"
            onChange={e => change({ alt: e.target.value })} />
        </label>}
        {sketch && <Sketch page={page} close={() => setSketch(false)} apply={image => {
          change({ image })
          setMessage('')
          setSketch(false)
        }} />}
        <PageStrip book={book} index={index} select={select} busy={busy}
          add={() => { update(insertPage(book, index)); select(index + 1) }} />
        <footer>
          <span>One local draft · Print to save a PDF</span>
          <button disabled={busy} onClick={() => {
            if (window.confirm('Start a new book? This will replace your only local draft, including all pictures.')) {
              update(newBook())
              select(0)
            }
          }}><Icon name="reset" size={16} />New book</button>
        </footer>
      </section>}
      <Reader book={book} preview={preview} />
    </main>
  </>
}
