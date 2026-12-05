import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DB_KEY,
  DEFAULT_PREFS,
  loadDBFromStorage,
  loadPrefs,
  loadSessionFromStorage,
  saveDBToStorage,
  savePrefsToStorage,
  saveSessionToStorage,
} from '../data/initialData';
import { fetchStateFromSupabase, saveStateToSupabase } from '../lib/supabaseSync';
import { Database, PortalPreferences, ToastMessage, User } from '../types';

interface AppContextValue {
  db: Database;
  currentUser: User | null;
  prefs: PortalPreferences;
  toasts: ToastMessage[];
  updateDB: (updater: (prev: Database) => Database) => void;
  setCurrentUser: (user: User | null) => void;
  logout: () => void;
  savePreferences: (newPrefs: PortalPreferences) => void;
  showToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function getPrefsKey(role?: string): string {
  if (role === 'admin') return 'up_labor_social_prefs_admin';
  if (role === 'profesor') return 'up_labor_social_prefs_prof';
  return 'up_labor_social_prefs_est';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<Database>(() => loadDBFromStorage());
  const [currentUser, setCurrentUserState] = useState<User | null>(() => loadSessionFromStorage());
  const [prefs, setPrefs] = useState<PortalPreferences>(() =>
    currentUser ? loadPrefs(getPrefsKey(currentUser.role)) : DEFAULT_PREFS
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Load from Supabase on mount
  useEffect(() => {
    fetchStateFromSupabase().then((remoteDb) => {
      if (remoteDb && remoteDb.users && remoteDb.users.length > 0) {
        setDb(remoteDb);
        saveDBToStorage(remoteDb);
      }
    });
  }, []);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updateDB = useCallback((updater: (prev: Database) => Database) => {
    setDb((prev) => {
      const next = updater(prev);
      saveDBToStorage(next);
      saveStateToSupabase(next);
      return next;
    });
  }, []);

  const setCurrentUser = useCallback((user: User | null) => {
    setCurrentUserState(user);
    saveSessionToStorage(user);
    if (user) {
      setPrefs(loadPrefs(getPrefsKey(user.role)));
    } else {
      setPrefs(DEFAULT_PREFS);
    }
  }, []);

  const logout = useCallback(() => {
    setCurrentUser(null);
  }, [setCurrentUser]);

  const savePreferences = useCallback(
    (newPrefs: PortalPreferences) => {
      setPrefs(newPrefs);
      if (currentUser) {
        savePrefsToStorage(getPrefsKey(currentUser.role), newPrefs);
      }
    },
    [currentUser]
  );

  // Apply theme & font size to document root
  useEffect(() => {
    if (!currentUser) {
      document.documentElement.setAttribute('data-theme', 'light');
      document.documentElement.style.fontSize = '16px';
      return;
    }
    document.documentElement.setAttribute('data-theme', prefs.theme === 'dark' ? 'dark' : 'light');
    document.documentElement.style.fontSize = prefs.fontSize === 'large' ? '18px' : '16px';
  }, [prefs, currentUser]);

  // Keep currentUser synced with DB updates
  useEffect(() => {
    if (!currentUser) return;
    const fresh = db.users.find(
      (u) => (currentUser.id && u.id === currentUser.id) || (currentUser.email && u.email === currentUser.email)
    );
    if (fresh && JSON.stringify(fresh) !== JSON.stringify(currentUser)) {
      setCurrentUserState(fresh);
      saveSessionToStorage(fresh);
    }
  }, [db.users, currentUser]);

  // Cross-tab storage synchronization
  useEffect(() => {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === DB_KEY) {
        setDb(loadDBFromStorage());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return (
    <AppContext.Provider
      value={{
        db,
        currentUser,
        prefs,
        toasts,
        updateDB,
        setCurrentUser,
        logout,
        savePreferences,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
