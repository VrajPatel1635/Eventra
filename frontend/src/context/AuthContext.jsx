import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/auth.api.js';
import {
  clearAccessToken,
  registerSessionCallbacks,
  setAccessToken as syncClientAccessToken,
} from '../api/client.js';
import { ROLES } from '../utils/constants.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessTokenState] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const applySession = useCallback(({ accessToken: nextToken, user: nextUser }) => {
    syncClientAccessToken(nextToken);
    setAccessTokenState(nextToken || null);
    setUser(nextUser || null);
  }, []);

  const clearSession = useCallback(() => {
    clearAccessToken();
    setAccessTokenState(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;

    registerSessionCallbacks({
      onTokenRefreshed: (session) => {
        if (active) applySession(session);
      },
      onRefreshFailed: () => {
        if (active) clearSession();
      },
    });

    const restoreSession = async () => {
      try {
        const session = await authApi.refresh();
        if (active) applySession(session);
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setIsInitializing(false);
      }
    };

    restoreSession();

    return () => {
      active = false;
    };
  }, [applySession, clearSession]);

  const login = useCallback(
    async (credentials) => {
      const session = await authApi.login(credentials);
      applySession(session);
      return session.user;
    },
    [applySession]
  );

  const register = useCallback(
    async (payload) => {
      const session = await authApi.register(payload);
      applySession(session);
      return session.user;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const data = await authApi.getMe();
    setUser(data.user || null);
    return data.user || null;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        isAuthenticated: Boolean(user && accessToken),
        isAdmin: user?.role === ROLES.ADMIN,
        isInitializing,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

