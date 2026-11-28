<script setup>
defineProps({
  open: { type: Boolean, required: true },
  variant: { type: String, default: 'danger' },
  role: { type: String, default: 'dialog' },
  icon: { type: String, default: '!' },
  eyebrow: { type: String, default: '' },
  title: { type: String, required: true },
  description: { type: String, required: true },
})

const emit = defineEmits(['close'])

function close() {
  emit('close')
}
</script>

<template>
  <div
    v-if="open"
    class="action-dialog-overlay"
    @click.self="close"
    @keydown.esc.prevent="close"
  >
    <section
      class="action-dialog"
      :class="`action-dialog--${variant}`"
      :role="role"
      aria-modal="true"
      aria-labelledby="action-dialog-title"
      aria-describedby="action-dialog-description"
    >
      <div class="action-dialog-icon" aria-hidden="true">{{ icon }}</div>
      <p v-if="eyebrow" class="action-dialog-eyebrow">{{ eyebrow }}</p>
      <h2 id="action-dialog-title">{{ title }}</h2>
      <p id="action-dialog-description">{{ description }}</p>
      <div class="action-dialog-actions">
        <slot name="actions"></slot>
      </div>
    </section>
  </div>
</template>

<style scoped>
.action-dialog-overlay {
  position: fixed;
  z-index: 2000;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgb(20 16 12 / 65%);
  backdrop-filter: blur(4px);
  inset: 0;
}

.action-dialog {
  box-sizing: border-box;
  width: min(100%, 560px);
  padding: clamp(28px, 6vw, 48px);
  border: 1px solid color-mix(in srgb, #b42318 18%, transparent);
  border-radius: 20px;
  background: var(--surface);
  color: var(--text);
  text-align: center;
  box-shadow: 0 24px 80px rgb(0 0 0 / 30%);
}

.action-dialog-icon {
  display: grid;
  width: 58px;
  height: 58px;
  margin: 0 auto 18px;
  place-items: center;
  border-radius: 50%;
  background: color-mix(in srgb, #b42318 12%, var(--surface));
  color: #b42318;
  font-size: 30px;
  font-weight: 800;
}

.action-dialog-eyebrow {
  margin: 0 0 12px;
  color: #b42318;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.action-dialog h2 {
  margin: 0 auto 14px;
  font-size: clamp(22px, 4vw, 30px);
  line-height: 1.25;
}

.action-dialog > p:not(.action-dialog-eyebrow) {
  max-width: 420px;
  margin: 0 auto;
  color: var(--nav-text);
  line-height: 1.6;
  opacity: 0.8;
}

.action-dialog-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 30px;
}

:slotted(.action-dialog-button) {
  display: inline-flex;
  min-height: 48px;
  align-items: center;
  justify-content: center;
  padding: 12px 18px;
  border: 1px solid transparent;
  border-radius: 8px;
  font: inherit;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

:slotted(.action-dialog-button--secondary) {
  border-color: color-mix(in srgb, var(--nav-text) 20%, transparent);
  background: var(--surface);
  color: var(--text);
}

:slotted(.action-dialog-button--secondary:hover:not(:disabled)) {
  border-color: var(--button);
  background: color-mix(in srgb, var(--button) 10%, var(--surface));
}

:slotted(.action-dialog-button--primary) {
  border-color: #b42318;
  background: #b42318;
  color: #fff;
}

:slotted(.action-dialog-button--primary:hover:not(:disabled)) {
  border-color: #8f1c13;
  background: #8f1c13;
}

:slotted(.action-dialog-button:disabled) {
  cursor: wait;
  opacity: 0.65;
}

:slotted(.action-dialog-button:focus-visible) {
  outline: 3px solid var(--button);
  outline-offset: 3px;
}

.action-dialog--success {
  border-color: color-mix(in srgb, #16803c 20%, transparent);
}

.action-dialog--success .action-dialog-icon {
  background: color-mix(in srgb, #16803c 12%, var(--surface));
  color: #16803c;
}

.action-dialog--success .action-dialog-eyebrow {
  color: #16803c;
}

.action-dialog--success :slotted(.action-dialog-button--primary) {
  border-color: var(--button);
  background: var(--button);
  color: #fff;
}

.action-dialog--success :slotted(.action-dialog-button--primary:hover) {
  border-color: var(--button-hover);
  background: var(--button-hover);
  color: var(--text);
}

@media (max-width: 600px) {
  .action-dialog-actions {
    flex-direction: column-reverse;
  }

  :slotted(.action-dialog-button) {
    width: 100%;
  }
}
</style>
