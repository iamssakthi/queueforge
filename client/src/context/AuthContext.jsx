import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { attachAuthToken } from '../lib/apiClient';

const AuthContext = createContext(null);

const TOKEN_STORAGE_KEY = 'queueforge_token';

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) || '');

  useEffect(() => {
    attachAuthToken(token);
  }, [token]);

  const setToken = useCallback((newToken) => {
    if (newToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    setTokenState(newToken || '');
  }, []);

  const logout = useCallback(() => setToken(''), [setToken]);

  const value = {
    token,
    setToken,
    logout,
    isAuthenticated: Boolean(token)
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
