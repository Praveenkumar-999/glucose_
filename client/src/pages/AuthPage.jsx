import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Sun,
  Coffee,
  Utensils,
  Moon,
  ArrowRight,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../api/client';
import { SweetyLogo, SweetyDropIcon, HealthyRibbonBackdrop, SnakeSplitBackdrop } from '../components/SweetyBrand';
import './AuthPage.css';

const SHOWCASE_SLOTS = [
  {
    key: 'morning',
    label: 'Morning (Fasting)',
    icon: Sun,
    bg: '#E5F2FF',
    ink: '#3558D4',
    title: 'Calm daily check-ins',
    desc: 'Log your four daily moments in seconds with zero visual clutter.',
    sample: '95',
    time: '7:40 AM',
  },
  {
    key: 'breakfast',
    label: 'After Breakfast',
    icon: Coffee,
    bg: '#DDF8EC',
    ink: '#127B57',
    title: 'Spot meal rhythms',
    desc: 'Compare fasting and post-meal readings clearly across every week.',
    sample: '136',
    time: '10:15 AM',
  },
  {
    key: 'lunch',
    label: 'After Lunch',
    icon: Utensils,
    bg: '#E9E8FF',
    ink: '#5A4ED8',
    title: 'Smooth monthly trends',
    desc: 'Watch your daily consistency unfold on calm, interactive charts.',
    sample: '124',
    time: '2:25 PM',
  },
  {
    key: 'dinner',
    label: 'After Dinner',
    icon: Moon,
    bg: '#E5F2FF',
    ink: '#202B45',
    title: 'Insightful reports',
    desc: 'Review Daily, Month-to-Date, and Previous Month summaries anytime.',
    sample: '118',
    time: '8:30 PM',
  },
];

export default function AuthPage({ mode = 'login' }) {
  const isSignup = mode === 'signup';
  const navigate = useNavigate();
  const { login, signup } = useAuth();
  const { showToast } = useToast();

  const [activeShowcase, setActiveShowcase] = useState(0);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const currentSlide = SHOWCASE_SLOTS[activeShowcase];

  const validate = () => {
    const errors = {};
    if (isSignup && fullName.trim().length < 2) {
      errors.fullName = 'Please enter your full name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (password.length < (isSignup ? 8 : 1)) {
      errors.password = isSignup
        ? 'Password must be at least 8 characters long.'
        : 'Please enter your password.';
    }
    if (isSignup && password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      if (isSignup) {
        await signup(fullName.trim(), email.trim(), password);
        showToast('Welcome to Sweety! Your account is ready.', 'success');
      } else {
        await login(email.trim(), password);
        showToast('Welcome back to Sweety!', 'success');
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setFormError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoFill = async () => {
    setFormError('');
    setFieldErrors({});
    setEmail('maya@sweety.health');
    setPassword('SweetyCare123!');
    setSubmitting(true);
    try {
      await login('maya@sweety.health', 'SweetyCare123!');
      showToast('Signed in with demo account (Maya Lin).', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setFormError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <SnakeSplitBackdrop variant="page" idPrefix="authShellSnake" />
      {/* Left Split Showcase */}
      <aside className="auth-showcase ht-dark-surface">
        <HealthyRibbonBackdrop idPrefix="authHero" />
        <div className="auth-showcase-top">
          <SweetyLogo variant="dark" />
          <span className="auth-tagline-pill">
            A little care. A healthier you.
          </span>
        </div>

        <div className="auth-centerpiece">
          {/* Interactive 4-pill switcher inspired by reference video */}
          <div className="auth-pill-dock" role="tablist" aria-label="Daily tracking highlights">
            {SHOWCASE_SLOTS.map((slot, idx) => {
              const Icon = slot.icon;
              const isActive = idx === activeShowcase;
              return (
                <button
                  key={slot.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={slot.label}
                  className={`auth-dock-btn ${isActive ? 'is-active' : ''}`}
                  style={{ '--slot-bg': slot.bg }}
                  onClick={() => setActiveShowcase(idx)}
                >
                  <Icon size={18} />
                </button>
              );
            })}
          </div>

          <div className="auth-preview-card">
            <div className="auth-preview-copy">
              <span
                className="auth-preview-badge"
                style={{ background: currentSlide.bg, color: currentSlide.ink }}
              >
                <Sparkles size={12} />
                {currentSlide.label}
              </span>
              <h2 className="auth-preview-title">{currentSlide.title}</h2>
              <p className="auth-preview-desc">{currentSlide.desc}</p>
            </div>

            <div
              className="auth-preview-subpanel"
              style={{ background: currentSlide.bg }}
            >
              <div className="auth-preview-mini-widget">
                <SweetyDropIcon size={34} />
                <div className="auth-preview-val num-tabular">
                  {currentSlide.sample} <span className="auth-preview-unit">mg/dL</span>
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 500 }}>
                  Recorded · {currentSlide.time}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="auth-showcase-footer">
          <span>Your personal glucose companion</span>
          <span>Private · Encrypted · Calm</span>
        </div>
      </aside>

      {/* Right White Auth Card */}
      <main className="auth-form-col">
        <div className="auth-card">
          <div className="auth-card-header">
            <SweetyLogo size="md" showTagline />
            <h1 className="auth-card-title">
              {isSignup ? 'Start your healthier journey.' : 'Welcome back!'}
            </h1>
            <p className="auth-card-subtitle">
              {isSignup
                ? 'Create your personal Sweety account in less than a minute.'
                : 'Sign in to review today’s readings and monthly insights.'}
            </p>
          </div>

          {formError && (
            <div className="auth-error-banner" role="alert">
              {formError}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {isSignup && (
              <div className="field-group">
                <label className="field-label" htmlFor="full-name">
                  Full name
                </label>
                <input
                  id="full-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Maya Lin"
                  className={`field-input ${fieldErrors.fullName ? 'field-input-error' : ''}`}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setFieldErrors((p) => ({ ...p, fullName: undefined }));
                  }}
                />
                {fieldErrors.fullName && (
                  <span className="field-error-text">{fieldErrors.fullName}</span>
                )}
              </div>
            )}

            <div className="field-group">
              <label className="field-label" htmlFor="auth-email">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className={`field-input ${fieldErrors.email ? 'field-input-error' : ''}`}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldErrors((p) => ({ ...p, email: undefined }));
                }}
              />
              {fieldErrors.email && (
                <span className="field-error-text">{fieldErrors.email}</span>
              )}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="auth-password">
                Password
              </label>
              <div className="password-wrap">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  placeholder={isSignup ? 'At least 8 characters' : 'Enter your password'}
                  className={`field-input ${fieldErrors.password ? 'field-input-error' : ''}`}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFieldErrors((p) => ({ ...p, password: undefined }));
                  }}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {fieldErrors.password && (
                <span className="field-error-text">{fieldErrors.password}</span>
              )}
            </div>

            {isSignup && (
              <div className="field-group">
                <label className="field-label" htmlFor="confirm-password">
                  Confirm password
                </label>
                <div className="password-wrap">
                  <input
                    id="confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    className={`field-input ${
                      fieldErrors.confirmPassword ? 'field-input-error' : ''
                    }`}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setFieldErrors((p) => ({ ...p, confirmPassword: undefined }));
                    }}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  >
                    {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <span className="field-error-text">{fieldErrors.confirmPassword}</span>
                )}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ width: '100%', padding: '13px 20px', marginTop: 4 }}
            >
              {submitting ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  {isSignup ? 'Creating account...' : 'Signing in...'}
                </>
              ) : (
                <>
                  {isSignup ? 'Create account' : 'Login'}
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          {!isSignup && (
            <div className="auth-demo-box">
              <div className="auth-demo-text">
                <strong>Quick preview:</strong> Sign in as seeded user Maya Lin with two
                months of glucose logs.
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleDemoFill}
                disabled={submitting}
              >
                Demo login
              </button>
            </div>
          )}

          <p className="auth-switch">
            {isSignup ? (
              <>
                Already have an account? <Link to="/login">Log in</Link>
              </>
            ) : (
              <>
                New to Sweety? <Link to="/signup">Create an account</Link>
              </>
            )}
          </p>
        </div>
      </main>
    </div>
  );
}
