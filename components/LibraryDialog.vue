<script setup lang="ts">
import { X } from '@lucide/vue'

defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog ref="dialog" aria-labelledby="modal-title" @cancel.prevent="emit('close')" @click.self="emit('close')">
    <div class="modal">
      <div class="row between">
        <h2 id="modal-title">
          {{ title }}
        </h2>
        <button class="icon" aria-label="Close" @click="emit('close')">
          <X />
        </button>
      </div>
      <slot />
    </div>
  </dialog>
</template>
