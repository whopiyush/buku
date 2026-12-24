<script setup lang="ts">
import type { Book } from '~/utils/library'
import { BookOpen } from '@lucide/vue'

defineProps<{ book: Book }>()
</script>

<template>
  <div class="cover">
    <img v-if="book.cover" :src="book.cover" alt="">
    <div v-else class="letterpress">
      <BookOpen />
      <strong>{{ book.title }}</strong>
      <small>{{ book.author }}</small>
    </div>
  </div>
</template>
