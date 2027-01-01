import test from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { LIMIT } from '../src/book.js'

const evidence = process.env.BOOK_EVIDENCE
const origin = 'https://storybook.test'

test('offline production editor', { timeout: 60000 }, async t => {
  const browser = await chromium.launch({ channel: process.env.BOOK_BROWSER || 'chrome' })
  t.after(() => browser.close())
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } })
  const unexpected = []
  const assets = new Map([['/', 'dist/index.html']])
  for (const file of await readdir('dist/assets')) assets.set('/assets/' + file, 'dist/assets/' + file)
  // Fulfill from disk in a fresh browser context. No HTTP server or actual network.
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && assets.has(url.pathname)) return route.fulfill({ path: assets.get(url.pathname) })
    unexpected.push(url.href)
    return route.abort()
  })
  context.on('page', page => {
    page.setDefaultTimeout(5000)
    page.on('pageerror', error => unexpected.push(error.message))
  })
  const page = await context.newPage()
  const button = name => page.getByRole('button', { name, exact: true })
  const field = name => page.getByLabel(name, { exact: true })
  const saved = () => page.getByText('Saved in this browser').waitFor()
  const story = field('Story text')
  const snap = async name => {
    if (evidence) await page.screenshot({ path: join(evidence, name + '.png'), fullPage: true })
  }
  const countPages = pdf => (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length
  async function picture(type) {
    const data = await page.evaluate(type => {
      const canvas = document.createElement('canvas')
      canvas.width = 1800
      canvas.height = 900
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#93ceb8'
      ctx.fillRect(0, 0, 1800, 900)
      return canvas.toDataURL(type)
    }, type)
    return { name: 'solid.' + type.slice(6), mimeType: type, buffer: Buffer.from(data.split(',')[1], 'base64') }
  }

  await t.test('blank book, local selection, resize, invalid replacement and edits', async () => {
    await page.goto(origin)
    await saved()
    assert.equal(await story.inputValue(), '')
    assert.equal(await page.evaluate(() => window.scrollY), 0)
    await snap('blank')
    await field('Book title').fill('The Green Window')
    await field('Author').fill('Test Writer')
    await story.pressSequentially('I opened the window.')
    await button('Mint').click()
    await button('Swap sides').click()
    const chooser = page.waitForEvent('filechooser')
    await button('Add illustration').click()
    await (await chooser).setFiles(await picture('image/png'))
    const img = page.locator('.editor img')
    await img.waitFor()
    assert.deepEqual(await img.evaluate(el => [el.naturalWidth, el.naturalHeight]), [1200, 600])
    await field('Choose picture').setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('bad') })
    await page.getByText(/valid PNG/).waitFor()
    assert.equal(await img.count(), 1)
    await button('Dismiss').click()
    await field('Image description').fill('A solid green rectangle')
    await saved()
    await snap('edited')
  })

  await t.test('typing leaves saved images alone and an aborted transaction can be retried', async () => {
    await page.evaluate(() => {
      window.writes = []
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (value, key) {
        window.writes.push(key)
        const result = put.call(this, value, key)
        if (window.failNext) {
          window.failNext = false
          this.transaction.abort()
        }
        return result
      }
    })
    await story.pressSequentially('x'.repeat(100))
    await saved()
    const keys = await page.evaluate(() => window.writes)
    t.diagnostic('100 typed characters, metadata writes = ' + keys.length +
      ', image writes = ' + keys.filter(key => key !== 'book').length)
    assert.ok(keys.length > 0 && keys.every(key => key === 'book'))
    await page.evaluate(() => { window.failNext = true })
    await story.fill('I opened the window.')
    await page.getByText(/Could not save/).waitFor()
    assert.equal(await story.inputValue(), 'I opened the window.')
    await button('Retry').click()
    await saved()
  })

  await t.test('reorder, reload IndexedDB and print through the actual reader', async () => {
    await button('Add page').click()
    await story.fill('A quiet breeze came in.\nThe end.')
    await button('Move page earlier').click()
    await saved()
    await page.reload()
    await saved()
    assert.equal(await story.inputValue(), 'A quiet breeze came in.\nThe end.')
    assert.equal(await field('Book title').inputValue(), 'The Green Window')
    assert.equal(await field('Author').inputValue(), 'Test Writer')
    await button('Page 2').click()
    assert.equal(await story.inputValue(), 'I opened the window.')
    assert.equal(await button('Mint').getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('.editor .reverse.spread').count(), 1)
    await page.locator('.editor img').evaluate(img => img.decode())
    assert.equal(await field('Image description').inputValue(), 'A solid green rectangle')
    await button('Preview').click()
    assert.equal(await page.locator('.reader article').count(), 3)
    assert.deepEqual(await page.locator('.reader .paper p').allTextContents(),
      ['A quiet breeze came in.\nThe end.', 'I opened the window.'])
    await page.evaluate(() => { window.print = () => { window.printCalled = true } })
    await button('Print book').click()
    await page.waitForFunction(() => window.printCalled)
    await page.emulateMedia({ media: 'print' })
    assert.equal(await page.locator('header').isVisible(), false)
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
    assert.equal(countPages(pdf), 3)
    if (evidence) await writeFile(join(evidence, 'book.pdf'), pdf)
    await page.emulateMedia({ media: null })
    await button('Edit book').click()
  })

  await t.test('narrow layout, replace, remove and delete with confirmation', async () => {
    await page.setViewportSize({ width: 360, height: 740 })
    await snap('mobile')
    for (const width of [320, 360, 580, 640, 768]) {
      await page.setViewportSize({ width, height: 740 })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'width ' + width)
    }
    await page.setViewportSize({ width: 360, height: 740 })
    await field('Choose picture').setInputFiles(await picture('image/jpeg'))
    await button('Remove illustration').click()
    await button('Add illustration').waitFor()
    page.once('dialog', d => d.accept())
    await button('Delete page').click()
    await saved()
    await page.reload()
    await saved()
    assert.equal(await button('Delete page').isDisabled(), true)
    assert.equal(await story.inputValue(), 'A quiet breeze came in.\nThe end.')
    const keys = await page.evaluate(async () => {
      const req = indexedDB.open('brispy-boggles')
      return new Promise(resolve => {
        req.onsuccess = () => {
          const keys = req.result.transaction('draft').objectStore('draft').getAllKeys()
          keys.onsuccess = () => resolve(keys.result)
        }
      })
    })
    assert.deepEqual(keys, ['book'])
  })

  await t.test('page cap and printing long content directly from edit mode', async () => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.evaluate(() => {
      window.liveURLs = new Set()
      const create = URL.createObjectURL
      const revoke = URL.revokeObjectURL
      URL.createObjectURL = blob => {
        const url = create(blob)
        window.liveURLs.add(url)
        return url
      }
      URL.revokeObjectURL = url => {
        window.liveURLs.delete(url)
        revoke(url)
      }
    })
    await field('Book title').fill('W'.repeat(LIMIT.title))
    await field('Author').fill('W'.repeat(LIMIT.author))
    await story.fill('\n'.repeat(LIMIT.breaks) + 'W'.repeat(LIMIT.text - LIMIT.breaks))
    await field('Choose picture').setInputFiles(await picture('image/jpeg'))
    await page.locator('.editor img').waitFor()
    for (let i = 1; i < LIMIT.pages; i++) await button('Add page').click()
    assert.ok(await button('Book full').isDisabled())
    await saved()
    const pdf = await page.pdf({ preferCSSPageSize: true })
    if (evidence) await writeFile(join(evidence, 'limit.pdf'), pdf)
    assert.equal(countPages(pdf), LIMIT.pages + 1)
    page.once('dialog', d => d.accept())
    await button('New book').click()
    await saved()
    assert.equal(await page.evaluate(() => window.liveURLs.size), 0)
    await page.reload()
    await saved()
    assert.equal(await field('Book title').inputValue(), '')
    assert.equal(await story.inputValue(), '')
  })

  await t.test('a stale tab cannot overwrite the newer saved draft', async () => {
    const second = await context.newPage()
    await second.goto(origin)
    await second.getByText('Saved in this browser').waitFor()
    await story.fill('New draft')
    await saved()
    await second.getByLabel('Story text').fill('Stale edit')
    await second.getByText(/Another tab/).waitFor()
    await page.reload()
    await saved()
    assert.equal(await story.inputValue(), 'New draft')
    await second.close()
  })

  await t.test('draw, reuse images, export and reopen an editable backup', async () => {
    const download = async command => {
      const [file] = await Promise.all([page.waitForEvent('download'), button(command).click()])
      return readFile(await file.path())
    }
    const open = async bytes => field('Choose editable book').setInputFiles({
      name: 'test.bbk', mimeType: 'application/octet-stream', buffer: bytes,
    })
    await button('Files').click()
    page.once('dialog', d => d.accept())
    await button('Try an example story').click()
    await page.locator('.editor img').waitFor()
    await saved()
    assert.equal(await page.evaluate(() => new Set([...document.images].map(i => i.src)).size), 3)
    await button('Draw').click()
    await button('Sun').click()
    const canvas = page.locator('.artboard canvas')
    await canvas.focus()
    await canvas.press('ArrowLeft')
    await canvas.press('Space')
    await button('Undo').click()
    assert.ok(await button('Use picture').isDisabled())
    await button('Redo').click()
    await button('Use picture').click()
    await page.locator('dialog.sketch').waitFor({ state: 'hidden' })
    await story.fill('<b>Words</b> & pictures')
    await saved()
    await button('Files').click()
    const editable = await download('Save editable book')
    assert.equal(editable.slice(0, 4).toString(), 'BBK1')
    const reader = (await download('Make reading copy')).toString()
    assert.ok(reader.includes('&lt;b&gt;Words&lt;/b&gt; &amp; pictures'))
    assert.ok(!reader.includes('<script'))
    await open(editable.subarray(0, -1))
    await page.locator('.files [role=alert]').waitFor()
    assert.equal(await story.inputValue(), '<b>Words</b> & pictures')
    await button('Close').click()
    await story.fill('An edit')
    await button('Files').click()
    page.once('dialog', d => d.dismiss())
    await open(editable)
    await page.getByText('Current book kept.').waitFor()
    assert.equal(await story.inputValue(), 'An edit')
    page.once('dialog', d => d.accept())
    await open(editable)
    await page.locator('.files').waitFor({ state: 'hidden' })
    await saved()
    await page.reload()
    await saved()
    assert.equal(await story.inputValue(), '<b>Words</b> & pictures')
    await button('Files').click()
    assert.deepEqual(await download('Save editable book'), editable)
    await button('Close').click()
  })

  await t.test('blocked storage keeps editing available, with an explicit warning', async () => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', { get() { throw new Error('Blocked') } })
    })
    await page.reload()
    await page.getByText(/will not be saved/).waitFor()
    await story.fill('Temporary')
    await button('Preview').click()
    assert.equal(await page.locator('.reader .paper p').textContent(), 'Temporary')
  })
  assert.deepEqual(unexpected, [])
  t.diagnostic('Browser ' + browser.version() + ', no unexpected requests or page errors')
})
