import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { extname } from 'node:path'

const out = process.argv[2] || 'dist/Brispy-Boggles.html'
if (extname(out).toLowerCase() !== '.html') throw new Error('Choose a new .html file.')
const read = file => readFileSync('dist/' + file, 'utf8').replace(/\r\n/g, '\n')
const hash = text => "'sha256-" + createHash('sha256').update(text).digest('base64') + "'"
let html = read('index.html')
const script = html.match(/<script type="module" crossorigin src="\.\/(assets\/[\w-]+\.js)"><\/script>/)
const sheet = html.match(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[\w-]+\.css)">/)
if (!script || !sheet) throw new Error('Unexpected Vite output.')
const js = read(script[1])
const css = read(sheet[1])
if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw new Error('Unexpected bundle tag.')
const policy = "default-src 'none'; script-src " + hash(js) + "; style-src-elem " + hash(css) +
  "; style-src-attr 'unsafe-inline'; img-src blob:; base-uri 'none'; form-action 'none'"
html = html.replace(script[0], () => '<meta http-equiv="Content-Security-Policy" content="' + policy +
  '">\n    <script type="module">' + js + '</script>')
  .replace(sheet[0], () => '<style>' + css + '</style>')
writeFileSync(out, html, { flag: 'wx' })
