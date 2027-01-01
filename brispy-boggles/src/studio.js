import { newBook } from './book.js'
import { encodePicture } from './image.js'

export const width = 960
export const height = 800
export const inks = {
  Ink: '#3d344f', Ocean: '#366f9e', Fern: '#277363', Pistachio: '#87b56c',
  Berry: '#cc514a', Apricot: '#f59162', Honey: '#ffc34a', Cream: '#fff8e3',
}
export const brushes = ['Pen', 'Sun', 'Fir', 'Cloud', 'Bird', 'Flower']

function oval(g, x, y, rx, ry, ink, rotation = 0) {
  g.beginPath()
  g.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2)
  g.fillStyle = ink
  g.fill()
}

export function segment(g, { size, ink }, start, end) {
  g.strokeStyle = ink
  g.lineWidth = size
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(...start)
  g.lineTo(...end)
  g.stroke()
}

function stamp(g, shape, x, y, ink, size) {
  g.save()
  g.translate(x, y)
  g.scale(size / 100, size / 100)
  const { Ink, Cream, Honey, Fern } = inks
  function wing(d) {
    g.beginPath()
    g.moveTo(0, 5)
    g.quadraticCurveTo(d * 14, -18, d * 36, -5)
    g.strokeStyle = ink
    g.lineWidth = 6
    g.lineCap = 'round'
    g.stroke()
  }
  if (shape === 'Bird') {
    wing(-1)
    wing(1)
  } else if (shape === 'Cloud') {
    oval(g, -25, 5, 23, 17, ink)
    oval(g, 22, 4, 28, 19, ink)
    oval(g, 0, -6, 26, 25, ink)
    oval(g, 0, 11, 32, 13, ink)
  } else if (shape === 'Sun') {
    for (let i = 0; i < 12; i++) {
      oval(g, 0, -40, 3.2, 9, ink)
      g.rotate(Math.PI / 6)
    }
    oval(g, 0, 0, 27, 27, ink)
    for (const xx of [-9, 9]) oval(g, xx, -3, 1.9, 2.9, Ink)
    g.beginPath()
    g.arc(0, 4, 7, Math.PI * .18, Math.PI * .82)
    g.strokeStyle = Ink
    g.lineWidth = 2
    g.stroke()
  } else if (shape === 'Fir') {
    g.fillStyle = Ink
    g.fillRect(-3, 18, 6, 30)
    for (let i = 0; i < 3; i++) {
      const half = 19 + i * 6
      const yy = -49 + 16 * i
      g.beginPath()
      g.moveTo(0, yy)
      g.lineTo(half, yy + 37 + i * 3)
      g.quadraticCurveTo(0, yy + 49 + i * 3, -half, yy + 37 + i * 3)
      g.fillStyle = ink
      g.fill()
    }
  } else if (shape === 'Flower') {
    g.fillStyle = Fern
    g.fillRect(-2, -4, 4, 53)
    oval(g, 10, 26, 14, 6, Fern, -.65)
    oval(g, -10, 36, 14, 6, Fern, .65)
    g.translate(0, -15)
    for (let i = 0; i < 7; i++) {
      oval(g, 0, -17, 9, 15, ink)
      g.rotate(Math.PI * 2 / 7)
    }
    oval(g, 0, 0, 12, 12, Honey)
    oval(g, -3, -4, 2, 2, Cream)
  }
  g.restore()
}

export function draw(g, op) {
  const { shape, ink, points, size } = op
  if (shape === 'Pen') {
    oval(g, ...points[0], size / 2, size / 2, ink)
    for (let i = 1; i < points.length; i++) segment(g, op, points[i - 1], points[i])
  } else {
    stamp(g, shape, ...points[0], ink, size * 9)
  }
}

// Use the stamp library to make a small illustrated practice book offline.
export async function exampleBook() {
  const { Ink, Fern, Pistachio, Cream, Honey, Berry, Apricot } = inks
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const g = canvas.getContext('2d')
  function meadow(day) {
    g.clearRect(0, 0, width, height)
    stamp(g, 'Sun', [704, 425, 226][day], [185, 172, 258][day], day === 2 ? Apricot : Honey, 231)
    stamp(g, 'Cloud', 140 + day * 208, 118, Cream, 192)
    stamp(g, 'Cloud', 446 + day * 168, 244, Cream, 135)
    stamp(g, 'Bird', 310 + day * 130, 195, Ink, 66)
    stamp(g, 'Bird', 367 + day * 130, 144, Ink, 47)
    oval(g, 810, 867, 816, 462, '#91bd98', -.13)
    for (let i = 0; i < 7; i++) {
      stamp(g, 'Fir', 580 + i * 64, 452 + 24 * Math.cos(i * 3), Fern, 165 + 71 * Math.sin(i))
    }
    oval(g, 205, 882, 785, 428, '#518c78', .21)
    stamp(g, 'Fir', 94, 405, '#245c55', 284)
    stamp(g, 'Fir', 193, 430, Fern, 209)
    oval(g, 650, 901, 835, 307, Pistachio, -.15)
    for (let i = 0; i < 29; ++i) {
      const x = 14 + i * 34
      const y = 716 + Math.cos(17 * i) * 55 + (420 - x) * .1
      stamp(g, 'Flower', x, y, [Cream, Berry, Apricot, Honey][(i * 3 + day) % 4], 36 + (i * 13) % 47)
    }
    // One flower gradually turns to follow the sun.
    g.save()
    g.translate(423, 656)
    g.rotate([.35, 0, -.3][day])
    stamp(g, 'Flower', 0, -100, Cream, 250)
    g.restore()
  }
  const scenes = [
    ['Sky', 'A tall white flower leans toward the morning sun.', 'Every morning, Dot waved to the sun.'],
    ['Butter', 'Dot stands straight up as the sun passes overhead.', 'At noon the sun stood still. Dot held her breath.'],
    ['Peach', 'Dot leans the other way. Small red and gold flowers fill the meadow.',
      'By evening, Dot had waved all the way across the sky.'],
  ]
  const pages = []
  try {
    for (const [i, [color, alt, text]] of scenes.entries()) {
      meadow(i)
      const image = await encodePicture(canvas)
      pages.push({ ...newBook().pages[0], color, image, text, alt, right: i === 1 })
    }
    return { title: 'A wave for the sun', author: '', pages }
  } finally {
    canvas.width = canvas.height = 0
  }
}
