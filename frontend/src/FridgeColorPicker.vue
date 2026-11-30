<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

defineProps({
  modelValue: { type: String, required: true },
  label: { type: String, default: 'Fridge color' },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'select'])
const colors = [
  { name: 'Red', value: '#e53935' },
  { name: 'Blue', value: '#1e88e5' },
  { name: 'Green', value: '#43a047' },
  { name: 'Aqua', value: '#00bcd4' },
  { name: 'Violet', value: '#8e44ad' },
  { name: 'Yellow', value: '#fdd835' },
  { name: 'Orange', value: '#f57c00' },
  { name: 'Pink', value: '#ec407a' },
  { name: 'Brown', value: '#8d6e63' },
  { name: 'Gray', value: '#9e9e9e' },
  { name: 'White', value: '#ffffff' },
]
const root = ref(null)
const trigger = ref(null)
const isOpen = ref(false)

function closeMenu() {
  isOpen.value = false
}

function handleOutsidePointer(event) {
  if (!root.value?.contains(event.target)) closeMenu()
}

function handleEscape(event) {
  if (event.key !== 'Escape' || !isOpen.value) return
  closeMenu()
  trigger.value?.focus()
}

function chooseColor(color) {
  emit('update:modelValue', color.value)
  emit('select', color.value)
  closeMenu()
}

onMounted(() => {
  document.addEventListener('pointerdown', handleOutsidePointer)
  document.addEventListener('keydown', handleEscape)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleOutsidePointer)
  document.removeEventListener('keydown', handleEscape)
})
</script>

<template>
  <div ref="root" class="fridge-color-picker">
    <button
      ref="trigger"
      class="fridge-color-trigger"
      type="button"
      :disabled="disabled"
      :aria-label="label"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    >
      <span class="fridge-color-preview" :style="{ backgroundColor: modelValue }"></span>
      <span class="fridge-color-chevron" aria-hidden="true">▾</span>
    </button>

    <div v-if="isOpen" class="fridge-color-menu" role="group" :aria-label="label">
      <button
        v-for="color in colors"
        :key="color.value"
        class="fridge-color-option"
        type="button"
        :aria-label="`Choose ${color.name}`"
        :aria-pressed="modelValue === color.value"
        @click="chooseColor(color)"
      >
        <span class="fridge-color-rectangle" :style="{ backgroundColor: color.value }"></span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.fridge-color-picker {
  position: relative;
  flex: 0 0 auto;
}

.fridge-color-trigger {
  display: inline-flex;
  min-width: 62px;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 6px 9px;
  border: 1px solid color-mix(in srgb, var(--nav-text) 28%, transparent);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
}

.fridge-color-trigger:focus-visible,
.fridge-color-option:focus-visible {
  outline: 3px solid var(--button);
  outline-offset: 2px;
}

.fridge-color-trigger:disabled {
  cursor: wait;
  opacity: 0.6;
}

.fridge-color-preview,
.fridge-color-rectangle {
  display: block;
  border: 1px solid rgb(0 0 0 / 35%);
  border-radius: 3px;
}

.fridge-color-preview {
  width: 30px;
  height: 22px;
}

.fridge-color-chevron {
  font-size: 13px;
}

.fridge-color-menu {
  position: absolute;
  z-index: 20;
  top: calc(100% + 8px);
  right: 0;
  display: grid;
  grid-template-columns: repeat(4, 38px);
  gap: 8px;
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--nav-text) 18%, transparent);
  border-radius: 10px;
  background: var(--surface);
  box-shadow: 0 12px 30px rgb(0 0 0 / 18%);
}

.fridge-color-option {
  display: grid;
  width: 38px;
  height: 34px;
  place-items: center;
  padding: 3px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  cursor: pointer;
}

.fridge-color-option[aria-pressed="true"] {
  background: color-mix(in srgb, var(--button) 16%, var(--surface));
}

.fridge-color-rectangle {
  width: 30px;
  height: 22px;
}

.fridge-color-option:hover .fridge-color-rectangle {
  outline: 2px solid var(--text);
  outline-offset: 1px;
}
</style>
