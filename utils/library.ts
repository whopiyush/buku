export interface Book {
  id: string
  title: string
  author: string
  format: 'txt' | 'pdf' | 'epub'
  collections: string[]
  favorite: boolean
  page: number
  pages: number
  lastRead: number
  finished: boolean
  bookmark?: number
  textLength?: number
  readingOffset?: number
  bookmarkOffset?: number
  imported?: boolean
  cover?: string
}

export function newBook(id: string, title: string, author: string, format: Book['format'] = 'txt'): Book {
  return {
    id,
    title,
    author,
    format,
    collections: [],
    favorite: false,
    page: 1,
    pages: 0,
    lastRead: 0,
    finished: false,
  }
}

export function starterLibrary() {
  const books = [
    [
      '1342',
      'Pride and Prejudice',
      'Jane Austen',
      'Romance',
    ],
    [
      '2701',
      'Moby-Dick',
      'Herman Melville',
      'Adventure',
    ],
    [
      '17396',
      'The Secret Garden',
      'Frances Hodgson Burnett',
      'Fantasy',
    ],
    [
      '84',
      'Frankenstein',
      'Mary Shelley',
      'Gothic',
    ],
    [
      '11',
      'Alice’s Adventures in Wonderland',
      'Lewis Carroll',
      'Fantasy',
    ],
    [
      '64317',
      'The Great Gatsby',
      'F. Scott Fitzgerald',
      'Classics',
    ],
    [
      '514',
      'Little Women',
      'Louisa May Alcott',
      'Classics',
    ],
    [
      '174',
      'The Picture of Dorian Gray',
      'Oscar Wilde',
      'Gothic',
    ],
    [
      '120',
      'Treasure Island',
      'Robert Louis Stevenson',
      'Adventure',
    ],
    [
      '1661',
      'The Adventures of Sherlock Holmes',
      'Arthur Conan Doyle',
      'Mystery',
    ],
  ].map(([id, title, author, genre]) => ({
    ...newBook(id!, title!, author!),
    cover: `/covers/${id}.svg`,
    collections: [genre!],
  }))
  return {
    books: books as Book[],
    collections: [
      ...new Set(books.flatMap(book => book.collections)),
    ].sort(),
  }
}

export function paginate(text: string) {
  const paragraphs = text.replaceAll('\r', '').split(/\n\s*\n/).map(p => p.trim().replace(/\s*\n\s*/g, ' ')).filter(Boolean)
  const pages: string[] = []
  let page = ''
  for (let p of paragraphs) {
    while (p.length > 1800) {
      const space = p.lastIndexOf(' ', 1800)
      const split = space > 900
        ? space
        : 1800
      if (page)
        pages.push(page)
      pages.push(p.slice(0, split))
      page = ''
      p = p.slice(split).trimStart()
    }
    if (page.length + p.length > 1800) {
      pages.push(page)
      page = ''
    }
    page += (page ? '\n\n' : '') + p
  }
  if (page)
    pages.push(page)
  if (!pages.length)
    throw new Error('No readable text found in this book.')
  return pages
}
