import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  Sparkles,
  RefreshCw,
  Droplets,
  AlertTriangle,
  Info,
  Salad,
  ShieldAlert,
  GlassWater,
  Scale,
  Dumbbell,
  Wheat,
  ScanSearch,
  Loader2,
  SlidersHorizontal,
  Mic,
} from 'lucide-react';
import api, { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useNavTransition } from '../context/NavTransitionContext';
import FoodCard from '../components/FoodCard';
import RecipeModal from '../components/RecipeModal';
import ReadingModal from '../components/ReadingModal';
import MultilingualAssistant from '../components/MultilingualAssistant';
import { HealthyRibbonBackdrop } from '../components/SweetyBrand';
import { formatReadableDate, formatTimeRecorded } from '../utils/date';
import './AINutritionPage.css';

const CATEGORY_OPTIONS = [
  { key: 'auto', label: 'Smart Next Meal' },
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snacks', label: 'Snacks' },
];

const MEAL_PRESETS = [
  '2 idlis and one bowl of sambar',
  '2 chapatis with dal and curd',
  '1 cup millet rice and sambar',
  'Grilled paneer with vegetables',
];

const CHART_COLORS = ['#5278F5', '#127B57', '#8290A8', '#202B45'];

export default function AINutritionPage({ initialSection = 'recommendations' }) {
  const { showToast } = useToast();
  const { registerAddHandler } = useNavTransition();

  useEffect(() => registerAddHandler(() => setReadingModalOpen(true)), [registerAddHandler]);

  const [activeMode, setActiveMode] = useState(initialSection);
  const [selectedCategory, setSelectedCategory] = useState('auto');
  const [rotationSeed, setRotationSeed] = useState(0);
  const [insights, setInsights] = useState(null);
  const [loadingInsights, setLoadingInsights] = useState(true);
  const [regenerating, setRegenerating] = useState(false);

  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [readingModalOpen, setReadingModalOpen] = useState(false);

  // Smart Meal Analyzer state
  const [mealQuery, setMealQuery] = useState('2 idlis and one bowl of sambar');
  const [foodNameSearch, setFoodNameSearch] = useState('');
  const [analyzerCategory, setAnalyzerCategory] = useState('breakfast');
  const [portionSize, setPortionSize] = useState('regular');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [analysisHistory, setAnalysisHistory] = useState([]);

  useEffect(() => {
    setActiveMode(initialSection);
  }, [initialSection]);

  const fetchRecommendations = useCallback(
    async (categoryVal = selectedCategory, seedVal = rotationSeed, isRegen = false) => {
      if (isRegen) setRegenerating(true);
      else setLoadingInsights(true);

      try {
        const { data } = await api.post('/nutrition/recommendations', {
          category: categoryVal === 'auto' ? null : categoryVal,
          rotationSeed: seedVal,
        });
        setInsights(data);
      } catch (err) {
        showToast(extractApiError(err, 'Could not load nutrition recommendations.'), 'error');
      } finally {
        setLoadingInsights(false);
        setRegenerating(false);
      }
    },
    [selectedCategory, rotationSeed, showToast]
  );

  const fetchAnalyzerHistory = useCallback(async () => {
    try {
      const { data } = await api.get('/nutrition/analyze-meal/history');
      setAnalysisHistory(data.history || []);
      if (!analysisResult && data.history?.length > 0) {
        setAnalysisResult(data.history[0].result_json);
      }
    } catch {
      // Ignore optional history fetch errors
    }
  }, [analysisResult]);

  useEffect(() => {
    fetchRecommendations(selectedCategory, rotationSeed, false);
  }, [selectedCategory]);

  useEffect(() => {
    if (activeMode === 'analyzer') {
      fetchAnalyzerHistory();
    }
  }, [activeMode]);

  const handleGenerateNew = () => {
    const nextSeed = rotationSeed + 1;
    setRotationSeed(nextSeed);
    fetchRecommendations(selectedCategory, nextSeed, true);
    showToast('Generated updated meal suggestions from your profile & readings.', 'success');
  };

  const handleToggleFavorite = async (food) => {
    try {
      const { data } = await api.post('/nutrition/favorites', { foodId: food.id });
      showToast(data.message, 'success');
      setInsights((prev) =>
        prev
          ? {
              ...prev,
              recommendedFoods: prev.recommendedFoods.map((f) =>
                f.id === food.id ? { ...f, isFavorite: data.isFavorite } : f
              ),
            }
          : prev
      );
      if (selectedRecipe?.id === food.id) {
        setSelectedRecipe((prev) => ({ ...prev, isFavorite: data.isFavorite }));
      }
    } catch (err) {
      showToast(extractApiError(err, 'Failed to update favorites.'), 'error');
    }
  };

  const handleAnalyzeMeal = async (e) => {
    if (e) e.preventDefault();
    const combined = `${foodNameSearch.trim()} ${mealQuery.trim()}`.trim();
    if (combined.length < 2) {
      showToast('Please enter a meal description or food name.', 'error');
      return;
    }

    setAnalyzing(true);
    try {
      const { data } = await api.post('/nutrition/analyze-meal', {
        queryText: mealQuery,
        foodName: foodNameSearch,
        category: analyzerCategory,
        portionSize,
      });
      setAnalysisResult(data.analysis);
      showToast('Meal nutrition breakdown ready!', 'success');
      fetchAnalyzerHistory();
    } catch (err) {
      showToast(extractApiError(err, 'Could not analyze meal.'), 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const latestReading = insights?.glucoseContext?.latestReading;
  const safetyNotice = insights?.safetyNotice;

  const macroChartData = analysisResult
    ? [
        { name: 'Carbs (g)', value: Number(analysisResult.totals.carbohydrates) },
        { name: 'Protein (g)', value: Number(analysisResult.totals.protein) },
        { name: 'Fiber (g)', value: Number(analysisResult.totals.fiber) },
        { name: 'Fat (g)', value: Number(analysisResult.totals.fat) },
      ]
    : [];

  return (
    <>
      <div className="page-stack">
        {/* Top Hero Banner (HealthyTogether Dark Hero + Flowing Ribbon) */}
        <section className="ai-hero-shell ht-dark-surface">
          <HealthyRibbonBackdrop idPrefix="aiNutritionHero" />
          <div style={{ position: 'relative', zIndex: 2 }}>
            <span
              className="pill"
              style={{
                background: '#E5F2FF',
                color: '#202B45',
                marginBottom: 10,
              }}
            >
              <Sparkles size={13} color="#5278F5" />
              AI Nutrition Companion
            </span>
            <h2 className="page-heading" style={{ fontSize: 32 }}>
              Your <span className="ht-gradient-text">Nutrition Assistant</span>
            </h2>
            <p className="page-subheading" style={{ color: 'var(--text-body)', fontSize: 15 }}>
              Smart food choices, guided by your health journey.
            </p>
          </div>

          <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div className="ai-latest-pill">
              <span
                className="summary-icon-badge"
                style={{ background: '#E5F2FF', color: '#5278F5' }}
              >
                <Droplets size={18} />
              </span>
              <div>
                <div style={{ fontSize: 11.5, color: '#8290A8', fontWeight: 600 }}>
                  Latest Reading
                </div>
                <div
                  className="num-tabular"
                  style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 800, color: '#202B45' }}
                >
                  {latestReading ? `${latestReading.glucose_value} mg/dL` : 'Not logged yet'}
                </div>
                {latestReading && (
                  <div style={{ fontSize: 11.5, color: '#8290A8' }}>
                    {formatReadableDate(latestReading.date)} ·{' '}
                    {formatTimeRecorded(latestReading.recorded_at)}
                  </div>
                )}
              </div>
            </div>

            <Link to="/settings" className="btn glass-dark btn-sm" style={{ color: '#202B45' }}>
              <SlidersHorizontal size={15} color="#5278F5" />
              Preferences
            </Link>
          </div>
        </section>

        {/* Mode Switcher: Recommendations vs Smart Meal Analyzer vs Ask Sweety Voice */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div className="ai-mode-switcher" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'recommendations'}
              className={`ai-mode-btn ${activeMode === 'recommendations' ? 'is-active' : ''}`}
              onClick={() => setActiveMode('recommendations')}
            >
              <Sparkles size={16} />
              <span>AI Meal Recommendations</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'analyzer'}
              className={`ai-mode-btn ${activeMode === 'analyzer' ? 'is-active' : ''}`}
              onClick={() => setActiveMode('analyzer')}
            >
              <ScanSearch size={16} />
              <span>Smart Meal Analyzer</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'assistant'}
              className={`ai-mode-btn ${activeMode === 'assistant' ? 'is-active' : ''}`}
              onClick={() => setActiveMode('assistant')}
            >
              <Mic size={16} />
              <span>Ask Sweety (Any Language)</span>
            </button>
          </div>

          {activeMode === 'recommendations' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleGenerateNew}
              disabled={regenerating || loadingInsights}
            >
              <RefreshCw size={15} className={regenerating ? 'animate-spin' : ''} />
              {regenerating ? 'Generating...' : 'Generate New Recommendations'}
            </button>
          )}
        </div>

        {/* Safety Guidance Banner */}
        {safetyNotice && (
          <div
            className="sweety-card"
            role="alert"
            style={{
              padding: '16px 20px',
              background: safetyNotice.level === 'urgent' ? '#fff4f5' : '#fffbeb',
              borderColor:
                safetyNotice.level === 'urgent'
                  ? 'rgba(224,79,95,0.35)'
                  : 'rgba(217,119,6,0.3)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 12,
            }}
          >
            <AlertTriangle
              size={20}
              color={safetyNotice.level === 'urgent' ? '#e04f5f' : '#d97706'}
              style={{ flexShrink: 0, marginTop: 2 }}
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: 14.5, color: 'var(--text-main)' }}>
                {safetyNotice.title}
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--text-body)', marginTop: 3 }}>
                {safetyNotice.message}
              </p>
            </div>
          </div>
        )}

        {activeMode === 'assistant' ? (
          <motion.section
            className="sweety-card magic-glass"
            style={{ padding: 26 }}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
          >
            <div style={{ marginBottom: 16 }}>
              <h3 className="section-title">Ask Sweety by Voice or Text (Any Language)</h3>
              <p className="section-sub">
                Speak or type in English, हिन्दी, తెలుగు, தமிழ், ಕನ್ನಡ, മലയാളം, Español, Français, or any language — Sweety listens, explains your reading context, and answers aloud in that language.
              </p>
            </div>
            <MultilingualAssistant
              readingContext={latestReading}
              compact={false}
            />
          </motion.section>
        ) : activeMode === 'recommendations' ? (
          <>
            {/* Meal Category Filter & Medical Disclaimer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div className="chart-filter-pills" role="group" aria-label="Meal focus">
                {CATEGORY_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={`filter-chip ${selectedCategory === opt.key ? 'is-active' : ''}`}
                    onClick={() => setSelectedCategory(opt.key)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {insights?.preferences && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <span className="pill pill-mint" style={{ textTransform: 'capitalize' }}>
                    Diet: {insights.preferences.diet_type?.replace('_', '-')}
                  </span>
                  {insights.preferences.allergies?.length > 0 && (
                    <span className="pill pill-neutral">
                      Excluding: {insights.preferences.allergies.join(', ')}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="disclaimer-banner">
              <Info size={16} color="#5278F5" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>General Nutrition Guidance:</strong>{' '}
                {insights?.disclaimer ||
                  'These are general nutrition suggestions, not medical advice.'}{' '}
                {insights?.glucoseContext?.contextMessage}
              </span>
            </div>

            {/* Recommended for your next meal */}
            <section>
              <div className="section-head">
                <div>
                  <h3 className="section-title">
                    Recommended for your next meal
                    {insights?.targetCategory ? ` · ${insights.targetCategory}` : ''}
                  </h3>
                  <p className="section-sub">
                    Indian whole-food options matched to your readings, dietary preference, and allergies
                  </p>
                </div>
              </div>

              {loadingInsights ? (
                <div className="ai-food-grid">
                  {[1, 2, 3, 4].map((k) => (
                    <div key={k} className="skeleton" style={{ height: 370, borderRadius: 24 }} />
                  ))}
                </div>
              ) : (
                <motion.div
                  className="ai-food-grid"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  {(insights?.recommendedFoods || []).map((food) => (
                    <FoodCard
                      key={food.id}
                      food={food}
                      onToggleFavorite={handleToggleFavorite}
                      onViewRecipe={setSelectedRecipe}
                    />
                  ))}
                </motion.div>
              )}
            </section>

            {/* Your AI Nutrition Insights */}
            {insights && !loadingInsights && (
              <section>
                <div className="section-head">
                  <div>
                    <h3 className="section-title">{insights.headline}</h3>
                    <p className="section-sub">{insights.subheadline}</p>
                  </div>
                </div>

                <div className="insights-bento">
                  {/* Balanced Meal Suggestions */}
                  <div className="sweety-card insight-panel">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span className="summary-icon-badge" style={{ background: '#E5F2FF', color: '#3558D4' }}>
                        <Salad size={18} />
                      </span>
                      <h4 style={{ fontSize: 16, fontWeight: 800 }}>Balanced Meal Suggestions</h4>
                    </div>
                    <ul className="insight-list">
                      {insights.balancedMealSuggestions.map((tip, i) => (
                        <li key={i} className="insight-list-item">
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Foods to Consider Limiting */}
                  <div className="sweety-card insight-panel">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span className="summary-icon-badge" style={{ background: '#E9E8FF', color: '#5278F5' }}>
                        <ShieldAlert size={18} />
                      </span>
                      <h4 style={{ fontSize: 16, fontWeight: 800 }}>Foods to Consider Limiting</h4>
                    </div>
                    <ul className="insight-list">
                      {insights.foodsToConsiderLimiting.map((item, i) => (
                        <li key={i} className="insight-list-item">
                          <strong style={{ color: 'var(--text-main)' }}>{item.name}:</strong>{' '}
                          {item.reason}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Protein-Rich Choices */}
                  <div className="sweety-card insight-panel">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span className="summary-icon-badge" style={{ background: '#E9E8FF', color: '#5A4ED8' }}>
                        <Dumbbell size={18} />
                      </span>
                      <h4 style={{ fontSize: 16, fontWeight: 800 }}>Protein-Rich Food Choices</h4>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {insights.proteinRichChoices.map((f) => (
                        <div key={f.id} className="mini-food-row">
                          <div className="mini-food-left">
                            <img src={f.image_url} alt={f.name} className="mini-food-img" />
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 13.5 }}>{f.name}</div>
                              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                                {f.serving_size}
                              </div>
                            </div>
                          </div>
                          <span className="pill pill-lavender num-tabular">
                            {f.protein}g protein
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Fiber-Rich Choices */}
                  <div className="sweety-card insight-panel">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span className="summary-icon-badge" style={{ background: '#DDF8EC', color: '#127B57' }}>
                        <Wheat size={18} />
                      </span>
                      <h4 style={{ fontSize: 16, fontWeight: 800 }}>Fiber-Rich Food Choices</h4>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {insights.fiberRichChoices.map((f) => (
                        <div key={f.id} className="mini-food-row">
                          <div className="mini-food-left">
                            <img src={f.image_url} alt={f.name} className="mini-food-img" />
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 13.5 }}>{f.name}</div>
                              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                                {f.serving_size}
                              </div>
                            </div>
                          </div>
                          <span className="pill pill-mint num-tabular">
                            {f.fiber}g fiber
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Hydration Reminders */}
                  <div className="sweety-card insight-panel">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span className="summary-icon-badge" style={{ background: '#E5F2FF', color: '#3558D4' }}>
                        <GlassWater size={18} />
                      </span>
                      <h4 style={{ fontSize: 16, fontWeight: 800 }}>Hydration Reminders</h4>
                    </div>
                    <ul className="insight-list">
                      {insights.hydrationReminders.map((tip, i) => (
                        <li key={i} className="insight-list-item">
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* General Portion-Awareness */}
                  <div className="sweety-card insight-panel">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span className="summary-icon-badge" style={{ background: '#DDF8EC', color: '#127B57' }}>
                        <Scale size={18} />
                      </span>
                      <h4 style={{ fontSize: 16, fontWeight: 800 }}>Portion-Awareness Suggestions</h4>
                    </div>
                    <ul className="insight-list">
                      {insights.portionAwarenessTips.map((tip, i) => (
                        <li key={i} className="insight-list-item">
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            )}
          </>
        ) : (
          /* ================= SMART MEAL ANALYZER ================= */
          <section className="analyzer-layout">
            <form className="sweety-card analyzer-form-card" onSubmit={handleAnalyzeMeal}>
              <div>
                <h3 className="section-title">Smart Meal Analyzer</h3>
                <p className="section-sub">
                  Describe your meal or pick a dish to inspect estimated calories, carbs, protein, fat, and fiber.
                </p>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="meal-desc-input">
                  Meal description
                </label>
                <textarea
                  id="meal-desc-input"
                  rows={3}
                  className="field-input"
                  placeholder="e.g. 2 idlis and one bowl of sambar"
                  value={mealQuery}
                  onChange={(e) => setMealQuery(e.target.value)}
                  style={{ resize: 'vertical' }}
                />
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 7 }}>
                  Quick examples:
                </div>
                <div className="preset-chips-row">
                  {MEAL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="filter-chip"
                      onClick={() => setMealQuery(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="food-search-input">
                  Optional food name / extra item
                </label>
                <input
                  id="food-search-input"
                  type="text"
                  className="field-input"
                  placeholder="e.g. Unsweetened curd, boiled egg..."
                  value={foodNameSearch}
                  onChange={(e) => setFoodNameSearch(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field-group">
                  <label className="field-label" htmlFor="analyzer-cat">
                    Food category
                  </label>
                  <select
                    id="analyzer-cat"
                    className="field-select"
                    value={analyzerCategory}
                    onChange={(e) => setAnalyzerCategory(e.target.value)}
                  >
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                    <option value="snacks">Snacks</option>
                  </select>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="analyzer-portion">
                    Portion size
                  </label>
                  <select
                    id="analyzer-portion"
                    className="field-select"
                    value={portionSize}
                    onChange={(e) => setPortionSize(e.target.value)}
                  >
                    <option value="small">Small (0.75×)</option>
                    <option value="regular">Regular (1×)</option>
                    <option value="large">Large (1.35×)</option>
                  </select>
                </div>
              </div>

              <button type="submit" className="btn btn-primary" disabled={analyzing}>
                {analyzing ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Analyzing meal...
                  </>
                ) : (
                  <>
                    <ScanSearch size={16} />
                    Analyze Meal Nutrition
                  </>
                )}
              </button>

              {analysisHistory.length > 0 && (
                <div style={{ paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>
                    Recent Analyses
                  </div>
                  <div className="preset-chips-row">
                    {analysisHistory.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className="filter-chip"
                        onClick={() => {
                          setMealQuery(h.query_text);
                          setAnalysisResult(h.result_json);
                        }}
                      >
                        {h.query_text}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </form>

            <div className="sweety-card analyzer-result-card">
              {analysisResult ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div>
                      <span className="pill pill-blue" style={{ marginBottom: 6 }}>
                        Estimated Breakdown
                      </span>
                      <h3 style={{ fontSize: 18, fontWeight: 800 }}>
                        {analysisResult.query}
                      </h3>
                    </div>
                    <span className="pill pill-neutral" style={{ textTransform: 'capitalize' }}>
                      {analysisResult.portionSize}
                    </span>
                  </div>

                  <div className="analyzer-macro-strip">
                    <div className="analyzer-macro-box">
                      <div className="analyzer-macro-num">{analysisResult.totals.calories}</div>
                      <div className="analyzer-macro-name">Calories</div>
                    </div>
                    <div className="analyzer-macro-box">
                      <div className="analyzer-macro-num">{analysisResult.totals.carbohydrates}g</div>
                      <div className="analyzer-macro-name">Carbs</div>
                    </div>
                    <div className="analyzer-macro-box">
                      <div className="analyzer-macro-num">{analysisResult.totals.protein}g</div>
                      <div className="analyzer-macro-name">Protein</div>
                    </div>
                    <div className="analyzer-macro-box">
                      <div className="analyzer-macro-num">{analysisResult.totals.fat}g</div>
                      <div className="analyzer-macro-name">Fat</div>
                    </div>
                    <div className="analyzer-macro-box">
                      <div className="analyzer-macro-num">{analysisResult.totals.fiber}g</div>
                      <div className="analyzer-macro-name">Fiber</div>
                    </div>
                  </div>

                  {/* Nutrition Breakdown Chart */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'center' }}>
                    <div style={{ height: 190 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={macroChartData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={46}
                            outerRadius={72}
                            paddingAngle={3}
                          >
                            {macroChartData.map((_, index) => (
                              <Cell
                                key={index}
                                fill={CHART_COLORS[index % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <RechartsTooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    <div style={{ height: 190 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={macroChartData}
                          margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(32,43,69,0.08)" />
                          <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: '#8290A8' }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: '#8290A8' }} axisLine={false} tickLine={false} />
                          <RechartsTooltip />
                          <Bar dataKey="value" radius={[8, 8, 0, 0]} fill="#5278F5" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Itemized Portion Assumptions */}
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 8 }}>
                      Portion Assumptions &amp; Item Breakdown
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {analysisResult.items.map((item, idx) => (
                        <div key={idx} className="insight-list-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                          <div>
                            <strong style={{ color: 'var(--text-main)' }}>{item.name}</strong>
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                              {item.portionAssumption}
                            </div>
                          </div>
                          <div className="num-tabular" style={{ textAlign: 'right', fontSize: 12.5, fontWeight: 700 }}>
                            {item.calories} kcal · {item.carbohydrates}g C · {item.protein}g P · {item.fiber}g F
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {analysisResult.observations?.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {analysisResult.observations.map((obs, idx) => (
                        <div
                          key={idx}
                          style={{
                            fontSize: 13,
                            padding: '9px 12px',
                            borderRadius: 12,
                            background: '#edfaf3',
                            color: '#127b57',
                            fontWeight: 600,
                          }}
                        >
                          {obs}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="disclaimer-banner">
                    <Info size={15} color="#5278F5" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{analysisResult.disclaimer}</span>
                  </div>
                </>
              ) : (
                <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
                    Enter a meal description on the left and click <strong>Analyze Meal Nutrition</strong> to see estimated macros and portion assumptions.
                  </p>
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      <RecipeModal
        food={selectedRecipe}
        onClose={() => setSelectedRecipe(null)}
        onToggleFavorite={handleToggleFavorite}
      />

      <ReadingModal
        isOpen={readingModalOpen}
        onClose={() => setReadingModalOpen(false)}
        onSaved={() => {
          fetchRecommendations(selectedCategory, rotationSeed, false);
          window.dispatchEvent(new CustomEvent('sweety:reading-saved'));
        }}
      />
    </>
  );
}
