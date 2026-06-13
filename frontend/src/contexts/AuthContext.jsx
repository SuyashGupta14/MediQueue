import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from '../utils/axios';

const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check session on app load (only if not on public routes)
  useEffect(() => {
    const fetchMe = async () => {
      // Skip auth check on public routes to avoid 401 errors in console
      const publicPaths = ['/login', '/signup', '/verify', '/track', '/pricing'];
      const isPublicPath = publicPaths.some(path => window.location.pathname.startsWith(path));

      // Also skip if we're on the home page and no token exists
      if (isPublicPath || window.location.pathname === '/') {
        // Try to restore from localStorage if available
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
          try {
            // Verify the session is still valid
            const res = await axios.get('/api/users/me');
            setUser(res.data.user);
            localStorage.setItem('user', JSON.stringify(res.data.user));
          } catch {
            // Session expired, clear stored data
            setUser(null);
            localStorage.removeItem('user');
            localStorage.removeItem('token');
          }
        }
        setLoading(false);
        return;
      }

      // For protected routes, always verify session
      try {
        const res = await axios.get('/api/users/me');
        setUser(res.data.user);
        localStorage.setItem('user', JSON.stringify(res.data.user));
      } catch {
        setUser(null);
        localStorage.removeItem('user');
        localStorage.removeItem('token');
      } finally {
        setLoading(false);
      }
    };

    fetchMe();
  }, []);

  const login = (userData) => {
    setUser(userData); // cookie already set by backend
    localStorage.setItem('user', JSON.stringify(userData));
  };

  const logout = async () => {
    try {
      await axios.get('/api/users/logout');
    } catch (error) {
      console.error('Logout API error:', error);
    } finally {
      // Always clear state and localStorage regardless of API success
      setUser(null);
      localStorage.removeItem('user');
      localStorage.removeItem('token');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
