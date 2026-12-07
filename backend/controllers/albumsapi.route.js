const express = require('express');
const albumsRepository = require('../repositories/albums.repository');
const { requireAuth } = require('../middleware/auth');
const { positiveInteger } = require('../utils/validation');

const router = express.Router();
router.use(requireAuth);

const FRIDGE_COLORS = new Set([
    '#e53935',
    '#1e88e5',
    '#43a047',
    '#00bcd4',
    '#8e44ad',
    '#fdd835',
    '#f57c00',
    '#ec407a',
    '#8d6e63',
    '#9e9e9e',
    '#ffffff',
]);

function validColor(color) {
    return typeof color === 'string' && FRIDGE_COLORS.has(color);
}

function sendDatabaseError(res, error, operation) {
    console.error(`${operation} failed:`, error.code || error.message);
    return res.status(500).json({ error: `Unable to ${operation}.` });
}

router.get('/', async (req, res) => {
    try {
        return res.json(await albumsRepository.findByUser(req.session.userId));
    } catch (error) {
        return sendDatabaseError(res, error, 'load albums');
    }
});

router.post('/', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const color = req.body?.color ?? '#f57c00';
    const errors = [];
    if (!name || name.length > 40) {
        errors.push('Album name is required and must be 40 characters or fewer.');
    }
    if (!validColor(color)) {
        errors.push('Choose one of the available fridge colors.');
    }
    if (errors.length) {
        return res.status(400).json({ error: errors[0], details: errors });
    }

    try {
        const album = await albumsRepository.create(req.session.userId, name, color);
        return res.status(201).json(album);
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'You already have an album with that name.' });
        }
        return sendDatabaseError(res, error, 'create album');
    }
});

router.put('/:albumId', async (req, res) => {
    const albumId = positiveInteger(req.params.albumId);
    const { color } = req.body ?? {};
    if (!albumId) {
        return res.status(400).json({ error: 'Album id must be a positive integer.' });
    }
    if (!validColor(color)) {
        return res.status(400).json({ error: 'Choose one of the available fridge colors.' });
    }

    try {
        const updated = await albumsRepository.updateColor(albumId, req.session.userId, color);
        if (!updated) {
            return res.status(404).json({ error: 'Album not found.' });
        }
        return res.json({ success: true, album_id: albumId, color });
    } catch (error) {
        return sendDatabaseError(res, error, 'update album color');
    }
});

router.delete('/:albumId', async (req, res) => {
    const albumId = positiveInteger(req.params.albumId);
    if (!albumId) {
        return res.status(400).json({ error: 'Album id must be a positive integer.' });
    }

    try {
        const removed = await albumsRepository.remove(albumId, req.session.userId);
        if (!removed) {
            return res.status(404).json({ error: 'Album not found.' });
        }
        return res.json({ success: true, album_id: albumId });
    } catch (error) {
        return sendDatabaseError(res, error, 'delete album');
    }
});

router.post('/:albumId/recipes', async (req, res) => {
    const albumId = positiveInteger(req.params.albumId);
    const recipeId = positiveInteger(req.body?.recipe_id);
    if (!albumId || !recipeId) {
        return res.status(400).json({ error: 'Album id and recipe_id must be positive integers.' });
    }

    try {
        await albumsRepository.addRecipe(albumId, recipeId, req.session.userId);
        return res.status(201).json({ success: true, album_id: albumId, recipe_id: recipeId });
    } catch (error) {
        if (error.code === 'ALBUM_NOT_FOUND') {
            return res.status(404).json({ error: 'Album not found.' });
        }
        if (error.code === 'RECIPE_NOT_FOUND') {
            return res.status(404).json({ error: 'Recipe not found.' });
        }
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'This recipe is already in the album.' });
        }
        if (error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(404).json({ error: 'Album or recipe not found.' });
        }
        return sendDatabaseError(res, error, 'add recipe to album');
    }
});

router.delete('/:albumId/recipes/:recipeId', async (req, res) => {
    const albumId = positiveInteger(req.params.albumId);
    const recipeId = positiveInteger(req.params.recipeId);
    if (!albumId || !recipeId) {
        return res.status(400).json({ error: 'Album id and recipe id must be positive integers.' });
    }

    try {
        const removed = await albumsRepository.removeRecipe(albumId, recipeId, req.session.userId);
        if (!removed) {
            return res.status(404).json({ error: 'Recipe not found in this album.' });
        }
        return res.json({ success: true, album_id: albumId, recipe_id: recipeId });
    } catch (error) {
        return sendDatabaseError(res, error, 'remove recipe from album');
    }
});

module.exports = router;
