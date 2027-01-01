import React, { useEffect, useRef, useState } from 'react'
import { draw, inks, brushes, width, height, segment } from './studio.js'
import { encodePicture } from './image.js'

const sizes = { Fine: 8, Medium: 17, Broad: 30 }
const start = [width / 2, height / 2]
const defaults = { Pen: 'Ink', Fir: 'Fern', Cloud: 'Cream', Sun: 'Honey', Bird: 'Ink', Flower: 'Berry' }

function paint(g, original, operations) {
  g.clearRect(0, 0, width, height)
  if (original) {
    const scale = Math.min(width / original.width, height / original.height)
    const w = original.width * scale, h = original.height * scale
    g.drawImage(original, (width - w) / 2, (height - h) / 2, w, h)
  }
  for (const op of operations) draw(g, op)
}

export default function Sketch({ page, close, apply }) {
  const panel = useRef()
  const canvas = useRef()
  const original = useRef(null)
  const stroke = useRef()
  const past = useRef([])
  const future = useRef([])
  const [ready, setReady] = useState(!page.image)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const [shape, setShape] = useState('Pen')
  const [ink, setInk] = useState('Ink')
  const [size, setSize] = useState('Medium')
  const [counts, setCounts] = useState([0, 0])
  const [cursor, setCursor] = useState(null)

  useEffect(() => {
    let active = true
    const dialog = panel.current
    dialog.showModal()
    if (page.image) createImageBitmap(page.image).then(bitmap => {
      if (!active) return bitmap.close()
      original.current = bitmap
      paint(canvas.current.getContext('2d'), bitmap, [])
      setReady(true)
    }, () => setProblem('Could not open the current picture. Your original is unchanged.'))
    return () => {
      active = false
      dialog.close()
      original.current?.close()
    }
  }, [page.image])

  const locked = !ready || saving

  function position(event) {
    const box = canvas.current.getBoundingClientRect()
    return [
      Math.max(0, Math.min(width, Math.round((event.clientX - box.left) * width / box.width))),
      Math.max(0, Math.min(height, Math.round((event.clientY - box.top) * height / box.height))),
    ]
  }

  function add(at) {
    if (locked || past.current.length >= 200) return
    const op = { points: [at], shape, ink: inks[ink], size: sizes[size] }
    draw(canvas.current.getContext('2d'), op)
    past.current.push(op)
    future.current.length = 0
    setCounts([past.current.length, 0])
    setProblem('')
    return op
  }

  function begin(event) {
    if (locked || event.button !== 0 || stroke.current) return
    setCursor(null)
    const op = add(position(event))
    if (op?.shape !== 'Pen') return
    canvas.current.setPointerCapture(event.pointerId)
    stroke.current = { id: event.pointerId, op }
  }

  function move(event) {
    if (locked || event.pointerId !== stroke.current?.id) return
    const { op } = stroke.current
    const last = op.points.at(-1)
    const next = position(event)
    if (op.points.length >= 2048 || (next[0] === last[0] && next[1] === last[1])) return
    op.points.push(next)
    segment(canvas.current.getContext('2d'), op, last, next)
  }

  function end(event) {
    if (stroke.current?.id === event.pointerId) stroke.current = null
  }

  function keys(event) {
    if (locked) return
    const [x, y] = cursor || start
    const amounts = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
    const delta = amounts[event.key]
    if (delta) {
      event.preventDefault()
      const step = event.shiftKey ? 8 : 40
      setCursor([Math.max(0, Math.min(width, x + step * delta[0])),
        Math.max(0, Math.min(height, y + step * delta[1]))])
    } else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      if (!event.repeat) add([x, y])
    }
  }

  function history(undo) {
    stroke.current = null
    const [from, to] = undo ? [past.current, future.current] : [future.current, past.current]
    if (!from.length) return
    to.push(from.pop())
    setCounts([past.current.length, future.current.length])
    paint(canvas.current.getContext('2d'), original.current, past.current)
  }

  async function save() {
    setSaving(true)
    try {
      const image = await encodePicture(canvas.current)
      apply(image)
    } catch (error) {
      setProblem(error.message)
      setSaving(false)
    }
  }

  function cancel() {
    if (saving) return
    if (!past.current.length || window.confirm('Discard this drawing?')) close()
  }

  return <dialog ref={panel} className="sketch" aria-labelledby="sketch-title"
    onCancel={e => { e.preventDefault(); cancel() }}>
    <div className="sketch-head">
      <h2 id="sketch-title">Draw a picture</h2>
      <button disabled={saving} onClick={cancel}>Cancel</button>
    </div>
    <div className="kit">
      <div className="artboard">
        <canvas className={page.color} ref={canvas} width={width} height={height} tabIndex={0}
          aria-label="Drawing area" aria-describedby="art-help"
          onPointerDown={begin} onPointerMove={move} onPointerUp={end}
          onPointerCancel={end} onLostPointerCapture={end}
          onFocus={() => setCursor(start)} onBlur={() => setCursor(null)} onKeyDown={keys} />
        {cursor && <span className="target" aria-hidden="true"
          style={{ left: 100 * cursor[0] / width + '%', top: 100 * cursor[1] / height + '%' }} />}
      </div>
      <div className="brushes">
        <div role="group" aria-label="Tools">
          {brushes.map(name => <button key={name} aria-pressed={shape === name} onClick={() => {
            setShape(name)
            setInk(defaults[name])
          }}>{name}</button>)}
        </div>
        <div role="group" aria-label="Ink">
          {Object.entries(inks).map(([name, color]) => <button key={name} title={name}
            aria-label={name + ' ink'} aria-pressed={ink === name} onClick={() => setInk(name)}>
            <span style={{ background: color }} />
          </button>)}
        </div>
        <div role="group" aria-label="Size">
          {Object.keys(sizes).map(name =>
            <button key={name} aria-pressed={size === name} onClick={() => setSize(name)}>{name}</button>)}
        </div>
        <p id="art-help">Drag the pen or tap to stamp. Use arrows and Space on the canvas for a single mark.</p>
      </div>
    </div>
    {problem && <p role="alert">{problem}</p>}
    {counts[0] === 200 && <p role="status">Drawing full. Undo a mark or use the picture to keep drawing.</p>}
    <div className="sketch-foot">
      <button disabled={locked || !counts[0]} onClick={() => history(true)}>Undo</button>
      <button disabled={locked || !counts[1]} onClick={() => history(false)}>Redo</button>
      <button disabled={locked || !counts[0]} className="primary" onClick={save}>
        {saving ? 'Preparing…' : 'Use picture'}
      </button>
    </div>
  </dialog>
}
