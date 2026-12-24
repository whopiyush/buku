<script setup lang="ts">
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { Book } from '~/utils/library'
import { ArrowLeft, Bookmark, Check, ChevronLeft, ChevronRight, Minus, Plus } from '@lucide/vue'
import { get } from 'idb-keyval'

const props = defineProps<{ book: Book, storageKey: string }>()
const emit = defineEmits<{ close: [], progress: [values: Partial<Book>] }>()
const pages = shallowRef<string[]>([])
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

async function turn(page: number) {
  if (!ready.value || page < 1 || page > props.book.pages)
    return
  emit('progress', {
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
  if (event.key === 'ArrowLeft')
    turn(props.book.page - 1)
  if (event.key === 'ArrowRight')
    turn(props.book.page + 1)
}

onMounted(async () => {
  window.addEventListener('keydown', key)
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
      emit('progress', {
        pages: count,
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
        <button class="icon" aria-label="Decrease size" :disabled="size <= 15" @click="size -= 2">
          <Minus />
        </button>
        <button class="icon" aria-label="Increase size" :disabled="size >= 33" @click="size += 2">
          <Plus />
        </button>
        <button class="icon" :disabled="!ready" aria-label="Bookmark page" :aria-pressed="book.bookmark === book.page" @click="emit('progress', { bookmark: book.bookmark === book.page ? undefined : book.page })">
          <Bookmark :fill="book.bookmark === book.page ? 'currentColor' : 'none'" />
        </button>
      </div>
    </header>
    <div ref="scroll" class="paper">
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
      <button class="icon" aria-label="Previous page" :disabled="book.page <= 1" @click="turn(book.page - 1)">
        <ChevronLeft />
      </button>
      <button v-if="book.bookmark" class="row" aria-label="Go to bookmark" @click="turn(book.bookmark)">
        <Bookmark />{{ book.bookmark }}
      </button>
      <input type="range" min="1" :max="book.pages" :value="book.page" aria-label="Go to page" @change="turn(Number(($event.target as HTMLInputElement).value))">
      <span>{{ book.page }} / {{ book.pages }}</span>
      <button v-if="book.page < book.pages" class="icon" aria-label="Next page" @click="turn(book.page + 1)">
        <ChevronRight />
      </button>
      <button v-else class="row" @click="emit('progress', { finished: true }); emit('close')">
        <Check /> Finish
      </button>
    </footer>
  </section>
</template>
