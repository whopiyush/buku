<script setup lang="ts">
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { Book } from '~/utils/library'
import { ArrowLeft, Bookmark, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Minus, Plus, Rows2 } from '@lucide/vue'
import { get } from 'idb-keyval'

const props = defineProps<{ book: Book, storageKey: string }>()
const emit = defineEmits<{ close: [], progress: [values: Partial<Book>] }>()
const pages = shallowRef<string[]>([])
const feed = ref<{ jump: (index: number) => void }>()
const useFeed = ref(props.book.format !== 'pdf')
const starts = computed(() => pageOffsets(pages.value))
const opening = computed(() => props.book.imported
  ? 0
  : storyStart(props.book.id, pages.value))
const passages = computed(() => buildPassages(pages.value, 340, opening.value))
const offsets = computed(() => passages.value.map(p => p.offset))
const current = computed(() => props.book.readingOffset ?? starts.value[props.book.page - 1] ?? 0)
const number = computed(() => useFeed.value
  ? atOffset(offsets.value, current.value) + 1
  : props.book.page)
const total = computed(() => useFeed.value ? passages.value.length : props.book.pages)
const saved = computed(() => {
  if (!props.book.bookmark || !useFeed.value)
    return props.book.bookmark
  return atOffset(offsets.value, props.book.bookmarkOffset ?? starts.value[props.book.bookmark - 1] ?? 0) + 1
})

function switchMode() {
  useFeed.value = !useFeed.value
  try {
    localStorage.setItem('buku:reader', useFeed.value ? 'feed' : 'pages')
  }
  catch { /* Storage is optional. */ }
}
function bookmark() {
  const remove = saved.value === number.value
  emit('progress', {
    bookmark: remove ? undefined : props.book.page,
    bookmarkOffset: remove ? undefined : current.value,
  })
}
function select(index: number) {
  const offset = offsets.value[index]!
  emit('progress', {
    readingOffset: offset,
    page: atOffset(starts.value, offset) + 1,
    lastRead: Date.now(),
  })
}
const error = ref('')
const ready = ref(false)
const size = ref(19)
const scroll = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
let pdf: PDFDocumentProxy | undefined
let disposed = false
let generation = 0

async function draw() {
  if (!pdf)
    return
  const ticket = ++generation
  const page = await pdf.getPage(props.book.page)
  const frame = document.createElement('canvas')
  const view = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({
    scale: Math.min(2.5, 2200 / Math.max(view.width, view.height)),
  })
  frame.width = viewport.width
  frame.height = viewport.height
  await page.render({ canvas: frame, viewport }).promise
  if (ticket !== generation || !canvas.value)
    return
  canvas.value.width = frame.width
  canvas.value.height = frame.height
  canvas.value.getContext('2d')?.drawImage(frame, 0, 0)
}

async function turn(page: number, offset = starts.value[page - 1]) {
  if (!ready.value || page < 1 || page > total.value)
    return
  if (useFeed.value) {
    select(page - 1)
    feed.value?.jump(page - 1)
    return
  }
  emit('progress', {
    readingOffset: offset,
    page,
    lastRead: Date.now(),
  })
  await nextTick()
  scroll.value?.scrollTo(0, 0)
  try {
    await draw()
  }
  catch { error.value = 'Unable to display this PDF page.' }
}

function key(event: KeyboardEvent) {
  if (event.key === 'Escape')
    emit('close')
  if (event.target instanceof HTMLInputElement)
    return
  const back = event.key === 'ArrowLeft' || (useFeed.value && event.key === 'ArrowUp')
  const forward = event.key === 'ArrowRight' || (useFeed.value && event.key === 'ArrowDown')
  if (back || forward) {
    event.preventDefault()
    turn(number.value + (back
      ? -1
      : 1))
  }
}

onMounted(async () => {
  window.addEventListener('keydown', key)
  try {
    if (localStorage.getItem('buku:reader') === 'pages')
      useFeed.value = false
  }
  catch { /* Storage is optional. */ }
  try {
    const book = props.book
    if (!book.imported) {
      const response = await fetch(`/books/${book.id}.txt`)
      if (!response.ok)
        throw new Error()
      const text = await response.text()
      const start = text.match(/\*\*\* START OF .*?\*\*\*/)
      if (!start)
        throw new Error()
      pages.value = paginate(text.slice(start.index! + start[0].length).split(/\*\*\* END OF /)[0]!)
    }
    else if (book.format === 'pdf') {
      const file = await get<File>(props.storageKey)
      if (!file)
        throw new Error()
      const engine = await import('pdfjs-dist')
      engine.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
      pdf = await engine.getDocument({ data: await file.arrayBuffer() }).promise
      if (disposed) {
        await pdf.loadingTask.destroy()
        return
      }
      await draw()
    }
    else {
      pages.value = await get<string[]>(props.storageKey) || []
    }
    const count = pdf?.numPages || pages.value.length
    if (!count)
      throw new Error()
    if (!disposed) {
      if (useFeed.value && !book.lastRead && opening.value)
        select(atOffset(offsets.value, opening.value))
      emit('progress', {
        pages: count,
        textLength: pdf
          ? undefined
          : starts.value[count - 1]! + pages.value[count - 1]!.length,
        lastRead: Date.now(),
      })
      ready.value = true
    }
  }
  catch { error.value = 'Unable to open this book. Check that the file is available, readable and unprotected.' }
})
onBeforeUnmount(() => {
  disposed = true
  window.removeEventListener('keydown', key)
  pdf?.loadingTask.destroy()
})
</script>

<template>
  <section class="reader">
    <header class="row between">
      <button class="row" @click="emit('close')">
        <ArrowLeft /> Library
      </button>
      <strong>{{ book.title }}</strong>
      <div class="row">
        <button v-if="book.format !== 'pdf'" class="icon mode" :aria-label="useFeed ? 'Switch to pages' : 'Switch to scrolling feed'" :title="useFeed ? 'Switch to pages' : 'Switch to scrolling feed'" @click="switchMode">
          <BookOpen v-if="useFeed" /><Rows2 v-else />
        </button>
        <button class="icon" aria-label="Decrease size" :disabled="size <= 15" @click="size -= 2">
          <Minus />
        </button>
        <button class="icon" aria-label="Increase size" :disabled="size >= 33" @click="size += 2">
          <Plus />
        </button>
        <button class="icon" :disabled="!ready" :aria-label="useFeed ? 'Bookmark passage' : 'Bookmark page'" :aria-pressed="saved === number" @click="bookmark">
          <Bookmark :fill="saved === number ? 'currentColor' : 'none'" />
        </button>
      </div>
    </header>
    <ReadingFeed v-if="useFeed && ready" ref="feed" :passages="passages" :size="size" :index="number - 1" :intro="atOffset(offsets, opening)" :title="book.title" @select="select" />
    <div v-else ref="scroll" class="paper">
      <p v-if="error" role="alert">
        {{ error }}
      </p>
      <p v-else-if="!ready">
        Opening book…
      </p>
      <canvas v-if="book.format === 'pdf'" v-show="ready" ref="canvas" :style="{ width: `min(${size * 42}px, ${size / 19 * 100}%)` }" />
      <article v-else-if="ready" :style="{ fontSize: `${size}px` }">
        <p v-for="(paragraph, i) in pages[book.page - 1]?.split('\n\n')" :key="i">
          {{ paragraph }}
        </p>
        <a v-if="!book.imported" :href="`/books/${book.id}.txt`" target="_blank">Project Gutenberg · Original text and license ↗</a>
      </article>
    </div>
    <footer v-if="ready" class="row">
      <button class="icon" :aria-label="useFeed ? 'Previous passage' : 'Previous page'" :disabled="number <= 1" @click="turn(number - 1)">
        <ChevronUp v-if="useFeed" /><ChevronLeft v-else />
      </button>
      <button v-if="saved" class="row" aria-label="Go to bookmark" @click="turn(saved, book.bookmarkOffset)">
        <Bookmark />{{ saved }}
      </button>
      <input type="range" min="1" :max="total" :value="number" :aria-label="useFeed ? 'Go to passage' : 'Go to page'" @change="turn(Number(($event.target as HTMLInputElement).value))">
      <span>{{ number }} / {{ total }}</span>
      <button v-if="number < total" class="icon" :aria-label="useFeed ? 'Next passage' : 'Next page'" @click="turn(number + 1)">
        <ChevronDown v-if="useFeed" /><ChevronRight v-else />
      </button>
      <button v-else class="row" @click="emit('progress', { finished: true }); emit('close')">
        <Check /> Finish
      </button>
    </footer>
  </section>
</template>
