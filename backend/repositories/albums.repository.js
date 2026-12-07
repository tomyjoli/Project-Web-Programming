const db = require('../utils/db.include');

async function findByUser(userId) {
    const [albums] = await db.execute(
        `SELECT album_id, user_id, name, color, created_at
         FROM ALBUM
         WHERE user_id = ?
         ORDER BY created_at DESC, album_id DESC`,
        [userId],
    );
    if (!albums.length) return [];

    const albumIds = albums.map((album) => album.album_id);
    const placeholders = albumIds.map(() => '?').join(', ');
    const [recipes] = await db.execute(
        `SELECT ar.album_id, r.recipe_id, r.title, r.category, r.description,
                r.photo_url, r.preparation_time, r.glass_name, r.capacity_cl
         FROM ALBUM_RECIPE ar
         JOIN ALBUM a ON a.album_id = ar.album_id
         JOIN RECIPE r ON r.recipe_id = ar.recipe_id
         WHERE a.user_id = ? AND ar.album_id IN (${placeholders})
         ORDER BY r.created_at DESC, r.recipe_id DESC`,
        [userId, ...albumIds],
    );
    return albums.map((album) => ({
        ...album,
        recipes: recipes.filter((recipe) => recipe.album_id === album.album_id),
    }));
}

async function create(userId, name, color) {
    const [result] = await db.execute(
        'INSERT INTO ALBUM (user_id, name, color) VALUES (?, ?, ?)',
        [userId, name, color],
    );
    const [albums] = await db.execute(
        `SELECT album_id, user_id, name, color, created_at
         FROM ALBUM
         WHERE album_id = ? AND user_id = ?`,
        [result.insertId, userId],
    );
    return { ...albums[0], recipes: [] };
}

async function updateColor(albumId, userId, color) {
    const [albums] = await db.execute(
        'SELECT album_id FROM ALBUM WHERE album_id = ? AND user_id = ?',
        [albumId, userId],
    );
    if (!albums.length) return false;
    await db.execute(
        'UPDATE ALBUM SET color = ? WHERE album_id = ? AND user_id = ?',
        [color, albumId, userId],
    );
    return true;
}

async function remove(albumId, userId) {
    const [result] = await db.execute(
        'DELETE FROM ALBUM WHERE album_id = ? AND user_id = ?',
        [albumId, userId],
    );
    return result.affectedRows > 0;
}

function repositoryError(code) {
    const error = new Error(code);
    error.code = code;
    return error;
}

async function addRecipe(albumId, recipeId, userId) {
    const [albums] = await db.execute(
        'SELECT album_id FROM ALBUM WHERE album_id = ? AND user_id = ?',
        [albumId, userId],
    );
    if (!albums.length) throw repositoryError('ALBUM_NOT_FOUND');
    const [recipes] = await db.execute(
        'SELECT recipe_id FROM RECIPE WHERE recipe_id = ?',
        [recipeId],
    );
    if (!recipes.length) throw repositoryError('RECIPE_NOT_FOUND');
    await db.execute(
        'INSERT INTO ALBUM_RECIPE (album_id, recipe_id) VALUES (?, ?)',
        [albumId, recipeId],
    );
}

async function removeRecipe(albumId, recipeId, userId) {
    const [result] = await db.execute(
        `DELETE ar FROM ALBUM_RECIPE ar
         JOIN ALBUM a ON a.album_id = ar.album_id
         WHERE ar.album_id = ? AND ar.recipe_id = ? AND a.user_id = ?`,
        [albumId, recipeId, userId],
    );
    return result.affectedRows > 0;
}

module.exports = {
    findByUser,
    create,
    updateColor,
    remove,
    addRecipe,
    removeRecipe,
};
