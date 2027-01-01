# Brispy Boggles

A local picture book editor for pairing your own words with pictures from your device. Start with a blank book, arrange the pages and print a landscape PDF. The app uses React and Vite. There is no account, image service, remote media or analytics.

## Run locally

Use Node 24 and npm. From the repository root, run

```sh
cd brispy-boggles
npm ci
npm start
```

Open the localhost URL printed by Vite. Keep using the same browser, profile, hostname and port to return to your draft. A build preview on another port has separate storage.

For a portable editor run `npm run portable`. Open `dist/Brispy-Boggles.html` in a modern browser. The single file includes React, styles and the drawing tools. A new build replaces the contents of `dist/`, so keep books and personal files elsewhere. Local file storage varies by browser. Save editable copies for anything you want to keep.

## Make a book

1. Click **Untitled book** and **Your name** to edit the cover. It uses the first page's background and picture.
2. Write in the story area. Choose **Add illustration** to select a local JPEG or PNG. Or choose **Draw a picture**. Pick a pen or a stamp, ink and size. Use the arrow keys and Space to place marks, or drag the pen. Undo and redo work until you choose **Use picture**, which flattens the drawing. Leave the area blank to draw on a printed copy. Add a description for screen readers.
3. Pick a background or swap the picture and text. **Add page** inserts after the current page. Select a numbered thumbnail and use the arrows to move it.
4. Choose **Preview** to read the whole book. **Print book** opens the browser print dialog. Use landscape Letter or A4, turn off browser headers and footers, and select a printer or Save as PDF. The cover and each illustrated spread get a separate sheet.

## Keep and share a book

Start with **Files → Try an example story** to see a three-page book illustrated with the built-in stamps. The drawing tool accepts up to 200 marks at a time. Choose **Use picture** before leaving the drawing window.

| Files menu | Result |
| --- | --- |
| Save editable book | A `.bbk` file with page text, layout, image descriptions and the processed pictures. Keep this to continue on another device. |
| Open book | Validates every page and decodes each picture before offering to replace the current draft. |
| Make reading copy | An HTML book that can be read and printed offline without the editor, scripts or an internet connection. |

Both formats include the author's name and all the entered text and pictures. Review them before sharing. Neither format includes the original high-resolution source pictures or drawing history.

## Drafts and limits

The editor saves one draft to IndexedDB after a short pause. Wait for **Saved in this browser** before closing. If a save fails, keep the tab open, save an editable file and try **Retry**. If a different tab saved first, save your own copy before reloading. **New book** replaces the local draft after confirmation. Clearing site data or closing a private browsing session can erase it. A PDF is a reading copy and cannot be reopened as an editable draft.

- Up to 12 pages with 320 characters and 8 manual line breaks each.
- One JPEG or PNG per page, up to 8 MiB and 16 megapixels, with neither side above 16,384 pixels. The editor checks file headers before decoding.
- One picture is processed at a time. Each is scaled to a maximum edge of 1,200 pixels and re-encoded as WebP, capped at 1 MiB. Browsers without WebP export can use JPEG for photos and PNG for drawings or transparency. A rejected replacement leaves the previous picture in place. Keep your originals for high-resolution printing.
- The saved image payload is at most 12 MiB plus draft metadata and browser overhead. Text edits write only metadata. Removing an image or page deletes its stored picture in the same transaction.

## Build and test

Run inside `brispy-boggles`.

| Command | What it checks |
| --- | --- |
| `npm test` | Page operations, limits, draft validation, image headers and image write counts |
| `npm run portable` | Builds the editor and makes a single local HTML file |
| `npm run build` | Production bundle in `dist/` |
| `npm run test:browser` | Builds and exercises the editor with an installed Chrome in a temporary profile |

The browser suite uses `playwright-core` with a locally installed browser. Set `BOOK_BROWSER=msedge` for Edge. It fulfills requests from the build directory, rejects unexpected requests and uses synthetic solid-color images. It checks real editing, IndexedDB reload, retry and conflict handling, small screens, drawing, editable files, reading copies and PDF pagination without starting a server. Set `BOOK_EVIDENCE` to an existing directory to retain screenshots and PDFs.
