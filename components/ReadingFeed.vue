<script setup lang="ts">
import type { Passage } from '~/utils/passages'
import { ArrowDown } from '@lucide/vue'

const props = defineProps<{ passages: Passage[], index: number, intro: number, size: number, title: string }>()
const emit = defineEmits<{ select: [index: number] }>()
const viewport = ref<HTMLElement>()
const first = ref(Math.max(0, props.index - 18))
const last = ref(props.index + 19)
const visible = computed(() => props.passages.slice(first.value, last.value))
let frame = 0
let timer: ReturnType<typeof setTimeout>
let repositioning = false

function item(index: number) {
  return viewport.value?.querySelector<HTMLElement>(`[data-position="${index}"]`)
}

// Keep the active passage mounted. Long novels need only a few screens of DOM.
async function position(index: number, reset = true) {
  const root = viewport.value
  if (!root)
    return
  repositioning = true
  const inset = reset
    ? 0
    : (item(index)?.offsetTop ?? root.scrollTop) - root.scrollTop
  first.value = Math.max(0, index - 18)
  last.value = index + 19
  await nextTick()
  const target = item(index)
  if (target)
    root.scrollTop = target.offsetTop - inset
  repositioning = false
}

function onScroll() {
  if (repositioning)
    return
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    const root = viewport.value
    if (!root || repositioning)
      return
    const center = root.scrollTop + root.clientHeight / 2
    const active = Array.from(root.children as HTMLCollectionOf<HTMLElement>).find(el => el.offsetTop + el.offsetHeight > center)
    if (!active)
      return
    const index = Number(active.dataset.position)
    if (index !== props.index)
      emit('select', index)
    clearTimeout(timer)
    if (index < first.value + 6 || index >= last.value - 6) {
      timer = setTimeout(position, 160, index, false)
    }
  })
}

function jump(index: number) {
  clearTimeout(timer)
  cancelAnimationFrame(frame)
  position(index)
}
defineExpose({ jump })
onMounted(() => jump(props.index))
onBeforeUnmount(() => {
  clearTimeout(timer)
  cancelAnimationFrame(frame)
})
</script>

<template>
  <div ref="viewport" class="reading-feed" tabindex="0" aria-label="Reading feed" @scroll.passive="onScroll">
    <article v-for="(passage, i) in visible" :key="passage.offset" :data-position="first + i" :aria-label="`Passage ${first + i + 1}`">
      <div class="excerpt" :style="{ fontSize: `${size}px` }">
        <div class="folio">
          {{ title }}
        </div>
        <p v-for="(paragraph, j) in passage.text.split('\n\n')" :key="j">
          {{ paragraph }}
        </p>
        <div v-if="first + i === intro && intro < passages.length - 1" class="hint row">
          <ArrowDown /> Scroll or swipe up to read
        </div>
      </div>
    </article>
  </div>
</template>

<style scoped>
.reading-feed {
  position: relative;
  overflow-y: auto;
  overscroll-behavior: contain;
  scroll-snap-type: y mandatory;
  overflow-anchor: none;
  scrollbar-width: none;
}
article {
  display: flex;
  align-items: center;
  min-height: 100%;
  padding: 32px max(6%, 22px);
  scroll-snap-align: start;
  scroll-snap-stop: always;
}
.excerpt {
  width: min(100%, 32em, 660px);
  margin: auto;
  overflow-wrap: anywhere;
  font-family: var(--serif);
  line-height: 1.72;
  text-wrap: pretty;
}
p + p { margin-top: 0.85em; }
.folio, .hint {
  color: var(--forest);
  font: 600 13px/1.5 'DM Sans Variable', sans-serif;
}
.folio {
  margin-bottom: 24px;
  letter-spacing: 0.11em;
  text-transform: uppercase;
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.folio::after {
  content: '';
  display: block;
  width: 36px;
  height: 2px;
  background: #c79854;
  margin-top: 12px;
}
.hint { margin-top: 30px; }
.hint svg { width: 16px; }
@media (max-width: 540px) {
  article { padding-block: 20px; }
  .excerpt { line-height: 1.58; }
}
</style>
