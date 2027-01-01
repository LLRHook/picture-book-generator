import React, { useRef, useState } from 'react'
import { archive, restore } from './archive.js'
import { readingCopy } from './reading.js'
import { exampleBook } from './studio.js'

export function Files({ book, replace, busy, setBusy }) {
  const dialog = useRef()
  const picker = useRef()
  const request = useRef(0)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')

  function cancel() {
    ++request.current
    setBusy(false)
    dialog.current.close()
  }

  async function perform(action) {
    const token = ++request.current
    setBusy(true)
    setMessage('Preparing…')
    setProblem('')
    try {
      const result = await action()
      if (token !== request.current) return
      if (result.pages) {
        if (book.title || book.author || book.pages.length > 1 || book.pages[0].text || book.pages[0].image) {
          if (!window.confirm('Replace this draft with “' + (result.title || 'Untitled book') +
              '”? Save an editable copy of your current book first if you need both.')) {
            setMessage('Current book kept.')
            return
          }
        }
        replace(result)
        dialog.current.close()
        return
      }
      const link = document.createElement('a')
      link.href = URL.createObjectURL(result.blob)
      link.download = result.name
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 4000)
      setMessage('Download requested · ' + result.name)
    } catch {
      if (token !== request.current) return
      setMessage('')
      setProblem('Could not prepare the book. Check the file and pictures. Your current draft is unchanged.')
    } finally {
      if (token === request.current) setBusy(false)
    }
  }

  return <>
    <button className="secondary" disabled={busy} onClick={() => {
      setMessage('')
      setProblem('')
      dialog.current.showModal()
    }} aria-haspopup="dialog">Files</button>
    <dialog className="files" ref={dialog} aria-labelledby="files-title"
      onCancel={e => { e.preventDefault(); cancel() }}>
      <div className="sketch-head">
        <h2 id="files-title">Book files</h2>
        <button onClick={cancel}>Close</button>
      </div>
      <p>Keep a copy before switching books or moving to a new browser. Files include the words and pictures you added.</p>
      <div className="file-actions">
        <button disabled={busy} className="primary" onClick={() => perform(() => ({
          blob: archive(book), name: 'my-book.bbk',
        }))}>Save editable book</button>
        <button disabled={busy} className="secondary" onClick={() => picker.current.click()}>Open book</button>
        <input type="file" hidden aria-label="Choose editable book" accept=".bbk" ref={picker}
          onChange={e => {
            const file = e.target.files[0]
            e.target.value = ''
            if (file) perform(() => restore(file))
          }} />
      </div>
      <p>For readers, make a single HTML file with a cover and numbered pages. They can read and print it offline.</p>
      <button className="secondary" disabled={busy} onClick={() => perform(async () => ({
        blob: await readingCopy(book), name: 'story.html',
      }))}>Make reading copy</button>
      <hr />
      <button className="secondary" disabled={busy} onClick={() => perform(exampleBook)}>Try an example story</button>
      <p role="status">{message}</p>
      {problem && <p role="alert">{problem}</p>}
    </dialog>
  </>
}
