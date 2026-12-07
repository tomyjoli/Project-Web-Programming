const db = require('../utils/db.include');

async function findRecipes({ recipeId, userId } = {}, executor = db) {
    const conditions = [];
    const params = [];
    if (recipeId) {
        conditions.push('r.recipe_id = ?');
        params.push(recipeId);
    }
    if (userId) {
        conditions.push('r.user_id = ?');
        params.push(userId);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [recipes] = await executor.execute(
        `SELECT r.recipe_id, r.user_id, r.title, r.category, r.description,
                r.photo_url, r.preparation_time, r.created_at, r.glass_name, r.capacity_cl,
                u.username AS creator,
                (SELECT ROUND(AVG(rv.rating), 1)
                 FROM REVIEW rv WHERE rv.recipe_id = r.recipe_id) AS averageRating,
                (SELECT COUNT(*)
                 FROM REVIEW rv WHERE rv.recipe_id = r.recipe_id) AS reviewCount
         FROM RECIPE r
         JOIN USER u ON u.user_id = r.user_id
         ${where}
         ORDER BY r.created_at DESC, r.recipe_id DESC`,
        params,
    );
    return recipes;
}

async function loadRecipeDetails(recipes, includeReviews = false, executor = db) {
    if (!recipes.length) return recipes;

    const recipeIds = recipes.map((recipe) => recipe.recipe_id);
    const placeholders = recipeIds.map(() => '?').join(', ');
    const [ingredients] = await executor.execute(
        `SELECT ri.recipe_id, ri.ingredient_id, i.ingredient_name,
                ri.quantity, ri.unit_of_measure
         FROM RECIPE_INGREDIENT ri
         JOIN INGREDIENT i ON i.ingredient_id = ri.ingredient_id
         WHERE ri.recipe_id IN (${placeholders})
         ORDER BY ri.recipe_id, i.ingredient_name`,
        recipeIds,
    );
    const [steps] = await executor.execute(
        `SELECT step_id, recipe_id, step_number, instruction
         FROM PREPARATION_STEP
         WHERE recipe_id IN (${placeholders})
         ORDER BY recipe_id, step_number`,
        recipeIds,
    );
    const reviews = includeReviews
        ? (await executor.execute(
            `SELECT rv.review_id, rv.recipe_id, rv.user_id, rv.rating, rv.comment,
                    rv.created_at, u.username AS reviewer
             FROM REVIEW rv
             JOIN USER u ON u.user_id = rv.user_id
             WHERE rv.recipe_id IN (${placeholders})
             ORDER BY rv.created_at DESC`,
            recipeIds,
        ))[0]
        : [];

    return recipes.map((recipe) => ({
        ...recipe,
        averageRating: recipe.averageRating == null ? null : Number(recipe.averageRating),
        reviewCount: Number(recipe.reviewCount || 0),
        ingredients: ingredients
            .filter((ingredient) => ingredient.recipe_id === recipe.recipe_id)
            .map((ingredient) => ({
                ...ingredient,
                quantity: Number(ingredient.quantity),
            })),
        preparationSteps: steps.filter((step) => step.recipe_id === recipe.recipe_id),
        reviews: reviews.filter((review) => review.recipe_id === recipe.recipe_id),
    }));
}

async function findReview(reviewId, executor = db) {
    const [reviews] = await executor.execute(
        `SELECT rv.review_id, rv.recipe_id, rv.user_id, rv.rating, rv.comment,
                rv.created_at, u.username AS reviewer
         FROM REVIEW rv
         JOIN USER u ON u.user_id = rv.user_id
         WHERE rv.review_id = ?`,
        [reviewId],
    );
    return reviews[0] ? { ...reviews[0], rating: Number(reviews[0].rating) } : null;
}

function repositoryError(code) {
    const error = new Error(code);
    error.code = code;
    return error;
}

async function withTransaction(operation, action) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const result = await action(connection);
        await connection.commit();
        return result;
    } catch (error) {
        await connection.rollback().catch((rollbackError) => {
            console.error(`Unable to rollback ${operation}:`, rollbackError.code || rollbackError.message);
        });
        throw error;
    } finally {
        connection.release();
    }
}

async function ensureIngredientsExist(connection, recipeIngredients) {
    const ingredientIds = recipeIngredients.map((item) => Number(item.ingredient_id));
    const placeholders = ingredientIds.map(() => '?').join(', ');
    const [ingredients] = await connection.execute(
        `SELECT ingredient_id FROM INGREDIENT WHERE ingredient_id IN (${placeholders})`,
        ingredientIds,
    );
    if (ingredients.length !== ingredientIds.length) {
        throw repositoryError('INGREDIENT_NOT_FOUND');
    }
}

async function insertRecipeDetails(connection, recipeId, payload) {
    for (const ingredient of payload.recipe_ingredients) {
        await connection.execute(
            `INSERT INTO RECIPE_INGREDIENT (recipe_id, ingredient_id, quantity, unit_of_measure)
             VALUES (?, ?, ?, ?)`,
            [
                recipeId,
                Number(ingredient.ingredient_id),
                Number(ingredient.quantity),
                ingredient.unit_of_measure.trim(),
            ],
        );
    }

    for (const [index, step] of payload.preparation_steps.entries()) {
        await connection.execute(
            `INSERT INTO PREPARATION_STEP (recipe_id, step_number, instruction)
             VALUES (?, ?, ?)`,
            [recipeId, index + 1, step.instruction.trim()],
        );
    }
}

function recipeValues(recipe) {
    return [
        recipe.title.trim(),
        recipe.category.trim(),
        recipe.description?.trim() || null,
        recipe.photo_url?.trim() || null,
        recipe.preparation_time == null || recipe.preparation_time === ''
            ? null
            : Number(recipe.preparation_time),
        recipe.glass_name?.trim() || '',
        recipe.capacity_cl == null || recipe.capacity_cl === '' ? 0 : Number(recipe.capacity_cl),
    ];
}

async function listIngredients() {
    const [ingredients] = await db.execute(
        `SELECT ingredient_id, ingredient_name, alcohol_degree, allergens,
                average_price, image_url, is_legal, category_name
         FROM INGREDIENT
         ORDER BY ingredient_name`,
    );
    return ingredients;
}

async function findAll() {
    return loadRecipeDetails(await findRecipes());
}

async function findMine(userId) {
    return loadRecipeDetails(await findRecipes({ userId }), true);
}

async function findById(recipeId) {
    const recipes = await findRecipes({ recipeId });
    return (await loadRecipeDetails(recipes, true))[0] ?? null;
}

async function create(userId, recipe, payload) {
    return withTransaction('recipe creation', async (connection) => {
        await ensureIngredientsExist(connection, payload.recipe_ingredients);
        const [result] = await connection.execute(
            `INSERT INTO RECIPE
                (user_id, title, category, description, photo_url, preparation_time, glass_name, capacity_cl)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [userId, ...recipeValues(recipe)],
        );
        await insertRecipeDetails(connection, result.insertId, payload);
        const [createdRecipe] = await loadRecipeDetails(
            await findRecipes({ recipeId: result.insertId }, connection),
            true,
            connection,
        );
        return createdRecipe;
    });
}

async function update(recipeId, userId, recipe, payload) {
    return withTransaction('recipe update', async (connection) => {
        const [ownedRecipes] = await connection.execute(
            'SELECT recipe_id FROM RECIPE WHERE recipe_id = ? AND user_id = ? FOR UPDATE',
            [recipeId, userId],
        );
        if (!ownedRecipes.length) throw repositoryError('RECIPE_NOT_FOUND');
        await ensureIngredientsExist(connection, payload.recipe_ingredients);
        await connection.execute(
            `UPDATE RECIPE
             SET title = ?, category = ?, description = ?, photo_url = ?, preparation_time = ?,
                 glass_name = ?, capacity_cl = ?
             WHERE recipe_id = ? AND user_id = ?`,
            [...recipeValues(recipe), recipeId, userId],
        );
        await connection.execute('DELETE FROM RECIPE_INGREDIENT WHERE recipe_id = ?', [recipeId]);
        await connection.execute('DELETE FROM PREPARATION_STEP WHERE recipe_id = ?', [recipeId]);
        await insertRecipeDetails(connection, recipeId, payload);
        const [updatedRecipe] = await loadRecipeDetails(
            await findRecipes({ recipeId }, connection),
            true,
            connection,
        );
        return updatedRecipe;
    });
}

async function remove(recipeId, userId) {
    const [result] = await db.execute(
        'DELETE FROM RECIPE WHERE recipe_id = ? AND user_id = ?',
        [recipeId, userId],
    );
    return result.affectedRows > 0;
}

async function createReview(recipeId, userId, rating, comment) {
    return withTransaction('review creation', async (connection) => {
        const [recipes] = await connection.execute(
            'SELECT recipe_id FROM RECIPE WHERE recipe_id = ? FOR UPDATE',
            [recipeId],
        );
        if (!recipes.length) throw repositoryError('RECIPE_NOT_FOUND');
        const [existingReviews] = await connection.execute(
            'SELECT review_id FROM REVIEW WHERE recipe_id = ? AND user_id = ? FOR UPDATE',
            [recipeId, userId],
        );
        if (existingReviews.length) throw repositoryError('REVIEW_ALREADY_EXISTS');
        const [result] = await connection.execute(
            `INSERT INTO REVIEW (user_id, recipe_id, rating, comment)
             VALUES (?, ?, ?, ?)`,
            [userId, recipeId, rating, comment || null],
        );
        const review = await findReview(result.insertId, connection);
        if (!review) throw new Error('Review was created but could not be loaded.');
        return review;
    });
}

async function updateReview(recipeId, reviewId, userId, rating, comment) {
    return withTransaction('review update', async (connection) => {
        const [reviews] = await connection.execute(
            `SELECT review_id FROM REVIEW
             WHERE review_id = ? AND recipe_id = ? AND user_id = ?
             FOR UPDATE`,
            [reviewId, recipeId, userId],
        );
        if (!reviews.length) throw repositoryError('REVIEW_NOT_FOUND');
        await connection.execute(
            'UPDATE REVIEW SET rating = ?, comment = ? WHERE review_id = ?',
            [rating, comment || null, reviewId],
        );
        const review = await findReview(reviewId, connection);
        if (!review) throw new Error('Updated review could not be loaded.');
        return review;
    });
}

async function removeReview(recipeId, reviewId, userId) {
    return withTransaction('review deletion', async (connection) => {
        const [reviews] = await connection.execute(
            `SELECT review_id FROM REVIEW
             WHERE review_id = ? AND recipe_id = ? AND user_id = ?
             FOR UPDATE`,
            [reviewId, recipeId, userId],
        );
        if (!reviews.length) throw repositoryError('REVIEW_NOT_FOUND');
        await connection.execute('DELETE FROM REVIEW WHERE review_id = ?', [reviewId]);
    });
}

module.exports = {
    listIngredients,
    findAll,
    findMine,
    findById,
    create,
    update,
    remove,
    createReview,
    updateReview,
    removeReview,
};
