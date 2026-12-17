import React from 'react';
import { motion } from 'framer-motion';
import { Heart, BookOpen, Leaf, Drumstick, Sprout } from 'lucide-react';
import './FoodCard.css';

const DIET_BADGE = {
  vegan: { label: 'Vegan', icon: Sprout, color: '#127B57' },
  vegetarian: { label: 'Vegetarian', icon: Leaf, color: '#127B57' },
  non_vegetarian: { label: 'Non-Veg', icon: Drumstick, color: '#202B45' },
};

function handlePointerGlow(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

export default function FoodCard({
  food,
  onToggleFavorite,
  onViewRecipe,
  togglingFav = false,
  compact = false,
}) {
  const dietMeta = DIET_BADGE[food.dietary_classification] || DIET_BADGE.vegetarian;
  const DietIcon = dietMeta.icon;

  return (
    <motion.article
      className="food-card magic-glass"
      onMouseMove={handlePointerGlow}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.3 }}
    >
      <div className="food-card-media">
        <img
          src={food.image_url}
          alt={food.name}
          className="food-card-img"
          loading="lazy"
        />
        <div className="food-card-badges">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="food-glass-tag">{food.category}</span>
            <span className="food-glass-tag" style={{ color: dietMeta.color }}>
              <DietIcon size={12} />
              {dietMeta.label}
            </span>
          </div>
          {onToggleFavorite && (
            <button
              type="button"
              className={`food-fav-btn ${food.isFavorite ? 'is-fav' : ''}`}
              onClick={() => onToggleFavorite(food)}
              disabled={togglingFav}
              aria-label={
                food.isFavorite
                  ? `Remove ${food.name} from favorites`
                  : `Save ${food.name} to favorites`
              }
              title={food.isFavorite ? 'Saved to favorites' : 'Save to favorites'}
            >
              <Heart
                size={16}
                fill={food.isFavorite ? '#e04f5f' : 'none'}
              />
            </button>
          )}
        </div>
      </div>

      <div className="food-card-body">
        <div className="food-card-title-row">
          <h3 className="food-card-title">{food.name}</h3>
        </div>

        <p className="food-card-desc">
          {food.shortExplanation || food.description}
        </p>

        {food.whySuggested && !compact && (
          <div className="food-why-box">{food.whySuggested}</div>
        )}

        <div className="food-macros-grid">
          <div className="food-macro-pill">
            <span className="food-macro-val">{food.calories}</span>
            <span className="food-macro-lbl">kcal</span>
          </div>
          <div className="food-macro-pill">
            <span className="food-macro-val">{food.carbohydrates}g</span>
            <span className="food-macro-lbl">Carbs</span>
          </div>
          <div className="food-macro-pill">
            <span className="food-macro-val">{food.protein}g</span>
            <span className="food-macro-lbl">Protein</span>
          </div>
          <div className="food-macro-pill">
            <span className="food-macro-val">{food.fiber}g</span>
            <span className="food-macro-lbl">Fiber</span>
          </div>
        </div>
      </div>

      <div className="food-card-footer">
        <span className="food-serving-text" title={food.serving_size}>
          {food.serving_size}
        </span>
        {onViewRecipe && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onViewRecipe(food)}
          >
            <BookOpen size={14} />
            View Recipe
          </button>
        )}
      </div>
    </motion.article>
  );
}
