import { createContext, useCallback, useContext, useRef, useState } from 'react';

const NavTransitionContext = createContext(null);

export function NavTransitionProvider({ children }) {
  const [navOrigin, setNavOrigin] = useState(null);
  const [todayCompleted, setTodayCompleted] = useState(null);
  const [fallbackModalOpen, setFallbackModalOpen] = useState(false);
  const addHandlerRef = useRef(null);
  const originTimerRef = useRef(null);

  const captureNavOrigin = useCallback((event, label = '') => {
    const target = event?.currentTarget;
    if (!target || typeof target.getBoundingClientRect !== 'function') return;
    const rect = target.getBoundingClientRect();
    if (originTimerRef.current) {
      clearTimeout(originTimerRef.current);
    }
    setNavOrigin({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      width: rect.width,
      height: rect.height,
      label,
      timestamp: Date.now(),
    });
    originTimerRef.current = setTimeout(() => {
      setNavOrigin(null);
      originTimerRef.current = null;
    }, 680);
  }, []);

  const registerAddHandler = useCallback((handler) => {
    addHandlerRef.current = handler;
    return () => {
      if (addHandlerRef.current === handler) {
        addHandlerRef.current = null;
      }
    };
  }, []);

  const triggerAddModal = useCallback(() => {
    if (typeof addHandlerRef.current === 'function') {
      addHandlerRef.current();
    } else {
      setFallbackModalOpen(true);
    }
  }, []);

  return (
    <NavTransitionContext.Provider
      value={{
        navOrigin,
        captureNavOrigin,
        todayCompleted,
        setTodayCompleted,
        registerAddHandler,
        triggerAddModal,
        fallbackModalOpen,
        setFallbackModalOpen,
      }}
    >
      {children}
    </NavTransitionContext.Provider>
  );
}

export function useNavTransition() {
  const ctx = useContext(NavTransitionContext);
  if (!ctx) {
    return {
      navOrigin: null,
      captureNavOrigin: () => {},
      todayCompleted: null,
      setTodayCompleted: () => {},
      registerAddHandler: () => () => {},
      triggerAddModal: () => {},
      fallbackModalOpen: false,
      setFallbackModalOpen: () => {},
    };
  }
  return ctx;
}
