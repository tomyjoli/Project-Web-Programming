<script setup>
defineProps({
  username: { type: String, required: true },
})
</script>

<template>
  <span v-if="username.toLowerCase() === 'admin'" class="admin-badge">{{ username }}</span>
  <span v-else>{{ username }}</span>
</template>

<style scoped>
.admin-badge {
  padding: 2px 9px;
  border: 1px solid rgb(220 38 38 / 40%);
  border-radius: 999px;
  background-color: rgb(220 38 38 / 12%);
  color: #b91c1c;
}
</style>
