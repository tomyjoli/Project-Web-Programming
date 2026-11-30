import pineappleVodkaImage from '../assets/pineapple_vodka.jpg'
import rumSunriseImage from '../assets/rum_sunrise.jpg'
import limeGrenadineFizzImage from '../assets/lime_grenadine_fizz.jpg'
import tropicalRumCoolerImage from '../assets/Tropical_Rum_Cooler.jpg'
import fiveIngredientPunchImage from '../assets/Five_Ingredient_Punch.jpg'
import milkshakeImage from '../assets/milkshake_ffm.jpg'
import mojitoImage from '../assets/mojito.jpg'
import cappuccinoImage from '../assets/cappuccino.jpg'

const recipeImages = {
  1: pineappleVodkaImage,
  2: rumSunriseImage,
  3: limeGrenadineFizzImage,
  4: tropicalRumCoolerImage,
  5: fiveIngredientPunchImage,
  6: milkshakeImage,
  7: milkshakeImage,
  8: milkshakeImage,
  9: mojitoImage,
  10: cappuccinoImage,
}

export function getRecipeImage(recipe) {
  const photoUrl = recipe.photo_url
  return photoUrl?.startsWith('http') && !photoUrl.includes('example.com')
    ? photoUrl
    : recipeImages[recipe.recipe_id] || ''
}
