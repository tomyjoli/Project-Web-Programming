const express = require('express');
const recipesRepository = require('../repositories/recipes.repository');
const { requireAuth } = require('../middleware/auth');
const { positiveInteger, validateRecipe } = require('../utils/validation');

const router = express.Router();

function sendDatabaseError(res, error, operation) {
    console.error(`${operation} failed:`, error.code || error.message);
    return res.status(500).json({ error: `Unable to ${operation}.` });
}

function validateReview(body) {
    const review = body && typeof body === 'object' ? body : {};
    const errors = [];
    const rating = review.rating;
    const comment = review.comment == null ? '' : review.comment;

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        errors.push('Rating must be an integer from 1 to 5.');
    }
    if (typeof comment !== 'string' || comment.length > 2000) {
        errors.push('Review comment must be 2,000 characters or fewer.');
    }
    return {
        errors,
        rating,
        comment: typeof comment === 'string' ? comment.trim() : '',
    };
}

function getRecipePayload(body) {
    const requestBody = body && typeof body === 'object' ? body : {};
    const recipe = requestBody.recipe && typeof requestBody.recipe === 'object'
        ? requestBody.recipe
        : {};
    return {
        recipe,
        payload: {
            ...recipe,
            recipe_ingredients: requestBody.recipe_ingredients,
            preparation_steps: requestBody.preparation_steps,
        },
    };
}

router.get('/ingredients', async (_req, res) => {
    try {
        return res.json(await recipesRepository.listIngredients());
    } catch (error) {
        return sendDatabaseError(res, error, 'load ingredients');
    }
});

router.get('/recipes/mine', requireAuth, async (req, res) => {
    try {
        return res.json(await recipesRepository.findMine(req.session.userId));
    } catch (error) {
        return sendDatabaseError(res, error, 'load your recipes');
    }
});

router.post('/recipes', requireAuth, async (req, res) => {
    const { recipe, payload } = getRecipePayload(req.body);
    const errors = validateRecipe(payload);
    if (errors.length) {
        return res.status(400).json({ error: errors[0], details: errors });
    }

    try {
        const createdRecipe = await recipesRepository.create(req.session.userId, recipe, payload);
        return res.status(201).json(createdRecipe);
    } catch (error) {
        if (error.code === 'INGREDIENT_NOT_FOUND' || error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ error: 'One or more selected ingredients do not exist.' });
        }
        console.error('Unable to create recipe:', error.code || error.message);
        return res.status(500).json({ error: 'Unable to create recipe.' });
    }
});

router.put('/recipes/:recipeId', requireAuth, async (req, res) => {
    const recipeId = positiveInteger(req.params.recipeId);
    if (!recipeId) {
        return res.status(400).json({ error: 'Recipe id must be a positive integer.' });
    }
    const { recipe, payload } = getRecipePayload(req.body);
    const errors = validateRecipe(payload);
    if (errors.length) {
        return res.status(400).json({ error: errors[0], details: errors });
    }

    try {
        const updatedRecipe = await recipesRepository.update(
            recipeId,
            req.session.userId,
            recipe,
            payload,
        );
        return res.json(updatedRecipe);
    } catch (error) {
        if (error.code === 'RECIPE_NOT_FOUND') {
            return res.status(404).json({ error: 'Recipe not found.' });
        }
        if (error.code === 'INGREDIENT_NOT_FOUND' || error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ error: 'One or more selected ingredients do not exist.' });
        }
        console.error('Unable to update recipe:', error.code || error.message);
        return res.status(500).json({ error: 'Unable to update recipe.' });
    }
});

router.delete('/recipes/:recipeId', requireAuth, async (req, res) => {
    const recipeId = positiveInteger(req.params.recipeId);
    if (!recipeId) {
        return res.status(400).json({ error: 'Recipe id must be a positive integer.' });
    }

    try {
        const removed = await recipesRepository.remove(recipeId, req.session.userId);
        if (!removed) {
            return res.status(404).json({ error: 'Recipe not found.' });
        }
        return res.json({ success: true, recipe_id: recipeId });
    } catch (error) {
        console.error('Unable to delete recipe:', error.code || error.message);
        return res.status(500).json({ error: 'Unable to delete recipe.' });
    }
});

router.post('/recipes/:recipeId/reviews', requireAuth, async (req, res) => {
    const recipeId = positiveInteger(req.params.recipeId);
    if (!recipeId) {
        return res.status(400).json({ error: 'Recipe id must be a positive integer.' });
    }

    const { errors, rating, comment } = validateReview(req.body);
    if (errors.length) {
        return res.status(400).json({ error: errors[0], details: errors });
    }

    try {
        const review = await recipesRepository.createReview(
            recipeId,
            req.session.userId,
            rating,
            comment,
        );
        return res.status(201).json({ review });
    } catch (error) {
        if (error.code === 'RECIPE_NOT_FOUND' || error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(404).json({ error: 'Recipe not found.' });
        }
        if (error.code === 'REVIEW_ALREADY_EXISTS') {
            return res.status(409).json({
                error: 'You have already reviewed this recipe. Edit or delete your existing review.',
            });
        }
        return sendDatabaseError(res, error, 'create review');
    }
});

router.put('/recipes/:recipeId/reviews/:reviewId', requireAuth, async (req, res) => {
    const recipeId = positiveInteger(req.params.recipeId);
    const reviewId = positiveInteger(req.params.reviewId);
    if (!recipeId || !reviewId) {
        return res.status(400).json({ error: 'Recipe and review ids must be positive integers.' });
    }

    const { errors, rating, comment } = validateReview(req.body);
    if (errors.length) {
        return res.status(400).json({ error: errors[0], details: errors });
    }

    try {
        const review = await recipesRepository.updateReview(
            recipeId,
            reviewId,
            req.session.userId,
            rating,
            comment,
        );
        return res.json({ review });
    } catch (error) {
        if (error.code === 'REVIEW_NOT_FOUND') {
            return res.status(404).json({ error: 'Your review was not found.' });
        }
        return sendDatabaseError(res, error, 'update review');
    }
});

router.delete('/recipes/:recipeId/reviews/:reviewId', requireAuth, async (req, res) => {
    const recipeId = positiveInteger(req.params.recipeId);
    const reviewId = positiveInteger(req.params.reviewId);
    if (!recipeId || !reviewId) {
        return res.status(400).json({ error: 'Recipe and review ids must be positive integers.' });
    }

    try {
        await recipesRepository.removeReview(recipeId, reviewId, req.session.userId);
        return res.json({ success: true, review_id: reviewId });
    } catch (error) {
        if (error.code === 'REVIEW_NOT_FOUND') {
            return res.status(404).json({ error: 'Your review was not found.' });
        }
        return sendDatabaseError(res, error, 'delete review');
    }
});

async function listRecipes(_req, res) {
    try {
        return res.json(await recipesRepository.findAll());
    } catch (error) {
        return sendDatabaseError(res, error, 'load recipes');
    }
}

router.get('/list', listRecipes);
router.get('/recipes', listRecipes);

router.get('/recipes/:recipeId', async (req, res) => {
    const recipeId = Number(req.params.recipeId);
    if (!Number.isSafeInteger(recipeId) || recipeId < 1) {
        return res.status(400).json({ error: 'Recipe id must be a positive integer.' });
    }

    try {
        const recipe = await recipesRepository.findById(recipeId);
        if (!recipe) {
            return res.status(404).json({ error: 'Recipe not found.' });
        }
        return res.json(recipe);
    } catch (error) {
        return sendDatabaseError(res, error, 'load recipe');
    }
});

module.exports = router;
