<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import ActionDialog from './ActionDialog.vue'
import RecipeCard from './RecipeCard.vue'
import { apiGet, apiRequest } from './api.js'
import { authError, authInitialized, currentUser, initializeAuth } from '../auth.js'

let nextRowId = 1

const recipeCategories = [
  'Cocktail',
  'Milkshake',
  'Mocktail',
  'Juice',
  'Coffee',
  'Tea',
  'Punch',
  'Smoothie',
  'Soft drink',
  'Lemonade',
  'Hot drink',
  'Original creation',
]

function emptyForm() {
  return {
    title: '',
    category: '',
    description: '',
    photo_url: '',
    preparation_time: '',
    glass_name: '',
    capacity_cl: '',
  }
}

const form = ref(emptyForm())
const recipeIngredients = ref([])
const ingredients = ref([createIngredient()])
const steps = ref([createStep()])
const loadingIngredients = ref(false)
const isSubmitting = ref(false)
const errorMessage = ref('')
const submitErrorMessage = ref('')
const successMessage = ref('')
const successCloseButton = ref(null)
const submitButton = ref(null)
const previewIngredients = computed(() => ingredients.value
  .filter((ingredient) => ingredient.ingredient_id)
  .map((ingredient) => recipeIngredients.value.find(
    (item) => item.ingredient_id === Number(ingredient.ingredient_id),
  ))
  .filter(Boolean))
const previewRecipe = computed(() => ({
  title: form.value.title || 'Recipe name',
  creator: 'you',
  description: form.value.description || 'Your recipe description will appear here.',
  reviewCount: 0,
  preparation_time: form.value.preparation_time ? Number(form.value.preparation_time) : null,
  ingredients: previewIngredients.value,
}))

function createIngredient() {
  return { id: nextRowId++, ingredient_id: '', quantity: '', unit_of_measure: '' }
}

function createStep() {
  return { id: nextRowId++, instruction: '' }
}

onMounted(async () => {
  await initializeAuth()
  if (!currentUser.value) return

  loadingIngredients.value = true
  try {
    recipeIngredients.value = await apiGet('/recipesapi/ingredients')
  } catch (error) {
    errorMessage.value = error.message
  } finally {
    loadingIngredients.value = false
  }
})

function addIngredient() {
  ingredients.value.push(createIngredient())
}

function removeIngredient(index) {
  ingredients.value.splice(index, 1)
}

function addStep() {
  steps.value.push(createStep())
}

function removeStep(index) {
  steps.value.splice(index, 1)
}

async function submitRecipe() {
  submitErrorMessage.value = ''
  successMessage.value = ''
  isSubmitting.value = true

  try {
    const result = await apiRequest('/recipesapi/recipes', {
      method: 'POST',
      body: {
        recipe: {
          title: form.value.title,
          category: form.value.category,
          description: form.value.description || null,
          photo_url: form.value.photo_url || null,
          preparation_time: form.value.preparation_time
            ? Number(form.value.preparation_time)
            : null,
          glass_name: form.value.glass_name || null,
          capacity_cl: form.value.capacity_cl ? Number(form.value.capacity_cl) : null,
        },
        recipe_ingredients: ingredients.value.map((ingredient) => ({
          ingredient_id: Number(ingredient.ingredient_id),
          quantity: Number(ingredient.quantity),
          unit_of_measure: ingredient.unit_of_measure,
        })),
        preparation_steps: steps.value.map((step) => ({
          instruction: step.instruction,
        })),
      },
    })

    successMessage.value = `"${result.title}" has been published and is now visible in Recipes.`
    form.value = emptyForm()
    ingredients.value = [createIngredient()]
    steps.value = [createStep()]
    await nextTick()
    successCloseButton.value?.focus()
  } catch (error) {
    submitErrorMessage.value = error.message
  } finally {
    isSubmitting.value = false
  }
}

function closeSuccessDialog() {
  successMessage.value = ''
  submitButton.value?.focus()
}
</script>

<template>
  <main class="share-page">
    <section class="share-introduction page-introduction">
      <h1>Share your recipe</h1>
      <p>Have a cocktail worth sharing? Add its details below to publish it for the community.</p>
    </section>

    <section v-if="authInitialized && !currentUser" class="notice-section" role="status">
      <h2>Sign in to share a recipe</h2>
      <p>Your published recipes will be linked to your account.</p>
      <div class="form-actions">
        <RouterLink class="share-button" to="/users">Sign in</RouterLink>
        <RouterLink class="secondary-button" to="/sign-up">Create account</RouterLink>
      </div>
      <p v-if="authError" class="form-message form-error" role="alert">{{ authError }}</p>
    </section>

    <section v-else-if="!authInitialized" class="notice-section" role="status">
      Checking your sign-in session…
    </section>

    <template v-else>
    <p v-if="errorMessage" class="form-message form-error" role="alert">{{ errorMessage }}</p>
    <p v-if="loadingIngredients" class="form-message" role="status">Loading ingredients…</p>

    <form class="share-form" @submit.prevent="submitRecipe">
      <section class="form-section recipe-details-section">
        <h2>Recipe details</h2>

        <div class="recipe-details-layout">
          <section class="recipe-preview">
            <h3>Recipe preview</h3>
            <p class="preview-description">This is how other users will see your recipe.</p>

            <RecipeCard
              :recipe="previewRecipe"
              :image="form.photo_url"
              :image-alt="form.title || 'Recipe photo'"
            />
          </section>

          <div class="recipe-fields">
            <label class="form-field">
              <span>Recipe name</span>
              <input v-model.trim="form.title" type="text" maxlength="100" placeholder="e.g. Summer Berry Cooler" required>
            </label>

            <div class="form-row">
              <label class="form-field">
                <span>Category</span>
                <select v-model="form.category" required>
                  <option value="" disabled>Choose a category</option>
                  <option v-for="category in recipeCategories" :key="category" :value="category">
                    {{ category }}
                  </option>
                </select>
              </label>

              <label class="form-field">
                <span>Preparation time (seconds)</span>
                <input v-model="form.preparation_time" type="number" min="1" step="1" placeholder="300">
              </label>
            </div>

            <label class="form-field">
              <span>Description</span>
              <textarea v-model.trim="form.description" rows="3" maxlength="2000" placeholder="Describe your recipe"></textarea>
            </label>

            <label class="form-field">
              <span>Photo URL (optional)</span>
              <input v-model.trim="form.photo_url" type="url" maxlength="255" placeholder="https://example.com/your-recipe.jpg">
            </label>

            <div class="form-row">
              <label class="form-field">
                <span>Glass name</span>
                <input v-model.trim="form.glass_name" type="text" maxlength="50" placeholder="e.g. Highball">
              </label>

              <label class="form-field">
                <span>Glass capacity (cl)</span>
                <input v-model="form.capacity_cl" type="number" min="1" step="1" placeholder="30">
              </label>
            </div>
          </div>
        </div>
      </section>

      <section class="form-section">
        <h2>Ingredients</h2>

        <div v-for="(ingredient, index) in ingredients" :key="ingredient.id" class="ingredient-row">
          <label class="form-field">
            <span>Ingredient</span>
            <select v-model="ingredient.ingredient_id" required>
              <option value="" disabled>Select an ingredient</option>
              <option
                v-for="item in recipeIngredients"
                :key="item.ingredient_id"
                :value="item.ingredient_id"
                :disabled="ingredients.some((row, rowIndex) => rowIndex !== index && row.ingredient_id === item.ingredient_id)"
              >
                {{ item.ingredient_name }}
              </option>
            </select>
          </label>

          <label class="form-field">
            <span>Quantity</span>
            <input v-model="ingredient.quantity" type="number" min="0.01" max="999.99" step="0.01" placeholder="4" required>
          </label>

          <label class="form-field">
            <span>Unit</span>
            <input v-model.trim="ingredient.unit_of_measure" type="text" maxlength="20" placeholder="cl" required>
          </label>

          <button class="remove-button" type="button" :disabled="ingredients.length === 1" @click="removeIngredient(index)">
            Remove
          </button>
        </div>

        <button class="secondary-button" type="button" @click="addIngredient">+ Add ingredient</button>
      </section>

      <section class="form-section">
        <h2>Preparation</h2>

        <div v-for="(step, index) in steps" :key="step.id" class="step-row">
          <label class="form-field">
            <span>Step {{ index + 1 }}</span>
            <textarea v-model.trim="step.instruction" rows="3" maxlength="2000" placeholder="Describe this step" required></textarea>
          </label>

          <button class="remove-button" type="button" :disabled="steps.length === 1" @click="removeStep(index)">
            Remove
          </button>
        </div>

        <button class="secondary-button" type="button" @click="addStep">+ Add step</button>
      </section>

      <div class="form-actions">
        <p v-if="submitErrorMessage" class="form-message form-error" role="alert">
          {{ submitErrorMessage }}
        </p>
        <button
          ref="submitButton"
          class="share-button"
          type="submit"
          :disabled="isSubmitting || loadingIngredients || !recipeIngredients.length"
        >
          {{ isSubmitting ? 'Publishing…' : 'Publish recipe' }}
        </button>
      </div>
    </form>
    </template>

    <ActionDialog
      :open="!!successMessage"
      variant="success"
      role="dialog"
      icon="✓"
      eyebrow="Banana Split community"
      title="Recipe published!"
      :description="successMessage"
      @close="closeSuccessDialog"
    >
      <template #actions>
        <button
          ref="successCloseButton"
          class="action-dialog-button action-dialog-button--secondary"
          type="button"
          @click="closeSuccessDialog"
        >
          Close
        </button>
        <RouterLink
          class="action-dialog-button action-dialog-button--primary"
          to="/recipes"
        >
          Browse recipes
        </RouterLink>
      </template>
    </ActionDialog>
  </main>
</template>

<style scoped>
.share-page {
  max-width: 900px;
  margin: 0 auto;
  padding: 48px 6%;
  color: var(--text);
}

.notice-section p {
  margin: 0;
  color: var(--nav-text);
}

.share-form {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.form-section,
.notice-section {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px;
  border-radius: 10px;
  background-color: var(--surface);
  box-shadow: var(--header-shadow);
}

.form-section h2,
.notice-section h2 {
  margin: 0;
  color: var(--button);
  font-size: 22px;
}

.form-row,
.ingredient-row,
.step-row {
  display: flex;
  align-items: flex-end;
  gap: 16px;
}

.form-field {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
}

.form-field span {
  font-weight: 600;
}

.form-field input,
.form-field select,
.form-field textarea {
  box-sizing: border-box;
  width: 100%;
  padding: 11px 12px;
  border: 1px solid var(--nav-text);
  border-radius: 6px;
  background-color: var(--page-bg);
  color: var(--text);
  font: inherit;
}

.recipe-details-layout {
  display: grid;
  grid-template-columns: minmax(0, 320px) minmax(0, 1fr);
  align-items: start;
  gap: 24px;
}

.recipe-preview {
  min-width: 0;
}

.recipe-preview h3 {
  margin: 0 0 8px;
  color: var(--button);
  font-size: 18px;
}

.preview-description {
  margin: 0 0 12px;
  color: var(--nav-text);
}

.recipe-preview :deep(.recipe-card-ingredients) {
  gap: 12px;
}

.secondary-button,
.remove-button,
.share-button {
  padding: 11px 18px;
  border: 1px solid var(--button);
  border-radius: 6px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.secondary-button,
.remove-button {
  background-color: transparent;
  color: var(--button);
}

.remove-button {
  align-self: flex-end;
}

.share-button {
  align-self: flex-start;
  background-color: var(--button);
  color: var(--text);
}

.share-button:disabled {
  cursor: wait;
  opacity: 0.65;
}

.notice-section {
  margin: 0 auto;
  max-width: 520px;
}

.notice-section .secondary-button,
.notice-section .share-button {
  margin-top: 0;
  text-decoration: none;
}

.notice-section h2 {
  margin: 0;
  color: var(--button);
}

.form-message {
  margin: 0 0 18px;
  padding: 14px 18px;
  border-radius: 6px;
  background-color: var(--surface);
  color: var(--nav-text);
}

.form-error {
  border: 1px solid #b42318;
  color: #b42318;
}

.form-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.form-actions > .form-message {
  flex: 1 0 100%;
}

.secondary-button:hover,
.remove-button:hover:not(:disabled),
.share-button:hover {
  border-color: var(--button-hover);
  background-color: var(--button-hover);
  color: var(--text);
}

.remove-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

</style>