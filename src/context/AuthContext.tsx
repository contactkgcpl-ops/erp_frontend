import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, AUTH_STORAGE_KEYS, clearAuthStorage } from '../services/api';

export interface ParentUserRef {
  id: string;
  firstName: string;
  lastName?: string | null;
  email: string;
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  avatarUrl?: string | null;
  userType?: 'STAFF' | 'CLIENT';
  clientId?: string | null;
  clientCompanyName?: string | null;
  mustChangePassword?: boolean;
  parentUserId?: string | null;
  parentUser?: ParentUserRef | null;
  subUsersCount?: number;
  company: {
    id: string;
    name: string;
    code: string;
    currency?: string;
    taxNumber?: string;
    website?: string | null;
    logoUrl?: string | null;
  };
  branch?: {
    id: string;
    name: string;
  } | null;
  roles: string[];
  permissions: string[];
}

export interface LoginSessionMeta {
  refreshToken?: string | null;
  sessionId?: string | null;
  loginAt?: string | null;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  sessionId: string | null;
  loginAt: string | null;
  isLoading: boolean;
  isLoggingOut: boolean;
  isClient: boolean;
  login: (token: string, user: User, meta?: LoginSessionMeta) => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasPermission: (module: string, action: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function safeParseUser(): User | null {
  try {
    const saved = localStorage.getItem(AUTH_STORAGE_KEYS.user);
    return saved ? (JSON.parse(saved) as User) : null;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(safeParseUser);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(AUTH_STORAGE_KEYS.token));
  const [refreshToken, setRefreshToken] = useState<string | null>(() =>
    localStorage.getItem(AUTH_STORAGE_KEYS.refreshToken)
  );
  const [sessionId, setSessionId] = useState<string | null>(() =>
    localStorage.getItem(AUTH_STORAGE_KEYS.sessionId)
  );
  const [loginAt, setLoginAt] = useState<string | null>(() =>
    localStorage.getItem(AUTH_STORAGE_KEYS.loginAt)
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const refreshProfile = useCallback(async () => {
    const storedToken = localStorage.getItem(AUTH_STORAGE_KEYS.token);
    if (!storedToken) return;
    const res = await api.get('/auth/me');
    if (res.data?.success && res.data?.data) {
      setUser(res.data.data);
      localStorage.setItem(AUTH_STORAGE_KEYS.user, JSON.stringify(res.data.data));
    }
  }, []);

  useEffect(() => {
    async function verifyAuth() {
      const storedToken = localStorage.getItem(AUTH_STORAGE_KEYS.token);
      if (storedToken) {
        try {
          await refreshProfile();
        } catch (err: any) {
          const status = err?.response?.status;
          // Only clear session if the backend explicitly rejected the token (401/403),
          // not on transient network/5xx errors during dev server restarts.
          if (status === 401 || status === 403) {
            clearAuthStorage();
            setUser(null);
            setToken(null);
            setRefreshToken(null);
            setSessionId(null);
            setLoginAt(null);
          }
        }
      }
      setIsLoading(false);
    }

    verifyAuth();
  }, [refreshProfile]);

  useEffect(() => {
    let lastSync = Date.now();
    const handleFocus = () => {
      if (!localStorage.getItem(AUTH_STORAGE_KEYS.token)) return;
      if (Date.now() - lastSync < 20_000) return;
      lastSync = Date.now();
      refreshProfile().catch(() => {});
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [refreshProfile]);

  const login = (newToken: string, newUser: User, meta?: LoginSessionMeta) => {
    localStorage.setItem(AUTH_STORAGE_KEYS.token, newToken);
    localStorage.setItem(AUTH_STORAGE_KEYS.user, JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);

    if (meta?.refreshToken) {
      localStorage.setItem(AUTH_STORAGE_KEYS.refreshToken, meta.refreshToken);
      setRefreshToken(meta.refreshToken);
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEYS.refreshToken);
      setRefreshToken(null);
    }

    if (meta?.sessionId) {
      localStorage.setItem(AUTH_STORAGE_KEYS.sessionId, meta.sessionId);
      setSessionId(meta.sessionId);
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEYS.sessionId);
      setSessionId(null);
    }

    if (meta?.loginAt) {
      localStorage.setItem(AUTH_STORAGE_KEYS.loginAt, meta.loginAt);
      setLoginAt(meta.loginAt);
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEYS.loginAt);
      setLoginAt(null);
    }
  };

  const logout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      // Always notify backend before clearing localStorage so exact logoutAt & durationMinutes are recorded
      if (localStorage.getItem(AUTH_STORAGE_KEYS.token)) {
        await api.post('/auth/logout');
      }
    } catch {
      // Still clear client session even if token already expired or network failed
    } finally {
      clearAuthStorage();
      setToken(null);
      setRefreshToken(null);
      setSessionId(null);
      setLoginAt(null);
      setUser(null);
      setIsLoggingOut(false);
      window.location.href = '/login';
    }
  };

  const isClient = Boolean(
    user && (user.userType === 'CLIENT' || user.roles?.includes('CLIENT'))
  );

  const hasPermission = (module: string, action: string): boolean => {
    if (!user) return false;
    if (isClient) {
      const modUpper = module.toUpperCase();
      if (!['CLIENT_PORTAL', 'PROJECTS', 'TASKS'].includes(modUpper)) return false;
    }
    if (user.roles?.includes('SUPER_ADMIN') || user.permissions?.includes('*')) return true;

    const key = `${module.toUpperCase()}:${action.toUpperCase()}`;
    const wildcard = `${module.toUpperCase()}:*`;
    return Boolean(user.permissions?.includes(key) || user.permissions?.includes(wildcard));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        refreshToken,
        sessionId,
        loginAt,
        isLoading,
        isLoggingOut,
        isClient,
        login,
        logout,
        refreshProfile,
        hasPermission
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

