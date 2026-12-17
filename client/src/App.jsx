import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { NavTransitionProvider } from './context/NavTransitionContext';
import DashboardLayout from './components/DashboardLayout';
import { SweetyDropIcon, SnakeSplitBackdrop } from './components/SweetyBrand';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import ReadingsPage from './pages/ReadingsPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import AINutritionPage from './pages/AINutritionPage';
import FoodLibraryPage from './pages/FoodLibraryPage';
import MealPlannerPage from './pages/MealPlannerPage';

function FullPageLoader() {
  return (
    <div
      style={{
        position: 'relative',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        background: '#FFFFFF',
        overflow: 'hidden',
      }}
    >
      <SnakeSplitBackdrop variant="page" idPrefix="loaderSnakeBg" />
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: 64,
          height: 64,
          borderRadius: 20,
          background: 'rgba(255, 255, 255, 0.78)',
          backdropFilter: 'blur(20px)',
          border: '1px solid rgba(82, 120, 245, 0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 14px 30px -12px rgba(82,120,245,0.35)',
        }}
      >
        <SweetyDropIcon size={38} />
      </div>
      <span style={{ position: 'relative', zIndex: 1, fontSize: 14, fontWeight: 600, color: 'var(--text-main)' }}>
        Loading Sweety...
      </span>
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <AuthPage mode="login" />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/signup"
              element={
                <PublicOnlyRoute>
                  <AuthPage mode="signup" />
                </PublicOnlyRoute>
              }
            />
            <Route
              element={
                <ProtectedRoute>
                  <NavTransitionProvider>
                    <DashboardLayout />
                  </NavTransitionProvider>
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/readings" element={<ReadingsPage />} />
              <Route
                path="/ai-nutrition"
                element={<AINutritionPage initialSection="recommendations" />}
              />
              <Route
                path="/meal-analyzer"
                element={<AINutritionPage initialSection="analyzer" />}
              />
              <Route path="/food-library" element={<FoodLibraryPage />} />
              <Route path="/meal-planner" element={<MealPlannerPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
