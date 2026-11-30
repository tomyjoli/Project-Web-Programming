<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import ActionDialog from './ActionDialog.vue'
import FridgeIconButton from './FridgeIconButton.vue'
import { apiGet, apiRequest } from './api.js'
import { authError, authInitialized, currentUser, initializeAuth } from '../auth.js'
import { getRecipeImage } from './recipeImages.js'

const route = useRoute()
const router = useRouter()
const searchText = ref('')
const selectedIngredient = ref('')
const maximumPreparationTime = ref('')
const expandedSections = ref({})
const selectedRecipeId = ref(null)
const recipes = ref([])
const ingredients = ref([])
const loading = ref(true)
const detailLoading = ref(false)
const error = ref('')
const userAlbums = ref([])
const loadingUserAlbums = ref(false)
const fridgePickerRecipe = ref(null)
const fridgePickerError = ref('')
const fridgePickerTrigger = ref(null)
const fridgePickerCloseButton = ref(null)
const addingRecipeToAlbumId = ref(null)
const reviewForm = ref({ rating: 5, comment: '' })
const isSubmittingReview = ref(false)
const isDeletingReview = ref(false)
const reviewError = ref('')
const reviewMessage = ref('')
const showDeleteReviewDialog = ref(false)
const reviewDeleteTrigger = ref(null)
const cancelDeleteReviewButton = ref(null)
const reviewFormHeading = ref(null)
const selectedRecipe = computed(() => (
  recipes.value.find((recipe) => recipe.recipe_id === selectedRecipeId.value) ?? null
))
const currentUserReview = computed(() => (
  selectedRecipe.value?.reviews.find((review) => (
    Number(review.user_id) === Number(currentUser.value?.user_id)
  )) ?? null
))

watch(currentUserReview, (review) => {
  reviewForm.value = review
    ? { rating: Number(review.rating), comment: review.comment ?? '' }
    : { rating: 5, comment: '' }
})

onMounted(async () => {
  await initializeAuth()
  await loadRecipes()

  if (route.query.recipe === undefined) return

  const requestedRecipeId = Number(route.query.recipe)
  if (!Number.isSafeInteger(requestedRecipeId) || requestedRecipeId < 1) {
    error.value = 'Invalid recipe link.'
    return
  }

  const recipe = recipes.value.find((item) => Number(item.recipe_id) === requestedRecipeId)
  if (recipe) openRecipe(recipe)
  else if (!error.value) error.value = 'Recipe not found.'
})

async function loadRecipes() {
  loading.value = true
  error.value = ''

  try {
    const [recipeResults, ingredientResults] = await Promise.all([
      apiGet('/recipesapi/recipes'),
      apiGet('/recipesapi/ingredients'),
    ])
    recipes.value = recipeResults.map(normalizeRecipe)
    ingredients.value = ingredientResults
  } catch (requestError) {
    error.value = requestError.message
  } finally {
    loading.value = false
  }
}

async function loadUserAlbums() {
  if (!currentUser.value) {
    userAlbums.value = []
    return
  }

  loadingUserAlbums.value = true
  fridgePickerError.value = ''
  try {
    userAlbums.value = await apiGet('/albumsapi')
  } catch (requestError) {
    fridgePickerError.value = requestError.message
  } finally {
    loadingUserAlbums.value = false
  }
}

function normalizeRecipe(recipe) {
  return {
    ...recipe,
    image: getRecipeImage(recipe),
    averageRating: recipe.averageRating == null ? null : Number(recipe.averageRating),
    reviewCount: Number(recipe.reviewCount || 0),
    ingredients: recipe.ingredients || [],
    preparationSteps: recipe.preparationSteps || [],
    reviews: recipe.reviews || [],
  }
}

async function openFridgePicker(recipe, event) {
  fridgePickerTrigger.value = event.currentTarget
  fridgePickerRecipe.value = recipe
  fridgePickerError.value = ''
  if (currentUser.value) await loadUserAlbums()
  await nextTick()
  fridgePickerCloseButton.value?.focus()
}

function closeFridgePicker() {
  if (addingRecipeToAlbumId.value !== null) return
  fridgePickerRecipe.value = null
  nextTick(() => fridgePickerTrigger.value?.focus())
}

async function addRecipeToAlbum(album) {
  const recipe = fridgePickerRecipe.value
  if (!recipe || !currentUser.value || addingRecipeToAlbumId.value !== null) return

  const albumId = album.album_id
  addingRecipeToAlbumId.value = albumId
  fridgePickerError.value = ''
  try {
    await apiRequest(`/albumsapi/${albumId}/recipes`, {
      method: 'POST',
      body: { recipe_id: recipe.recipe_id },
    })
    const targetAlbum = userAlbums.value.find((item) => item.album_id === albumId)
    if (targetAlbum && !targetAlbum.recipes.some((item) => item.recipe_id === recipe.recipe_id)) {
      targetAlbum.recipes.push(recipe)
    }
    fridgePickerRecipe.value = null
    await nextTick()
    fridgePickerTrigger.value?.focus()
  } catch (requestError) {
    fridgePickerError.value = requestError.message
  } finally {
    addingRecipeToAlbumId.value = null
  }
}

function albumContainsRecipe(album, recipeId) {
  return album.recipes.some((recipe) => Number(recipe.recipe_id) === Number(recipeId))
}

const filteredRecipes = computed(() => {
  const search = searchText.value.trim().toLowerCase()

  return recipes.value.filter((recipe) => {
    const matchesSearch = `${recipe.title} ${recipe.creator}`.toLowerCase().includes(search)
    const matchesIngredient = !selectedIngredient.value
      || recipe.ingredients.some((ingredient) => ingredient.ingredient_id === Number(selectedIngredient.value))
    const matchesPreparationTime = !maximumPreparationTime.value
      || recipe.preparation_time <= Number(maximumPreparationTime.value) * 60

    return matchesSearch && matchesIngredient && matchesPreparationTime
  })
})

const hasActiveFilters = computed(() => (
  searchText.value.trim() !== ''
  || selectedIngredient.value !== ''
  || maximumPreparationTime.value !== ''
))

const recipeSections = computed(() => {
  const topRatedRecipes = filteredRecipes.value
    .filter((recipe) => recipe.reviewCount > 0)
    .sort((first, second) => (
      second.averageRating - first.averageRating
      || second.reviewCount - first.reviewCount
      || first.title.localeCompare(second.title)
    ))

  const categories = [...new Set(filteredRecipes.value.map((recipe) => recipe.category))]
    .sort((first, second) => first.localeCompare(second))
    .map((category) => ({
      id: `category-${category.toLowerCase().replaceAll(' ', '-')}`,
      title: category,
      recipes: filteredRecipes.value.filter((recipe) => recipe.category === category),
    }))

  return [
    { id: 'top-rated', title: 'Top rated', recipes: topRatedRecipes },
    ...categories,
  ].filter((section) => section.recipes.length > 0)
})

function toggleSection(sectionId) {
  expandedSections.value[sectionId] = !expandedSections.value[sectionId]
}

function openRecipe(recipe) {
  selectedRecipeId.value = recipe.recipe_id
  detailLoading.value = true
  error.value = ''
  reviewForm.value = { rating: 5, comment: '' }
  reviewError.value = ''
  reviewMessage.value = ''
  apiGet(`/recipesapi/recipes/${recipe.recipe_id}`)
    .then((result) => {
      recipes.value = recipes.value.map((item) => (
        item.recipe_id === recipe.recipe_id ? normalizeRecipe(result) : item
      ))
    })
    .catch((requestError) => {
      error.value = requestError.message
    })
    .finally(() => {
      detailLoading.value = false
    })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function closeRecipe() {
  selectedRecipeId.value = null
  error.value = ''
  reviewError.value = ''
  reviewMessage.value = ''
  if (route.query.recipe !== undefined) router.replace({ name: 'recipes' })
}

async function submitReview() {
  if (!selectedRecipe.value || !currentUser.value || isSubmittingReview.value) return

  const recipe = selectedRecipe.value
  const recipeId = recipe.recipe_id
  const existingReview = currentUserReview.value
  isSubmittingReview.value = true
  reviewError.value = ''
  reviewMessage.value = ''

  try {
    const endpoint = existingReview
      ? `/recipesapi/recipes/${recipeId}/reviews/${existingReview.review_id}`
      : `/recipesapi/recipes/${recipeId}/reviews`
    const { review } = await apiRequest(endpoint, {
      method: existingReview ? 'PUT' : 'POST',
      body: {
        rating: reviewForm.value.rating,
        comment: reviewForm.value.comment.trim() || null,
      },
    })
    const updatedReviews = existingReview
      ? recipe.reviews.map((item) => item.review_id === review.review_id ? review : item)
      : [review, ...recipe.reviews]
    updateRecipeReviews(recipeId, updatedReviews)
    reviewMessage.value = existingReview ? 'Your review has been updated.' : 'Thanks for sharing your review.'
  } catch (requestError) {
    reviewError.value = requestError.message
  } finally {
    isSubmittingReview.value = false
  }
}

function updateRecipeReviews(recipeId, reviews) {
  const reviewCount = reviews.length
  const averageRating = reviewCount
    ? Number((reviews.reduce((total, item) => total + Number(item.rating), 0) / reviewCount).toFixed(1))
    : null
  recipes.value = recipes.value.map((recipe) => (
    recipe.recipe_id === recipeId
      ? { ...recipe, reviews, reviewCount, averageRating }
      : recipe
  ))
}

async function openDeleteReviewDialog(event) {
  reviewDeleteTrigger.value = event.currentTarget
  showDeleteReviewDialog.value = true
  await nextTick()
  cancelDeleteReviewButton.value?.focus()
}

function closeDeleteReviewDialog() {
  if (isDeletingReview.value) return
  showDeleteReviewDialog.value = false
  reviewDeleteTrigger.value?.focus()
}

async function deleteReview() {
  if (!selectedRecipe.value || !currentUserReview.value || isDeletingReview.value) return

  const recipeId = selectedRecipe.value.recipe_id
  const reviewId = currentUserReview.value.review_id
  isDeletingReview.value = true
  reviewError.value = ''
  reviewMessage.value = ''

  try {
    await apiRequest(`/recipesapi/recipes/${recipeId}/reviews/${reviewId}`, { method: 'DELETE' })
    updateRecipeReviews(
      recipeId,
      selectedRecipe.value.reviews.filter((review) => review.review_id !== reviewId),
    )
    showDeleteReviewDialog.value = false
    reviewMessage.value = 'Your review has been deleted.'
    await nextTick()
    reviewFormHeading.value?.focus()
  } catch (requestError) {
    reviewError.value = requestError.message
    showDeleteReviewDialog.value = false
    await nextTick()
    reviewDeleteTrigger.value?.focus()
  } finally {
    isDeletingReview.value = false
  }
}
</script>

<template>
  <main class="recipes-page">
    <p v-if="loading" class="request-message" role="status">Loading recipes from the database…</p>
    <p v-if="error" class="request-message request-error" role="alert">{{ error }}</p>

    <section v-if="!selectedRecipe" class="recipes-introduction">
      <h1>Find your next favorite cocktail</h1>
      <p>Search recipes by name, creator, or ingredients you already have.</p>
    </section>

    <section v-if="!selectedRecipe" class="recipe-search" aria-label="Search and filter recipes">
      <label class="search-field">
        <span>Search recipes</span>
        <input
          v-model="searchText"
          type="search"
          placeholder="Recipe or creator ..."
        >
      </label>

      <label class="filter-field">
        <span>Ingredient</span>
        <select v-model="selectedIngredient">
          <option value="">All ingredients</option>
          <option
            v-for="ingredient in ingredients"
            :key="ingredient.ingredient_id"
            :value="ingredient.ingredient_id"
          >
            {{ ingredient.ingredient_name }}
          </option>
        </select>
      </label>

      <label class="filter-field">
        <span>Preparation time</span>
        <select v-model="maximumPreparationTime">
          <option value="">Any time</option>
          <option value="5">Up to 5 minutes</option>
          <option value="10">Up to 10 minutes</option>
          <option value="15">Up to 15 minutes</option>
        </select>
      </label>
    </section>

    <section v-if="!selectedRecipe && !loading && !error" class="recipe-results" aria-live="polite">
      <p class="results-count">
        {{ filteredRecipes.length }}
        {{ filteredRecipes.length === 1 ? 'recipe' : 'recipes' }}
        {{ hasActiveFilters ? 'found' : 'active on the site' }}
      </p>

      <div v-if="recipeSections.length" class="recipe-sections">
        <section
          v-for="section in recipeSections"
          :key="section.id"
          class="recipe-section"
        >
          <div class="recipe-section-heading">
            <h2>{{ section.title }}</h2>
            <button
              v-if="section.recipes.length > 10"
              class="show-more-button"
              type="button"
              @click="toggleSection(section.id)"
            >
              {{ expandedSections[section.id] ? 'Show less' : 'Show more →' }}
            </button>
          </div>

          <div class="recipe-grid">
            <article
              v-for="recipe in (expandedSections[section.id] ? section.recipes : section.recipes.slice(0, 10))"
              :key="recipe.recipe_id"
              class="recipe-card"
            >
              <div
                class="recipe-card-main"
                role="button"
                tabindex="0"
                :aria-label="`View recipe: ${recipe.title}`"
                @click="openRecipe(recipe)"
                @keydown.enter="openRecipe(recipe)"
                @keydown.space.prevent="openRecipe(recipe)"
              >
                <img v-if="recipe.image" class="recipe-image" :src="recipe.image" :alt="recipe.title">
                <div v-else class="recipe-image recipe-image-placeholder" aria-hidden="true">
                  Recipe photo
                </div>
                <div class="recipe-card-content">
                  <p class="recipe-creator">By {{ recipe.creator }}</p>
                  <h3>{{ recipe.title }}</h3>
                  <p class="recipe-description">{{ recipe.description }}</p>
                  <p class="recipe-rating">
                    <template v-if="recipe.reviewCount">
                      <span class="rating-stars" aria-hidden="true">★</span>
                      {{ recipe.averageRating.toFixed(1) }} ·
                      {{ recipe.reviewCount }} {{ recipe.reviewCount === 1 ? 'review' : 'reviews' }}
                    </template>
                    <template v-else>No reviews yet</template>
                  </p>
                  <p v-if="recipe.preparation_time" class="recipe-time">
                    {{ Math.ceil(recipe.preparation_time / 60) }} min
                  </p>
                  <ul class="ingredient-list" aria-label="Ingredients">
                    <li
                      v-for="ingredient in recipe.ingredients"
                      :key="ingredient.ingredient_id"
                    >
                      {{ ingredient.ingredient_name }}
                    </li>
                  </ul>
                </div>
              </div>
              <div class="recipe-card-actions">
                <FridgeIconButton
                  :label="`Add ${recipe.title} to a fridge`"
                  @click="openFridgePicker(recipe, $event)"
                />
              </div>
            </article>
          </div>
        </section>
      </div>

      <p v-else class="no-results">
        No recipes match your search.
      </p>
    </section>

    <article v-if="selectedRecipe" class="recipe-detail">
      <button class="back-button" type="button" @click="closeRecipe">
        <span aria-hidden="true">←</span> Back to recipes
      </button>

      <p v-if="detailLoading" class="request-message" role="status">Loading recipe details…</p>
      <template v-else>
      <section class="detail-overview">
        <img v-if="selectedRecipe.image" class="detail-image" :src="selectedRecipe.image" :alt="selectedRecipe.title">
        <div v-else class="detail-image detail-image-placeholder" aria-hidden="true">Recipe photo</div>
        <div class="detail-summary">
          <div class="detail-heading-row">
            <div class="detail-title-field">
              <h1>{{ selectedRecipe.title }}</h1>
              <FridgeIconButton
                :label="`Add ${selectedRecipe.title} to a fridge`"
                @click="openFridgePicker(selectedRecipe, $event)"
              />
            </div>
            <div class="detail-preparation-field">
              <p>
                {{ selectedRecipe.preparation_time
                  ? `${Math.ceil(selectedRecipe.preparation_time / 60)} min`
                  : 'Not specified' }}
              </p>
            </div>
          </div>
          <dl class="detail-information">
            <div class="detail-field">
              <dt>Category</dt>
              <dd>{{ selectedRecipe.category }}</dd>
            </div>
            <div class="detail-field">
              <dt>Creator</dt>
              <dd>{{ selectedRecipe.creator }}</dd>
            </div>
            <div class="detail-field">
              <dt>Description</dt>
              <dd>{{ selectedRecipe.description || 'No description provided.' }}</dd>
            </div>
            <div class="detail-field">
              <dt>Recommended glass</dt>
              <dd>
                <template v-if="selectedRecipe.glass_name">{{ selectedRecipe.glass_name }}</template>
                <span
                  v-if="selectedRecipe.glass_name && selectedRecipe.capacity_cl"
                  aria-hidden="true"
                > / </span>
                <template v-if="selectedRecipe.capacity_cl">{{ selectedRecipe.capacity_cl }} cl</template>
                <template v-if="!selectedRecipe.glass_name && !selectedRecipe.capacity_cl">Not specified</template>
              </dd>
            </div>
          </dl>
          <div class="detail-ingredients">
            <h2>Ingredients</h2>
            <ul class="ingredient-list" aria-label="Ingredients">
              <li v-for="ingredient in selectedRecipe.ingredients" :key="ingredient.ingredient_id">
                <span>{{ ingredient.ingredient_name }}</span>
                <span class="ingredient-quantity">({{ ingredient.quantity }} {{ ingredient.unit_of_measure }})</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section class="detail-section" aria-labelledby="preparation-heading">
        <h2 id="preparation-heading">Preparation</h2>
        <ol v-if="selectedRecipe.preparationSteps.length" class="preparation-list">
          <li v-for="step in selectedRecipe.preparationSteps" :key="step.step_id">
            <span class="step-number">{{ step.step_number }}</span>
            <p>{{ step.instruction }}</p>
          </li>
        </ol>
        <p v-else class="empty-detail">
          Preparation steps will be available when this recipe is completed.
        </p>
      </section>

      <section class="detail-section" aria-labelledby="reviews-heading">
        <div class="reviews-heading">
          <h2 id="reviews-heading">Reviews and ratings</h2>
          <span>{{ selectedRecipe.reviewCount }}</span>
        </div>
        <p v-if="selectedRecipe.reviewCount" class="average-rating">
          Average rating: ★ {{ selectedRecipe.averageRating?.toFixed(1) }} / 5
        </p>
        <ul v-if="selectedRecipe.reviews.length" class="review-list">
          <li v-for="review in selectedRecipe.reviews" :key="review.review_id" class="review-card">
            <div class="review-card-heading">
              <h3>{{ review.reviewer }}</h3>
              <span class="review-rating" :aria-label="`${review.rating} out of 5 stars`">
                <span aria-hidden="true">{{ '★'.repeat(review.rating) }}{{ '☆'.repeat(5 - review.rating) }}</span>
                {{ review.rating }}/5
              </span>
            </div>
            <p>{{ review.comment || 'No comment provided.' }}</p>
          </li>
        </ul>
        <p v-else class="empty-detail">
          No reviews have been submitted yet.
        </p>

        <p v-if="authError" class="review-message review-error" role="alert">{{ authError }}</p>
        <p v-if="!authInitialized" class="review-message" role="status">Checking your sign-in session…</p>
        <p v-else-if="!currentUser" class="review-message">
          Sign in to leave a review.
          <RouterLink to="/users">Sign in</RouterLink>
        </p>
        <form v-else class="review-form" @submit.prevent="submitReview">
          <h3 ref="reviewFormHeading" tabindex="-1">
            {{ currentUserReview ? 'Edit your review' : 'Leave a review' }}
          </h3>
          <fieldset class="rating-field">
            <legend>Your rating</legend>
            <div class="rating-options">
              <label
                v-for="rating in 5"
                :key="rating"
                class="rating-option"
                :class="{ 'rating-option-selected': reviewForm.rating >= rating }"
              >
                <input
                  v-model.number="reviewForm.rating"
                  type="radio"
                  name="rating"
                  :value="rating"
                  required
                >
                <span aria-hidden="true">★</span>
                <span class="visually-hidden">{{ rating }} out of 5 stars</span>
              </label>
            </div>
          </fieldset>
          <label class="review-comment-field">
            <span>Comment <span class="optional-label">(optional)</span></span>
            <textarea
              v-model.trim="reviewForm.comment"
              rows="4"
              maxlength="2000"
              placeholder="Share what you thought of this recipe"
            ></textarea>
          </label>
          <p v-if="reviewError" class="review-message review-error" role="alert">{{ reviewError }}</p>
          <p v-if="reviewMessage" class="review-message review-success" role="status">{{ reviewMessage }}</p>
          <div class="review-actions">
            <button class="review-submit" type="submit" :disabled="isSubmittingReview || isDeletingReview">
              {{ isSubmittingReview ? 'Saving…' : currentUserReview ? 'Update review' : 'Submit review' }}
            </button>
            <button
              v-if="currentUserReview"
              ref="reviewDeleteTrigger"
              class="review-delete-button"
              type="button"
              :disabled="isSubmittingReview || isDeletingReview"
              @click="openDeleteReviewDialog"
            >
              Delete my review
            </button>
          </div>
        </form>
      </section>
      </template>
    </article>

    <ActionDialog
      :open="showDeleteReviewDialog"
      role="alertdialog"
      eyebrow="Delete review"
      title="Are you sure you want to delete your review?"
      description="This will permanently remove your rating and comment from this recipe."
      @close="closeDeleteReviewDialog"
    >
      <template #actions>
        <button
          ref="cancelDeleteReviewButton"
          class="action-dialog-button action-dialog-button--secondary"
          type="button"
          :disabled="isDeletingReview"
          @click="closeDeleteReviewDialog"
        >
          No, keep it
        </button>
        <button
          class="action-dialog-button action-dialog-button--primary"
          type="button"
          :disabled="isDeletingReview"
          @click="deleteReview"
        >
          {{ isDeletingReview ? 'Deleting…' : 'Yes, delete review' }}
        </button>
      </template>
    </ActionDialog>

    <div
      v-if="fridgePickerRecipe"
      class="fridge-picker-overlay"
      @click.self="closeFridgePicker"
      @keydown.esc.prevent="closeFridgePicker"
    >
      <section
        class="fridge-picker-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fridge-picker-title"
        aria-describedby="fridge-picker-description"
      >
        <div class="fridge-picker-header">
          <div>
            <p class="fridge-picker-eyebrow">Save recipe</p>
            <h2 id="fridge-picker-title">Choose a fridge</h2>
          </div>
          <button
            ref="fridgePickerCloseButton"
            class="fridge-picker-close"
            type="button"
            aria-label="Close fridge selection"
            :disabled="addingRecipeToAlbumId !== null"
            @click="closeFridgePicker"
          >
            ×
          </button>
        </div>
        <p id="fridge-picker-description" class="fridge-picker-description">
          Add <strong>{{ fridgePickerRecipe.title }}</strong> to one of your fridges.
        </p>

        <p v-if="!currentUser" class="fridge-picker-empty">
          Sign in to save recipes to your fridges.
          <RouterLink to="/users">Sign in</RouterLink>
        </p>
        <template v-else-if="fridgePickerError">
          <p class="fridge-picker-error" role="alert">{{ fridgePickerError }}</p>
          <button
            class="fridge-picker-retry"
            type="button"
            :disabled="loadingUserAlbums"
            @click="loadUserAlbums"
          >
            Try again
          </button>
        </template>
        <p v-else-if="loadingUserAlbums" class="fridge-picker-empty" role="status">
          Loading your fridges…
        </p>
        <div v-else-if="userAlbums.length" class="fridge-picker-options">
          <button
            v-for="album in userAlbums"
            :key="album.album_id"
            class="fridge-picker-option"
            type="button"
            :disabled="addingRecipeToAlbumId !== null || albumContainsRecipe(album, fridgePickerRecipe.recipe_id)"
            @click="addRecipeToAlbum(album)"
          >
            <span class="fridge-picker-color" :style="{ backgroundColor: album.color }"></span>
            <span class="fridge-picker-option-copy">
              <span class="fridge-picker-option-name">{{ album.name }}</span>
              <span class="fridge-picker-option-count">
                {{ albumContainsRecipe(album, fridgePickerRecipe.recipe_id)
                  ? 'Already in this fridge'
                  : `${album.recipes.length} ${album.recipes.length === 1 ? 'recipe' : 'recipes'}` }}
              </span>
            </span>
            <span class="fridge-picker-option-action">
              {{ addingRecipeToAlbumId === album.album_id ? 'Adding…' : 'Choose' }}
            </span>
          </button>
        </div>
        <div v-else class="fridge-picker-empty">
          <p>You don't have any fridges yet.</p>
          <RouterLink to="/albums">Create a fridge</RouterLink>
        </div>
        <button
          class="fridge-picker-cancel"
          type="button"
          :disabled="addingRecipeToAlbumId !== null"
          @click="closeFridgePicker"
        >
          Cancel
        </button>
      </section>
    </div>
  </main>
</template>

<style scoped>
.recipes-page {
  padding: 48px 6%;
  background-color: var(--page-bg);
  color: var(--text);
}

.recipes-introduction {
  margin-bottom: 32px;
  text-align: center;
}

.recipes-introduction h1 {
  margin: 0 0 16px;
  font-family: "Press Start 2P", "Terminal", "Courier New", monospace;
  font-size: clamp(22px, 4vw, 36px);
  font-weight: 900;
  letter-spacing: 0.04em;
  line-height: 1.5;
  text-shadow: 3px 3px 0 var(--button);
}

.recipes-introduction h1::before {
  display: block;
  margin-bottom: 8px;
  font-family: sans-serif;
  font-size: 32px;
  letter-spacing: normal;
  text-shadow: none;
}

.recipes-introduction p {
  margin: 0;
  color: var(--nav-text);
  font-size: 16px;
  line-height: 1.5;
}

.recipe-search {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: 16px;
  margin-bottom: 32px;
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

.recipe-sections {
  display: flex;
  flex-direction: column;
  gap: 36px;
}

.recipe-section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.recipe-section-heading h2 {
  margin: 0;
}

.show-more-button {
  padding: 8px 0;
  border: 0;
  background: transparent;
  color: var(--button);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.show-more-button:hover {
  color: var(--button-hover);
}

.recipe-grid {
  display: flex;
  gap: 24px;
  overflow-x: auto;
  padding: 4px 4px 16px;
}

.recipe-card {
  display: flex;
  flex-direction: column;
  flex: 0 0 320px;
  overflow: hidden;
  border-radius: 10px;
  background-color: var(--surface);
  box-shadow: var(--header-shadow);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.recipe-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 22px rgb(0 0 0 / 16%);
  outline: 2px solid var(--button);
  outline-offset: 2px;
}

.recipe-card-main {
  flex: 1;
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
  object-fit: cover;
}

.recipe-card-content {
  padding: 20px;
}

.recipe-card-actions {
  display: flex;
  justify-content: flex-end;
  padding: 0 20px 16px;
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

.recipe-card h3 {
  margin: 0 0 10px;
}

.recipe-description {
  min-height: 48px;
  margin: 0 0 14px;
  color: var(--nav-text);
}

.recipe-time {
  margin: 0 0 12px;
}

.recipe-rating {
  margin: 0 0 12px;
  color: var(--nav-text);
  font-size: 14px;
}

.rating-stars {
  color: var(--button);
}

.ingredient-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ingredient-list li {
  padding: 6px 10px;
  border-radius: 16px;
  background-color: var(--button);
  color: #ffffff;
  font-size: 12px;
}

.no-results {
  padding: 32px;
  border-radius: 10px;
  background-color: var(--surface);
  text-align: center;
}

.recipe-detail {
  max-width: 1000px;
  margin: 0 auto;
}

.back-button {
  margin: 0 0 24px;
  padding: 10px 0;
  border: 0;
  background: transparent;
  color: var(--button);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.back-button:hover {
  color: var(--button-hover);
}

.detail-overview,
.detail-section {
  overflow: hidden;
  border-radius: 10px;
  background-color: var(--surface);
  box-shadow: var(--header-shadow);
}

.detail-overview {
  display: flex;
  flex-direction: column;
  margin-bottom: 24px;
}

.detail-image {
  display: block;
  width: 100%;
  height: clamp(240px, 42vw, 520px);
  object-fit: cover;
}

.detail-summary {
  padding: clamp(24px, 5vw, 40px);
}

.detail-information {
  display: flex;
  flex-direction: column;
  margin: 0;
}

.detail-field {
  padding: 14px 0;
  border-bottom: 1px solid color-mix(in srgb, var(--nav-text) 14%, transparent);
}

.detail-field dt {
  margin-bottom: 6px;
  color: var(--button);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.detail-field dd {
  margin: 0;
  color: var(--nav-text);
  line-height: 1.6;
  white-space: pre-wrap;
}

.detail-heading-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 20px;
  border-bottom: 1px solid color-mix(in srgb, var(--nav-text) 14%, transparent);
}

.detail-title-field {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  flex: 1;
}

.detail-preparation-field {
  flex: 0 0 auto;
  margin-left: auto;
  text-align: right;
}

.detail-label {
  margin: 0 0 6px;
  color: var(--button);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.detail-preparation-field > p:last-child {
  margin: 0;
  color: var(--nav-text);
  font-size: 18px;
  font-weight: 700;
}

.detail-title-field h1 {
  min-width: 0;
  flex: 1;
  margin: 0;
  font-family: "Press Start 2P", "Terminal", "Courier New", monospace;
  font-size: clamp(22px, 3vw, 32px);
  line-height: 1.5;
  text-shadow: 2px 2px 0 var(--button);
}

.detail-ingredients {
  margin-top: 28px;
}

.detail-ingredients h2,
.detail-section h2 {
  margin: 0 0 18px;
  font-size: 22px;
}

.detail-ingredients .ingredient-list {
  gap: 10px;
}

.detail-ingredients .ingredient-list li {
  display: flex;
  align-items: center;
  gap: 6px;
  background-color: color-mix(in srgb, var(--button) 22%, transparent);
  color: var(--text);
  font-size: 13px;
}

.ingredient-quantity {
  white-space: nowrap;
}

.detail-section {
  margin-bottom: 24px;
  padding: clamp(24px, 5vw, 36px);
}

.preparation-list,
.review-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.preparation-list li {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.step-number {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  place-items: center;
  border-radius: 50%;
  background-color: var(--button);
  color: #ffffff;
  font-weight: 700;
}

.preparation-list p,
.review-card p {
  margin: 4px 0 0;
  color: var(--nav-text);
  line-height: 1.6;
}

.reviews-heading,
.review-card-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.reviews-heading > span {
  display: grid;
  min-width: 32px;
  height: 32px;
  place-items: center;
  border-radius: 16px;
  background-color: var(--page-bg);
  color: var(--text);
  font-weight: 700;
}

.review-card {
  padding: 18px;
  border-radius: 8px;
  background-color: var(--page-bg);
}

.review-card h3 {
  margin: 0;
}

.review-rating {
  color: var(--nav-text);
  font-size: 14px;
  white-space: nowrap;
}

.review-rating span {
  color: var(--button);
}

.empty-detail {
  margin: 0;
  padding: 20px;
  border-radius: 8px;
  background-color: var(--page-bg);
  color: var(--nav-text);
  line-height: 1.6;
}

.recipe-image-placeholder,
.detail-image-placeholder {
  display: grid;
  place-items: center;
  background-color: var(--page-bg);
  color: var(--nav-text);
}

.average-rating {
  margin: -4px 0 18px;
  color: var(--button);
  font-weight: 700;
}

.review-message {
  margin: 18px 0 0;
  padding: 12px 14px;
  border-radius: 8px;
  background: var(--page-bg);
  color: var(--nav-text);
  line-height: 1.5;
}

.review-message a {
  color: var(--button);
  font-weight: 700;
  text-underline-offset: 3px;
}

.review-error {
  color: #b42318;
}

.review-success {
  color: #16803c;
}

.review-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 24px;
  padding: 22px;
  border-radius: 10px;
  background: var(--page-bg);
}

.review-form h3 {
  margin: 0;
  font-size: 19px;
}

.rating-field {
  margin: 0;
  padding: 0;
  border: 0;
}

.rating-field legend,
.review-comment-field > span {
  margin-bottom: 8px;
  font-weight: 700;
}

.rating-options {
  display: flex;
  gap: 6px;
}

.rating-option {
  position: relative;
  color: color-mix(in srgb, var(--nav-text) 35%, transparent);
  font-size: 32px;
  line-height: 1;
  cursor: pointer;
}

.rating-option-selected {
  color: var(--button);
}

.rating-option input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  clip-path: inset(50%);
}

.rating-option input:focus-visible + span[aria-hidden="true"] {
  border-radius: 3px;
  outline: 2px solid var(--button);
  outline-offset: 2px;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  clip-path: inset(50%);
}

.review-comment-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.optional-label {
  color: var(--nav-text);
  font-size: 13px;
  font-weight: 400;
}

.review-comment-field textarea {
  box-sizing: border-box;
  width: 100%;
  min-height: 110px;
  padding: 12px 14px;
  border: 1px solid color-mix(in srgb, var(--nav-text) 28%, transparent);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
  resize: vertical;
}

.review-comment-field textarea:focus {
  border-color: var(--button);
  outline: 2px solid color-mix(in srgb, var(--button) 25%, transparent);
}

.review-submit {
  align-self: flex-start;
  min-height: 44px;
  padding: 10px 18px;
  border: 1px solid var(--button);
  border-radius: 7px;
  background: var(--button);
  color: #fff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.review-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.review-delete-button {
  min-height: 44px;
  padding: 10px 18px;
  border: 1px solid #b42318;
  border-radius: 7px;
  background: transparent;
  color: #b42318;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.review-delete-button:hover:not(:disabled) {
  background: #b42318;
  color: #fff;
}

.review-delete-button:focus-visible {
  outline: 3px solid color-mix(in srgb, #b42318 28%, transparent);
  outline-offset: 3px;
}

.review-submit:hover:not(:disabled) {
  border-color: var(--button-hover);
  background: var(--button-hover);
  color: var(--text);
}

.review-submit:disabled,
.review-delete-button:disabled {
  cursor: wait;
  opacity: 0.65;
}

.review-form h3:focus {
  outline: 2px solid var(--button);
  outline-offset: 4px;
}

.request-message {
  margin: 0 0 18px;
  padding: 12px 16px;
  border-radius: 6px;
  background-color: var(--surface);
  color: var(--nav-text);
}

.request-error {
  border: 1px solid #b42318;
  color: #b42318;
}

.fridge-picker-overlay {
  position: fixed;
  z-index: 1000;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgb(0 0 0 / 55%);
}

.fridge-picker-dialog {
  box-sizing: border-box;
  width: min(100%, 560px);
  max-height: min(90vh, 760px);
  overflow-y: auto;
  padding: clamp(22px, 5vw, 32px);
  border: 1px solid color-mix(in srgb, var(--nav-text) 18%, transparent);
  border-radius: 14px;
  background: var(--surface);
  color: var(--text);
  box-shadow: 0 20px 60px rgb(0 0 0 / 28%);
}

.fridge-picker-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.fridge-picker-eyebrow {
  margin: 0 0 8px;
  color: var(--button);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.fridge-picker-header h2 {
  margin: 0;
  font-size: clamp(21px, 5vw, 28px);
}

.fridge-picker-close {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--nav-text) 24%, transparent);
  border-radius: 8px;
  background: transparent;
  color: var(--text);
  font-size: 26px;
  line-height: 1;
  cursor: pointer;
}

.fridge-picker-description {
  margin: 18px 0;
  color: var(--nav-text);
  line-height: 1.5;
}

.fridge-picker-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fridge-picker-option {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--nav-text) 18%, transparent);
  border-radius: 9px;
  background: var(--page-bg);
  color: var(--text);
  text-align: left;
  cursor: pointer;
}

.fridge-picker-option:hover:not(:disabled) {
  border-color: var(--button);
}

.fridge-picker-option:disabled {
  cursor: default;
  opacity: 0.68;
}

.fridge-picker-color {
  width: 26px;
  height: 26px;
  flex: 0 0 auto;
  border: 1px solid rgb(0 0 0 / 30%);
  border-radius: 5px;
}

.fridge-picker-option-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 3px;
}

.fridge-picker-option-name {
  overflow-wrap: anywhere;
  font-weight: 700;
}

.fridge-picker-option-count {
  color: var(--nav-text);
  font-size: 13px;
}

.fridge-picker-option-action {
  flex: 0 0 auto;
  color: var(--button);
  font-size: 14px;
  font-weight: 700;
}

.fridge-picker-empty,
.fridge-picker-error {
  margin: 16px 0;
  color: var(--nav-text);
  line-height: 1.5;
}

.fridge-picker-empty a {
  color: var(--button);
  font-weight: 700;
}

.fridge-picker-error {
  color: #b42318;
}

.fridge-picker-retry,
.fridge-picker-cancel {
  min-height: 42px;
  padding: 9px 14px;
  border: 1px solid color-mix(in srgb, var(--nav-text) 30%, transparent);
  border-radius: 7px;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.fridge-picker-retry:disabled,
.fridge-picker-cancel:disabled,
.fridge-picker-close:disabled {
  cursor: wait;
  opacity: 0.6;
}

.fridge-picker-cancel {
  display: block;
  margin: 18px 0 0 auto;
}

.fridge-picker-option:focus-visible,
.fridge-picker-close:focus-visible,
.fridge-picker-retry:focus-visible,
.fridge-picker-cancel:focus-visible {
  outline: 3px solid var(--button);
  outline-offset: 2px;
}

@media (max-width: 600px) {
  .detail-heading-row {
    flex-direction: column;
    gap: 14px;
  }

  .detail-title-field {
    width: 100%;
  }

  .detail-preparation-field {
    margin-left: auto;
    text-align: right;
  }

  .review-actions {
    flex-direction: column;
  }

  .review-submit,
  .review-delete-button {
    width: 100%;
  }

  .fridge-picker-overlay {
    padding: 12px;
  }
}

</style>
