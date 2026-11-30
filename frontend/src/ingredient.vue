<script setup>
import { computed, onMounted, ref } from 'vue'
import { apiGet } from './api.js'

const searchText = ref('')
const selectedCategory = ref('')
const selectedLegality = ref('')
const ingredients = ref([])
const loading = ref(true)
const error = ref('')

const allergenIconDefinitions = [
  { id: 'egg', keywords: ['egg', 'eggs', 'oeuf', 'oeufs'] },
  { id: 'milk', keywords: ['milk', 'dairy', 'lait'] },
  { id: 'mustard', keywords: ['mustard', 'moutarde'] },
  { id: 'peanut', keywords: ['peanut', 'peanuts', 'arachide', 'arachides'] },
  { id: 'tree-nuts', keywords: ['tree nut', 'nuts', 'almond', 'hazelnut', 'walnut', 'cashew', 'pistachio', 'noix'] },
  { id: 'shellfish', keywords: ['shellfish', 'shrimp', 'prawn', 'crab', 'lobster', 'crustacean'] },
  { id: 'fish', keywords: ['fish', 'poisson'] },
  { id: 'sesame', keywords: ['sesame', 'sésame'] },
  { id: 'soy', keywords: ['soy', 'soya', 'soybean', 'soja'] },
  { id: 'sulphites', keywords: ['sulphite', 'sulfite', 'sulfur dioxide'] },
  { id: 'wheat', keywords: ['wheat', 'blé'] },
  { id: 'gluten', keywords: ['gluten'] },
]

const categories = computed(() => [...new Set(
  ingredients.value.map((ingredient) => ingredient.category_name),
)].sort((first, second) => first.localeCompare(second)))

const filteredIngredients = computed(() => {
  const search = searchText.value.trim().toLowerCase()

  return ingredients.value
    .filter((ingredient) => {
      const matchesSearch = [
        ingredient.ingredient_name,
        ingredient.category_name,
        ingredient.allergens || '',
      ].join(' ').toLowerCase().includes(search)
      const matchesCategory = !selectedCategory.value
        || ingredient.category_name === selectedCategory.value
      const matchesLegality = selectedLegality.value === ''
        || ingredient.is_legal === (selectedLegality.value === 'true')

      return matchesSearch && matchesCategory && matchesLegality
    })
    .sort((first, second) => first.ingredient_name.localeCompare(second.ingredient_name))
})

function getAllergenIndicators(value) {
  if (!value) return []

  return String(value)
    .split(/[,;|]|\s+and\s+/i)
    .map((label) => label.trim())
    .filter(Boolean)
    .map((label) => {
      const normalizedLabel = label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      const definition = allergenIconDefinitions.find(({ keywords }) => (
        keywords.some((keyword) => normalizedLabel.includes(
          keyword.normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
        ))
      ))
      return { label, iconId: definition?.id ?? null }
    })
}

onMounted(loadIngredients)

async function loadIngredients() {
  loading.value = true
  error.value = ''
  try {
    const result = await apiGet('/recipesapi/ingredients')
    ingredients.value = result.map((ingredient) => ({
      ...ingredient,
      is_legal: ingredient.is_legal === true || Number(ingredient.is_legal) === 1,
      alcohol_degree: ingredient.alcohol_degree == null ? null : Number(ingredient.alcohol_degree),
      average_price: ingredient.average_price == null ? null : Number(ingredient.average_price),
    }))
  } catch (requestError) {
    error.value = requestError.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="ingredients-page">
    <section class="ingredients-introduction">
      <h1>Find your ingredients</h1>
      <p>Browse and filter the ingredients available for your recipes.</p>
    </section>

    <section class="ingredient-search" aria-label="Search and filter ingredients">
      <label class="search-field">
        <span>Search ingredients</span>
        <input
          v-model="searchText"
          type="search"
          placeholder="Ingredient, category, or allergen ..."
        >
      </label>

      <label class="filter-field">
        <span>Category</span>
        <select v-model="selectedCategory">
          <option value="">All categories</option>
          <option v-for="category in categories" :key="category" :value="category">
            {{ category }}
          </option>
        </select>
      </label>

      <label class="filter-field">
        <span>Legality</span>
        <select v-model="selectedLegality">
          <option value="">All ingredients</option>
          <option value="true">Legal</option>
          <option value="false">Not legal</option>
        </select>
      </label>
    </section>

    <p v-if="loading" class="request-message" role="status">Loading ingredients from the database…</p>
    <section v-if="error" class="request-message request-error" role="alert">
      <p>{{ error }}</p>
      <button type="button" class="retry-button" @click="loadIngredients">Try again</button>
    </section>

    <section v-if="!loading && !error" class="ingredient-results" aria-live="polite">
      <p class="results-count">
        {{ filteredIngredients.length }}
        {{ filteredIngredients.length === 1 ? 'ingredient' : 'ingredients' }}
        {{ searchText || selectedCategory || selectedLegality ? 'found' : 'available' }}
      </p>

      <template v-if="filteredIngredients.length">
        <div class="ingredient-header" aria-hidden="true">
          <span>Ingredient / category</span>
          <span>Alcohol</span>
          <span>Allergens</span>
          <span>Average price (€)</span>
          <span>Legality</span>
        </div>

        <ul class="ingredient-list">
          <li
            v-for="ingredient in filteredIngredients"
            :key="ingredient.ingredient_id"
            class="ingredient-row"
          >
            <div class="ingredient-name">
              <h2>{{ ingredient.ingredient_name }}</h2>
              <p>{{ ingredient.category_name }}</p>
            </div>

            <p v-if="ingredient.alcohol_degree" class="ingredient-detail">
              {{ ingredient.alcohol_degree }}%
            </p>
            <p v-else class="ingredient-detail">0%</p>

            <div
              class="allergen-indicators"
              :aria-label="ingredient.allergens ? `Allergens: ${ingredient.allergens}` : undefined"
              :aria-hidden="!ingredient.allergens"
            >
              <template
                v-for="(allergen, index) in getAllergenIndicators(ingredient.allergens)"
                :key="`${allergen.label}-${index}`"
              >
                <span
                  v-if="allergen.iconId"
                  class="allergen-icon"
                  :class="`allergen-icon--${allergen.iconId}`"
                  role="img"
                  :aria-label="`Allergen: ${allergen.label}`"
                  :title="allergen.label"
                ></span>
                <span v-else class="unknown-allergen">{{ allergen.label }}</span>
              </template>
            </div>

            <p v-if="ingredient.average_price !== null" class="ingredient-price">
              {{ Number(ingredient.average_price).toFixed(2) }}
            </p>
            <p v-else class="ingredient-detail">Not provided</p>

            <span
              class="legality-status"
              :class="ingredient.is_legal ? 'is-legal' : 'is-not-legal'"
            >
              {{ ingredient.is_legal ? 'Legal' : 'Not legal' }}
            </span>
          </li>
        </ul>
      </template>

      <p v-else class="no-results">
        No ingredients match your search.
      </p>
    </section>
  </main>
</template>

<style scoped>
.ingredients-page {
  padding: 48px 6%;
  background-color: var(--page-bg);
  color: var(--text);
}

.ingredients-introduction {
  margin-bottom: 32px;
  text-align: center;
}

.ingredients-introduction h1 {
  margin: 0 0 16px;
  font-family: "Press Start 2P", "Terminal", "Courier New", monospace;
  font-size: clamp(22px, 4vw, 36px);
  font-weight: 900;
  letter-spacing: 0.04em;
  line-height: 1.5;
  text-shadow: 3px 3px 0 var(--button);
}

.ingredients-introduction h1::before {
  display: block;
  margin-bottom: 8px;
  font-family: sans-serif;
  font-size: 32px;
  letter-spacing: normal;
  text-shadow: none;
}

.ingredients-introduction p {
  margin: 0;
  color: var(--nav-text);
  font-size: 16px;
  line-height: 1.5;
}

.ingredient-search {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: 16px;
  margin-bottom: 24px;
  padding: 20px;
  border-radius: 10px;
  background-color: var(--surface);
  box-shadow: var(--header-shadow);
}

.search-field,
.filter-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-weight: 600;
}

.search-field input,
.filter-field select {
  min-height: 42px;
  padding: 8px 12px;
  border: 1px solid var(--nav-text);
  border-radius: 6px;
  background-color: var(--page-bg);
  color: var(--text);
  font: inherit;
}

.results-count {
  margin: 0 0 12px;
  color: var(--nav-text);
}

.ingredient-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.ingredient-header,
.ingredient-row {
  display: grid;
  grid-template-columns: minmax(150px, 1.5fr) repeat(3, minmax(120px, 1fr)) auto;
  align-items: center;
  gap: 16px;
  padding: 14px 20px;
}

.ingredient-header {
  border-radius: 10px 10px 0 0;
  background-color: var(--button);
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
}

.ingredient-row {
  border-bottom: 1px solid color-mix(in srgb, var(--nav-text) 20%, transparent);
  background-color: var(--surface);
}

.ingredient-row:last-child {
  border-bottom: 0;
  border-radius: 0 0 10px 10px;
}

.ingredient-name h2,
.ingredient-name p,
.ingredient-detail,
.ingredient-price {
  margin: 0;
}

.ingredient-name h2 {
  font-size: 16px;
}

.ingredient-name p,
.ingredient-detail {
  margin-top: 4px;
  color: var(--nav-text);
  font-size: 14px;
}

.ingredient-price {
  font-weight: 600;
  white-space: nowrap;
}

.allergen-indicators {
  display: flex;
  min-height: 36px;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.allergen-icon {
  display: inline-block;
  width: 40px;
  height: 32px;
  background-image: url('../assets/allergen-icons.png');
  background-repeat: no-repeat;
  background-size: 400% auto;
}

.allergen-icon--egg {
  background-position: 0 0;
}

.allergen-icon--milk {
  background-position: 33.333% 0;
}

.allergen-icon--mustard {
  background-position: 66.667% 0;
}

.allergen-icon--peanut {
  background-position: 100% 0;
}

.allergen-icon--tree-nuts {
  background-position: 0 46%;
}

.allergen-icon--shellfish {
  background-position: 33.333% 46%;
}

.allergen-icon--fish {
  background-position: 66.667% 46%;
}

.allergen-icon--sesame {
  background-position: 100% 46%;
}

.allergen-icon--soy {
  background-position: 0 92%;
}

.allergen-icon--sulphites {
  background-position: 33.333% 92%;
}

.allergen-icon--wheat {
  background-position: 66.667% 92%;
}

.allergen-icon--gluten {
  background-position: 100% 92%;
}

.unknown-allergen {
  padding: 5px 9px;
  border-radius: 14px;
  background-color: var(--page-bg);
  color: var(--text);
  font-size: 12px;
  font-weight: 600;
}

.legality-status {
  justify-self: start;
  padding: 5px 9px;
  border-radius: 14px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.is-legal {
  background-color: var(--button);
  color: #ffffff;
}

.is-not-legal {
  background-color: var(--page-bg);
  color: var(--text);
}

.no-results {
  padding: 32px;
  border-radius: 10px;
  background-color: var(--surface);
  text-align: center;
}

.request-message {
  margin: 0 0 18px;
  padding: 14px 18px;
  border-radius: 8px;
  background-color: var(--surface);
  color: var(--nav-text);
}

.request-message p {
  margin: 0 0 10px;
}

.request-error {
  border: 1px solid #b42318;
  color: #b42318;
}

.retry-button {
  padding: 8px 12px;
  border: 1px solid var(--button);
  border-radius: 6px;
  background-color: var(--button);
  color: #ffffff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

</style>