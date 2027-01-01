import React from 'react'

const paths = {
  book: 'M12 6C9 4 6 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2v15',
  check: 'M4 12l5 5L20 6',
  eye: 'M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  print: 'M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11.5h1',
  pencil: 'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
  picture: 'M3 5q0-2 2-2h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2zM3 17l5-5 4 4 4-6 5 6M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  plus: 'M5 12h14M12 5v14',
  swap: 'M3 8h17l-4-4M21 16H4l4 4',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  earlier: 'M20 12H4l6-6M4 12l6 6',
  later: 'M4 12h16l-6-6M20 12l-6 6',
  delete: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  close: 'M5 5l14 14M19 5L5 19',
  reset: 'M3 10a9 9 0 1 1 2 8M3 4v6h6',
}

export default function Icon({ name, size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
}
