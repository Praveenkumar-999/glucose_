import React from 'react';
import { X, Heart, Clock, Info, Utensils } from 'lucide-react';

export default function RecipeModal({
  food,
  onClose,
  onToggleFavorite,
}) {
  if (!food) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel" style={{ maxWidth: 620, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ position: 'relative', height: 220, overflow: 'hidden' }}>
          <img
            src={food.image_url}
            alt={food.name}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(32,43,69,0.12) 0%, rgba(32,43,69,0.68) 100%)',
            }}
          />
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close recipe dialog"
            style={{ position: 'absolute', top: 16, right: 16 }}
          >
            <X size={18} />
          </button>

          <div
            style={{
              position: 'absolute',
              bottom: 16,
              left: 22,
              right: 22,
              color: '#ffffff',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: 12,
            }}
          >
            <div>
              <span
                className="pill"
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  backdropFilter: 'blur(8px)',
                  color: '#ffffff',
                  textTransform: 'capitalize',
                  marginBottom: 6,
                }}
              >
                {food.cuisine_type} · {food.category}
              </span>
              <h2
                id="recipe-modal-title"
                style={{ color: '#ffffff', fontSize: 23, fontWeight: 800 }}
              >
                {food.name}
              </h2>
            </div>

            {onToggleFavorite && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onToggleFavorite(food)}
              >
                <Heart
                  size={15}
                  color="#e04f5f"
                  fill={food.isFavorite ? '#e04f5f' : 'none'}
                />
                {food.isFavorite ? 'Saved' : 'Save'}
              </button>
            )}
          </div>
        </div>

        <div style={{ padding: '22px 24px 26px', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <p style={{ fontSize: 14, color: 'var(--text-body)', lineHeight: 1.6 }}>
            {food.description}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
              gap: 8,
            }}
          >
            {[
              { label: 'Calories', val: `${food.calories} kcal` },
              { label: 'Carbs', val: `${food.carbohydrates} g` },
              { label: 'Protein', val: `${food.protein} g` },
              { label: 'Fat', val: `${food.fat} g` },
              { label: 'Fiber', val: `${food.fiber} g` },
            ].map((m) => (
              <div key={m.label} className="food-macro-pill" style={{ padding: '10px 6px' }}>
                <span className="food-macro-val">{m.val}</span>
                <span className="food-macro-lbl">{m.label}</span>
              </div>
            ))}
          </div>

          <div
            style={{
              padding: '11px 14px',
              borderRadius: 14,
              background: '#f5f8ff',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              color: 'var(--text-body)',
            }}
          >
            <Clock size={15} color="#5278F5" />
            <span>
              <strong>Standard serving:</strong> {food.serving_size}
            </span>
          </div>

          {Array.isArray(food.recipe_steps) && food.recipe_steps.length > 0 && (
            <div>
              <h3
                style={{
                  fontSize: 15.5,
                  fontWeight: 800,
                  marginBottom: 10,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <Utensils size={16} color="#5278F5" />
                Preparation Steps
              </h3>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: 20,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  fontSize: 13.5,
                  color: 'var(--text-body)',
                  lineHeight: 1.55,
                }}
              >
                {food.recipe_steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          )}

          <div
            style={{
              padding: '10px 12px',
              borderRadius: 12,
              background: '#f8fafc',
              border: '1px solid var(--border-subtle)',
              fontSize: 11.5,
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 7,
              lineHeight: 1.45,
            }}
          >
            <Info size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              {food.nutrition_source ||
                'Approximate standard-serving estimate (IFCT 2017 / USDA FoodData Central)'}
              . Values vary with home ingredients and portion size. General nutrition information, not medical advice.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
