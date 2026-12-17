import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Search, Heart, RotateCcw, Info } from 'lucide-react';
import api, { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useNavTransition } from '../context/NavTransitionContext';
import FoodCard from '../components/FoodCard';
import RecipeModal from '../components/RecipeModal';
import ReadingModal from '../components/ReadingModal';
import { EmptyStateIllustration } from '../components/SweetyBrand';

const CATEGORIES = [
  { key: 'all', label: 'All Meals' },
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snacks', label: 'Snacks' },
];

const DIET_FILTERS = [
  { key: 'all', label: 'All Diets' },
  { key: 'vegetarian', label: 'Vegetarian' },
  { key: 'non_vegetarian', label: 'Non-Vegetarian' },
  { key: 'vegan', label: 'Vegan' },
];

export default function FoodLibraryPage() {
  const { showToast } = useToast();
  const { registerAddHandler } = useNavTransition();

  const [foods, setFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [diet, setDiet] = useState('all');
  const [nutrientTag, setNutrientTag] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [readingModalOpen, setReadingModalOpen] = useState(false);

  const fetchFoods = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (category !== 'all') params.category = category;
      if (diet !== 'all') params.diet = diet;
      if (nutrientTag !== 'all') params.tag = nutrientTag;
      if (favoritesOnly) params.favoritesOnly = 'true';
      if (search.trim()) params.search = search.trim();

      const { data } = await api.get('/nutrition/food-library', { params });
      setFoods(data.foods || []);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load food library.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [category, diet, nutrientTag, favoritesOnly, search, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchFoods();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchFoods]);

  const handleToggleFavorite = async (food) => {
    try {
      const { data } = await api.post('/nutrition/favorites', { foodId: food.id });
      showToast(data.message, 'success');
      setFoods((prev) =>
        prev
          .map((f) => (f.id === food.id ? { ...f, isFavorite: data.isFavorite } : f))
          .filter((f) => (!favoritesOnly ? true : f.isFavorite))
      );
      if (selectedRecipe?.id === food.id) {
        setSelectedRecipe((prev) => ({ ...prev, isFavorite: data.isFavorite }));
      }
    } catch (err) {
      showToast(extractApiError(err, 'Could not update favorites.'), 'error');
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('all');
    setDiet('all');
    setNutrientTag('all');
    setFavoritesOnly(false);
  };

  useEffect(() => registerAddHandler(() => setReadingModalOpen(true)), [registerAddHandler]);

  return (
    <>
      <div className="page-stack">
        <div className="page-header-row">
          <div>
            <h2 className="page-heading">Indian Food Library</h2>
            <p className="page-subheading">
              Explore 22 balanced South &amp; North Indian meal options with standard nutrition profiles and recipes.
            </p>
          </div>
          <span className="pill pill-blue num-tabular">{foods.length} dishes</span>
        </div>

        <div className="disclaimer-banner">
          <Info size={15} color="#5278F5" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            These dishes are practical Indian meal examples—not universal prescriptions. Adjust for your allergies, dietary pattern, and clinician guidance. Nutrition values are IFCT 2017 / USDA standard-serving estimates.
          </span>
        </div>

        {/* Filter Controls */}
        <section className="sweety-card ht-lilac-band" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="library-search-row">
            <div className="search-input-wrap">
              <Search size={16} className="search-input-icon" />
              <input
                type="text"
                className="field-input"
                placeholder="Search idli, pesarattu, millet, paneer, sprouts..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              aria-label="Filter by diet"
              className="field-select"
              value={diet}
              onChange={(e) => setDiet(e.target.value)}
            >
              {DIET_FILTERS.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={resetFilters}
            >
              <RotateCcw size={14} />
              Reset
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div className="chart-filter-pills" role="group" aria-label="Meal categories">
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className={`filter-chip ${category === c.key ? 'is-active' : ''}`}
                  onClick={() => setCategory(c.key)}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="chart-filter-pills" role="group" aria-label="Nutrient and favorite filters">
              <button
                type="button"
                className={`filter-chip ${nutrientTag === 'high_fiber' ? 'is-active' : ''}`}
                onClick={() =>
                  setNutrientTag((t) => (t === 'high_fiber' ? 'all' : 'high_fiber'))
                }
              >
                High-Fiber
              </button>
              <button
                type="button"
                className={`filter-chip ${nutrientTag === 'protein_rich' ? 'is-active' : ''}`}
                onClick={() =>
                  setNutrientTag((t) => (t === 'protein_rich' ? 'all' : 'protein_rich'))
                }
              >
                Protein-Rich
              </button>
              <button
                type="button"
                className={`filter-chip ${favoritesOnly ? 'is-active' : ''}`}
                onClick={() => setFavoritesOnly((v) => !v)}
              >
                <Heart size={12} style={{ marginRight: 5 }} />
                Favorites
              </button>
            </div>
          </div>
        </section>

        {/* Food Grid */}
        {loading ? (
          <div className="ai-food-grid">
            {[1, 2, 3, 4, 5, 6].map((k) => (
              <div key={k} className="skeleton" style={{ height: 350, borderRadius: 24 }} />
            ))}
          </div>
        ) : foods.length === 0 ? (
          <div className="sweety-card">
            <EmptyStateIllustration
              title="No matching dishes found"
              description="Try clearing your search or switching meal category, diet, or nutrient filters."
              action={
                <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                  Reset All Filters
                </button>
              }
            />
          </div>
        ) : (
          <motion.div
            className="ai-food-grid"
            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            {foods.map((food) => (
              <FoodCard
                key={food.id}
                food={food}
                onToggleFavorite={handleToggleFavorite}
                onViewRecipe={setSelectedRecipe}
                compact
              />
            ))}
          </motion.div>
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
        onSaved={() => window.dispatchEvent(new CustomEvent('sweety:reading-saved'))}
      />
    </>
  );
}
