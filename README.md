# Buku

Buku is a personal reading library built with Nuxt and Vue. Start with ten illustrated classics or import an unprotected PDF, EPUB or UTF-8 text file up to 50 MB. EPUB imports extract text in spine order and omit images and styling.

## Reading feed

Open a bundled book, EPUB or TXT file to read one passage at a time. On your first visit, bundled books open at the start of the story. Scroll back to read the dedication, preface or other front matter. When you reopen a book, Buku resumes at your last passage.

| Action | Controls |
| --- | --- |
| Read forward or back | Swipe up or down, scroll, or use the arrow keys |
| Jump to a passage | Drag the slider at the bottom. The counter shows the current passage and total. |
| Save a place | Tap the top bookmark icon. Each book has one bookmark, independent of your latest reading position. |
| Return to a bookmark | Tap the numbered bookmark beside the slider |
| Change text size | Use **−** and **+** in the top bar |
| Switch reading modes | Tap the book icon for pages or the rows icon for the feed. Buku remembers the mode in this browser. |
| Return to the library | Choose **Library** or press **Esc** |

The feed groups short paragraphs and tries to keep chapter headings with the opening sentence. Longer paragraphs break at sentence boundaries. If a passage is taller than the screen, keep scrolling to read the rest. PDFs always use their original pages.

## Library and storage

Use Ctrl+K or Command+K to search. Open the **…** menu beside a title to edit metadata, add it to collections or mark it finished.

Library metadata lives in localStorage and imported content lives in IndexedDB. Guest and Google profiles have independent libraries in each browser. Signing in does not upload books or sync devices. Keep original files backed up. Clearing site data deletes imports.

## Development

Use Node from `.nvmrc` and the pnpm 12 version in `package.json`.

```sh
nvm install
pnpm install --frozen-lockfile
pnpm dev
```

Run `pnpm test`, `pnpm lint` and `pnpm build` before deploying. Use `pnpm start` for a local production preview.

### Maintaining the reader

- [Passage generation](utils/passages.ts) targets 340 characters and uses `Intl.Segmenter` to find sentence breaks. The target can be exceeded to keep a sentence intact. When replacing a bundled edition, check its opening marker in this file.
- [The feed](components/ReadingFeed.vue) uses vertical CSS scroll snapping and renders up to 18 neighboring passages on each side of the current one.
- [The reader](components/BookReader.client.vue) maps passages and pages through character offsets. Older page-only bookmarks resolve to the passage containing the start of the saved page.
- [Passage tests](tests/passages.test.mjs) check sentence boundaries, page mapping, opening markers and preservation of the text across all ten books after whitespace normalization.

Guest mode requires no Firebase credentials. For Google login, configure the Firebase web app in `nuxt.config.ts`, enable Google in Firebase Authentication and authorize the deployment domain. Server-side authentication requires VueFire Admin credentials in the server environment.

## Books

The complete source files in [public/books](public/books) are from [Project Gutenberg](https://www.gutenberg.org/). Filenames correspond to Gutenberg ebook numbers. Each file includes its original attribution and license. Check local copyright laws outside the United States.

Created by [Piyush](https://pycz.dev/).
