import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { it } from 'node:test'
import { paginate, starterLibrary } from '../utils/library.ts'
import { atOffset, buildPassages, pageOffsets, storyStart } from '../utils/passages.ts'

it('keeps short paragraphs intact and headings with their opening sentence', () => {
  const parts = buildPassages(['An earlier thought.\n\nChapter II\n\nDr. Walsh arrived. He opened the gate. Then he left.'], 25)
  assert.deepEqual(parts.map(p => p.text), [
    'An earlier thought.',
    'Chapter II\n\nDr. Walsh arrived.',
    'He opened the gate.',
    'Then he left.',
  ])
})

it('rejoins a sentence split across old page boundaries and retains quoted punctuation', () => {
  const text = `“${'a long thought '.repeat(150)}at last.” Another sentence.`
  const parts = buildPassages(paginate(text))
  assert.equal(parts.length, 2)
  assert.ok(parts[0].text.endsWith('at last.”'))
  assert.equal(parts[1].text, 'Another sentence.')
})

it('maps page and passage offsets in both directions', () => {
  const pages = ['First. Second.', 'Third. Fourth.']
  const offsets = buildPassages(pages, 8).map(p => p.offset)
  assert.deepEqual(offsets, [0, 7, 16, 23])
  assert.equal(atOffset(pageOffsets(pages), offsets[3]), 1)
  assert.equal(atOffset(offsets, 16), 2)
})

it('preserves every word in all ten books and lands on the intended opening', async () => {
  for (const book of starterLibrary().books) {
    const text = await readFile(`public/books/${book.id}.txt`, 'utf8')
    const pages = paginate(text.split(/\*\*\* START OF .*?\*\*\*/)[1].split(/\*\*\* END OF /)[0])
    const opening = storyStart(book.id, pages)
    const parts = buildPassages(pages, 340, opening)
    assert.ok(opening > 0 && parts.some(p => p.offset === opening), book.title)
    const normalize = value => value.replace(/\s+/g, ' ')
    assert.ok(normalize(parts.map(p => p.text).join(' ')) === normalize(pages.join(' ')), book.title)
    assert.ok(parts.every((p, i) => !i || p.offset > parts[i - 1].offset))
  }
})
