import { useEffect, useRef, useState } from 'react'
import { newBook } from './book.js'
import { openDraft } from './storage.js'

export function useDraft() {
  const [book, setBook] = useState(null)
  const [status, setStatus] = useState('Loading')
  const save = useRef()
  const pending = useRef(null)
  const timer = useRef()
  const writing = useRef(null)

  function flush() {
    clearTimeout(timer.current)
    const snapshot = pending.current
    if (!snapshot || !save.current || writing.current === snapshot) return
    writing.current = snapshot
    setStatus('Saving')
    save.current(snapshot).then(() => {
      if (pending.current !== snapshot) return
      writing.current = null
      pending.current = null
      setStatus('Saved')
    }, error => {
      if (pending.current !== snapshot) return
      writing.current = null
      setStatus(error?.message === 'Conflict' ? 'Conflict' : 'Failed')
    })
  }

  function update(next) {
    setBook(next)
    pending.current = next
    if (!save.current) return
    setStatus('Saving')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 300)
  }

  useEffect(() => {
    openDraft().then(draft => {
      save.current = draft.save
      setBook(draft.book)
      setStatus('Saved')
    }, () => {
      // Never overwrite a draft we could not read.
      setBook(newBook())
      setStatus('Unavailable')
    })
    const hide = () => { if (document.hidden) flush() }
    const warn = event => {
      if (pending.current) {
        flush()
        event.preventDefault()
        event.returnValue = true
      }
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('beforeunload', warn)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('beforeunload', warn)
      clearTimeout(timer.current)
    }
  }, [])

  return { book, update, status, retry: flush }
}
