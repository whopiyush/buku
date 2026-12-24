<script setup lang="ts">
import type { Book } from '~/utils/library'
import { ArrowDownUp, BookCheck, BookOpen, ChevronLeft, ChevronRight, CircleUserRound, Ellipsis, Folder, Heart, LayoutGrid, LibraryBig, List, Menu, Pencil, Plus, Search, Sparkles, Trash2, Upload } from '@lucide/vue'
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth'
import { del, set } from 'idb-keyval'
import '~/assets/library.css'

const user = useCurrentUser()
const auth = useFirebaseAuth()
const library = ref(starterLibrary())
const screen = ref('All books')
const collection = ref('')
const query = ref('')
const sorting = ref('Default')
const list = ref(false)
const sidebar = ref(false)
const slide = ref(0)
const modal = ref('')
const active = ref<Book>()
const draft = ref(newBook('', '', ''))
const name = ref('')
const busy = ref(false)
const failure = ref('')
const storageError = ref('')
const key = ref('')
const search = ref<HTMLInputElement>()
const route = useRoute()
const nav = [
  { label: 'All books', icon: LibraryBig },
  { label: 'Reading', icon: BookOpen },
  { label: 'Favorites', icon: Heart },
  { label: 'Finished', icon: BookCheck },
]
const books = computed(() => library.value.books)
const heading = computed(() => collection.value || screen.value)
const results = computed(() => {
  const q = query.value.trim().toLowerCase()
  const matches = books.value.filter((b) => {
    if (collection.value && !b.collections.includes(collection.value))
      return false
    if (screen.value === 'Favorites' && !b.favorite)
      return false
    if (screen.value === 'Reading' && (!b.lastRead || b.finished))
      return false
    if (screen.value === 'Finished' && !b.finished)
      return false
    return (`${b.title} ${b.author}`).toLowerCase().includes(q)
  })
  if (sorting.value === 'Title')
    matches.sort((a, b) => a.title.localeCompare(b.title))
  if (sorting.value === 'Author')
    matches.sort((a, b) => a.author.localeCompare(b.author))
  if (sorting.value === 'Recently read')
    matches.sort((a, b) => b.lastRead - a.lastRead)
  return matches
})
const highlights = computed(() => books.value.filter(b => !b.finished).sort((a, b) => b.lastRead - a.lastRead || Number(b.id === '64317') - Number(a.id === '64317')))
const hero = computed(() => highlights.value[slide.value] || highlights.value[0])
function progress(b: Book) {
  if (b.finished)
    return 100
  const fraction = b.textLength && b.readingOffset !== undefined
    ? b.readingOffset / b.textLength
    : (b.page - 1) / Math.max(b.pages, 1)
  return Math.min(99, Math.round(fraction * 100))
}
function go(section = 'All books', folder = '') {
  screen.value = section
  collection.value = folder
  sidebar.value = false
  query.value = ''
  slide.value = 0
  window.scrollTo(0, 0)
}
function close() {
  modal.value = ''
  active.value = undefined
  failure.value = ''
}
function show(mode: string, book?: Book) {
  sidebar.value = false
  failure.value = ''
  active.value = book
  if (book) {
    draft.value = {
      ...book,
      collections: [...book.collections],
    }
  }
  name.value = mode === 'Rename collection'
    ? collection.value
    : ''
  modal.value = mode
}
function loadLibrary() {
  close()
  go()
  storageError.value = ''
  key.value = `buku:v1:${user.value?.uid || 'guest'}`
  try {
    library.value = JSON.parse(localStorage.getItem(key.value) || 'null') || starterLibrary()
  }
  catch {
    key.value = ''
    library.value = starterLibrary()
    storageError.value = 'Browser storage is unavailable. Changes will not be saved.'
  }
}
watch(library, (data) => {
  if (!key.value)
    return
  try {
    localStorage.setItem(key.value, JSON.stringify(data))
  }
  catch { storageError.value = 'Unable to save changes. Check your browser storage.' }
}, { deep: true, flush: 'sync' })
watch(() => user.value?.uid, () => {
  if (import.meta.client)
    loadLibrary()
})
function shortcut(event: KeyboardEvent) {
  if (event.key === 'Escape')
    sidebar.value = false
  if ((event.metaKey || event.ctrlKey) && event.key === 'k' && !modal.value) {
    event.preventDefault()
    search.value?.focus()
  }
}
onMounted(() => {
  loadLibrary()
  if (route.query.account)
    show('Account')
  window.addEventListener('keydown', shortcut)
})
onBeforeUnmount(() => window.removeEventListener('keydown', shortcut))

async function account() {
  busy.value = true
  try {
    if (!auth)
      throw new Error()
    if (user.value)
      await signOut(auth)
    else await signInWithPopup(auth, new GoogleAuthProvider())
    close()
  }
  catch { failure.value = 'Could not update your account. Check your connection and allow Google pop-ups.' }
  finally { busy.value = false }
}

let content: string[] | File | undefined
async function choose(file?: File) {
  if (!file || busy.value)
    return
  const scope = key.value
  busy.value = true
  failure.value = ''
  try {
    if (!scope)
      throw new Error('Enable browser storage to import books.')
    const result = await importBook(file)
    if (scope !== key.value || modal.value !== 'Add book')
      return
    draft.value = result.book
    if (collection.value)
      draft.value.collections.push(collection.value)
    content = result.data
    modal.value = 'Book details'
  }
  catch (e) {
    failure.value = e instanceof Error
      ? e.message
      : 'Could not import file.'
  }
  finally { busy.value = false }
}
async function saveBook() {
  if (!draft.value.title.trim())
    return
  const scope = key.value
  const book = draft.value
  busy.value = true
  try {
    if (active.value) {
      Object.assign(active.value, book)
    }
    else {
      await set(`${scope}:${book.id}`, content)
      if (scope !== key.value)
        return
      books.value.unshift(book)
      content = undefined
      go('All books', collection.value && book.collections.includes(collection.value)
        ? collection.value
        : '')
      sorting.value = 'Default'
    }
    close()
  }
  catch { failure.value = 'Could not save this book. Check your available device storage.' }
  finally { busy.value = false }
}
async function removeBook() {
  const book = active.value!
  const scope = key.value
  try {
    if (book.imported)
      await del(`${scope}:${book.id}`)
    if (scope !== key.value)
      return
    library.value.books = books.value.filter(b => b.id !== book.id)
    slide.value = 0
    close()
  }
  catch { failure.value = 'Could not remove this book. Please retry.' }
}
function saveFolder(remove = false) {
  const old = modal.value === 'New collection'
    ? ''
    : collection.value
  const next = remove
    ? ''
    : name.value.trim()
  if (!remove && !next)
    return
  const folders = library.value.collections.filter(c => c !== old)
  if (folders.some(c => c.toLowerCase() === next.toLowerCase())) {
    failure.value = 'That collection already exists.'
    return
  }
  if (next)
    folders.push(next)
  library.value.collections = folders
  if (old) {
    for (const book of books.value) {
      if (book.collections.includes(old)) {
        book.collections = book.collections.map(c => c === old
          ? next
          : c).filter(Boolean)
      }
    }
  }
  close()
  go('All books', next)
}
</script>

<template>
  <div class="shell" :class="{ locked: modal === 'reader' }">
    <button v-if="sidebar" aria-label="Close navigation" class="shade" @click="sidebar = false" />
    <aside :class="{ expanded: sidebar }">
      <button class="brand row" @click="go()">
        <img src="/buku.svg" alt="">Buku
      </button>
      <nav>
        <h3>Library</h3>
        <button v-for="item in nav" :key="item.label" class="row nav-item" :class="{ selected: !collection && screen === item.label }" @click="go(item.label)">
          <component :is="item.icon" />{{ item.label }}
        </button>
        <div class="row between folder-title">
          <h3>Collections</h3>
          <button class="icon" aria-label="New collection" @click="show('New collection')">
            <Plus />
          </button>
        </div>
        <button v-for="(folder, i) in library.collections" :key="folder" class="row nav-item" :class="{ selected: folder === collection }" @click="go('All books', folder)">
          <Folder :style="{ color: ['#b48042', '#688c85', '#9581ae', '#6786ac', '#c87973'][i % 5] }" fill="currentColor" stroke-width="0" /><span>{{ folder }}</span>
        </button>
      </nav>
      <button class="row profile" @click="show('Account')">
        <CircleUserRound /><span>{{ user?.displayName || 'Guest reader' }}<small>On this device</small></span><Ellipsis />
      </button>
    </aside>
    <main>
      <header class="row between toolbar">
        <button class="hamburger icon" aria-label="Open navigation" @click="sidebar = true">
          <Menu />
        </button>
        <label class="row search">
          <Search /><input ref="search" v-model="query" type="search" placeholder="Search by title or author" aria-label="Search books">
          <kbd v-if="!query">⌘ K</kbd>
        </label>
        <button class="primary row" @click="show('Add book')">
          <Plus /> Add book
        </button>
      </header>
      <p v-if="storageError" role="alert">
        {{ storageError }}
      </p>
      <section v-if="hero && !query && !collection && screen === 'All books'" class="hero">
        <button :aria-label="`Open ${hero.title}`" @click="show('reader', hero)">
          <BookCover :book="hero" />
        </button>
        <div class="feature">
          <h3 class="row">
            <Sparkles />{{ hero.lastRead ? 'Continue reading' : 'Book spotlight' }}
          </h3>
          <h1>{{ hero.title }}</h1>
          <p>{{ hero.author || 'Unknown author' }}</p>
          <button class="primary row" @click="show('reader', hero)">
            <BookOpen />{{ hero.lastRead ? 'Resume' : 'Start reading' }}<span v-if="hero.lastRead"> · {{ progress(hero) }}%</span>
          </button>
        </div>
        <div v-if="highlights.length > 1" class="slides row">
          <button class="icon" aria-label="Previous featured book" @click="slide = (slide + highlights.length - 1) % highlights.length">
            <ChevronLeft />
          </button>
          <button class="icon" aria-label="Next featured book" @click="slide = (slide + 1) % highlights.length">
            <ChevronRight />
          </button>
        </div>
      </section>
      <div class="row between tools">
        <div class="row title">
          <h2>{{ query ? 'Search results' : heading }}</h2>
          <span class="count">{{ results.length }}</span>
          <button v-if="collection" class="icon" aria-label="Edit collection" @click="show('Rename collection')">
            <Pencil />
          </button>
        </div>
        <div class="row controls">
          <label class="row sort">
            <ArrowDownUp /><span>{{ sorting === 'Default' ? 'Sort by' : sorting }}</span>
            <select v-model="sorting" aria-label="Sort books"><option>Default</option><option>Title</option><option>Author</option><option>Recently read</option></select>
          </label>
          <div class="row toggles">
            <button class="icon" :aria-pressed="!list" aria-label="Grid view" @click="list = false">
              <LayoutGrid />
            </button>
            <button class="icon" :aria-pressed="list" aria-label="List view" @click="list = true">
              <List />
            </button>
          </div>
        </div>
      </div>
      <div v-if="results.length" class="books" :class="{ list }">
        <article v-for="book in results" :key="book.id" class="tile">
          <button class="open" @click="show('reader', book)">
            <BookCover :book="book" />
            <span class="caption"><strong>{{ book.title }}</strong><small>{{ book.author || 'Unknown author' }}</small>
              <span v-if="book.finished || book.lastRead" class="status">{{ book.finished ? 'Finished' : `${progress(book)}% read` }}</span>
            </span>
          </button>
          <button class="icon favorite" :class="{ liked: book.favorite }" :aria-label="`Favorite ${book.title}`" :aria-pressed="book.favorite" @click="book.favorite = !book.favorite">
            <Heart :fill="book.favorite ? 'currentColor' : 'none'" />
          </button>
          <button class="icon more" :aria-label="`Manage ${book.title}`" @click="show('Manage book', book)">
            <Ellipsis />
          </button>
        </article>
      </div>
      <div v-else class="empty">
        <LibraryBig />
        <h2>{{ query ? 'No matches found' : 'No books here yet' }}</h2>
        <p>{{ query ? 'Try another title or author.' : collection ? 'Use the … menu on a book to add it to this collection.' : screen === 'Reading' ? 'Open a book to start reading.' : screen === 'Favorites' ? 'Select the heart on a book to save it here.' : screen === 'Finished' ? 'Mark a book as finished from its … menu.' : 'Add a PDF, EPUB or text file to get started.' }}</p>
        <button v-if="query" class="primary" @click="query = ''">
          Clear search
        </button>
        <button v-else-if="collection || screen !== 'All books'" class="primary" @click="go()">
          Browse all books
        </button>
        <button v-else class="primary" @click="show('Add book')">
          Add book
        </button>
      </div>
    </main>

    <BookReader v-if="modal === 'reader' && active" :book="active" :storage-key="`${key}:${active.id}`" @progress="Object.assign(active!, $event)" @close="slide = 0; close()" />
    <LibraryDialog v-else-if="modal" :title="modal" @close="close">
      <template v-if="modal === 'Account'">
        <strong>{{ user?.displayName || 'Guest reader' }}</strong>
        <p>Books and progress stay in this browser. Each account has a separate library. Clearing site data will erase your imports.</p>
        <button class="primary" :disabled="busy" @click="account">
          {{ user ? 'Sign out' : 'Sign in with Google' }}
        </button>
      </template>
      <template v-else-if="modal === 'Add book'">
        <label class="drop" @dragover.prevent @drop.prevent="choose($event.dataTransfer?.files[0])">
          <Upload /><strong>{{ busy ? 'Opening…' : 'Choose a file or drop it here' }}</strong>
          <small>EPUB, PDF or TXT · up to 50 MB</small>
          <input type="file" accept=".epub,.pdf,.txt" aria-label="Choose book file" :disabled="busy" @change="choose(($event.target as HTMLInputElement).files?.[0])">
        </label>
        <p>Books are stored in this browser. EPUB imports keep the text only. Keep a backup of your original file.</p>
      </template>
      <form v-else-if="modal === 'Manage book' || modal === 'Book details'" @submit.prevent="saveBook">
        <label>Title<input v-model="draft.title" required maxlength="200"></label>
        <label>Author<input v-model="draft.author" maxlength="160" placeholder="Unknown author"></label>
        <fieldset v-if="library.collections.length">
          <legend>Collections</legend>
          <label v-for="folder in library.collections" :key="folder"><input v-model="draft.collections" type="checkbox" :value="folder">{{ folder }}</label>
        </fieldset>
        <label class="row"><input v-model="draft.finished" type="checkbox">Finished reading</label>
        <div class="row between">
          <button v-if="active" class="danger row" type="button" @click="modal = 'Remove book'">
            <Trash2 /> Remove
          </button>
          <button class="primary" :disabled="busy || !draft.title.trim()">
            {{ active ? 'Save changes' : 'Add to library' }}
          </button>
        </div>
      </form>
      <template v-else-if="modal === 'Remove book' || modal === 'Remove collection'">
        <p>{{ active ? `Remove “${active.title}” and its reading progress from this browser?` : `Remove “${collection}”? The books will remain in your library.` }}</p>
        <div class="row between">
          <button @click="close">
            Cancel
          </button><button class="danger" @click="active ? removeBook() : saveFolder(true)">
            Confirm removal
          </button>
        </div>
      </template>
      <form v-else @submit.prevent="saveFolder()">
        <label>Collection name<input v-model="name" autofocus required maxlength="45"></label>
        <div class="row between">
          <button v-if="modal === 'Rename collection'" type="button" class="danger" @click="modal = 'Remove collection'">
            Remove
          </button>
          <button class="primary" :disabled="!name.trim()">
            {{ modal === 'New collection' ? 'Create collection' : 'Save changes' }}
          </button>
        </div>
      </form>
      <p v-if="failure" role="alert">
        {{ failure }}
      </p>
    </LibraryDialog>
  </div>
</template>
