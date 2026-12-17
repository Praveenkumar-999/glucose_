import React, { useState, useEffect, useRef, cloneElement } from 'react';
import { NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Droplets,
  Sparkles,
  UtensilsCrossed,
  CalendarDays,
  BarChart3,
  UserCircle,
  LogOut,
  Bell,
  Plus,
  Menu,
  X,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useNavTransition } from '../context/NavTransitionContext';
import api from '../api/client';
import ReadingModal from './ReadingModal';
import { SweetyLogo, SnakeSplitBackdrop } from './SweetyBrand';
import VoiceCompanionFab from './VoiceCompanionFab';
import { getGreetingByHour, getLocalTodayString, formatReadableDate } from '../utils/date';
import './DashboardLayout.css';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function DashboardLayout({
  children,
  onOpenAddModal,
  todayCompleted: propTodayCompleted = null,
}) {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const {
    navOrigin,
    captureNavOrigin,
    todayCompleted: ctxTodayCompleted,
    setTodayCompleted,
    triggerAddModal,
    fallbackModalOpen,
    setFallbackModalOpen,
  } = useNavTransition();
  const location = useLocation();
  const navigate = useNavigate();
  const outlet = useOutlet();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const contentRef = useRef(null);

  const todayStr = getLocalTodayString();
  const greeting = getGreetingByHour();
  const firstName = user?.full_name ? user.full_name.split(' ')[0] : 'there';

  const todayCompleted =
    propTodayCompleted !== null ? propTodayCompleted : ctxTodayCompleted;

  useEffect(() => {
    let active = true;
    const syncTodayCount = async () => {
      try {
        const res = await api.get(`/readings/summary?date=${todayStr}`);
        if (active && typeof res.data?.completedSlots === 'number') {
          setTodayCompleted(res.data.completedSlots);
        }
      } catch {
        // Silent background count refresh
      }
    };
    syncTodayCount();
    const handleSaved = () => syncTodayCount();
    window.addEventListener('sweety:reading-saved', handleSaved);
    return () => {
      active = false;
      window.removeEventListener('sweety:reading-saved', handleSaved);
    };
  }, [todayStr, setTodayCompleted]);

  useEffect(() => {
    setDrawerOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleLogout = () => {
    logout();
    showToast('You have been logged out.', 'info');
    navigate('/login');
  };

  const navItems = [
    {
      label: 'Overview',
      to: '/dashboard',
      icon: LayoutDashboard,
      isActive: location.pathname === '/dashboard',
    },
    {
      label: 'My Glucose',
      to: '/readings',
      icon: Droplets,
      isActive: location.pathname === '/readings',
    },
    {
      label: 'AI Nutrition',
      to: '/ai-nutrition',
      icon: Sparkles,
      isActive:
        location.pathname === '/ai-nutrition' ||
        location.pathname === '/meal-analyzer',
    },
    {
      label: 'Food Library',
      to: '/food-library',
      icon: UtensilsCrossed,
      isActive: location.pathname === '/food-library',
    },
    {
      label: 'Meal Planner',
      to: '/meal-planner',
      icon: CalendarDays,
      isActive: location.pathname === '/meal-planner',
    },
    {
      label: 'Reports',
      to: '/reports',
      icon: BarChart3,
      isActive: location.pathname === '/reports',
    },
    {
      label: 'My Profile',
      to: '/settings',
      icon: UserCircle,
      isActive: location.pathname === '/settings',
    },
  ];

  const remainingToday =
    typeof todayCompleted === 'number' ? Math.max(0, 4 - todayCompleted) : null;

  const contentRect = contentRef.current?.getBoundingClientRect();
  const hasFreshOrigin =
    navOrigin && typeof navOrigin.timestamp === 'number' && Date.now() - navOrigin.timestamp < 2200;
  const stageOriginX =
    hasFreshOrigin && contentRect
      ? Math.max(20, Math.min(contentRect.width - 20, navOrigin.x - contentRect.left))
      : '50%';
  const stageOriginY =
    hasFreshOrigin && contentRect
      ? Math.max(-140, Math.min(40, navOrigin.y - contentRect.top))
      : -56;
  const stageTransformOrigin =
    typeof stageOriginX === 'number' ? `${stageOriginX}px ${stageOriginY}px` : `${stageOriginX} ${stageOriginY}px`;
  const activeRouteContent = children || (outlet ? cloneElement(outlet, { key: location.pathname }) : null);

  return (
    <div className="app-shell">
      {/* Full-viewport Cross-Snake Light Blue & White Glass Canvas across all pages */}
      <div className="ambient-canvas" aria-hidden="true">
        <SnakeSplitBackdrop variant="page" idPrefix="appPageSnake" />
        <div className="ambient-orb ambient-orb-blue" />
        <div className="ambient-orb ambient-orb-lavender" />
      </div>

      {/* Floating Frosted-Glass Pill Navbar */}
      <div className="floating-nav-wrap">
        <motion.header
          className="floating-pill-nav"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <SnakeSplitBackdrop variant="nav" idPrefix="mainNavSnake" />
          <div className="nav-brand-group">
            <button
              type="button"
              className="nav-dark-icon-btn nav-mobile-menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>
            <NavLink
              to="/dashboard"
              aria-label="Sweety Home"
              onClick={(e) => captureNavOrigin(e, 'Overview')}
            >
              <SweetyLogo variant="dark" />
            </NavLink>
          </div>

          <nav className="nav-links-center" aria-label="Main navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                onClick={(e) => captureNavOrigin(e, item.label)}
                className={`nav-pill-link ${item.isActive ? 'is-active' : ''}`}
              >
                {item.isActive && (
                  <motion.span
                    layoutId="sweetyActiveNavPill"
                    className="nav-active-glass-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  >
                    <span className="nav-active-mint-dot" />
                  </motion.span>
                )}
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="nav-right-actions">
            <div className="notif-wrapper" ref={notifRef}>
              <button
                type="button"
                className="nav-dark-icon-btn"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Daily tracking notifications"
              >
                <Bell size={16} />
                {(remainingToday === null || remainingToday > 0) && (
                  <span className="nav-notif-dot" />
                )}
              </button>

              {notifOpen && (
                <div className="notif-popover">
                  <div className="notif-header">
                    <span className="notif-title">Tracking Reminders</span>
                    <span className="pill pill-blue" style={{ padding: '3px 9px', fontSize: 11 }}>
                      Today
                    </span>
                  </div>
                  <div className="notif-item">
                    {remainingToday === null ? (
                      <span>
                        Keep your 4 daily reading slots updated to unlock personalized AI nutrition tips.
                      </span>
                    ) : remainingToday === 0 ? (
                      <span>
                        All 4 readings for today are logged! Check AI Nutrition for meal ideas.
                      </span>
                    ) : (
                      <span>
                        You have <strong>{todayCompleted}/4</strong> readings recorded today.{' '}
                        {remainingToday} more {remainingToday === 1 ? 'slot' : 'slots'} left for
                        today&apos;s log.
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="notif-wrapper" ref={profileRef}>
              <button
                type="button"
                className="nav-avatar-pill"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                aria-label="Account menu"
              >
                <span className="avatar-circle">{getInitials(user?.full_name)}</span>
                <span className="avatar-name">{firstName}</span>
              </button>

              {profileOpen && (
                <div className="notif-popover" style={{ width: 220, padding: 10 }}>
                  <div style={{ padding: '6px 10px 10px', borderBottom: '1px solid var(--border-subtle)', marginBottom: 6 }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text-main)' }}>
                      {user?.full_name}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      {user?.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="profile-dropdown-btn"
                    onClick={(e) => {
                      captureNavOrigin(e, 'My Profile');
                      navigate('/settings');
                    }}
                  >
                    <UserCircle size={16} />
                    My Profile &amp; Preferences
                  </button>
                  <button
                    type="button"
                    className="profile-dropdown-btn is-danger"
                    onClick={handleLogout}
                  >
                    <LogOut size={16} />
                    Logout
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              className="nav-orange-cta"
              onClick={() =>
                onOpenAddModal ? onOpenAddModal() : triggerAddModal()
              }
            >
              <Plus size={15} strokeWidth={2.5} />
              <span className="cta-label-full">Add Reading</span>
            </button>
          </div>
        </motion.header>
      </div>

      {/* Tablet / Mobile Slide-Out Drawer */}
      <div
        className={`mobile-drawer-backdrop ${drawerOpen ? 'is-open' : ''}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside className={`mobile-drawer ${drawerOpen ? 'is-open' : ''}`}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 6px' }}>
            <SweetyLogo variant="dark" />
            <button
              type="button"
              className="nav-dark-icon-btn"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
            >
              <X size={17} />
            </button>
          </div>

          <nav className="drawer-nav-list" aria-label="Mobile drawer navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.label}
                  to={item.to}
                  onClick={(e) => captureNavOrigin(e, item.label)}
                  className={`drawer-link ${item.isActive ? 'is-active' : ''}`}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <button type="button" className="drawer-link" onClick={handleLogout}>
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </aside>

      {/* Clean Contextual Sub-Header */}
      <div className="app-subheader">
        <div>
          <h1 className="topbar-greeting">
            {greeting}, {firstName}!
          </h1>
          <p className="topbar-subtitle">
            Let&apos;s keep track of your health today.
          </p>
        </div>
        <div className="topbar-date-pill" title="Current date">
          <Calendar size={14} color="#5278F5" />
          <span>{formatReadableDate(todayStr)}</span>
        </div>
      </div>

      <main className="app-content" ref={contentRef}>
        {hasFreshOrigin && (
          <motion.div
            key={`veil-${navOrigin.timestamp}-${location.pathname}`}
            className="ios-launch-veil"
            aria-hidden="true"
            initial={{
              left: navOrigin.x - (navOrigin.width || 90) / 2,
              top: navOrigin.y - (navOrigin.height || 34) / 2,
              width: navOrigin.width || 90,
              height: navOrigin.height || 34,
              borderRadius: 999,
              opacity: 0.72,
            }}
            animate={{
              left: contentRect ? contentRect.left + 16 : 28,
              top: contentRect ? Math.max(82, contentRect.top) : 132,
              width: contentRect ? contentRect.width - 32 : 'calc(100vw - 56px)',
              height: 320,
              borderRadius: 30,
              opacity: 0,
            }}
            transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
          />
        )}

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            className="ios-page-stage"
            style={{ transformOrigin: stageTransformOrigin }}
            initial={{ opacity: 0, scale: 0.68, y: -22 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{
              opacity: 0,
              scale: 0.96,
              y: 8,
              transition: { duration: 0.13, ease: [0.4, 0, 1, 1] },
            }}
            transition={{
              type: 'spring',
              stiffness: 275,
              damping: 25,
              mass: 0.82,
            }}
          >
            {activeRouteContent}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Pill Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <NavLink
          to="/dashboard"
          onClick={(e) => captureNavOrigin(e, 'Overview')}
          className={`mobile-bottom-link ${
            location.pathname === '/dashboard' ? 'is-active' : ''
          }`}
        >
          <LayoutDashboard size={17} />
          <span>Overview</span>
        </NavLink>
        <NavLink
          to="/readings"
          onClick={(e) => captureNavOrigin(e, 'My Glucose')}
          className={`mobile-bottom-link ${
            location.pathname === '/readings' ? 'is-active' : ''
          }`}
        >
          <Droplets size={17} />
          <span>Glucose</span>
        </NavLink>
        <NavLink
          to="/ai-nutrition"
          onClick={(e) => captureNavOrigin(e, 'AI Nutrition')}
          className={`mobile-bottom-link ${
            location.pathname === '/ai-nutrition' ? 'is-active' : ''
          }`}
        >
          <Sparkles size={17} />
          <span>AI Meal</span>
        </NavLink>
        <NavLink
          to="/food-library"
          onClick={(e) => captureNavOrigin(e, 'Food Library')}
          className={`mobile-bottom-link ${
            location.pathname === '/food-library' ? 'is-active' : ''
          }`}
        >
          <UtensilsCrossed size={17} />
          <span>Foods</span>
        </NavLink>
        <NavLink
          to="/meal-planner"
          onClick={(e) => captureNavOrigin(e, 'Meal Planner')}
          className={`mobile-bottom-link ${
            location.pathname === '/meal-planner' ? 'is-active' : ''
          }`}
        >
          <CalendarDays size={17} />
          <span>Planner</span>
        </NavLink>
      </nav>

      <VoiceCompanionFab />

      <ReadingModal
        isOpen={fallbackModalOpen}
        onClose={() => setFallbackModalOpen(false)}
        onSaved={() => {
          window.dispatchEvent(new CustomEvent('sweety:reading-saved'));
        }}
      />
    </div>
  );
}
