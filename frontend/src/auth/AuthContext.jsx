import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, setCSRFToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [csrfToken, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const clearAuth = useCallback(() => {
    setUser(null);
    setToken(null);
    setCSRFToken(null);
    queryClient.clear();
  }, [queryClient]);

  const acceptAuth = useCallback((data) => {
    setUser(data.user);
    setToken(data.csrf_token || null);
    setCSRFToken(data.csrf_token);
    setLoadError(null);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.get('/api/auth/me');
      acceptAuth(data);
    } catch (error) {
      if (error.status === 401) {
        clearAuth();
      } else {
        setLoadError(error.message || 'Unable to verify your session.');
      }
    } finally {
      setLoading(false);
    }
  }, [acceptAuth, clearAuth]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    function onUnauthorized() {
      clearAuth();
    }
    window.addEventListener('devboard:unauthorized', onUnauthorized);
    return () => window.removeEventListener('devboard:unauthorized', onUnauthorized);
  }, [clearAuth]);

  const login = useCallback(async (username, password) => {
    const data = await api.post('/api/auth/login', { username, password });
    acceptAuth(data);
    queryClient.clear();
    return data.user;
  }, [acceptAuth, queryClient]);

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout', {});
      clearAuth();
    } catch (error) {
      if (error.status === 401) clearAuth();
      throw error;
    }
  }, [clearAuth]);

  const value = useMemo(() => ({
    user, csrfToken, loading, loadError, refresh, login, logout,
    isAdmin: user?.role === 'admin',
  }), [user, csrfToken, loading, loadError, refresh, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
