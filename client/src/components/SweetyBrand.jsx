import React from 'react';
import { Sun, Coffee, Utensils, Moon } from 'lucide-react';

export function SweetyDropIcon({ size = 32 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sweetyDropGrad" x1="8" y1="6" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E5F2FF" />
          <stop offset="48%" stopColor="#5278F5" />
          <stop offset="100%" stopColor="#DDF8EC" />
        </linearGradient>
        <linearGradient id="sweetyDropGloss" x1="16" y1="12" x2="26" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgba(255,255,255,0.78)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>
      <path
        d="M24 4C24 4 10 19.2 10 29.5C10 37.5081 16.268 44 24 44C31.732 44 38 37.5081 38 29.5C38 19.2 24 4 24 4Z"
        fill="url(#sweetyDropGrad)"
      />
      <ellipse
        cx="18.5"
        cy="23"
        rx="3.2"
        ry="6.5"
        transform="rotate(-18 18.5 23)"
        fill="url(#sweetyDropGloss)"
      />
      <circle cx="19.5" cy="29.5" r="1.7" fill="#FFFFFF" />
      <circle cx="28.5" cy="29.5" r="1.7" fill="#FFFFFF" />
      <path
        d="M20.5 33.8C21.6 35.1 22.8 35.6 24 35.6C25.2 35.6 26.4 35.1 27.5 33.8"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Floating dark pill navbar emblem in Sweety's Primary Blue (#5278F5) + Mint (#DDF8EC)
 * paired with crisp white wordmark matching the reference pill navbar layout.
 */
export function SweetyLogo({ size = 'md', showTagline = false, variant = 'light' }) {
  const isDarkNav = variant === 'dark';

  if (isDarkNav) {
    return (
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <rect x="2" y="2" width="8.5" height="8.5" rx="2.4" fill="#5278F5" />
          <rect x="13.5" y="2" width="8.5" height="8.5" rx="2.4" fill="#B6B3FF" />
          <rect x="2" y="13.5" width="8.5" height="8.5" rx="2.4" fill="#99BFFF" />
          <path
            d="M17.75 13.2C17.75 13.2 13.8 17.3 13.8 19.6C13.8 21.45 15.57 22.8 17.75 22.8C19.93 22.8 21.7 21.45 21.7 19.6C21.7 17.3 17.75 13.2 17.75 13.2Z"
            fill="#127B57"
          />
        </svg>
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: 19,
            color: '#202B45',
            letterSpacing: '-0.03em',
          }}
        >
          Sweety
        </span>
      </div>
    );
  }

  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 40 : 34;
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '11px' }}>
      <div
        style={{
          width: iconSize + 8,
          height: iconSize + 8,
          borderRadius: 14,
          background: 'linear-gradient(145deg, #E5F2FF 0%, #E9E8FF 55%, #DDF8EC 100%)',
          border: '1px solid rgba(82, 120, 245, 0.16)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 8px 18px -8px rgba(82, 120, 245, 0.25)',
        }}
      >
        <SweetyDropIcon size={iconSize - 4} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: size === 'lg' ? 23 : 20,
            color: '#202B45',
            letterSpacing: '-0.03em',
          }}
        >
          Sweety
        </span>
        {showTagline && (
          <span
            style={{
              fontSize: 11.5,
              color: '#8290A8',
              fontWeight: 500,
              marginTop: 2,
            }}
          >
            A little care. A healthier you.
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Cross-diagonal serpentine ("snake") frosted glass split:
 * Half Light Blue (#E5F2FF / soft #5278F5 sky tint) & Half White (#FFFFFF) glass.
 */
export function SnakeSplitBackdrop({ idPrefix = 'snakeCut', variant = 'hero' }) {
  const isNav = variant === 'nav';

  if (variant === 'page') {
    const pageCurve =
      'M 490 -20 C 810 125, 390 285, 705 450 C 1020 615, 500 765, 920 925';
    return (
      <div className="snake-backdrop-clip" aria-hidden="true">
        <svg
          className="ht-ribbon-svg"
          viewBox="0 0 1440 900"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={`${idPrefix}-pageLb`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#C8E0FF" />
              <stop offset="52%" stopColor="#DCEBFF" />
              <stop offset="100%" stopColor="#E5F2FF" />
            </linearGradient>
            <linearGradient id={`${idPrefix}-pageWh`} x1="35%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="72%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#F6F8FC" />
            </linearGradient>
            <linearGradient id={`${idPrefix}-pageSeam`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#5278F5" stopOpacity="0.22" />
              <stop offset="50%" stopColor="#E5F2FF" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#5278F5" stopOpacity="0.2" />
            </linearGradient>
            <filter id={`${idPrefix}-pageBlur`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="28" />
            </filter>
          </defs>

          <rect x="0" y="0" width="1440" height="900" fill={`url(#${idPrefix}-pageWh)`} />

          <path
            d={`M -20 -20 L 490 -20 C 810 125, 390 285, 705 450 C 1020 615, 500 765, 920 925 L -20 925 Z`}
            fill={`url(#${idPrefix}-pageLb)`}
          />

          <path
            d={pageCurve}
            stroke="#5278F5"
            strokeWidth="64"
            strokeLinecap="round"
            opacity="0.14"
            filter={`url(#${idPrefix}-pageBlur)`}
          />
          <path
            d={pageCurve}
            stroke={`url(#${idPrefix}-pageSeam)`}
            strokeWidth="16"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d={pageCurve}
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.96"
          />
        </svg>
      </div>
    );
  }

  if (isNav) {
    const navCurve = 'M 470 -8 C 595 16, 460 40, 565 55 C 670 70, 535 90, 685 108';
    return (
      <div className="snake-backdrop-clip" aria-hidden="true">
        <svg
          className="ht-ribbon-svg"
          viewBox="0 0 1200 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={`${idPrefix}-lb`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#CBE2FF" stopOpacity="0.88" />
              <stop offset="55%" stopColor="#DCEBFF" stopOpacity="0.84" />
              <stop offset="100%" stopColor="#E5F2FF" stopOpacity="0.8" />
            </linearGradient>
            <linearGradient id={`${idPrefix}-wh`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.74" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.86" />
            </linearGradient>
            <filter id={`${idPrefix}-blur`} x="-10%" y="-30%" width="120%" height="160%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
          </defs>

          <rect x="0" y="0" width="1200" height="100" fill={`url(#${idPrefix}-wh)`} />

          <path
            d={`M -10 -8 L 470 -8 C 595 16, 460 40, 565 55 C 670 70, 535 90, 685 108 L -10 108 Z`}
            fill={`url(#${idPrefix}-lb)`}
          />

          <path
            d={navCurve}
            stroke="#5278F5"
            strokeWidth="16"
            strokeOpacity="0.18"
            filter={`url(#${idPrefix}-blur)`}
          />
          <path
            d={navCurve}
            stroke="#FFFFFF"
            strokeWidth="3.5"
            strokeOpacity="0.96"
          />
        </svg>
      </div>
    );
  }

  const heroCurve =
    'M 420 -10 C 615 55, 400 125, 565 190 C 730 258, 460 322, 650 385 C 712 406, 745 418, 772 432';

  return (
    <svg
      className="ht-ribbon-svg"
      viewBox="0 0 1200 420"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${idPrefix}-lightBlueHalf`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#C8E1FF" stopOpacity="0.86" />
          <stop offset="52%" stopColor="#DBEBFD" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#E5F2FF" stopOpacity="0.72" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-whiteHalf`} x1="35%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.64" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-seamRibbon`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#5278F5" stopOpacity="0.32" />
          <stop offset="50%" stopColor="#E5F2FF" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#5278F5" stopOpacity="0.28" />
        </linearGradient>
        <filter id={`${idPrefix}-blur`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="20" />
        </filter>
      </defs>

      {/* Right / top-right frosted white glass half */}
      <rect x="0" y="0" width="1200" height="420" fill={`url(#${idPrefix}-whiteHalf)`} />

      {/* Left / bottom-left light-blue glass half cut in cross snake S-curve */}
      <path
        d={`M -10 -10 L 420 -10 C 615 55, 400 125, 565 190 C 730 258, 460 322, 650 385 C 712 406, 745 418, 772 432 L -10 432 Z`}
        fill={`url(#${idPrefix}-lightBlueHalf)`}
      />

      {/* Luminous glass aura and crisp specular edge along the snake cut */}
      <path
        d={heroCurve}
        stroke="#5278F5"
        strokeWidth="44"
        strokeLinecap="round"
        opacity="0.16"
        filter={`url(#${idPrefix}-blur)`}
      />
      <path
        d={heroCurve}
        stroke={`url(#${idPrefix}-seamRibbon)`}
        strokeWidth="12"
        strokeLinecap="round"
        opacity="0.6"
      />
      <path
        d={heroCurve}
        stroke="#FFFFFF"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.96"
      />
    </svg>
  );
}

/**
 * Flowing serpentine glass cut backdrop shared across Hero and Auth showcase cards.
 */
export function HealthyRibbonBackdrop({ idPrefix = 'htRibbon' }) {
  return <SnakeSplitBackdrop idPrefix={idPrefix} variant="hero" />;
}

export function HeroDropIllustration() {
  return (
    <div className="hero-visual-stack" aria-hidden="true">
      <div className="hero-pill-dock glass-dark">
        <span className="hero-dock-icon active-blue">
          <Sun size={14} />
        </span>
        <span className="hero-dock-icon">
          <Coffee size={14} />
        </span>
        <span className="hero-dock-icon">
          <Utensils size={14} />
        </span>
        <span className="hero-dock-icon">
          <Moon size={14} />
        </span>
      </div>

      <div className="hero-mini-card glass-dark">
        <div className="hero-mini-drop">
          <SweetyDropIcon size={40} />
        </div>
        <div className="hero-mini-meta">
          <span className="hero-mini-kicker">AI + Glucose</span>
          <strong className="hero-mini-val num-tabular">4-Slot Rhythm</strong>
          <span className="hero-mini-sub">Calm daily tracking</span>
        </div>
      </div>
    </div>
  );
}

export function EmptyStateIllustration({ title, description, action }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        padding: '44px 24px',
        gap: 14,
      }}
    >
      <div
        style={{
          width: 84,
          height: 84,
          borderRadius: 26,
          background: 'linear-gradient(145deg, #E5F2FF 0%, #E9E8FF 52%, #DDF8EC 100%)',
          border: '1px solid rgba(82, 120, 245, 0.16)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 14px 30px -14px rgba(82, 120, 245, 0.3)',
        }}
      >
        <SweetyDropIcon size={46} />
      </div>
      <h3 style={{ fontSize: 18, fontWeight: 800, color: '#202B45' }}>
        {title}
      </h3>
      <p
        style={{
          maxWidth: 390,
          fontSize: 14,
          color: '#8290A8',
          lineHeight: 1.6,
        }}
      >
        {description}
      </p>
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}
