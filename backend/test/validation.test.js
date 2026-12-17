const test = require('node:test');
const assert = require('node:assert/strict');
const { validateRecipe } = require('../utils/validation');

function recipeWithQuantity(quantity) {
    return {
        title: 'Test recipe',
        category: 'Test',
        recipe_ingredients: [{
            ingredient_id: 1,
            quantity,
            unit_of_measure: 'cl',
        }],
        preparation_steps: [{ instruction: 'Mix.' }],
    };
}

test('accepts every quantity with two decimal places from 0.01 to 999.99', () => {
    for (let cents = 1; cents <= 99999; cents += 1) {
        const quantity = cents / 100;
        const errors = validateRecipe(recipeWithQuantity(quantity));

        assert.deepEqual(errors, [], `Expected ${quantity} to be valid`);
    }
});

test('rejects quantities with more than two decimal places', () => {
    assert.ok(validateRecipe(recipeWithQuantity(1.001)).length > 0);
});

test('limits descriptions to 2,000 characters', () => {
    assert.deepEqual(validateRecipe({
        ...recipeWithQuantity(1),
        description: 'é'.repeat(2000),
    }), []);
    assert.ok(validateRecipe({
        ...recipeWithQuantity(1),
        description: 'é'.repeat(2001),
    }).length > 0);
});
