<script setup>
defineProps({
  label: { type: String, required: true },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['click'])
</script>

<template>
  <button
    class="fridge-icon-button"
    type="button"
    :aria-label="label"
    :disabled="disabled"
    @click="emit('click', $event)"
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="2.5" width="14" height="19" rx="1.5"></rect>
      <path d="M5 11h14M8 6.5v2M8 14v2.5"></path>
    </svg>
  </button>
</template>

<style scoped>
.fridge-icon-button {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  place-items: center;
  padding: 0;
  border: 1px solid color-mix(in srgb, var(--nav-text) 20%, transparent);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.fridge-icon-button:hover:not(:disabled) {
  border-color: var(--text);
  background: color-mix(in srgb, var(--text) 5%, var(--surface));
}

.fridge-icon-button:focus-visible {
  outline: 3px solid var(--button);
  outline-offset: 2px;
}

.fridge-icon-button:disabled {
  cursor: wait;
  opacity: 0.6;
}

.fridge-icon-button svg {
  width: 21px;
  height: 21px;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.8;
}
</style>
