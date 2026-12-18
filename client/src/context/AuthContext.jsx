import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';
import { clearStoredToken, getStoredToken, setStoredToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const currentUser = await authService.getMe();
      setUser(currentUser);
    } catch {
      clearStoredToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearStoredToken();
      setUser(null);
    };
    window.addEventListener('sprintdesk:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('sprintdesk:unauthorized', handleUnauthorized);
  }, []);

  const login = async (credentials) => {
    const { user: loggedInUser, token } = await authService.login(credentials);
    setStoredToken(token);
    setUser(loggedInUser);
    return loggedInUser;
  };

  const register = async (payload) => {
    const { user: registeredUser, token } = await authService.register(payload);
    setStoredToken(token);
    setUser(registeredUser);
    return registeredUser;
  };

  const logout = () => {
    clearStoredToken();
    setUser(null);
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
  };

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'Admin',
    login,
    register,
    logout,
    updateUser,
    refreshUser: loadSession,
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
