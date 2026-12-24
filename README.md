# Buku

Buku is a personal reading library built with Nuxt and Vue. Start with ten illustrated classics or import an unprotected PDF, EPUB or UTF-8 text file up to 50 MB. EPUB imports extract text in spine order and omit images and styling.

## Reading and storage

Use the menu beside a title to edit metadata, add it to collections or mark it finished. Swipe up or scroll to advance by passage. Use the book icon to switch to pages. Bundled books open at the story, with front matter available by scrolling back. PDFs retain their original pages. Arrow keys advance or go back and Escape returns to the library. The bookmark button saves one place per book. Use Ctrl+K or Command+K to search.

Library metadata lives in localStorage and imported content lives in IndexedDB. Guest and Google profiles have independent libraries in each browser. Signing in does not upload books or sync devices. Keep original files backed up. Clearing site data deletes imports.

## Development

Use Node from `.nvmrc` and the pnpm 12 version in `package.json`.

```sh
nvm install
pnpm install --frozen-lockfile
pnpm dev
```

Run `pnpm test`, `pnpm lint` and `pnpm build` before deploying. Use `pnpm start` for a local production preview.

Guest mode requires no Firebase credentials. For Google login, configure the Firebase web app in `nuxt.config.ts`, enable Google in Firebase Authentication and authorize the deployment domain. Server-side authentication requires VueFire Admin credentials in the server environment.

## Books

The complete source files in [public/books](public/books) are from [Project Gutenberg](https://www.gutenberg.org/). Filenames correspond to Gutenberg ebook numbers. Each file includes its original attribution and license. Check local copyright laws outside the United States.

Created by [Piyush](https://pycz.dev/).
