import { NUTRITION_SOURCE_LABEL } from '../db/foodsData.js';

const ALLERGY_ALIASES = {
  dairy: ['dairy', 'milk', 'curd', 'dahi', 'paneer', 'cheese', 'yogurt', 'butter', 'ghee'],
  milk: ['dairy', 'milk', 'curd', 'dahi', 'paneer'],
  lactose: ['dairy', 'milk', 'curd', 'dahi', 'paneer'],
  gluten: ['gluten', 'wheat', 'chapati', 'roti', 'semolina', 'rava', 'upma', 'multigrain'],
  wheat: ['gluten', 'wheat', 'chapati', 'roti'],
  nuts: ['nuts', 'almond', 'almonds', 'walnut', 'walnuts', 'cashew', 'peanut'],
  peanuts: ['nuts', 'peanut'],
  egg: ['egg', 'eggs', 'omelette'],
  eggs: ['egg', 'eggs', 'omelette'],
  fish: ['fish', 'mackerel', 'rohu', 'salmon', 'seafood'],
  seafood: ['fish', 'seafood'],
  soy: ['soy', 'tofu', 'soya'],
};

const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function normalizeTokens(list = []) {
  return (Array.isArray(list) ? list : [])
    .map((x) => String(x || '').trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Filters foods strictly according to user dietary classification, allergies, dislikes, and restrictions.
 */
export function filterFoodsByPreferences(foods, preferences = {}) {
  const dietType = (preferences.diet_type || 'vegetarian').toLowerCase();
  const rawAllergies = normalizeTokens(preferences.allergies);
  const disliked = normalizeTokens(preferences.disliked_foods);
  const restrictionText = String(preferences.dietary_restrictions || '').toLowerCase();

  const expandedAllergyWords = new Set();
  for (const a of rawAllergies) {
    expandedAllergyWords.add(a);
    const aliases = ALLERGY_ALIASES[a] || [];
    for (const alias of aliases) expandedAllergyWords.add(alias);
  }

  return foods.filter((food) => {
    const foodDiet = (food.dietary_classification || 'vegetarian').toLowerCase();
    if (dietType === 'vegan' && foodDiet !== 'vegan') return false;
    if (dietType === 'vegetarian' && foodDiet === 'non_vegetarian') return false;

    const foodAllergens = normalizeTokens(food.allergens);
    const haystack = `${food.name} ${food.description} ${foodAllergens.join(' ')}`.toLowerCase();

    for (const allergen of rawAllergies) {
      if (foodAllergens.includes(allergen)) return false;
      const aliases = ALLERGY_ALIASES[allergen] || [allergen];
      if (aliases.some((w) => foodAllergens.includes(w) || haystack.includes(w))) {
        return false;
      }
    }

    for (const word of expandedAllergyWords) {
      if (foodAllergens.includes(word)) return false;
    }

    for (const d of disliked) {
      if (d.length >= 2 && haystack.includes(d)) return false;
    }

    if (restrictionText.includes('gluten') && foodAllergens.includes('gluten')) return false;
    if (restrictionText.includes('dairy') && foodAllergens.includes('dairy')) return false;
    if (restrictionText.includes('nut') && foodAllergens.includes('nuts')) return false;
    if (restrictionText.includes('egg') && foodAllergens.includes('egg')) return false;

    return true;
  });
}

export function inferNextMealCategory(latestReading, currentHour = new Date().getHours()) {
  if (latestReading?.time_slot) {
    const slot = latestReading.time_slot;
    if (slot === 'morning_fasting') return 'breakfast';
    if (slot === 'after_breakfast') return 'lunch';
    if (slot === 'after_lunch') return 'snacks';
    if (slot === 'after_dinner') return currentHour < 11 ? 'breakfast' : 'snacks';
  }
  if (currentHour < 11) return 'breakfast';
  if (currentHour < 15) return 'lunch';
  if (currentHour < 19) return 'snacks';
  return 'dinner';
}

/**
 * Evaluates recent multi-reading glucose history and attaches clinician safety guidance
 * whenever unusually high or low values are present.
 */
export function analyzeGlucoseContext(readings = []) {
  if (!readings || readings.length === 0) {
    return {
      hasReadings: false,
      latestReading: null,
      recentCount: 0,
      recentAverage: null,
      trendDirection: 'none',
      safetyNotice: null,
      suggestedCategory: inferNextMealCategory(null),
      contextMessage:
        'No glucose readings logged yet. Recommendations below prioritize balanced fiber, protein, and Indian whole-food portions matched to your preferences.',
    };
  }

  const latest = readings[0];
  const recentSlice = readings.slice(0, 14);
  const values = recentSlice.map((r) => Number(r.glucose_value));
  const avg = Number((values.reduce((s, v) => s + v, 0) / values.length).toFixed(1));

  let trendDirection = 'insufficient';
  if (values.length >= 4) {
    const newerAvg = (values[0] + values[1]) / 2;
    const olderSlice = values.slice(2, 6);
    const olderAvg = olderSlice.reduce((s, v) => s + v, 0) / olderSlice.length;
    const delta = newerAvg - olderAvg;
    if (delta > 12) trendDirection = 'rising';
    else if (delta < -12) trendDirection = 'easing';
    else trendDirection = 'steady';
  }

  let safetyNotice = null;
  const sortedByRecorded = [...recentSlice].sort(
    (a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime()
  );
  const mostRecentEntry = sortedByRecorded[0] || latest;
  const latestVal = Number(mostRecentEntry.glucose_value);
  const recentWindow = recentSlice.slice(0, 5).map((r) => Number(r.glucose_value));
  const lowReading =
    latestVal < 70
      ? latestVal
      : recentWindow.find((v) => v < 70);
  const highReading =
    latestVal >= 250
      ? latestVal
      : recentWindow.find((v) => v >= 250);

  if (lowReading !== undefined) {
    const urgent = lowReading < 54;
    safetyNotice = {
      level: urgent ? 'urgent' : 'warning',
      title: urgent
        ? 'Unusually Low Reading Detected — Seek Prompt Care if Unwell'
        : 'Low Reading Notice — Follow Your Care Plan',
      message: urgent
        ? `Your recent reading (${lowReading} mg/dL) is notably low. Please follow your clinician-provided care plan immediately. If you experience symptoms or suspect hypoglycemia (such as shakiness, sweating, dizziness, or confusion), seek prompt medical or urgent care right away.`
        : `A recent reading (${lowReading} mg/dL) is below typical targets. Please follow your clinician-provided care plan rather than relying solely on general meal suggestions, and seek prompt medical care if you notice symptoms of hypoglycemia.`,
    };
  } else if (highReading !== undefined) {
    safetyNotice = {
      level: 'warning',
      title: 'Elevated Reading Notice — Follow Your Clinician Care Plan',
      message: `Your recent reading (${highReading} mg/dL) is unusually elevated. Please follow your clinician-provided care plan, keep up gentle hydration with plain water, and contact your healthcare team if elevated readings persist or you feel unwell.`,
    };
  }

  const suggestedCategory = inferNextMealCategory(latest);
  const trendPhrase =
    recentSlice.length === 1
      ? 'A single reading never tells the whole story — keep logging across meals to personalize further.'
      : `Across your last ${recentSlice.length} readings (average ${avg} mg/dL), patterns appear ${
          trendDirection === 'rising'
            ? 'slightly upward recently'
            : trendDirection === 'easing'
            ? 'gently easing downward'
            : 'relatively steady'
        }.`;

  return {
    hasReadings: true,
    latestReading: latest,
    recentCount: recentSlice.length,
    recentAverage: avg,
    trendDirection,
    safetyNotice,
    suggestedCategory,
    contextMessage: `Using your recent ${recentSlice.length}-reading history alongside your dietary profile (not a single value alone). ${trendPhrase}`,
  };
}

function scoreFoodForUser(food, preferences = {}, glucoseContext = {}, rotationSeed = 0) {
  let score = 0;
  const tags = normalizeTokens(food.tags);
  const goals = normalizeTokens(preferences.nutrition_goals).join(' ');
  const preferredCuisine = (preferences.preferred_cuisine || '').toLowerCase();

  if (preferredCuisine && food.cuisine_type.toLowerCase().includes(preferredCuisine)) {
    score += 14;
  }

  if (tags.includes('high_fiber')) score += 12;
  if (tags.includes('protein_rich')) score += 11;
  if (tags.includes('balanced')) score += 8;

  if (goals.includes('fiber') && Number(food.fiber) >= 5) score += 10;
  if (goals.includes('protein') && Number(food.protein) >= 10) score += 10;
  if (goals.includes('weight') && Number(food.calories) <= 310) score += 7;
  if (goals.includes('carb') && Number(food.carbohydrates) <= 35) score += 9;

  // If recent readings average higher, mildly favor higher fiber-to-carb ratio options
  if (glucoseContext.recentAverage && glucoseContext.recentAverage >= 150) {
    const fiberRatio = Number(food.fiber) / Math.max(10, Number(food.carbohydrates));
    score += Math.round(fiberRatio * 40);
    if (tags.includes('low_carb') || tags.includes('millet')) score += 8;
  }

  // Deterministic variety jitter for "Generate New Recommendations"
  if (rotationSeed > 0) {
    score += ((food.id * 17 + rotationSeed * 31) % 19) - 9;
  }

  return score;
}

function buildWhySuggested(food, preferences = {}) {
  const parts = [];
  if (Number(food.fiber) >= 5) parts.push(`${food.fiber}g dietary fiber`);
  if (Number(food.protein) >= 10) parts.push(`${food.protein}g protein`);
  if (food.cuisine_type) parts.push(`${food.cuisine_type} favorite`);
  const dietLabel =
    preferences.diet_type === 'vegan'
      ? 'plant-based'
      : preferences.diet_type === 'vegetarian'
      ? 'vegetarian'
      : 'diet-matched';
  return `${parts.slice(0, 2).join(' & ') || 'Balanced macros'} — fits your ${dietLabel} profile.`;
}

export function buildRuleBasedRecommendations({
  foods = [],
  readings = [],
  preferences = {},
  favoriteIds = new Set(),
  requestedCategory = null,
  rotationSeed = 0,
}) {
  const glucoseContext = analyzeGlucoseContext(readings);
  const eligible = filterFoodsByPreferences(foods, preferences);
  const pool = eligible.length > 0 ? eligible : foods;

  const targetCategory = requestedCategory || glucoseContext.suggestedCategory;

  const scoredPool = pool
    .map((food) => ({
      ...food,
      calories: Number(food.calories),
      carbohydrates: Number(food.carbohydrates),
      protein: Number(food.protein),
      fat: Number(food.fat),
      fiber: Number(food.fiber),
      isFavorite: favoriteIds.has(food.id),
      _score:
        scoreFoodForUser(food, preferences, glucoseContext, rotationSeed) +
        (food.category === targetCategory ? 28 : 0),
    }))
    .sort((a, b) => b._score - a._score);

  const primaryMatches = scoredPool.filter((f) => f.category === targetCategory);
  const recommendedRaw =
    primaryMatches.length >= 4
      ? primaryMatches.slice(0, 4)
      : [
          ...primaryMatches,
          ...scoredPool.filter((f) => f.category !== targetCategory),
        ].slice(0, 4);

  const recommendedFoods = recommendedRaw.map(({ _score, ...food }) => ({
    ...food,
    shortExplanation: food.description,
    whySuggested: buildWhySuggested(food, preferences),
  }));

  const proteinRichChoices = [...pool]
    .sort((a, b) => Number(b.protein) - Number(a.protein))
    .slice(0, 3)
    .map((f) => ({
      id: f.id,
      name: f.name,
      category: f.category,
      protein: Number(f.protein),
      calories: Number(f.calories),
      serving_size: f.serving_size,
      image_url: f.image_url,
    }));

  const fiberRichChoices = [...pool]
    .sort((a, b) => Number(b.fiber) - Number(a.fiber))
    .slice(0, 3)
    .map((f) => ({
      id: f.id,
      name: f.name,
      category: f.category,
      fiber: Number(f.fiber),
      carbohydrates: Number(f.carbohydrates),
      serving_size: f.serving_size,
      image_url: f.image_url,
    }));

  const dairyExcluded = normalizeTokens(preferences.allergies).includes('dairy') || preferences.diet_type === 'vegan';

  return {
    provider: 'rule-based',
    headline: 'Your AI Nutrition Insights',
    subheadline: "Let's make your next meal a healthier choice.",
    targetCategory,
    glucoseContext,
    safetyNotice: glucoseContext.safetyNotice,
    disclaimer:
      'These are general nutrition suggestions, not medical advice. Nutritional values are standard-serving estimates and do not replace guidance from your doctor or dietitian.',
    recommendedFoods,
    foodsToConsiderLimiting: [
      {
        name: 'Sweetened beverages & packaged fruit juices',
        reason: 'Deliver rapidly absorbed simple sugars with minimal fiber or satiety.',
      },
      {
        name: 'Refined flour (maida) deep-fried snacks',
        reason: 'Low in fiber and protein while adding concentrated refined starches and saturated fats.',
      },
      {
        name: 'Large unmeasured white-rice portions alone',
        reason: 'Pairing smaller grain servings with dal and vegetables slows digestion and adds fullness.',
      },
      {
        name: 'Sugar-heavy desserts on an empty stomach',
        reason: 'Consider enjoying small portions only alongside balanced fiber-and-protein meals if included in your plan.',
      },
    ],
    balancedMealSuggestions: [
      'Use the balanced Indian plate guide: fill half with non-starchy vegetables (poriyal/salad), one-quarter with protein (dal, paneer, sprouts, egg, or fish), and one-quarter with whole grains or millets.',
      'Start lunch or dinner with a small bowl of fiber-rich salad or clear vegetable soup before your main grain portion.',
      'Keep meals spaced consistently around your preferred timings to support steady energy across the day.',
    ],
    proteinRichChoices,
    fiberRichChoices,
    hydrationReminders: [
      'Aim for 1–2 glasses of plain water between meals rather than sugary drinks.',
      dairyExcluded
        ? 'Try infused cumin (jeera) water or unsweetened herbal tea for refreshing afternoon hydration.'
        : 'Unsweetened spiced buttermilk (chaas) with curry leaves and roasted cumin offers gentle midday hydration.',
    ],
    portionAwarenessTips: [
      'Measure cooked rice or millet with a standard 1-cup bowl (about 150 g) rather than free-pouring.',
      'Pre-portion nuts into a small 20 g bowl (~10 almonds + 4 walnut halves) instead of snacking directly from a jar.',
      'Pair 2 medium idlis or 2 thin whole-wheat chapatis with generous vegetable sambar or dal for satisfying volume.',
    ],
  };
}

// ================= SMART MEAL ANALYZER LEXICON =================
// Standard composition estimates per 1 base unit (IFCT 2017 / USDA FoodData Central approximations)
const MEAL_LEXICON = [
  {
    keywords: ['idli', 'idlis'],
    label: 'Steamed Idli',
    unitName: 'piece',
    calories: 58,
    carbohydrates: 12.0,
    protein: 2.0,
    fat: 0.3,
    fiber: 0.8,
  },
  {
    keywords: ['sambar', 'sambhar'],
    label: 'Vegetable Sambar',
    unitName: 'bowl (150 ml)',
    calories: 94,
    carbohydrates: 14.0,
    protein: 3.5,
    fat: 1.6,
    fiber: 2.6,
  },
  {
    keywords: ['pesarattu', 'moong dosa'],
    label: 'Pesarattu (Green Moong Dosa)',
    unitName: 'dosa',
    calories: 122,
    carbohydrates: 17.0,
    protein: 6.2,
    fat: 2.9,
    fiber: 3.4,
  },
  {
    keywords: ['ragi dosa'],
    label: 'Ragi Dosa',
    unitName: 'dosa',
    calories: 112,
    carbohydrates: 18.0,
    protein: 3.1,
    fat: 2.7,
    fiber: 2.9,
  },
  {
    keywords: ['oats dosa'],
    label: 'Oats Dosa',
    unitName: 'dosa',
    calories: 108,
    carbohydrates: 16.0,
    protein: 3.7,
    fat: 2.8,
    fiber: 2.7,
  },
  {
    keywords: ['masala dosa'],
    label: 'Masala Dosa',
    unitName: 'dosa',
    calories: 265,
    carbohydrates: 41.0,
    protein: 5.8,
    fat: 8.5,
    fiber: 3.2,
  },
  {
    keywords: ['dosa', 'dosas'],
    label: 'Plain Dosa',
    unitName: 'dosa',
    calories: 135,
    carbohydrates: 23.0,
    protein: 3.2,
    fat: 3.4,
    fiber: 1.2,
  },
  {
    keywords: ['chutney', 'coconut chutney'],
    label: 'Coconut / Mint Chutney',
    unitName: 'tbsp (20 g)',
    calories: 38,
    carbohydrates: 2.4,
    protein: 0.8,
    fat: 3.0,
    fiber: 1.1,
  },
  {
    keywords: ['upma', 'uppma'],
    label: 'Vegetable Upma',
    unitName: 'bowl (200 g)',
    calories: 240,
    carbohydrates: 37.5,
    protein: 6.5,
    fat: 6.8,
    fiber: 4.6,
  },
  {
    keywords: ['poha'],
    label: 'Vegetable Poha',
    unitName: 'bowl (180 g)',
    calories: 215,
    carbohydrates: 38.0,
    protein: 4.6,
    fat: 5.0,
    fiber: 3.0,
  },
  {
    keywords: ['omelette', 'omlette'],
    label: 'Vegetable Omelette',
    unitName: '2-egg serving',
    calories: 210,
    carbohydrates: 4.8,
    protein: 14.5,
    fat: 14.8,
    fiber: 1.8,
  },
  {
    keywords: ['boiled egg', 'boiled eggs', 'egg', 'eggs'],
    label: 'Boiled Egg',
    unitName: 'egg',
    calories: 78,
    carbohydrates: 0.6,
    protein: 6.3,
    fat: 5.3,
    fiber: 0.0,
  },
  {
    keywords: ['chapati', 'chapatis', 'roti', 'rotis', 'phulka', 'phulkas'],
    label: 'Whole-Wheat Chapati',
    unitName: 'piece',
    calories: 95,
    carbohydrates: 17.5,
    protein: 3.2,
    fat: 1.4,
    fiber: 2.4,
  },
  {
    keywords: ['brown rice'],
    label: 'Cooked Brown Rice',
    unitName: 'cup (150 g)',
    calories: 165,
    carbohydrates: 34.5,
    protein: 3.8,
    fat: 1.4,
    fiber: 2.6,
  },
  {
    keywords: ['millet rice', 'millet', 'millets', 'khichdi'],
    label: 'Cooked Millet / Khichdi',
    unitName: 'cup (150 g)',
    calories: 155,
    carbohydrates: 30.5,
    protein: 4.5,
    fat: 1.8,
    fiber: 3.8,
  },
  {
    keywords: ['rice'],
    label: 'Cooked Rice',
    unitName: 'cup (150 g)',
    calories: 195,
    carbohydrates: 42.5,
    protein: 4.0,
    fat: 0.4,
    fiber: 0.7,
  },
  {
    keywords: ['dal', 'daal', 'lentil', 'lentils'],
    label: 'Cooked Yellow Dal',
    unitName: 'bowl (150 ml)',
    calories: 135,
    carbohydrates: 19.0,
    protein: 8.0,
    fat: 2.8,
    fiber: 4.4,
  },
  {
    keywords: ['palak paneer'],
    label: 'Palak Paneer',
    unitName: 'bowl (160 g)',
    calories: 245,
    carbohydrates: 9.0,
    protein: 14.5,
    fat: 16.0,
    fiber: 4.0,
  },
  {
    keywords: ['paneer'],
    label: 'Grilled / Cooked Paneer',
    unitName: 'serving (100 g)',
    calories: 265,
    carbohydrates: 4.5,
    protein: 18.0,
    fat: 20.0,
    fiber: 0.5,
  },
  {
    keywords: ['fish'],
    label: 'Pan-Seared Spiced Fish',
    unitName: 'fillet (140 g)',
    calories: 215,
    carbohydrates: 2.0,
    protein: 25.5,
    fat: 11.5,
    fiber: 0.4,
  },
  {
    keywords: ['chicken'],
    label: 'Grilled Spiced Chicken',
    unitName: 'serving (130 g)',
    calories: 215,
    carbohydrates: 1.5,
    protein: 30.0,
    fat: 9.0,
    fiber: 0.2,
  },
  {
    keywords: ['curd', 'dahi', 'yogurt', 'yoghurt'],
    label: 'Unsweetened Curd (Dahi)',
    unitName: 'bowl (150 g)',
    calories: 98,
    carbohydrates: 6.8,
    protein: 5.4,
    fat: 5.2,
    fiber: 0.0,
  },
  {
    keywords: ['vegetable curry', 'veg curry', 'sabzi', 'vegetables', 'veggies', 'poriyal'],
    label: 'Mixed Vegetable Curry / Stir-Fry',
    unitName: 'bowl (150 g)',
    calories: 115,
    carbohydrates: 13.0,
    protein: 3.4,
    fat: 5.2,
    fiber: 3.8,
  },
  {
    keywords: ['salad'],
    label: 'Fresh Vegetable Salad',
    unitName: 'bowl (160 g)',
    calories: 65,
    carbohydrates: 9.0,
    protein: 2.4,
    fat: 2.2,
    fiber: 3.6,
  },
  {
    keywords: ['soup'],
    label: 'Vegetable Soup',
    unitName: 'bowl (300 ml)',
    calories: 145,
    carbohydrates: 21.0,
    protein: 5.6,
    fat: 3.4,
    fiber: 5.2,
  },
  {
    keywords: ['chana', 'roasted chana'],
    label: 'Roasted Chana',
    unitName: 'handful (35 g)',
    calories: 128,
    carbohydrates: 20.5,
    protein: 7.2,
    fat: 1.8,
    fiber: 5.8,
  },
  {
    keywords: ['sprouts', 'moong sprouts'],
    label: 'Moong Sprouts',
    unitName: 'cup (120 g)',
    calories: 135,
    carbohydrates: 21.0,
    protein: 9.8,
    fat: 0.8,
    fiber: 6.4,
  },
  {
    keywords: ['almonds', 'walnuts', 'nuts'],
    label: 'Mixed Nuts',
    unitName: 'serving (20 g)',
    calories: 126,
    carbohydrates: 3.6,
    protein: 4.0,
    fat: 11.2,
    fiber: 2.2,
  },
];

const WORD_NUMBERS = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  half: 0.5,
  quarter: 0.25,
};

const PORTION_MULTIPLIERS = {
  small: 0.75,
  regular: 1.0,
  medium: 1.0,
  large: 1.35,
};

function extractQuantityBefore(segment, keywordIndex) {
  const prefix = segment.slice(0, keywordIndex).trim();
  const numMatch = prefix.match(/(\d+(?:\.\d+)?)\s*(?:bowl|bowls|cup|cups|plate|plates|piece|pieces|tbsp|tsp|small|medium|large)?\s*$/i);
  if (numMatch) {
    return Math.min(10, Math.max(0.25, Number(numMatch[1])));
  }

  const tokens = prefix.toLowerCase().split(/\s+/).filter(Boolean);
  for (let i = tokens.length - 1; i >= Math.max(0, tokens.length - 3); i--) {
    if (WORD_NUMBERS[tokens[i]] !== undefined) {
      return WORD_NUMBERS[tokens[i]];
    }
  }
  return 1;
}

export function analyzeMealDescription({
  queryText = '',
  foodName = '',
  category = 'lunch',
  portionSize = 'regular',
  foods = [],
}) {
  const combined = `${foodName ? `${foodName} ` : ''}${queryText}`.trim();
  const normalized = combined.toLowerCase();
  const portionFactor = PORTION_MULTIPLIERS[(portionSize || 'regular').toLowerCase()] || 1.0;

  // Split meal into phrases by commas, "and", "+", "&", "with"
  const clauses = normalized
    .split(/\s*(?:,|\+|&|\band\b|\bwith\b)\s*/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const items = [];
  const matchedLabels = new Set();

  for (const clause of clauses) {
    let bestMatch = null;
    let bestIdx = -1;
    let longestKw = 0;

    for (const entry of MEAL_LEXICON) {
      for (const kw of entry.keywords) {
        const regex = new RegExp(`\\b${kw.replace(/\s+/g, '\\s+')}\\b`, 'i');
        const m = regex.exec(clause);
        if (m && kw.length > longestKw) {
          bestMatch = entry;
          bestIdx = m.index;
          longestKw = kw.length;
        }
      }
    }

    if (bestMatch) {
      const qty = extractQuantityBefore(clause, bestIdx);
      const scale = qty * portionFactor;
      const key = `${bestMatch.label}-${qty}`;
      if (!matchedLabels.has(key)) {
        matchedLabels.add(key);
        items.push({
          name: bestMatch.label,
          quantity: qty,
          portionAssumption: `${qty} × ${bestMatch.unitName}${
            portionFactor !== 1 ? ` (${portionSize} portion)` : ''
          }`,
          calories: Math.round(bestMatch.calories * scale),
          carbohydrates: Number((bestMatch.carbohydrates * scale).toFixed(1)),
          protein: Number((bestMatch.protein * scale).toFixed(1)),
          fat: Number((bestMatch.fat * scale).toFixed(1)),
          fiber: Number((bestMatch.fiber * scale).toFixed(1)),
        });
      }
    }
  }

  // Also check if user entered an exact food name from DB that wasn't split cleanly
  if (items.length === 0 && foods.length > 0) {
    const dbMatch = foods.find(
      (f) =>
        normalized.includes(f.name.toLowerCase()) ||
        f.name.toLowerCase().includes(normalized)
    );
    if (dbMatch) {
      items.push({
        name: dbMatch.name,
        quantity: 1,
        portionAssumption: `${dbMatch.serving_size} (${portionSize})`,
        calories: Math.round(Number(dbMatch.calories) * portionFactor),
        carbohydrates: Number((Number(dbMatch.carbohydrates) * portionFactor).toFixed(1)),
        protein: Number((Number(dbMatch.protein) * portionFactor).toFixed(1)),
        fat: Number((Number(dbMatch.fat) * portionFactor).toFixed(1)),
        fiber: Number((Number(dbMatch.fiber) * portionFactor).toFixed(1)),
      });
    }
  }

  let matchedEstimate = true;
  if (items.length === 0) {
    matchedEstimate = false;
    const catDefaults = {
      breakfast: { cal: 230, carbs: 34, protein: 8, fat: 6, fiber: 4.5 },
      lunch: { cal: 330, carbs: 46, protein: 12, fat: 9, fiber: 6.5 },
      dinner: { cal: 290, carbs: 36, protein: 12, fat: 8, fiber: 6.0 },
      snacks: { cal: 135, carbs: 14, protein: 7, fat: 5, fiber: 3.2 },
    };
    const base = catDefaults[category] || catDefaults.lunch;
    items.push({
      name: combined || 'Custom mixed meal',
      quantity: 1,
      portionAssumption: `Standard ${category} mixed-plate estimate (${portionSize} portion)`,
      calories: Math.round(base.cal * portionFactor),
      carbohydrates: Number((base.carbs * portionFactor).toFixed(1)),
      protein: Number((base.protein * portionFactor).toFixed(1)),
      fat: Number((base.fat * portionFactor).toFixed(1)),
      fiber: Number((base.fiber * portionFactor).toFixed(1)),
    });
  }

  const totals = items.reduce(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      carbohydrates: Number((acc.carbohydrates + item.carbohydrates).toFixed(1)),
      protein: Number((acc.protein + item.protein).toFixed(1)),
      fat: Number((acc.fat + item.fat).toFixed(1)),
      fiber: Number((acc.fiber + item.fiber).toFixed(1)),
    }),
    { calories: 0, carbohydrates: 0, protein: 0, fat: 0, fiber: 0 }
  );

  const observations = [];
  if (totals.fiber >= 6) {
    observations.push('Strong dietary fiber contribution, which supports meal fullness and slower digestion.');
  } else {
    observations.push('Consider adding a small vegetable salad, sambar, or sautéed greens to boost meal fiber.');
  }
  if (totals.protein >= 12) {
    observations.push('Good protein balance to help keep energy steady after eating.');
  } else {
    observations.push('Pairing with dal, sprouts, curd, paneer, or eggs can raise total protein.');
  }

  return {
    query: combined,
    category,
    portionSize,
    matchedExactComponents: matchedEstimate,
    totals,
    items,
    portionAssumptions: items.map((i) => `${i.name}: ${i.portionAssumption}`),
    observations,
    sourceNote: NUTRITION_SOURCE_LABEL,
    disclaimer:
      'Values are approximate estimates based on standard Indian/USDA composition tables and vary with home ingredients, cooking oil/ghee, and exact portion weight.',
  };
}

/**
 * Generates a personalized 7-day Monday-Sunday meal plan from filtered library foods.
 */
export function generateWeeklyMealPlan({ foods = [], preferences = {}, readings = [] }) {
  const eligible = filterFoodsByPreferences(foods, preferences);
  const pool = eligible.length > 0 ? eligible : foods;
  const glucoseContext = analyzeGlucoseContext(readings);

  const byCategory = {
    breakfast: pool.filter((f) => f.category === 'breakfast'),
    lunch: pool.filter((f) => f.category === 'lunch'),
    snacks: pool.filter((f) => f.category === 'snacks'),
    dinner: pool.filter((f) => f.category === 'dinner'),
  };

  for (const cat of Object.keys(byCategory)) {
    if (byCategory[cat].length === 0) {
      byCategory[cat] = foods.filter((f) => f.category === cat);
    }
    byCategory[cat].sort(
      (a, b) =>
        scoreFoodForUser(b, preferences, glucoseContext) -
        scoreFoodForUser(a, preferences, glucoseContext)
    );
  }

  const pickMeal = (cat, dayIndex) => {
    const list = byCategory[cat];
    const chosen = list[dayIndex % list.length];
    return {
      food_id: chosen.id,
      slug: chosen.slug,
      food_name: chosen.name,
      category: chosen.category,
      image_url: chosen.image_url,
      calories: Number(chosen.calories),
      carbohydrates: Number(chosen.carbohydrates),
      protein: Number(chosen.protein),
      fat: Number(chosen.fat),
      fiber: Number(chosen.fiber),
      serving_size: chosen.serving_size,
      completed: false,
    };
  };

  const days = DAYS_OF_WEEK.map((day, idx) => ({
    day,
    meals: {
      breakfast: pickMeal('breakfast', idx),
      lunch: pickMeal('lunch', idx),
      snack: pickMeal('snacks', idx),
      dinner: pickMeal('dinner', idx),
    },
  }));

  return {
    days,
    generatedNote: glucoseContext.hasReadings
      ? `Tailored using your recent ${glucoseContext.recentCount}-reading pattern and ${
          preferences.diet_type || 'vegetarian'
        } preferences.`
      : `Tailored to your ${preferences.diet_type || 'vegetarian'} Indian cuisine preferences.`,
  };
}

export function computeWeeklyPlanOverview(planData) {
  const days = planData?.days || [];
  let totalMeals = 0;
  let completedMeals = 0;
  let sumCal = 0;
  let sumCarbs = 0;
  let sumProtein = 0;
  let sumFiber = 0;

  const dailySummary = days.map((d) => {
    const mealList = Object.values(d.meals || {});
    let dayCal = 0;
    let dayCarbs = 0;
    let dayProtein = 0;
    let dayFiber = 0;
    let dayDone = 0;

    for (const m of mealList) {
      if (!m) continue;
      totalMeals++;
      if (m.completed) {
        completedMeals++;
        dayDone++;
      }
      dayCal += Number(m.calories || 0);
      dayCarbs += Number(m.carbohydrates || 0);
      dayProtein += Number(m.protein || 0);
      dayFiber += Number(m.fiber || 0);
    }

    sumCal += dayCal;
    sumCarbs += dayCarbs;
    sumProtein += dayProtein;
    sumFiber += dayFiber;

    return {
      day: d.day.slice(0, 3),
      fullDay: d.day,
      calories: Math.round(dayCal),
      carbohydrates: Number(dayCarbs.toFixed(1)),
      protein: Number(dayProtein.toFixed(1)),
      fiber: Number(dayFiber.toFixed(1)),
      completedCount: dayDone,
    };
  });

  const dayCount = Math.max(1, days.length);
  return {
    totalMeals,
    completedMeals,
    completionPct: totalMeals ? Math.round((completedMeals / totalMeals) * 100) : 0,
    avgDailyCalories: Math.round(sumCal / dayCount),
    avgDailyCarbs: Number((sumCarbs / dayCount).toFixed(1)),
    avgDailyProtein: Number((sumProtein / dayCount).toFixed(1)),
    avgDailyFiber: Number((sumFiber / dayCount).toFixed(1)),
    dailySummary,
  };
}
