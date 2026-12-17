import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  User,
  ShieldCheck,
  Loader2,
  LogOut,
  CheckCircle2,
  Eye,
  EyeOff,
  SlidersHorizontal,
} from 'lucide-react';
import api, { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useNavTransition } from '../context/NavTransitionContext';
import ReadingModal from '../components/ReadingModal';

const ALLERGY_OPTIONS = ['dairy', 'gluten', 'nuts', 'egg', 'fish', 'soy'];
const GOAL_OPTIONS = [
  'Higher daily fiber',
  'Consistent protein intake',
  'Balanced meal portions',
  'Mindful carb pairing',
  'Steady daily energy',
];

export default function SettingsPage() {
  const { user, updateProfile, logout } = useAuth();
  const { showToast } = useToast();
  const { registerAddHandler } = useNavTransition();
  const navigate = useNavigate();

  useEffect(() => registerAddHandler(() => setModalOpen(true)), [registerAddHandler]);

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  // Sweety 2.0 Nutrition Personalization Preferences
  const [prefsLoading, setPrefsLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [dietType, setDietType] = useState('vegetarian');
  const [allergies, setAllergies] = useState([]);
  const [dislikedInput, setDislikedInput] = useState('');
  const [preferredCuisine, setPreferredCuisine] = useState('South Indian');
  const [mealTimings, setMealTimings] = useState({
    breakfast: '08:00',
    lunch: '13:00',
    snack: '17:00',
    dinner: '20:00',
  });
  const [nutritionGoals, setNutritionGoals] = useState([]);
  const [dietaryRestrictions, setDietaryRestrictions] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .get('/nutrition/preferences')
      .then(({ data }) => {
        if (cancelled) return;
        const p = data.preferences || {};
        setDietType(p.diet_type || 'vegetarian');
        setAllergies(p.allergies || []);
        setDislikedInput((p.disliked_foods || []).join(', '));
        setPreferredCuisine(p.preferred_cuisine || 'South Indian');
        if (p.meal_timings) setMealTimings(p.meal_timings);
        setNutritionGoals(p.nutrition_goals || []);
        setDietaryRestrictions(p.dietary_restrictions || '');
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPrefsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleChip = (list, setList, value) => {
    setList((prev) =>
      prev.includes(value) ? prev.filter((x) => x !== value) : [...prev, value]
    );
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const disliked_foods = dislikedInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await api.put('/nutrition/preferences', {
        diet_type: dietType,
        allergies,
        disliked_foods,
        preferred_cuisine: preferredCuisine,
        meal_timings: mealTimings,
        nutrition_goals: nutritionGoals,
        dietary_restrictions: dietaryRestrictions,
      });
      showToast('Nutrition preferences saved! AI suggestions will reflect your choices.', 'success');
    } catch (err) {
      showToast(extractApiError(err, 'Could not save preferences.'), 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      showToast('Full name must be at least 2 characters.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({ full_name: fullName.trim() });
      showToast('Profile name updated!', 'success');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      showToast('Please enter your current password.', 'error');
      return;
    }
    if (newPassword.length < 8) {
      showToast('New password must be at least 8 characters.', 'error');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }

    setSavingPassword(true);
    try {
      await updateProfile({
        full_name: user?.full_name,
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      showToast('Password updated securely.', 'success');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = () => {
    logout();
    showToast('Logged out successfully.', 'info');
    navigate('/login');
  };

  const joinedDate = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : '—';

  return (
    <>
      <div className="page-stack">
        <div className="page-header-row">
          <div>
            <h2 className="page-heading">My Profile &amp; Preferences</h2>
            <p className="page-subheading">
              Customize your nutrition preferences, meal timings, and account security.
            </p>
          </div>
        </div>

        {/* Nutrition Personalization Preferences Card */}
        <motion.section
          className="sweety-card magic-glass"
          style={{ padding: 26 }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
            <span
              className="summary-icon-badge"
              style={{ background: 'var(--lavender)', color: 'var(--lavender-ink)' }}
            >
              <SlidersHorizontal size={19} />
            </span>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 800 }}>Nutrition Preferences</h3>
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Used to personalize your AI meal suggestions and weekly planner. All health details are optional.
              </p>
            </div>
          </div>

          {prefsLoading ? (
            <div className="skeleton" style={{ height: 220, borderRadius: 16 }} />
          ) : (
            <form
              onSubmit={handleSavePreferences}
              style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 16,
                }}
              >
                <div className="field-group">
                  <label className="field-label" htmlFor="pref-diet">
                    Dietary preference
                  </label>
                  <select
                    id="pref-diet"
                    className="field-select"
                    value={dietType}
                    onChange={(e) => setDietType(e.target.value)}
                  >
                    <option value="vegetarian">Vegetarian</option>
                    <option value="non_vegetarian">Non-Vegetarian</option>
                    <option value="vegan">Vegan</option>
                  </select>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="pref-cuisine">
                    Preferred cuisine
                  </label>
                  <select
                    id="pref-cuisine"
                    className="field-select"
                    value={preferredCuisine}
                    onChange={(e) => setPreferredCuisine(e.target.value)}
                  >
                    <option value="South Indian">South Indian</option>
                    <option value="North Indian">North Indian</option>
                    <option value="Indian Balanced">Indian Balanced Mix</option>
                  </select>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="pref-dislikes">
                    Foods you dislike (comma-separated, optional)
                  </label>
                  <input
                    id="pref-dislikes"
                    type="text"
                    className="field-input"
                    placeholder="e.g. upma, bitter gourd"
                    value={dislikedInput}
                    onChange={(e) => setDislikedInput(e.target.value)}
                  />
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Food allergies (select any that apply)</span>
                <div className="chart-filter-pills">
                  {ALLERGY_OPTIONS.map((item) => {
                    const active = allergies.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        className={`filter-chip ${active ? 'is-active' : ''}`}
                        style={{ textTransform: 'capitalize' }}
                        onClick={() => toggleChip(allergies, setAllergies, item)}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Nutrition goals (optional)</span>
                <div className="chart-filter-pills">
                  {GOAL_OPTIONS.map((goal) => {
                    const active = nutritionGoals.includes(goal);
                    return (
                      <button
                        key={goal}
                        type="button"
                        className={`filter-chip ${active ? 'is-active' : ''}`}
                        onClick={() => toggleChip(nutritionGoals, setNutritionGoals, goal)}
                      >
                        {goal}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Preferred meal timings</span>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                    gap: 12,
                  }}
                >
                  {['breakfast', 'lunch', 'snack', 'dinner'].map((slot) => (
                    <div key={slot} className="field-group">
                      <label
                        htmlFor={`timing-${slot}`}
                        style={{ fontSize: 12, color: 'var(--text-secondary)', textTransform: 'capitalize', fontWeight: 600 }}
                      >
                        {slot}
                      </label>
                      <input
                        id={`timing-${slot}`}
                        type="time"
                        className="field-input"
                        value={mealTimings[slot] || ''}
                        onChange={(e) =>
                          setMealTimings((prev) => ({
                            ...prev,
                            [slot]: e.target.value,
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="pref-restrictions">
                  Additional dietary notes or restrictions (optional)
                </label>
                <input
                  id="pref-restrictions"
                  type="text"
                  className="field-input"
                  placeholder="Optional: e.g. low sodium, no deep-fried foods"
                  value={dietaryRestrictions}
                  onChange={(e) => setDietaryRestrictions(e.target.value)}
                />
              </div>

              <div>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingPrefs}
                >
                  {savingPrefs ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Saving preferences...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      Save Nutrition Preferences
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </motion.section>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: 20,
            alignItems: 'start',
          }}
        >
          {/* Profile Card */}
          <section className="sweety-card" style={{ padding: 26 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
              <span
                className="summary-icon-badge"
                style={{ background: 'var(--light-blue)', color: 'var(--primary)' }}
              >
                <User size={19} />
              </span>
              <div>
                <h3 style={{ fontSize: 17, fontWeight: 800 }}>Personal Information</h3>
                <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  Member since {joinedDate}
                </p>
              </div>
            </div>

            <form
              onSubmit={handleSaveName}
              style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
            >
              <div className="field-group">
                <label className="field-label" htmlFor="settings-name">
                  Full name
                </label>
                <input
                  id="settings-name"
                  type="text"
                  className="field-input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="settings-email">
                  Email address
                </label>
                <input
                  id="settings-email"
                  type="email"
                  className="field-input"
                  value={user?.email || ''}
                  disabled
                  style={{ background: 'rgba(246, 248, 252, 0.54)', color: 'var(--text-secondary)' }}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={savingProfile}
                style={{ alignSelf: 'flex-start' }}
              >
                {savingProfile ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    Save Profile
                  </>
                )}
              </button>
            </form>
          </section>

          {/* Security Card */}
          <motion.section
            className="sweety-card magic-glass"
            style={{ padding: 26 }}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.08 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
              <span
                className="summary-icon-badge"
                style={{ background: 'var(--mint)', color: 'var(--mint-ink)' }}
              >
                <ShieldCheck size={19} />
              </span>
              <div>
                <h3 style={{ fontSize: 17, fontWeight: 800 }}>Password &amp; Security</h3>
                <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  Protected with bcrypt hashing &amp; isolated user records
                </p>
              </div>
            </div>

            <form
              onSubmit={handleChangePassword}
              style={{ display: 'flex', flexDirection: 'column', gap: 15 }}
            >
              <div className="field-group">
                <label className="field-label" htmlFor="current-password">
                  Current password
                </label>
                <div className="password-wrap">
                  <input
                    id="current-password"
                    type={showCurrent ? 'text' : 'password'}
                    className="field-input"
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowCurrent((v) => !v)}
                    aria-label="Toggle current password visibility"
                  >
                    {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="new-password">
                  New password
                </label>
                <div className="password-wrap">
                  <input
                    id="new-password"
                    type={showNew ? 'text' : 'password'}
                    className="field-input"
                    placeholder="Minimum 8 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label="Toggle new password visibility"
                  >
                    {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="confirm-new-password">
                  Confirm new password
                </label>
                <input
                  id="confirm-new-password"
                  type="password"
                  className="field-input"
                  placeholder="Re-enter new password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 4, flexWrap: 'wrap' }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingPassword}
                >
                  {savingPassword ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Updating...
                    </>
                  ) : (
                    'Update Password'
                  )}
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleLogout}
                  style={{ color: 'var(--danger)' }}
                >
                  <LogOut size={15} />
                  Sign out
                </button>
              </div>
            </form>
          </motion.section>
        </div>
      </div>

      <ReadingModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => window.dispatchEvent(new CustomEvent('sweety:reading-saved'))}
      />
    </>
  );
}
