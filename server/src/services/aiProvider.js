import { env } from '../config/env.js';
import {
  buildRuleBasedRecommendations,
  analyzeMealDescription,
  filterFoodsByPreferences,
} from './nutritionEngine.js';
import { buildRuleBasedMultilingualReply } from './multilingualAssistant.js';

function resolveProvider() {
  if (env.aiProvider === 'fallback' || !env.aiApiKey) {
    return 'fallback';
  }
  if (env.aiProvider === 'openai' || env.aiProvider === 'gemini') {
    return env.aiProvider;
  }
  // Auto-detect based on key prefix
  if (env.aiApiKey.startsWith('AIza')) return 'gemini';
  return 'openai';
}

async function callOpenAIJson({ systemPrompt, userPrompt }) {
  const baseUrl = env.aiBaseUrl || 'https://api.openai.com/v1';
  const model = env.aiModel || 'gpt-4o-mini';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.aiApiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`OpenAI API responded with status ${res.status}`);
    }

    const json = await res.json();
    const content = json?.choices?.[0]?.message?.content;
    return content ? JSON.parse(content) : null;
  } finally {
    clearTimeout(timeout);
  }
}

async function callGeminiJson({ systemPrompt, userPrompt }) {
  const model = env.aiModel || 'gemini-2.0-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    env.aiApiKey
  )}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json',
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Gemini API responded with status ${res.status}`);
    }

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? JSON.parse(text) : null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Generates personalized nutrition recommendations using the configured AI provider
 * with strict DB-grounded nutritional values and automatic rule-based fallback.
 */
export async function generatePersonalizedNutrition({
  foods,
  readings,
  preferences,
  favoriteIds,
  requestedCategory = null,
  rotationSeed = 0,
}) {
  // Always compute baseline safe, DB-verified structure first
  const baseline = buildRuleBasedRecommendations({
    foods,
    readings,
    preferences,
    favoriteIds,
    requestedCategory,
    rotationSeed,
  });

  const provider = resolveProvider();
  if (provider === 'fallback') {
    return baseline;
  }

  try {
    const eligible = filterFoodsByPreferences(foods, preferences);
    const catalogSummary = eligible.map((f) => ({
      slug: f.slug,
      name: f.name,
      category: f.category,
      calories: f.calories,
      carbs: f.carbohydrates,
      protein: f.protein,
      fiber: f.fiber,
    }));

    const sanitizedReadings = readings.slice(0, 10).map((r) => ({
      date: r.date,
      time_slot: r.time_slot,
      glucose_value: r.glucose_value,
    }));

    const systemPrompt = [
      'You are Sweety, a calm, supportive nutrition assistant for diabetes self-management.',
      'STRICT RULES:',
      '1. NEVER diagnose diabetes, change medication, or prescribe medical treatment.',
      '2. NEVER claim any food will lower blood glucose or label readings safe/dangerous.',
      '3. NEVER base advice on a single glucose reading alone — consider trends and preferences.',
      '4. Only recommend food slugs present in the provided verified catalog.',
      'Return valid JSON with keys: contextSummary (string), recommendedSlugs (array of up to 4 slugs), reasonsBySlug (object mapping slug->short why string), balancedMealSuggestions (array of 3 strings), hydrationReminders (array of 2 strings), portionAwarenessTips (array of 3 strings).',
    ].join(' ');

    const userPrompt = JSON.stringify({
      recentReadings: sanitizedReadings,
      preferences: {
        diet_type: preferences.diet_type,
        allergies: preferences.allergies,
        disliked_foods: preferences.disliked_foods,
        preferred_cuisine: preferences.preferred_cuisine,
        nutrition_goals: preferences.nutrition_goals,
      },
      targetCategory: baseline.targetCategory,
      verifiedCatalog: catalogSummary,
    });

    const aiJson =
      provider === 'gemini'
        ? await callGeminiJson({ systemPrompt, userPrompt })
        : await callOpenAIJson({ systemPrompt, userPrompt });

    if (!aiJson || !Array.isArray(aiJson.recommendedSlugs)) {
      return baseline;
    }

    const bySlug = new Map(eligible.map((f) => [f.slug, f]));
    const picked = aiJson.recommendedSlugs
      .map((slug) => bySlug.get(slug))
      .filter(Boolean)
      .slice(0, 4);

    if (picked.length > 0) {
      baseline.recommendedFoods = picked.map((f) => ({
        ...f,
        calories: Number(f.calories),
        carbohydrates: Number(f.carbohydrates),
        protein: Number(f.protein),
        fat: Number(f.fat),
        fiber: Number(f.fiber),
        isFavorite: favoriteIds.has(f.id),
        shortExplanation: f.description,
        whySuggested:
          aiJson.reasonsBySlug?.[f.slug] ||
          `Fits your ${preferences.diet_type || 'balanced'} preferences with ${f.fiber}g fiber.`,
      }));
    }

    if (typeof aiJson.contextSummary === 'string' && aiJson.contextSummary.trim()) {
      baseline.glucoseContext.contextMessage = aiJson.contextSummary.trim();
    }
    if (Array.isArray(aiJson.balancedMealSuggestions) && aiJson.balancedMealSuggestions.length > 0) {
      baseline.balancedMealSuggestions = aiJson.balancedMealSuggestions.slice(0, 3);
    }
    if (Array.isArray(aiJson.hydrationReminders) && aiJson.hydrationReminders.length > 0) {
      baseline.hydrationReminders = aiJson.hydrationReminders.slice(0, 2);
    }
    if (Array.isArray(aiJson.portionAwarenessTips) && aiJson.portionAwarenessTips.length > 0) {
      baseline.portionAwarenessTips = aiJson.portionAwarenessTips.slice(0, 3);
    }

    baseline.provider = provider;
    return baseline;
  } catch (err) {
    console.warn(`[Sweety AI] Provider '${provider}' unavailable, using rule-based fallback:`, err.message);
    return baseline;
  }
}

export async function analyzeMealWithProvider({
  queryText,
  foodName,
  category,
  portionSize,
  foods,
}) {
  // Always compute grounded rule-based composition breakdown first
  const baseline = analyzeMealDescription({
    queryText,
    foodName,
    category,
    portionSize,
    foods,
  });

  const provider = resolveProvider();
  if (provider === 'fallback' || baseline.matchedExactComponents) {
    return baseline;
  }

  // If user enters an unfamiliar meal and an AI provider is configured, enrich observations only
  try {
    const systemPrompt =
      'You are a careful nutrition estimator. Provide 2 concise neutral nutrition observations (JSON {"observations": ["...", "..."]}) without making medical claims or promising glucose lowering.';
    const userPrompt = `Meal: ${queryText} (${category}, ${portionSize} portion).`;
    const aiJson =
      provider === 'gemini'
        ? await callGeminiJson({ systemPrompt, userPrompt })
        : await callOpenAIJson({ systemPrompt, userPrompt });
    if (Array.isArray(aiJson?.observations) && aiJson.observations.length > 0) {
      baseline.observations = aiJson.observations.slice(0, 3);
    }
  } catch {
    // Keep rule-based observations on fallback
  }

  return baseline;
}

export async function askAssistantWithProvider({
  question,
  preferredLanguage = 'auto',
  foods,
  readings,
  preferences,
  favoriteIds,
  readingContext = null,
}) {
  const baseline = buildRuleBasedMultilingualReply({
    question,
    preferredLanguage,
    foods,
    readings,
    preferences,
    favoriteIds,
    readingContext,
  });

  const provider = resolveProvider();
  if (provider === 'fallback') {
    return baseline;
  }

  try {
    const eligible = filterFoodsByPreferences(foods, preferences);
    const catalogSummary = eligible.map((f) => ({
      slug: f.slug,
      name: f.name,
      category: f.category,
      calories: f.calories,
      carbs: f.carbohydrates,
      protein: f.protein,
      fiber: f.fiber,
      serving_size: f.serving_size,
    }));

    const sanitizedReadings = readings.slice(0, 10).map((r) => ({
      date: r.date,
      time_slot: r.time_slot,
      glucose_value: r.glucose_value,
    }));

    const systemPrompt = [
      'You are Sweety, a warm, helpful multilingual glucose & nutrition companion.',
      `CRITICAL: Reply ENTIRELY in the exact language of the user's question (${baseline.languageName}, code: ${baseline.language}).`,
      'STRICT RULES:',
      '1. Never diagnose diabetes, adjust medication, or prescribe treatment.',
      '2. Never claim any food lowers blood glucose or label a reading safe/dangerous on generic ranges.',
      '3. Never base medical/dietary decisions on a single reading alone; contextualize recent patterns + preferences.',
      '4. If any recent reading is <70 or >=250 mg/dL, advise following their clinician care plan and urgent care for suspected hypoglycemia.',
      '5. Only reference foods from verifiedCatalog.',
      'Return JSON: {"answer": "...", "recommendedSlugs": ["..."]}.',
    ].join(' ');

    const userPrompt = JSON.stringify({
      question,
      readingContext,
      recentReadings: sanitizedReadings,
      preferences: {
        diet_type: preferences.diet_type,
        allergies: preferences.allergies,
        disliked_foods: preferences.disliked_foods,
        nutrition_goals: preferences.nutrition_goals,
      },
      verifiedCatalog: catalogSummary,
    });

    const aiJson =
      provider === 'gemini'
        ? await callGeminiJson({ systemPrompt, userPrompt })
        : await callOpenAIJson({ systemPrompt, userPrompt });

    if (aiJson && typeof aiJson.answer === 'string' && aiJson.answer.trim()) {
      baseline.answer = aiJson.answer.trim();
      baseline.provider = provider;

      if (Array.isArray(aiJson.recommendedSlugs)) {
        const bySlug = new Map(eligible.map((f) => [f.slug, f]));
        const picked = aiJson.recommendedSlugs
          .map((s) => bySlug.get(s))
          .filter(Boolean)
          .slice(0, 3)
          .map((f) => ({
            ...f,
            calories: Number(f.calories),
            carbohydrates: Number(f.carbohydrates),
            protein: Number(f.protein),
            fat: Number(f.fat),
            fiber: Number(f.fiber),
            isFavorite: favoriteIds.has(f.id),
          }));
        if (picked.length > 0) baseline.recommendedFoods = picked;
      }
    }
  } catch (err) {
    console.warn(`[Sweety AI] Multilingual provider '${provider}' fallback:`, err.message);
  }

  return baseline;
}
