import express from 'express';
import { query } from '../db/index.js';
import { authMiddleware } from '../middleware/auth.js';
import { ensureFoodsSeeded } from '../db/seed.js';
import {
  generatePersonalizedNutrition,
  analyzeMealWithProvider,
  askAssistantWithProvider,
} from '../services/aiProvider.js';
import {
  filterFoodsByPreferences,
  generateWeeklyMealPlan,
  computeWeeklyPlanOverview,
} from '../services/nutritionEngine.js';

const router = express.Router();
router.use(authMiddleware);

const DEFAULT_PREFS = {
  diet_type: 'vegetarian',
  allergies: [],
  disliked_foods: [],
  preferred_cuisine: 'South Indian',
  meal_timings: {
    breakfast: '08:00',
    lunch: '13:00',
    snack: '17:00',
    dinner: '20:00',
  },
  nutrition_goals: ['Higher daily fiber', 'Consistent protein intake'],
  dietary_restrictions: '',
};

function formatFoodRow(row, favoriteSet = new Set()) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    image_url: row.image_url,
    calories: Number(row.calories),
    carbohydrates: Number(row.carbohydrates),
    protein: Number(row.protein),
    fat: Number(row.fat),
    fiber: Number(row.fiber),
    serving_size: row.serving_size,
    cuisine_type: row.cuisine_type,
    dietary_classification: row.dietary_classification,
    tags: row.tags || [],
    allergens: row.allergens || [],
    description: row.description,
    recipe_steps: row.recipe_steps || [],
    nutrition_source: row.nutrition_source,
    isFavorite: favoriteSet.has(row.id),
  };
}

async function getUserContext(userId) {
  await ensureFoodsSeeded();

  const [foodsRes, readingsRes, prefsRes, favRes] = await Promise.all([
    query('SELECT * FROM foods ORDER BY id ASC'),
    query(
      `SELECT id, TO_CHAR(date, 'YYYY-MM-DD') AS date, time_slot, glucose_value, recorded_at
       FROM readings
       WHERE user_id = $1
       ORDER BY date DESC, recorded_at DESC
       LIMIT 20`,
      [userId]
    ),
    query('SELECT * FROM user_nutrition_preferences WHERE user_id = $1', [userId]),
    query('SELECT food_id FROM user_favorites WHERE user_id = $1', [userId]),
  ]);

  const preferences = prefsRes.rows[0]
    ? {
        diet_type: prefsRes.rows[0].diet_type,
        allergies: prefsRes.rows[0].allergies || [],
        disliked_foods: prefsRes.rows[0].disliked_foods || [],
        preferred_cuisine: prefsRes.rows[0].preferred_cuisine,
        meal_timings: prefsRes.rows[0].meal_timings || DEFAULT_PREFS.meal_timings,
        nutrition_goals: prefsRes.rows[0].nutrition_goals || [],
        dietary_restrictions: prefsRes.rows[0].dietary_restrictions || '',
      }
    : DEFAULT_PREFS;

  const favoriteIds = new Set(favRes.rows.map((r) => r.food_id));

  return {
    foods: foodsRes.rows,
    readings: readingsRes.rows,
    preferences,
    favoriteIds,
  };
}

// GET /api/nutrition/food-library
router.get('/food-library', async (req, res, next) => {
  try {
    await ensureFoodsSeeded();
    const { category, diet, tag, search, favoritesOnly } = req.query;

    const [foodsRes, favRes] = await Promise.all([
      query('SELECT * FROM foods ORDER BY id ASC'),
      query('SELECT food_id FROM user_favorites WHERE user_id = $1', [req.user.id]),
    ]);

    const favoriteIds = new Set(favRes.rows.map((r) => r.food_id));
    let items = foodsRes.rows.map((r) => formatFoodRow(r, favoriteIds));

    if (category && category !== 'all') {
      items = items.filter((f) => f.category === String(category).toLowerCase());
    }

    if (diet && diet !== 'all') {
      const targetDiet = String(diet).toLowerCase();
      if (targetDiet === 'vegetarian') {
        items = items.filter(
          (f) => f.dietary_classification === 'vegetarian' || f.dietary_classification === 'vegan'
        );
      } else {
        items = items.filter((f) => f.dietary_classification === targetDiet);
      }
    }

    if (tag && tag !== 'all') {
      const t = String(tag).toLowerCase();
      items = items.filter((f) => (f.tags || []).includes(t));
    }

    if (favoritesOnly === 'true') {
      items = items.filter((f) => f.isFavorite);
    }

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      items = items.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          f.cuisine_type.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q)
      );
    }

    return res.json({
      foods: items,
      total: items.length,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/nutrition/recommendations
router.post('/recommendations', async (req, res, next) => {
  try {
    const { category = null, rotationSeed = 0 } = req.body || {};
    const validCategories = new Set(['breakfast', 'lunch', 'dinner', 'snacks']);
    const requestedCategory =
      category && validCategories.has(String(category).toLowerCase())
        ? String(category).toLowerCase()
        : null;

    const { foods, readings, preferences, favoriteIds } = await getUserContext(req.user.id);

    const insights = await generatePersonalizedNutrition({
      foods,
      readings,
      preferences,
      favoriteIds,
      requestedCategory,
      rotationSeed: Number(rotationSeed) || 0,
    });

    return res.json({
      ...insights,
      preferences,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/nutrition/analyze-meal
router.post('/analyze-meal', async (req, res, next) => {
  try {
    const {
      queryText = '',
      foodName = '',
      category = 'lunch',
      portionSize = 'regular',
    } = req.body || {};

    const combined = `${String(foodName || '').trim()} ${String(queryText || '').trim()}`.trim();
    if (!combined || combined.length < 2) {
      return res.status(400).json({
        error: 'Please enter a meal description or food name to analyze.',
      });
    }
    if (combined.length > 500) {
      return res.status(400).json({
        error: 'Meal description must be under 500 characters.',
      });
    }

    await ensureFoodsSeeded();
    const foodsRes = await query('SELECT * FROM foods ORDER BY id ASC');

    const analysis = await analyzeMealWithProvider({
      queryText: String(queryText || '').trim(),
      foodName: String(foodName || '').trim(),
      category: String(category || 'lunch').toLowerCase(),
      portionSize: String(portionSize || 'regular').toLowerCase(),
      foods: foodsRes.rows,
    });

    await query(
      `INSERT INTO meal_analyses (user_id, query_text, category, portion_note, result_json)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.user.id, combined, analysis.category, analysis.portionSize, JSON.stringify(analysis)]
    );

    return res.json({ analysis });
  } catch (err) {
    return next(err);
  }
});

// GET /api/nutrition/analyze-meal/history
router.get('/analyze-meal/history', async (req, res, next) => {
  try {
    const histRes = await query(
      `SELECT id, query_text, category, portion_note, result_json, created_at
       FROM meal_analyses
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 6`,
      [req.user.id]
    );
    return res.json({ history: histRes.rows });
  } catch (err) {
    return next(err);
  }
});

// GET /api/nutrition/meal-plan
router.get('/meal-plan', async (req, res, next) => {
  try {
    const { foods, readings, preferences } = await getUserContext(req.user.id);

    const existingRes = await query(
      `SELECT id, user_id, week_label, plan_data, created_at, updated_at
       FROM meal_plans
       WHERE user_id = $1
       ORDER BY updated_at DESC
       LIMIT 1`,
      [req.user.id]
    );

    let planRow = existingRes.rows[0];
    if (!planRow) {
      const generated = generateWeeklyMealPlan({ foods, preferences, readings });
      const insertRes = await query(
        `INSERT INTO meal_plans (user_id, week_label, plan_data)
         VALUES ($1, $2, $3)
         RETURNING id, user_id, week_label, plan_data, created_at, updated_at`,
        [req.user.id, 'Weekly Balanced Indian Plan', JSON.stringify(generated)]
      );
      planRow = insertRes.rows[0];
    }

    const overview = computeWeeklyPlanOverview(planRow.plan_data);
    return res.json({ plan: planRow, overview });
  } catch (err) {
    return next(err);
  }
});

// POST /api/nutrition/meal-plan/generate
router.post('/meal-plan/generate', async (req, res, next) => {
  try {
    const { foods, readings, preferences } = await getUserContext(req.user.id);
    const generated = generateWeeklyMealPlan({ foods, preferences, readings });
    const weekLabel = req.body?.week_label || 'Weekly Balanced Indian Plan';

    const existingRes = await query(
      'SELECT id FROM meal_plans WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1',
      [req.user.id]
    );

    let savedRow;
    if (existingRes.rows.length > 0) {
      const upd = await query(
        `UPDATE meal_plans
         SET week_label = $1, plan_data = $2, updated_at = NOW()
         WHERE id = $3 AND user_id = $4
         RETURNING id, user_id, week_label, plan_data, created_at, updated_at`,
        [weekLabel, JSON.stringify(generated), existingRes.rows[0].id, req.user.id]
      );
      savedRow = upd.rows[0];
    } else {
      const ins = await query(
        `INSERT INTO meal_plans (user_id, week_label, plan_data)
         VALUES ($1, $2, $3)
         RETURNING id, user_id, week_label, plan_data, created_at, updated_at`,
        [req.user.id, weekLabel, JSON.stringify(generated)]
      );
      savedRow = ins.rows[0];
    }

    const overview = computeWeeklyPlanOverview(savedRow.plan_data);
    return res.json({
      plan: savedRow,
      overview,
      message: 'Personalized 7-day meal plan generated.',
    });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/nutrition/meal-plan (update whole plan or perform slot action: toggle_complete, replace, regenerate)
router.put('/meal-plan', async (req, res, next) => {
  try {
    const { foods, preferences } = await getUserContext(req.user.id);
    const existingRes = await query(
      `SELECT id, week_label, plan_data
       FROM meal_plans
       WHERE user_id = $1
       ORDER BY updated_at DESC
       LIMIT 1`,
      [req.user.id]
    );

    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Meal plan not found.' });
    }

    const currentPlan = existingRes.rows[0];
    let nextData = currentPlan.plan_data;
    const { action, dayIndex, mealSlot, foodId, plan_data, week_label } = req.body || {};

    if (plan_data && Array.isArray(plan_data.days)) {
      nextData = plan_data;
    } else if (action) {
      const idx = Number(dayIndex);
      const validSlots = new Set(['breakfast', 'lunch', 'snack', 'dinner']);
      if (
        !Number.isInteger(idx) ||
        idx < 0 ||
        idx >= (nextData.days || []).length ||
        !validSlots.has(mealSlot)
      ) {
        return res.status(400).json({ error: 'Invalid day index or meal slot.' });
      }

      const daysCopy = nextData.days.map((d, i) =>
        i === idx
          ? {
              ...d,
              meals: { ...d.meals },
            }
          : d
      );

      const currentSlotMeal = daysCopy[idx].meals[mealSlot];

      if (action === 'toggle_complete') {
        daysCopy[idx].meals[mealSlot] = {
          ...currentSlotMeal,
          completed: !currentSlotMeal?.completed,
        };
      } else if (action === 'replace') {
        const chosenFood = foods.find((f) => f.id === Number(foodId));
        if (!chosenFood) {
          return res.status(404).json({ error: 'Selected replacement food not found.' });
        }
        daysCopy[idx].meals[mealSlot] = {
          food_id: chosenFood.id,
          slug: chosenFood.slug,
          food_name: chosenFood.name,
          category: chosenFood.category,
          image_url: chosenFood.image_url,
          calories: Number(chosenFood.calories),
          carbohydrates: Number(chosenFood.carbohydrates),
          protein: Number(chosenFood.protein),
          fat: Number(chosenFood.fat),
          fiber: Number(chosenFood.fiber),
          serving_size: chosenFood.serving_size,
          completed: false,
        };
      } else if (action === 'regenerate') {
        const targetCategory = mealSlot === 'snack' ? 'snacks' : mealSlot;
        const eligible = filterFoodsByPreferences(foods, preferences).filter(
          (f) => f.category === targetCategory
        );
        const candidates =
          eligible.length > 0
            ? eligible
            : foods.filter((f) => f.category === targetCategory);
        const alternatives = candidates.filter(
          (f) => f.id !== currentSlotMeal?.food_id
        );
        const pool = alternatives.length > 0 ? alternatives : candidates;
        const pick = pool[Math.floor(Math.random() * pool.length)];

        daysCopy[idx].meals[mealSlot] = {
          food_id: pick.id,
          slug: pick.slug,
          food_name: pick.name,
          category: pick.category,
          image_url: pick.image_url,
          calories: Number(pick.calories),
          carbohydrates: Number(pick.carbohydrates),
          protein: Number(pick.protein),
          fat: Number(pick.fat),
          fiber: Number(pick.fiber),
          serving_size: pick.serving_size,
          completed: false,
        };
      } else {
        return res.status(400).json({ error: 'Unsupported meal plan action.' });
      }

      nextData = { ...nextData, days: daysCopy };
    }

    const updatedRes = await query(
      `UPDATE meal_plans
       SET week_label = $1, plan_data = $2, updated_at = NOW()
       WHERE id = $3 AND user_id = $4
       RETURNING id, user_id, week_label, plan_data, created_at, updated_at`,
      [
        week_label || currentPlan.week_label,
        JSON.stringify(nextData),
        currentPlan.id,
        req.user.id,
      ]
    );

    const overview = computeWeeklyPlanOverview(updatedRes.rows[0].plan_data);
    return res.json({
      plan: updatedRes.rows[0],
      overview,
      message: 'Meal plan saved.',
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/nutrition/favorites
router.get('/favorites', async (req, res, next) => {
  try {
    await ensureFoodsSeeded();
    const resRows = await query(
      `SELECT f.*
       FROM user_favorites uf
       JOIN foods f ON f.id = uf.food_id
       WHERE uf.user_id = $1
       ORDER BY uf.created_at DESC`,
      [req.user.id]
    );
    const favSet = new Set(resRows.rows.map((r) => r.id));
    return res.json({
      favorites: resRows.rows.map((r) => formatFoodRow(r, favSet)),
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/nutrition/favorites (toggle favorite for authenticated user)
router.post('/favorites', async (req, res, next) => {
  try {
    const rawId = req.body?.foodId ?? req.body?.food_id;
    const foodId = Number(rawId);
    if (!Number.isInteger(foodId) || foodId <= 0) {
      return res.status(400).json({ error: 'Valid foodId is required.' });
    }

    await ensureFoodsSeeded();
    const foodCheck = await query('SELECT id, name FROM foods WHERE id = $1', [foodId]);
    if (foodCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Food item not found.' });
    }

    const existing = await query(
      'SELECT id FROM user_favorites WHERE user_id = $1 AND food_id = $2',
      [req.user.id, foodId]
    );

    let isFavorite;
    if (existing.rows.length > 0) {
      await query('DELETE FROM user_favorites WHERE user_id = $1 AND food_id = $2', [
        req.user.id,
        foodId,
      ]);
      isFavorite = false;
    } else {
      await query(
        'INSERT INTO user_favorites (user_id, food_id) VALUES ($1, $2)',
        [req.user.id, foodId]
      );
      isFavorite = true;
    }

    const countRes = await query(
      'SELECT COUNT(*)::int AS total FROM user_favorites WHERE user_id = $1',
      [req.user.id]
    );

    return res.json({
      foodId,
      isFavorite,
      favoritesCount: Number(countRes.rows[0]?.total || 0),
      message: isFavorite
        ? `${foodCheck.rows[0].name} saved to favorites.`
        : `${foodCheck.rows[0].name} removed from favorites.`,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/nutrition/preferences
router.get('/preferences', async (req, res, next) => {
  try {
    const resPrefs = await query(
      'SELECT * FROM user_nutrition_preferences WHERE user_id = $1',
      [req.user.id]
    );
    const prefs = resPrefs.rows[0] || DEFAULT_PREFS;
    return res.json({ preferences: prefs });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/nutrition/preferences
router.put('/preferences', async (req, res, next) => {
  try {
    const {
      diet_type = 'vegetarian',
      allergies = [],
      disliked_foods = [],
      preferred_cuisine = 'South Indian',
      meal_timings = DEFAULT_PREFS.meal_timings,
      nutrition_goals = [],
      dietary_restrictions = '',
    } = req.body || {};

    const validDiets = new Set(['vegetarian', 'non_vegetarian', 'vegan']);
    if (!validDiets.has(String(diet_type).toLowerCase())) {
      return res.status(400).json({ error: 'Invalid diet preference selected.' });
    }

    const cleanArray = (arr) =>
      (Array.isArray(arr) ? arr : String(arr || '').split(','))
        .map((s) => String(s).trim())
        .filter(Boolean)
        .slice(0, 20);

    const cleanAllergies = cleanArray(allergies);
    const cleanDislikes = cleanArray(disliked_foods);
    const cleanGoals = cleanArray(nutrition_goals);
    const cleanCuisine = String(preferred_cuisine || 'South Indian').trim().slice(0, 80);
    const cleanRestrictions = String(dietary_restrictions || '').trim().slice(0, 300);

    const upsert = await query(
      `INSERT INTO user_nutrition_preferences
        (user_id, diet_type, allergies, disliked_foods, preferred_cuisine, meal_timings, nutrition_goals, dietary_restrictions, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         diet_type = EXCLUDED.diet_type,
         allergies = EXCLUDED.allergies,
         disliked_foods = EXCLUDED.disliked_foods,
         preferred_cuisine = EXCLUDED.preferred_cuisine,
         meal_timings = EXCLUDED.meal_timings,
         nutrition_goals = EXCLUDED.nutrition_goals,
         dietary_restrictions = EXCLUDED.dietary_restrictions,
         updated_at = NOW()
       RETURNING *`,
      [
        req.user.id,
        String(diet_type).toLowerCase(),
        cleanAllergies,
        cleanDislikes,
        cleanCuisine,
        JSON.stringify(meal_timings || DEFAULT_PREFS.meal_timings),
        cleanGoals,
        cleanRestrictions,
      ]
    );

    return res.json({
      preferences: upsert.rows[0],
      message: 'Nutrition preferences updated successfully.',
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/nutrition/dashboard-summary
router.get('/dashboard-summary', async (req, res, next) => {
  try {
    const { foods, readings, preferences, favoriteIds } = await getUserContext(req.user.id);
    const insights = await generatePersonalizedNutrition({
      foods,
      readings,
      preferences,
      favoriteIds,
    });

    const [favRows, planRes] = await Promise.all([
      query(
        `SELECT f.*
         FROM user_favorites uf
         JOIN foods f ON f.id = uf.food_id
         WHERE uf.user_id = $1
         ORDER BY uf.created_at DESC
         LIMIT 4`,
        [req.user.id]
      ),
      query(
        'SELECT id, week_label, plan_data FROM meal_plans WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1',
        [req.user.id]
      ),
    ]);

    let planOverview = null;
    if (planRes.rows[0]) {
      planOverview = computeWeeklyPlanOverview(planRes.rows[0].plan_data);
    } else {
      const initialPlan = generateWeeklyMealPlan({ foods, preferences, readings });
      await query(
        'INSERT INTO meal_plans (user_id, week_label, plan_data) VALUES ($1, $2, $3)',
        [req.user.id, 'Weekly Balanced Indian Plan', JSON.stringify(initialPlan)]
      );
      planOverview = computeWeeklyPlanOverview(initialPlan);
    }

    return res.json({
      latestReading: insights.glucoseContext.latestReading,
      glucoseContext: insights.glucoseContext,
      safetyNotice: insights.safetyNotice,
      nextMealCategory: insights.targetCategory,
      recommendedFoods: insights.recommendedFoods.slice(0, 3),
      savedMeals: favRows.rows.map((r) => formatFoodRow(r, favoriteIds)),
      savedCount: favoriteIds.size,
      weeklyOverview: planOverview,
      disclaimer: insights.disclaimer,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/nutrition/ask (Multilingual voice/text glucose & nutrition assistant)
router.post('/ask', async (req, res, next) => {
  try {
    const {
      question = '',
      language = 'auto',
      readingContext = null,
    } = req.body || {};

    const cleanQuestion = String(question || '').trim();
    if (cleanQuestion.length < 2) {
      return res.status(400).json({
        error: 'Please speak or type a question about your glucose or meals.',
      });
    }
    if (cleanQuestion.length > 600) {
      return res.status(400).json({
        error: 'Question must be under 600 characters.',
      });
    }

    const { foods, readings, preferences, favoriteIds } = await getUserContext(req.user.id);

    const reply = await askAssistantWithProvider({
      question: cleanQuestion,
      preferredLanguage: language,
      foods,
      readings,
      preferences,
      favoriteIds,
      readingContext,
    });

    await query(
      `INSERT INTO assistant_messages (user_id, role, language, message_text, metadata)
       VALUES ($1, 'user', $2, $3, $4)`,
      [
        req.user.id,
        reply.language,
        cleanQuestion,
        JSON.stringify({ readingContext: readingContext || null }),
      ]
    );

    const savedBot = await query(
      `INSERT INTO assistant_messages (user_id, role, language, message_text, metadata)
       VALUES ($1, 'assistant', $2, $3, $4)
       RETURNING id, created_at`,
      [
        req.user.id,
        reply.language,
        reply.answer,
        JSON.stringify({
          bcp47: reply.bcp47,
          languageName: reply.languageName,
          disclaimer: reply.disclaimer,
          safetyNotice: reply.safetyNotice,
          recommendedFoods: reply.recommendedFoods,
          readingSnapshot: reply.readingSnapshot,
        }),
      ]
    );

    return res.json({
      messageId: savedBot.rows[0]?.id,
      createdAt: savedBot.rows[0]?.created_at,
      ...reply,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/nutrition/ask/history
router.get('/ask/history', async (req, res, next) => {
  try {
    const resRows = await query(
      `SELECT id, role, language, message_text, metadata, created_at
       FROM assistant_messages
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 20`,
      [req.user.id]
    );
    return res.json({
      messages: resRows.rows.reverse(),
    });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/nutrition/ask/history
router.delete('/ask/history', async (req, res, next) => {
  try {
    await query('DELETE FROM assistant_messages WHERE user_id = $1', [req.user.id]);
    return res.json({ message: 'Conversation cleared.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
