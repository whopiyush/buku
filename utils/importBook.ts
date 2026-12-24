import { strFromU8, unzipSync } from 'fflate'
import { newBook, paginate } from './library'

function xml(data?: Uint8Array) {
  if (!data)
    throw new Error('Missing EPUB content.')
  const doc = new DOMParser().parseFromString(strFromU8(data), 'application/xml')
  if (doc.querySelector('parsererror'))
    throw new Error('This EPUB contains invalid XML.')
  return doc
}

export async function importBook(file: File) {
  const format = file.name.split('.').pop()?.toLowerCase()
  if (format !== 'epub' && format !== 'txt' && format !== 'pdf')
    throw new Error('Choose an EPUB, PDF or TXT file.')
  if (!file.size || file.size > 50 * 1024 ** 2)
    throw new Error('Choose a non-empty book up to 50 MB.')
  const book = newBook(crypto.randomUUID(), file.name.replace(/\.[^.]+$/, ''), '', format)
  book.imported = true
  if (format === 'pdf') {
    if (!(await file.slice(0, 1024).text()).includes('%PDF-'))
      throw new Error('Invalid PDF file.')
    return { book, data: file }
  }
  let text = ''
  if (format === 'txt') {
    text = await file.text()
  }
  else {
    let total = 0
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter(entry) {
        if (!/\.(?:xml|opf|x?html?)$/i.test(entry.name))
          return false
        total += entry.originalSize
        if (total > 24 * 1024 ** 2)
          throw new Error('This EPUB is too large to process.')
        return true
      },
    })
    const path = xml(files['META-INF/container.xml']).querySelector('rootfile')?.getAttribute('full-path')
    if (!path)
      throw new Error('This EPUB is missing a manifest.')
    const doc = xml(files[path])
    const meta = (name: string) => doc.getElementsByTagNameNS('*', name)[0]?.textContent?.trim()
    book.title = meta('title') || book.title
    book.author = meta('creator') || ''
    const items = new Map([
      ...doc.querySelectorAll('manifest item'),
    ].map(i => [
      i.id,
      i.getAttribute('href'),
    ]))
    for (const ref of doc.querySelectorAll('spine itemref')) {
      const href = items.get(ref.getAttribute('idref') || '')
      if (!href)
        continue
      const key = decodeURIComponent(new URL(href, `https://book.invalid/${path}`).pathname.slice(1))
      const chapter = xml(files[key])
      for (const node of chapter.querySelectorAll('script,style')) node.remove()
      for (const node of chapter.querySelectorAll('p,h1,h2,h3,h4,div,li,br')) node.append('\n\n')
      text += `${chapter.querySelector('body')?.textContent || ''}\n\n`
    }
  }
  const data = paginate(text)
  book.pages = data.length
  return { book, data }
}
