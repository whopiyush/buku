export interface Passage {
  offset: number
  text: string
}

const heading = /^(?:(?:chapter|part|book|letter|section)\s+\w+[.:]?|[ivxlcdm]+\.?|\d+\.?)$/i
const abbreviation = /\b(?:Mr|Mrs|Ms|Dr|Prof|St|Capt|Rev|Gen|Sr|Jr|Miss|[A-Z])\.[”"’']?$/
const terminal = /[.!?…。！？][”’"'»)\]]*$/

// Offsets use the original pages with two separator characters between them.
// This keeps older bookmarks usable even when the display size changes.
export function pageOffsets(pages: string[]) {
  let start = 0
  return pages.map((page) => {
    const offset = start
    start += page.length + 2
    return offset
  })
}

export function atOffset(starts: number[], target: number) {
  let low = 0
  let high = starts.length
  while (low + 1 < high) {
    const mid = Math.floor((low + high) / 2)
    if (starts[mid]! <= target)
      low = mid
    else high = mid
  }
  return low
}

export function buildPassages(pages: string[], limit = 340, opening = 0): Passage[] {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' })
  const passages: Passage[] = []
  let current = ''
  let start = 0
  let pendingHeading = false
  function flush() {
    if (current)
      passages.push({ text: current, offset: start })
    current = ''
    pendingHeading = false
  }
  function append(value: string, offset: number, paragraph: boolean) {
    if (!current)
      start = offset
    else current += paragraph ? '\n\n' : ' '
    current += value
  }

  // Older imports break long paragraphs at a space near character 1800.
  // Repair those boundaries before asking the locale-aware sentence parser.
  const text = pages.join('\n\n')
  const starts = new Set(pageOffsets(pages))
  let block = ''
  let blockStart = 0
  function consume() {
    if (!block)
      return
    if (blockStart === opening)
      flush()
    if (heading.test(block) || (block.length < 80 && /^(?:chapter|part|section)\s+\w+[. :]/i.test(block))) {
      flush()
      append(block, blockStart, true)
      pendingHeading = true
      return
    }
    if (!pendingHeading && current && current.length + block.length > limit && (block.length <= limit || current.length > limit * 0.45))
      flush()
    if (block.length <= limit) {
      append(block, blockStart, true)
      pendingHeading = false
      return
    }
    let sentence = ''
    let offset = 0
    for (const part of segmenter.segment(block)) {
      if (!sentence)
        offset = part.index
      sentence += part.segment
      const value = sentence.trim()
      if (offset + sentence.length < block.length && (abbreviation.test(value) || !/[\s。！？]$/.test(sentence)))
        continue
      if (!pendingHeading && current.length + value.length > limit)
        flush()
      append(value, blockStart + offset, offset === 0)
      pendingHeading = false
      sentence = ''
    }
  }
  for (const match of text.matchAll(/[^\n]+/g)) {
    const index = match.index!
    if (block && index !== opening && starts.has(index) && block.length >= 900 && !terminal.test(block)) {
      block += `  ${match[0]}`
      continue
    }
    consume()
    block = match[0]
    blockStart = index
  }
  consume()
  flush()
  return passages
}

// Editorial starting points for the bundled editions only. Front matter
// remains available above the first story passage.
const openings: Record<string, string> = {
  1342: 'It is a truth universally acknowledged',
  2701: 'CHAPTER 1. Loomings.\n\nCall me Ishmael',
  17396: 'CHAPTER I\n\nTHERE IS NO ONE LEFT',
  84: 'Letter 1\n\n_To Mrs. Saville',
  11: 'CHAPTER I. Down the Rabbit-Hole\n\nAlice was beginning',
  64317: 'I\n\nIn my younger and more vulnerable years',
  514: 'CHAPTER ONE PLAYING PILGRIMS\n\n“Christmas',
  174: 'CHAPTER I.\n\nThe studio was filled',
  120: 'I The Old Sea-dog at the Admiral Benbow',
  1661: 'I.\n\nTo Sherlock Holmes',
}

export function storyStart(id: string, pages: string[]) {
  const marker = openings[id]
  if (!marker)
    return 0
  const found = pages.join('\n\n').indexOf(`\n\n${marker}`)
  return found < 0
    ? 0
    : found + 2
}
