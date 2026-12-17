<script setup>
import { RouterLink } from 'vue-router'

defineProps({
  recipe: { type: Object, required: true },
  image: { type: String, default: '' },
  imageAlt: { type: String, default: '' },
  to: { type: [String, Object], default: null },
})
</script>

<template>
  <article class="recipe-card" :class="{ 'recipe-card--interactive': to }">
    <component
      :is="to ? RouterLink : 'div'"
      class="recipe-card-main"
      :class="{ 'recipe-card-main--interactive': to }"
      :to="to || undefined"
      :aria-label="to ? `View recipe: ${recipe.title}` : undefined"
    >
      <img v-if="image" class="recipe-image" :src="image" :alt="imageAlt || recipe.title">
      <div v-else class="recipe-image recipe-image-placeholder" aria-hidden="true">
        Recipe photo
      </div>

      <div class="recipe-card-content">
        <p class="recipe-creator">
          By
          <span
            class="creator-name"
            :class="{ 'creator-name--admin': typeof recipe.creator === 'string' && recipe.creator.toLowerCase() === 'admin' }"
          >{{ recipe.creator || '' }}</span>
        </p>
        <h3>{{ recipe.title }}</h3>
        <p class="recipe-description">{{ recipe.description }}</p>
        <p class="recipe-rating">
          <template v-if="recipe.reviewCount">
            <span class="rating-stars" aria-hidden="true">★</span>
            {{ Number(recipe.averageRating).toFixed(1) }} ·
            {{ recipe.reviewCount }} {{ recipe.reviewCount === 1 ? 'review' : 'reviews' }}
          </template>
          <template v-else>No reviews yet</template>
        </p>
        <p v-if="recipe.preparation_time" class="recipe-time">
          {{ Math.ceil(recipe.preparation_time / 60) }} min
        </p>
        <ul v-if="recipe.ingredients?.length" class="recipe-card-ingredients" aria-label="Ingredients">
          <li v-for="ingredient in recipe.ingredients" :key="ingredient.ingredient_id">
            {{ ingredient.ingredient_name }}
          </li>
        </ul>
      </div>
    </component>

    <div v-if="$slots.actions" class="recipe-card-actions">
      <slot name="actions"></slot>
    </div>
  </article>
</template>

<style scoped>
.recipe-card {
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  border-radius: 10px;
  background-color: var(--surface);
  box-shadow: var(--header-shadow);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.recipe-card--interactive:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 22px rgb(0 0 0 / 16%);
  outline: 2px solid var(--button);
  outline-offset: 2px;
}

.recipe-card-main {
  display: block;
  min-width: 0;
  flex: 1;
  color: inherit;
  text-align: left;
  text-decoration: none;
}

.recipe-card-main--interactive {
  cursor: pointer;
}

.recipe-card-main:focus-visible {
  outline: 3px solid var(--button);
  outline-offset: -3px;
}

.recipe-image {
  display: block;
  width: 100%;
  height: 220px;
  margin: 0;
  object-fit: cover;
  object-position: center 58%;
}

.recipe-image-placeholder {
  display: grid;
  place-items: center;
  background-color: var(--page-bg);
  color: var(--nav-text);
}

.recipe-card-content {
  padding: 20px;
}

.recipe-creator,
.recipe-time {
  color: var(--button);
  font-size: 14px;
  font-weight: 600;
}

.recipe-creator {
  margin: 0 0 8px;
}

.creator-name {
  display: inline-block;
  padding: 2px 9px;
  border: 1px solid color-mix(in srgb, var(--button) 45%, transparent);
  border-radius: 999px;
  background-color: color-mix(in srgb, var(--button) 22%, var(--surface));
  color: color-mix(in srgb, var(--button) 70%, var(--text));
}

.creator-name--admin {
  border-color: rgb(220 38 38 / 40%);
  background-color: rgb(220 38 38 / 12%);
  color: #b91c1c;
}

.recipe-card-content h3 {
  margin: 0 0 10px;
}

.recipe-description {
  min-height: 48px;
  margin: 0 0 14px;
  color: var(--nav-text);
}

.recipe-rating {
  margin: 0 0 12px;
  color: var(--nav-text);
  font-size: 14px;
}

.rating-stars {
  color: var(--button);
}

.recipe-time {
  margin: 0 0 12px;
}

.recipe-card-ingredients {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.recipe-card-ingredients li {
  padding: 6px 10px;
  border-radius: 16px;
  background-color: var(--button);
  color: var(--button-text);
  font-size: 12px;
}

.recipe-card-actions {
  display: flex;
  justify-content: flex-end;
  padding: 0 20px 16px;
}
</style>
