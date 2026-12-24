import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { it } from 'node:test'
import { paginate, starterLibrary } from '../utils/library.ts'

it('the starter library has unique, readable books with covers and collections', async () => {
  const { books, collections } = starterLibrary()
  assert.equal(new Set(books.map(b => b.id)).size, books.length)
  for (const book of books) {
    assert.ok(book.collections.every(name => collections.includes(name)))
    assert.match(await readFile(`public${book.cover}`, 'utf8'), /<svg/)
    const text = await readFile(`public/books/${book.id}.txt`, 'utf8')
    assert.match(text, /\*\*\* START OF .*?\*\*\*/)
    assert.match(text, /\*\*\* END OF /)
    assert.ok(paginate(text).length > 10)
  }
})
it('pagination unwraps lines and retains paragraph breaks', () => {
  assert.deepEqual(paginate('a\r\nb\r\n\r\nc'), ['a b\n\nc'])
  assert.throws(() => paginate('  \n\n '), /No readable text/)
})
it('long passages preserve word order without empty pages', () => {
  const source = `first paragraph\n\n${'some content '.repeat(2000)}`
  const pages = paginate(source)
  assert.ok(pages.every(page => page.length > 0 && page.length <= 1800))
  assert.equal(pages.join(' ').replace(/\s+/g, ' '), source.trim().replace(/\s+/g, ' '))
})
